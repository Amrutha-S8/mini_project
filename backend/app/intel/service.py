"""AI Security Intelligence service: runs investigations and reports in one background worker.

Triggers: a new `security_alert` event (automatic, one investigation per finding), an admin request from
Security Events, and the daily/weekly report schedule. The rule-based monitor works without this module; if the
language model or the knowledge base fails, investigations fall back to rule-based summaries.

Writes go only to ai_investigations, ai_reports, kb_* and audit_log, plus one optional notification request.
"""

from __future__ import annotations

import json
import logging
import queue
import threading
import time
from datetime import datetime, timedelta
from typing import Callable

from ..db import Database, ReadOnlyDatabase, audit
from ..security.analysis import SecurityAnalyzer, attempt_counts
from .agent import RANK, SecurityAgent, report_text
from .kb import KnowledgeBase
from .tools import ToolBox, build_tools

log = logging.getLogger("shs.intel")
ACTOR = "security-agent"


class IntelService:
    def __init__(self, settings, db: Database, events, notifier, llm=None, llm_reason: str | None = None,
                 clock: Callable[[], float] = time.time, local_time=datetime.fromtimestamp):
        self.s, self.db, self.events, self.notifier, self.clock, self.local_time = settings, db, events, notifier, clock, local_time
        self.llm, self.llm_reason = llm, llm_reason
        self.ro = ReadOnlyDatabase(settings.db_path)
        # a second, read-only analyzer: same rules, no event log, cannot emit or write
        self.analyzer = SecurityAnalyzer(self.ro, None, settings.policy, clock=clock, local_time=local_time)  # type: ignore[arg-type]
        self.kb = KnowledgeBase(db, settings.knowledge_dir, embedder=llm if (llm and settings.embed_model) else None, clock=clock)
        self._q: queue.Queue = queue.Queue(maxsize=20)
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()
        self._last_report_check = 0.0
        self.last_eval: dict | None = None

    # ------------------------------------------------------------ lifecycle
    def start(self) -> None:
        # work interrupted by a restart: investigations are resumed (newest 20), reports are marked failed
        interrupted = self.db.query("SELECT i.id, i.fingerprint, e.data_json FROM ai_investigations i LEFT JOIN events e ON e.id = i.event_id "
                                    "WHERE i.status = 'running' ORDER BY i.id DESC")
        with self.db.tx() as c:
            c.execute("UPDATE ai_reports SET status = 'failed', error = 'interrupted by a backend restart' WHERE status = 'running'")
            for r in interrupted[20:]:
                c.execute("UPDATE ai_investigations SET status = 'failed', error = 'interrupted by a backend restart' WHERE id = ?", (r["id"],))
        try:
            st = self.kb.reindex()
            log.info("knowledge base: %d documents, %d chunks (%s)", st["documents"], st["chunks"], st["embedder"])
        except Exception:
            log.exception("knowledge base indexing failed; investigations continue without retrieved sources")
        log.info("AI investigations: %s", self.llm.name if self.llm else f"rule-based summaries only ({self.llm_reason})")
        if self._thread is None:
            self._thread = threading.Thread(target=self._run, name="intel", daemon=True)
            self._thread.start()
        for r in reversed(interrupted[:20]):
            # the finding as recorded in its security_alert event: later attempts can merge it into a larger
            # pattern with another fingerprint, so it may no longer be found by fingerprint alone
            finding = _finding_from(r["data_json"], r["fingerprint"])
            if not self._submit(lambda i=r["id"], fp=r["fingerprint"], f=finding: self._investigate(i, fp, f)):
                self._finish(r["id"], {"status": "failed", "error": "interrupted by a backend restart; use Re-run"})

    def stop(self) -> None:
        self._stop.set()
        self._q.put(None)
        if self._thread is not None:
            self._thread.join(timeout=5)  # let a running job finish before its read-only connection goes away
        self.ro.close()  # Windows keeps a file lock while a connection is open

    def _run(self) -> None:
        while not self._stop.is_set():
            job = self._q.get()
            if job is None:
                break
            try:
                job()
            except Exception:
                log.exception("AI job failed")
            finally:
                self._q.task_done()

    def drain(self, timeout: float = 5.0) -> None:
        """Tests: wait until queued jobs have run."""
        end = time.time() + timeout
        while self._q.unfinished_tasks and time.time() < end:
            time.sleep(0.01)

    def _submit(self, job) -> bool:
        try:
            self._q.put_nowait(job)
            return True
        except queue.Full:
            log.warning("AI job queue full; job dropped")
            return False

    # ------------------------------------------------------------ triggers
    def on_event(self, event: dict) -> None:
        """Event listener (runs inside EventLog.emit): only queue work here."""
        if event["type"] != "security_alert" or not self.s.ai_auto_investigate:
            return
        fp = (event.get("data") or {}).get("fingerprint")
        if not fp or self.db.one("SELECT 1 AS x FROM ai_investigations WHERE fingerprint = ? AND status != 'failed'", (fp,)):
            return
        inv_id = self._create("auto", fp, event["id"], event.get("data") or {})
        if not self._submit(lambda: self._investigate(inv_id, fp, event.get("data"))):
            # never leave it "running": that would block every later investigation of this finding
            self._finish(inv_id, {"status": "failed", "error": "too many investigations waiting; use Re-run later"})

    def request(self, fingerprint: str | None, event_id: int | None) -> dict:
        """Admin request. Returns the new (running) investigation row."""
        finding, ev = None, None
        if fingerprint is None and event_id is not None:
            ev = self.ro.one("SELECT * FROM events WHERE id = ?", (event_id,))
            if ev is None:
                raise LookupError("event not found")
            data = json.loads(ev["data_json"] or "{}") if ev["type"] == "security_alert" else {}
            if data.get("fingerprint"):
                fingerprint = data["fingerprint"]
            else:
                hits = self.analyzer.findings_for(ev["decision_id"], ev["id"], ev["created_at"])
                if not hits:
                    raise LookupError("this event is not part of a suspicious pattern, so there is nothing to investigate")
                finding = hits[0]
                fingerprint = finding["fingerprint"]
        if not fingerprint:
            raise LookupError("give a finding fingerprint or an event id")
        if finding is None:
            now = self.clock()
            finding = next((f for f in self.analyzer.findings(now - 30 * 86400, now) if f["fingerprint"] == fingerprint), None)
            if finding is None:
                raise LookupError("finding not found in the last 30 days")
        running = self.db.one("SELECT id FROM ai_investigations WHERE fingerprint = ? AND status = 'running'", (fingerprint,))
        if running:
            return self.get(running["id"])  # type: ignore[return-value]
        inv_id = self._create("manual", fingerprint, event_id, finding)
        if not self._submit(lambda: self._investigate(inv_id, fingerprint, finding)):
            self._finish(inv_id, {"status": "failed", "error": "too many investigations waiting; try again shortly"})
        return self.get(inv_id)  # type: ignore[return-value]

    def tick(self) -> None:
        """Called by housekeeping: generate the daily report after the configured hour, the weekly one on Sundays."""
        now = self.clock()
        if self.s.ai_daily_report_hour < 0 or now - self._last_report_check < 60:
            return
        self._last_report_check = now
        lt = self.local_time(now)
        if lt.hour < self.s.ai_daily_report_hour:
            return
        day_start = datetime(lt.year, lt.month, lt.day).timestamp()
        for period, days in (("daily", 1), ("weekly", 7)):
            if period == "weekly" and lt.weekday() != 6:
                continue
            # only an automatic report that did not fail counts: a manual or failed one must not block today's report
            if not self.db.one("SELECT 1 AS x FROM ai_reports WHERE period = ? AND created_at >= ? AND trigger = 'auto' AND status != 'failed'",
                               (period, day_start)):
                self.request_report(period, trigger="auto")

    # ------------------------------------------------------------ investigations
    def _create(self, trigger: str, fp: str, event_id: int | None, f: dict) -> int:
        with self.db.tx() as c:
            cur = c.execute("INSERT INTO ai_investigations (created_at, trigger, fingerprint, event_id, finding_kind, title, rule_severity, status) "
                            "VALUES (?,?,?,?,?,?,?, 'running')",
                            (self.clock(), trigger, fp, event_id, f.get("kind"), str(f.get("title") or fp)[:200], f.get("severity")))
            return int(cur.lastrowid)

    def _toolbox(self, inv_id: int, holder: dict) -> ToolBox:
        def save(result: dict) -> dict:
            holder["result"] = result
            return {"saved": inv_id}

        def notify(text: str) -> dict:
            return self._notify(inv_id, text)

        def safe_config() -> dict:
            p = self.s.policy
            return {"recognized_at_similarity": p.match_threshold, "unknown_below_similarity": p.uncertain_threshold,
                    "match_margin": p.match_margin, "confirm_frames": p.confirm_frames, "hold_timeout_s": p.hold_timeout_s,
                    "decision_cooldown_s": p.decision_cooldown_s, "snapshot_retention_days": self.s.snapshot_retention_days,
                    "night_hours": f"{self.analyzer.p.night_start_hour:02d}:00-{self.analyzer.p.night_end_hour:02d}:00"}

        tools = build_tools(self.ro, self.analyzer, self.kb, safe_config, save, notify, clock=self.clock, local_time=self.local_time)
        return ToolBox(tools, audit=lambda tool, outcome, detail: audit(self.db, ACTOR, f"tool:{tool}", outcome, f"investigation #{inv_id}", detail, self.clock))

    def _investigate(self, inv_id: int, fp: str, finding: dict | None) -> None:
        holder: dict = {}
        tb = self._toolbox(inv_id, holder)
        agent = SecurityAgent(tb, self.llm, self.s.llm_share_names, self.clock, known_names=self._member_names())
        try:
            res = agent.investigate(fp, finding)
        except Exception as e:
            log.warning("investigation #%d failed: %s", inv_id, e)
            self._finish(inv_id, {"status": "failed", "error": str(e)[:300], "tools": tb.log})
            audit(self.db, ACTOR, "investigate", "error", f"investigation #{inv_id}", str(e), self.clock)
            return
        try:
            tb.call("save_investigation", {"result": res})
            self._finish(inv_id, holder["result"])
        except Exception as e:
            log.exception("saving investigation #%d failed", inv_id)
            self._finish(inv_id, {"status": "failed", "error": f"could not save the result ({type(e).__name__})"})
            return
        audit(self.db, ACTOR, "investigate", "ok", f"investigation #{inv_id}", f"{res['status']}, risk {res['risk']}", self.clock)
        # notify only when the investigation escalates the finding to high (the rule alert has already gone out otherwise)
        if res["risk"] == "high" and RANK.get(res.get("rule_severity") or "low", 1) < RANK["high"]:
            try:
                tb.call("request_notification", {"text": f"Smart Home Security: AI investigation rated '{res['title']}' HIGH risk. "
                                                         f"{res['recommendation'][:200]}"})
            except Exception:
                log.exception("notification request failed")
        try:
            self.kb.reindex()  # the finished investigation becomes a searchable past incident
        except Exception:
            log.exception("knowledge base reindex failed")

    def _finish(self, inv_id: int, r: dict) -> None:
        with self.db.tx() as c:
            c.execute(
                "UPDATE ai_investigations SET finished_at = ?, status = ?, risk = ?, summary = ?, explanation = ?, recommendation = ?, "
                "evidence_json = ?, sources_json = ?, tools_json = ?, flags_json = ?, model = ?, error = ? WHERE id = ?",
                (self.clock(), r.get("status", "failed"), r.get("risk"), r.get("summary"), r.get("explanation"), r.get("recommendation"),
                 json.dumps({**(r.get("evidence") or {}), "cited_events": r.get("cited_events") or []}),
                 json.dumps({"items": r.get("sources") or [], "cited": r.get("cited_sources") or []}),
                 json.dumps(r.get("tools") or []), json.dumps(r.get("flags") or {}), r.get("model"), r.get("error"), inv_id))

    def _member_names(self) -> list[str]:
        """Every registered member and every name in recorded decisions, for pseudonymisation."""
        return [r["n"] for r in self.ro.query("SELECT name AS n FROM members UNION SELECT DISTINCT member_name AS n FROM access_decisions "
                                              "WHERE member_name IS NOT NULL") if r["n"]]

    def _notify(self, inv_id: int, text: str) -> dict:
        prefs = self.notifier.prefs()
        if prefs.security_alert_level == "off":
            return {"status": "skipped", "why": "security alerts are off in Settings"}
        key = f"ai:{inv_id}"
        if not self.notifier.request(key, None, text):
            return {"status": "skipped", "why": "repeat limit"}
        return {"status": "queued"}

    def review(self, inv_id: int, state: str, actor: str) -> dict | None:
        with self.db.tx() as c:
            n = c.execute("UPDATE ai_investigations SET review_state = ? WHERE id = ? AND status != 'running'", (state, inv_id)).rowcount
        if not n:
            return None
        audit(self.db, actor, "review_investigation", "ok", f"investigation #{inv_id}", state, self.clock)
        self._submit(self.kb.reindex)  # dismissed investigations leave the knowledge base
        return self.get(inv_id)

    def get(self, inv_id: int) -> dict | None:
        r = self.db.one("SELECT * FROM ai_investigations WHERE id = ?", (inv_id,))
        return _inv(r) if r else None

    def list(self, limit: int = 20, fingerprint: str | None = None, event_id: int | None = None, since: float | None = None) -> list[dict]:
        sql, params = "SELECT * FROM ai_investigations WHERE 1=1", []
        if fingerprint:
            sql += " AND fingerprint = ?"
            params.append(fingerprint)
        if event_id is not None:
            sql += " AND (event_id = ? OR evidence_json LIKE ?)"
            params += [event_id, f"%{event_id}%"]
        if since is not None:
            sql += " AND created_at >= ?"
            params.append(since)
        rows = [_inv(r) for r in self.db.query(sql + " ORDER BY id DESC LIMIT ?", (*params, limit))]
        if event_id is not None:  # LIKE is only a prefilter
            rows = [r for r in rows if r["event_id"] == event_id or event_id in r["evidence"].get("event_ids", [])]
        return rows

    # ------------------------------------------------------------ reports
    def request_report(self, period: str, trigger: str = "manual") -> dict:
        now = self.clock()
        span = 86400 if period == "daily" else 7 * 86400
        with self.db.tx() as c:
            cur = c.execute("INSERT INTO ai_reports (created_at, period, since, until, trigger, status) VALUES (?,?,?,?,?, 'running')",
                            (now, period, now - span, now, trigger))
            rid = int(cur.lastrowid)
        self._submit(lambda: self._report(rid, period, now - span, now))
        return self.report(rid)  # type: ignore[return-value]

    def _report(self, rid: int, period: str, since: float, until: float) -> None:
        span = until - since
        try:
            stats = attempt_counts(self.ro, since, until)
            prev = attempt_counts(self.ro, since - span, since)
            findings = self.analyzer.findings(since, until)
            invs = self.list(limit=20, since=since)
            sources = [h.to_dict() for h in self.kb.search("daily security review attempts denied hold unknown visitors recommendations", k=3)]
            text, status, err = report_text(period, stats, prev, findings, invs, sources, self.llm, self.s.llm_share_names,
                                            known_names=self._member_names())
            with self.db.tx() as c:
                c.execute("UPDATE ai_reports SET status = ?, text = ?, stats_json = ?, sources_json = ?, model = ?, error = ? WHERE id = ?",
                          (status, text, json.dumps({"this": stats, "previous": prev, "findings": len(findings)}),
                           json.dumps([{"n": i + 1, **{k: s[k] for k in ("source", "title", "heading")}} for i, s in enumerate(sources)]),
                           self.llm.name if status == "completed" else "none (rule-based summary)", err, rid))
            audit(self.db, ACTOR, f"report:{period}", "ok", f"report #{rid}", status, self.clock)
        except Exception as e:
            log.exception("report failed")
            with self.db.tx() as c:
                c.execute("UPDATE ai_reports SET status = 'failed', error = ? WHERE id = ?", (str(e)[:300], rid))

    def report(self, rid: int) -> dict | None:
        r = self.db.one("SELECT * FROM ai_reports WHERE id = ?", (rid,))
        return _report_row(r) if r else None

    def reports(self, limit: int = 10) -> list[dict]:
        return [_report_row(r) for r in self.db.query("SELECT * FROM ai_reports ORDER BY id DESC LIMIT ?", (limit,))]

    # ------------------------------------------------------------ status
    def status(self) -> dict:
        kb = self.kb.status()
        counts = self.db.one("SELECT COUNT(*) AS n, SUM(status = 'completed') AS ai, SUM(status = 'fallback') AS fb, "
                             "SUM(status = 'failed') AS failed, MAX(created_at) AS last FROM ai_investigations")
        return {
            "advisory_only": True,
            "llm": ({**self.llm.status(), "sends_names": self.s.llm_share_names == "yes" or (self.s.llm_share_names == "auto" and self.llm.local)}
                    if self.llm else {"configured": False, "reason": self.llm_reason}),
            "knowledge_base": {k: kb[k] for k in ("documents", "chunks", "indexed_at", "embedder", "embed_error", "by_kind")},
            "retrieval_eval": {k: self.last_eval[k] for k in ("cases", "hit_at_1", "hit_at_3", "mrr")} if self.last_eval else None,
            "auto_investigate": self.s.ai_auto_investigate,
            "daily_report_hour": self.s.ai_daily_report_hour,
            "investigations": {"total": counts["n"] or 0, "model": counts["ai"] or 0, "fallback": counts["fb"] or 0,
                               "failed": counts["failed"] or 0, "last_at": counts["last"]},
            "queue": self._q.qsize(),
        }


def _finding_from(data_json: str | None, fingerprint: str | None) -> dict | None:
    try:
        d = json.loads(data_json or "{}")
    except ValueError:
        return None
    return d if d.get("fingerprint") == fingerprint and d.get("title") and d.get("last_at") else None


def _inv(r: dict) -> dict:
    out = dict(r)
    for k, default in (("evidence_json", {}), ("sources_json", {}), ("tools_json", []), ("flags_json", {})):
        raw = out.pop(k)
        out[k[:-5]] = json.loads(raw) if raw else default
    return out


def _report_row(r: dict) -> dict:
    out = dict(r)
    for k in ("stats_json", "sources_json"):
        raw = out.pop(k)
        out[k[:-5]] = json.loads(raw) if raw else None
    return out
