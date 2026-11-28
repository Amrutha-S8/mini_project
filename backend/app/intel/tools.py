"""The Security Analysis Agent's tools: an explicit allow-list with restricted permissions.

Read tools run on a ReadOnlyDatabase (SQLite `mode=ro`), so they cannot write anything. The two "restricted"
tools are narrow functions supplied by the service: save this investigation, and ask the notifier to send one
message (subject to the homeowner's alert preferences and repeat limit).

There is deliberately no tool for: unlocking or locking the door, making or changing an ALLOW/DENY/HOLD
decision, resolving a HOLD, enrolling or editing a member, changing settings or credentials, running shell
commands, or arbitrary SQL. This module does not import AccessEngine, VirtualDoor, the camera or the members
API; tests/test_intel.py checks that. A request for any other tool is refused and written to the audit log.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Callable

from ..security.analysis import attempts, classify

READ, RESTRICTED = "read", "restricted"
MAX_IDS = 20


class ToolRefused(Exception):
    pass


@dataclass
class Tool:
    name: str
    access: str
    description: str
    params: dict[str, tuple]  # name -> (type, default, (min, max) or None)
    fn: Callable[..., Any]


@dataclass
class ToolBox:
    tools: dict[str, Tool]
    audit: Callable[[str, str, str], None]  # (tool, outcome, detail)
    max_calls: int = 16
    log: list[dict] = field(default_factory=list)

    def offered(self) -> list[dict]:
        """What the language model is told it may request (read tools only)."""
        return [{"tool": t.name, "description": t.description, "args": {k: v[0].__name__ for k, v in t.params.items()}}
                for t in self.tools.values() if t.access == READ]

    def call(self, name: str, args: dict | None = None, by: str = "agent") -> Any:
        args = args if isinstance(args, dict) else {}
        tool = self.tools.get(name) if isinstance(name, str) else None
        if tool is None or (by == "model" and tool.access != READ):
            self._record(str(name)[:60], args, False, 0.0, "refused: not an allowed tool")
            self.audit(str(name)[:60], "refused", f"requested by {by}; not on the allow-list")
            raise ToolRefused(f"tool {str(name)[:60]!r} is not allowed")
        if len(self.log) >= self.max_calls:
            self.audit(name, "refused", "tool-call limit reached")
            raise ToolRefused("tool-call limit reached")
        clean = _validate(tool, args)
        t0 = time.monotonic()
        try:
            out = tool.fn(**clean)
        except ToolRefused:
            raise
        except Exception as e:
            self._record(name, clean, False, time.monotonic() - t0, f"error: {type(e).__name__}")
            self.audit(name, "error", type(e).__name__)
            raise
        self._record(name, clean, True, time.monotonic() - t0, _summary(out))
        if tool.access == RESTRICTED:
            self.audit(name, "ok", _summary(out))
        return out

    def _record(self, name, args, ok, secs, summary):
        def show(v):
            return v if isinstance(v, (int, float, str, type(None))) or (isinstance(v, list) and all(isinstance(x, int) for x in v)) else "<object>"
        self.log.append({"tool": name, "args": {k: show(v) for k, v in args.items() if k != "text"}, "ok": ok,
                         "ms": round(secs * 1000, 1), "result": summary})


def _validate(tool: Tool, args: dict) -> dict:
    out = {}
    for k in args:
        if k not in tool.params:
            raise ToolRefused(f"{tool.name}: unknown argument {str(k)[:30]!r}")
    for k, (typ, default, bounds) in tool.params.items():
        v = args.get(k, default)
        if v is None:
            out[k] = None
            continue
        if typ is list:
            if not isinstance(v, list) or len(v) > MAX_IDS or not all(isinstance(x, int) and not isinstance(x, bool) for x in v):
                raise ToolRefused(f"{tool.name}: {k} must be a list of at most {MAX_IDS} integers")
        elif typ is int:
            if isinstance(v, bool) or not isinstance(v, (int, float)):
                raise ToolRefused(f"{tool.name}: {k} must be a number")
            v = int(v)
        elif typ is float:
            if isinstance(v, bool) or not isinstance(v, (int, float)):
                raise ToolRefused(f"{tool.name}: {k} must be a number")
            v = float(v)
        elif typ is str:
            if not isinstance(v, str):
                raise ToolRefused(f"{tool.name}: {k} must be text")
            v = v[:300]
        elif typ is dict:
            if not isinstance(v, dict):
                raise ToolRefused(f"{tool.name}: {k} must be an object")
        if bounds and typ in (int, float) and not bounds[0] <= v <= bounds[1]:
            raise ToolRefused(f"{tool.name}: {k} must be between {bounds[0]} and {bounds[1]}")
        out[k] = v
    return out


def _summary(out: Any) -> str:
    if isinstance(out, list):
        return f"{len(out)} item(s)"
    if isinstance(out, dict):
        return ", ".join(list(out)[:6])
    return str(out)[:80]


# ------------------------------------------------------------------ read tools
def _event(e: dict) -> dict:
    return {"id": e["id"], "time": _iso(e["created_at"]), "type": e["type"], "severity": e["severity"],
            "message": e["message"], "camera": e["camera_id"], "member_id": e["member_id"], "decision_id": e["decision_id"]}


def _decision(d: dict) -> dict:
    return {"id": d["id"], "time": _iso(d["created_at"]), "outcome": d["outcome"], "kind": d["kind"], "reason": d["reason"],
            "member_id": d["member_id"], "member_name": d["member_name"],
            "similarity": round(d["similarity"], 3) if d.get("similarity") is not None else None,
            "parent_id": d["parent_id"], "hold_state": d["hold_state"], "actor": d["actor"]}


def _iso(ts: float) -> str:
    return datetime.fromtimestamp(ts).isoformat(timespec="seconds")


def build_tools(ro, analyzer, kb, safe_config: Callable[[], dict], save: Callable[..., dict], notify: Callable[..., dict],
                clock: Callable[[], float] = time.time, local_time=datetime.fromtimestamp) -> dict[str, Tool]:
    def read_events(event_ids: list | None = None, decision_ids: list | None = None) -> dict:
        ev, dec = [], []
        if event_ids:
            q = ",".join("?" * len(event_ids))
            ev = [_event(e) for e in ro.query(f"SELECT * FROM events WHERE id IN ({q}) ORDER BY id", tuple(event_ids))]
        if decision_ids:
            q = ",".join("?" * len(decision_ids))
            dec = [_decision(d) for d in ro.query(f"SELECT * FROM access_decisions WHERE id IN ({q}) OR parent_id IN ({q}) ORDER BY id",
                                                   tuple(decision_ids) * 2)][:40]
            ids = [d["id"] for d in dec]
            if ids:
                q = ",".join("?" * len(ids))
                ev += [_event(e) for e in ro.query(f"SELECT * FROM events WHERE decision_id IN ({q}) AND type IN "
                                                   "('access_decision','door_state','notification_sent','notification_failed','notification_not_configured') "
                                                   "ORDER BY id LIMIT 40", tuple(ids))]
        seen, uniq = set(), []
        for e in ev:
            if e["id"] not in seen:
                seen.add(e["id"])
                uniq.append(e)
        return {"events": uniq, "decisions": dec}

    def read_access_history(member_id: int | None = None, hours: int = 168) -> dict:
        now = clock()
        rows = attempts(ro, now - hours * 3600, now)
        if member_id is not None:
            rows = [r for r in rows if r["member_id"] == member_id]
        counts: dict[str, int] = {}
        for r in rows:
            counts[classify(r)] = counts.get(classify(r), 0) + 1
        recent = [{"id": r["id"], "time": _iso(r["created_at"]), "outcome": r["final"] or r["outcome"], "kind": r["kind"],
                   "member_name": r["member_name"]} for r in rows[-15:]]
        return {"hours": hours, "member_id": member_id, "attempts": len(rows), "by_result": counts, "latest": recent}

    def compare_patterns(at: float | None = None) -> dict:
        """The 24 h before `at` against the daily average of the 7 days before that, plus how usual the hour is."""
        at = at or clock()
        def bucket(since, until):
            c = {"authorized": 0, "denied": 0, "suspicious": 0, "hold": 0}
            rows = attempts(ro, since, until)
            for r in rows:
                c[classify(r)] += 1
            return c, rows
        cur, _ = bucket(at - 86400, at)
        prev, prev_rows = bucket(at - 8 * 86400, at - 86400)
        avg = {k: round(v / 7, 2) for k, v in prev.items()}
        hour = local_time(at).hour
        same_hour = sum(1 for r in prev_rows if local_time(r["created_at"]).hour == hour)
        return {"last_24h": cur, "previous_7_days_daily_average": avg, "hour": hour,
                "share_of_previous_attempts_in_this_hour": round(same_hour / len(prev_rows), 3) if prev_rows else None,
                "previous_attempts": len(prev_rows)}

    def read_alerts(hours: int = 24) -> list:
        now = clock()
        return [_event(e) for e in ro.query("SELECT * FROM events WHERE type IN ('security_alert','notification_failed',"
                                            "'notification_not_configured','system') AND created_at >= ? ORDER BY id DESC LIMIT 20",
                                            (now - hours * 3600,))]

    def read_finding(fingerprint: str, days: int = 30) -> dict | None:
        now = clock()
        return next((f for f in analyzer.findings(now - days * 86400, now) if f["fingerprint"] == fingerprint), None)

    def search_knowledge(query: str, k: int = 4) -> list:
        return [h.to_dict() for h in kb.search(query, k=k)]

    return {t.name: t for t in [
        Tool("read_finding", READ, "Look up a rule-based finding by fingerprint", {"fingerprint": (str, None, None), "days": (int, 30, (1, 90))}, read_finding),
        Tool("read_events", READ, "Recorded events and AccessEngine decisions by id", {"event_ids": (list, None, None), "decision_ids": (list, None, None)}, read_events),
        Tool("read_access_history", READ, "Access attempts in the last N hours, optionally for one member",
             {"member_id": (int, None, (1, 10**9)), "hours": (int, 168, (1, 24 * 30))}, read_access_history),
        Tool("compare_patterns", READ, "Last 24 h compared with the previous 7 days", {"at": (float, None, (0, 10**11))}, compare_patterns),
        Tool("read_alerts", READ, "Recent security alerts, notification failures and system warnings", {"hours": (int, 24, (1, 24 * 30))}, read_alerts),
        Tool("read_safe_config", READ, "Thresholds and timings (no secrets)", {}, safe_config),
        Tool("search_knowledge", READ, "Search the security knowledge base", {"query": (str, None, None), "k": (int, 4, (1, 6))}, search_knowledge),
        Tool("save_investigation", RESTRICTED, "Save this investigation's result", {"result": (dict, None, None)}, save),
        Tool("request_notification", RESTRICTED, "Ask the notifier to send one alert (alert preferences apply)",
             {"text": (str, None, None)}, notify),
    ]}
