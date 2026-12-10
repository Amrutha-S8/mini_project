"""Security analysis: advisory pattern detection over recorded AccessEngine decisions and events.

It READS the `access_decisions` and `events` tables and reports findings with plain-language explanations
(repeated failed attempts, repeated uncertain matches, unknown visitors at night, access at unusual times,
recognised members who were denied, unanswered HOLDs, manual overrides, alerts that could not be delivered).

Security boundary:
* It never decides access. It does not import AccessEngine or VirtualDoor, never writes `access_decisions`
  and cannot unlock the door. Its only side effect is logging a `security_alert` event, which the notifier may
  forward to the homeowner. `tests/test_security_events.py` enforces this.
* It is deterministic: the same records always give the same findings. It makes no model or network calls.
"""

from __future__ import annotations

import json
import logging
import time
from dataclasses import dataclass
from datetime import datetime
from typing import Callable, Iterable

from ..config import AccessPolicy
from ..db import Database

log = logging.getLogger("shs.security")

SEVERITY_RANK = {"low": 1, "medium": 2, "high": 3}
EVENT_SEVERITY = {"medium": "warning", "high": "critical"}  # findings that become security_alert events
TRIGGER_TYPES = {"access_decision", "unknown_person", "notification_failed"}


@dataclass(frozen=True)
class AnalysisPolicy:
    burst_window_s: float = 600.0  # repeated failed attempts: this many seconds...
    burst_min: int = 3  # ...and at least this many denied unknown faces
    hold_window_s: float = 900.0
    hold_min: int = 3
    night_start_hour: int = 23  # local time; night = [23:00, 05:00)
    night_end_hour: int = 5
    unusual_history_days: int = 30
    unusual_min_history: int = 10  # need this many earlier visits before calling a time "unusual"
    unusual_max_share: float = 0.05  # at most 5 % of earlier visits within an hour of this time
    member_denied_window_s: float = 1800.0
    live_window_s: float = 3600.0  # how far back the live listener looks after each new record


def attempt_counts(db: Database, since: float, until: float | None = None) -> dict:
    """Access attempts from recorded AccessEngine decisions (same rules as /api/access/stats).

    One attempt = one decision that does not resolve an earlier HOLD; a resolved HOLD counts once, under its
    final outcome. allowed: final ALLOW · suspicious: unknown face denied · denied: other DENY · hold: undecided.
    """
    counts = {"authorized": 0, "denied": 0, "suspicious": 0, "hold": 0}
    for r in attempts(db, since, until):
        if not superseded(r):
            counts[classify(r)] += 1
    return {"total": sum(counts.values()), **counts}


ATTEMPT_SQL = """SELECT a.id, a.created_at, a.outcome, a.kind, a.member_id, a.member_name, a.hold_state, a.guest_id, a.guest_name, a.evidence,
                        (SELECT c.outcome FROM access_decisions c WHERE c.parent_id = a.id ORDER BY c.id DESC LIMIT 1) AS final,
                        (SELECT c.kind FROM access_decisions c WHERE c.parent_id = a.id ORDER BY c.id DESC LIMIT 1) AS final_kind
                 FROM access_decisions a WHERE a.parent_id IS NULL AND a.created_at >= ?"""


def attempts(db: Database, since: float, until: float | None = None) -> list[dict]:
    """Root decisions (one per access attempt) with the outcome of their latest resolution, oldest first."""
    sql, params = ATTEMPT_SQL, [since]
    if until is not None:
        sql += " AND a.created_at <= ?"
        params.append(until)
    return db.query(sql + " ORDER BY a.created_at, a.id", tuple(params))


def superseded(r: dict) -> bool:
    """A HOLD closed by newer camera evidence for the same face (no resolution row). That newer decision is its own
    attempt, so counting the HOLD as well would count one person twice."""
    return r["outcome"] == "HOLD" and not r["final"] and r.get("hold_state") == "resolved"


def unknown_face(r: dict) -> bool:
    """An unrecognised face. A member who was deleted later also has member_id NULL, but keeps member_name.
    A registered guest is not unknown (guest_id / guest_name)."""
    return r["member_id"] is None and not r.get("member_name") and r.get("guest_id") is None and not r.get("guest_name")


def classify(r: dict) -> str:
    """authorized | denied | suspicious | hold, by the attempt's final outcome. An unknown visitor is "suspicious" until the
    homeowner lets them in (then "authorized"); a registered person's undecided HOLD is "hold"."""
    final = r["final"] or r["outcome"]
    if final == "ALLOW":
        return "authorized"
    if unknown_face(r):  # an unknown visitor who was not let in: waiting for approval, rejected, or expired
        return "suspicious"
    if final == "HOLD":
        return "hold"
    return "denied"


def _span(seconds: float) -> str:
    seconds = max(0, round(seconds))
    if seconds < 60:
        return f"{seconds} s"
    if seconds < 3600:
        return f"{round(seconds / 60)} min"
    return f"{seconds / 3600:.1f} h"


def _max_in_window(times: list[float], window: float) -> int:
    best, j = 0, 0
    for i, t in enumerate(times):
        while t - times[j] > window:
            j += 1
        best = max(best, i - j + 1)
    return best


def _clusters(rows: list[dict], window: float) -> list[list[dict]]:
    """Group time-ordered rows; a new group starts after a gap longer than `window`."""
    out: list[list[dict]] = []
    for r in rows:
        if out and r["created_at"] - out[-1][-1]["created_at"] <= window:
            out[-1].append(r)
        else:
            out.append([r])
    return out


def _usual_hours(hours: list[int]) -> tuple[int, int]:
    """Smallest circular range of hours (start, end exclusive) holding at least 80 % of the visits."""
    need = max(1, round(0.8 * len(hours)))
    hist = [0] * 24
    for h in hours:
        hist[h] += 1
    for length in range(1, 25):
        for start in range(24):
            if sum(hist[(start + k) % 24] for k in range(length)) >= need:
                return start, (start + length) % 24
    return 0, 0


class SecurityAnalyzer:
    def __init__(
        self,
        db: Database,
        events,
        access_policy: AccessPolicy,
        policy: AnalysisPolicy = AnalysisPolicy(),
        clock: Callable[[], float] = time.time,
        local_time: Callable[[float], datetime] = datetime.fromtimestamp,
    ):
        self.db = db
        self.events = events
        self.ap = access_policy
        self.p = policy
        self.clock = clock
        self.local_time = local_time

    # ------------------------------------------------------------------ public
    def analyze(self, since: float, until: float | None = None) -> dict:
        until = self.clock() if until is None else until
        findings = self.findings(since, until)
        top = findings[0] if findings else None
        level = top["severity"] if top else "none"
        counts = attempt_counts(self.db, since, until)
        pending = self.db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE hold_state = 'pending'")["n"]
        return {
            "since": since,
            "until": until,
            "generated_at": self.clock(),
            "advisory_only": True,
            "method": "Deterministic pattern analysis of recorded AccessEngine decisions and events. It flags; it never decides access.",
            "threat_level": level,
            "findings": findings,
            "summary": {**counts, "pending_holds": pending, "findings": len(findings),
                        "by_severity": {s: sum(1 for f in findings if f["severity"] == s) for s in ("high", "medium", "low")}},
        }

    def findings(self, since: float, until: float) -> list[dict]:
        rows = self.db.query("SELECT * FROM access_decisions WHERE created_at >= ? AND created_at <= ? ORDER BY id", (since, until))
        roots = [r for r in rows if r["parent_id"] is None]
        out: list[dict] = []
        burst_ids: set[int] = set()
        for f in self._repeated_denied(roots):
            burst_ids.update(f["decision_ids"])
            out.append(f)
        out += self._night_unknown([r for r in roots if r["id"] not in burst_ids])
        out += self._repeated_hold(roots)
        out += self._member_denied(roots)
        out += self._unusual_time(roots, since, until)
        out += self._expired_holds(rows)
        out += self._manual_overrides(roots)
        out += self._notification_problems(since, until)
        out += self._statistical(since, until)
        out.sort(key=lambda f: (-SEVERITY_RANK[f["severity"]], -f["last_at"]))
        return out

    def findings_for(self, decision_id: int | None, event_id: int | None, around: float) -> list[dict]:
        """Findings whose evidence includes this decision or event (used by the event detail view)."""
        hits = []
        for f in self.findings(around - 2 * 3600, around + 2 * 3600):
            if (decision_id is not None and decision_id in f["decision_ids"]) or (event_id is not None and event_id in f["event_ids"]):
                hits.append(f)
        return hits

    # ------------------------------------------------------------------ live alerts
    def on_event(self, event: dict) -> None:
        """Event listener: after a new decision or alert, record new medium/high findings as security_alert events."""
        if event["type"] not in TRIGGER_TYPES or self.events is None:
            return
        now = self.clock()
        known = self._alerted(now - 7 * 86400)
        for f in self.findings(now - self.p.live_window_s, now):
            sev = EVENT_SEVERITY.get(f["severity"])
            if sev is None or f["fingerprint"] in known["fp"]:
                continue
            if f["decision_ids"] and any(d in known["ids"].get(f["kind"], set()) for d in f["decision_ids"]):
                continue  # this pattern was already reported (it has grown since); the analysis view shows the update
            self.events.emit("security_alert", sev, f"{f['title']}: {f['points'][0]}" if f["points"] else f["title"],
                             member_id=f["member_id"], decision_id=f["decision_ids"][-1] if f["decision_ids"] else None, data=f)
            known["fp"].add(f["fingerprint"])

    def _alerted(self, since: float) -> dict:
        fp: set[str] = set()
        ids: dict[str, set[int]] = {}
        for r in self.db.query("SELECT data_json FROM events WHERE type = 'security_alert' AND created_at >= ?", (since,)):
            try:
                d = json.loads(r["data_json"] or "{}")
            except ValueError:
                continue
            fp.add(d.get("fingerprint", ""))
            ids.setdefault(d.get("kind", ""), set()).update(d.get("decision_ids") or [])
        return {"fp": fp, "ids": ids}

    # ------------------------------------------------------------------ detectors
    def _hm(self, ts: float) -> str:
        return self.local_time(ts).strftime("%H:%M")

    def _is_night(self, ts: float) -> bool:
        h = self.local_time(ts).hour
        return h >= self.p.night_start_hour or h < self.p.night_end_hour

    @staticmethod
    def _finding(kind: str, severity: str, title: str, explanation: str, recommendation: str, points: list[str],
                 rows: Iterable[dict], member_id: int | None = None, member_name: str | None = None,
                 event_ids: Iterable[int] = (), key: str | int | None = None) -> dict:
        rows = list(rows)
        times = [r["created_at"] for r in rows]
        dids = [r["id"] for r in rows if "outcome" in r]
        return {
            "fingerprint": f"{kind}:{key if key is not None else (dids[0] if dids else int(min(times)))}",
            "kind": kind, "severity": severity, "title": title, "explanation": explanation,
            "recommendation": recommendation, "points": points,
            "first_at": min(times), "last_at": max(times), "count": len(rows),
            "member_id": member_id, "member_name": member_name,
            "decision_ids": dids, "event_ids": list(event_ids),
        }

    def _repeated_denied(self, roots: list[dict]) -> list[dict]:
        unknown = [r for r in roots if r["outcome"] in ("DENY", "HOLD") and unknown_face(r) and r["kind"] == "AUTO"]
        out = []
        for group in _clusters(unknown, self.p.burst_window_s):
            times = [r["created_at"] for r in group]
            if _max_in_window(times, self.p.burst_window_s) < self.p.burst_min:
                continue
            n, span = len(group), _span(times[-1] - times[0])
            sims = [r["similarity"] for r in group if r["similarity"] is not None]
            best = f"{max(sims):.2f}" if sims else "n/a"
            cams = sorted({r["camera_id"] or "camera" for r in group})
            night = any(self._is_night(t) for t in times)
            out.append(self._finding(
                "repeated_denied", "high", "Repeated failed access attempts",
                f"{n} access attempts by unrecognised faces were not let in between {self._hm(times[0])} and {self._hm(times[-1])} ({span}). "
                f"The closest match to any registered member was {best}, below the {self.ap.uncertain_threshold:.2f} "
                f"threshold, so AccessEngine kept the door closed each time and asked for your approval." + (" Some attempts were at night." if night else ""),
                "Check the snapshots and the live camera. Do not open the door unless you know who it is. "
                "If it was a family member, register them on Access Management.",
                [f"{n} failed attempts in {span}", f"No registered member matched (best similarity {best})", f"Camera: {', '.join(cams)}"],
                group))
        return out

    def _night_unknown(self, roots: list[dict]) -> list[dict]:
        out = []
        for r in roots:
            if r["outcome"] in ("DENY", "HOLD") and unknown_face(r) and r["kind"] == "AUTO" and self._is_night(r["created_at"]):
                out.append(self._finding(
                    "night_unknown", "medium", "Unknown visitor at night",
                    f"An unrecognised face was at {r['camera_id'] or 'the camera'} at {self._hm(r['created_at'])}, between "
                    f"{self.p.night_start_hour:02d}:00 and {self.p.night_end_hour:02d}:00. AccessEngine kept the door closed.",
                    "Look at the snapshot. If you don't recognise the person, keep the door locked.",
                    [f"Unrecognised face at {self._hm(r['created_at'])}", "Outside normal hours", "Door kept closed"],
                    [r]))
        return out

    def _repeated_hold(self, roots: list[dict]) -> list[dict]:
        holds = [r for r in roots if r["outcome"] == "HOLD" and not unknown_face(r)]  # unknown visitors: burst rule above
        out = []
        for group in _clusters(holds, self.p.hold_window_s):
            times = [r["created_at"] for r in group]
            if _max_in_window(times, self.p.hold_window_s) < self.p.hold_min:
                continue
            sims = [r["similarity"] for r in group if r["similarity"] is not None]
            sim_txt = f"similarity {min(sims):.2f}–{max(sims):.2f}" if sims else "no similarity recorded"
            names = sorted({r["member_name"] for r in group if r["member_name"]})
            who = f" The closest registered member was {', '.join(names)}." if names else ""
            out.append(self._finding(
                "repeated_hold", "medium", "Repeated uncertain recognition",
                f"{len(group)} attempts were put ON HOLD in {_span(times[-1] - times[0])} ({sim_txt}).{who} "
                f"AccessEngine's reason for the latest: {group[-1]['reason']}.",
                "Review the snapshots. Repeated uncertain matches can mean poor lighting, a partly covered face or a photo "
                "held up to the camera. If it was a member, re-enroll them with a clearer photo.",
                [f"{len(group)} HOLD decisions in {_span(times[-1] - times[0])}", sim_txt.capitalize(),
                 f"Closest member: {', '.join(names)}" if names else "No consistent member match"],
                group))
        return out

    def _member_denied(self, roots: list[dict]) -> list[dict]:
        by_member: dict[int, list[dict]] = {}
        for r in roots:
            if r["outcome"] == "DENY" and r["member_id"] is not None and r["kind"] == "AUTO":
                by_member.setdefault(r["member_id"], []).append(r)
        out = []
        for mid, rows in by_member.items():
            for group in _clusters(rows, self.p.member_denied_window_s):
                name = group[-1]["member_name"] or f"member #{mid}"
                sev = "medium" if len(group) >= 2 else "low"
                out.append(self._finding(
                    "member_denied", sev, f"Registered member denied: {name}",
                    f"{name} was recognised but denied {len(group)} time(s). AccessEngine's reason: {group[-1]['reason']}.",
                    f"If {name} should be allowed now, check their status and schedule on Access Management.",
                    [f"{name} denied {len(group)}×", group[-1]["reason"]],
                    group, member_id=mid, member_name=name))
        return out

    def _unusual_time(self, roots: list[dict], since: float, until: float) -> list[dict]:
        allows = [r for r in roots if r["outcome"] == "ALLOW" and r["member_id"] is not None and r["kind"] == "AUTO"]
        if not allows:
            return []
        hist_since = since - self.p.unusual_history_days * 86400
        history: dict[int, list[float]] = {}
        for h in self.db.query(
            "SELECT member_id, created_at FROM access_decisions WHERE outcome = 'ALLOW' AND kind = 'AUTO' AND parent_id IS NULL "
            "AND member_id IS NOT NULL AND created_at >= ? AND created_at <= ? ORDER BY created_at",
            (hist_since, until),
        ):
            history.setdefault(h["member_id"], []).append(h["created_at"])
        out = []
        for r in allows:
            t = r["created_at"]
            prior = [x for x in history.get(r["member_id"], []) if t - self.p.unusual_history_days * 86400 <= x < t]
            if len(prior) < self.p.unusual_min_history:
                continue
            hour = self.local_time(t).hour
            hours = [self.local_time(x).hour for x in prior]
            near = sum(1 for h in hours if min((h - hour) % 24, (hour - h) % 24) <= 1)
            if near / len(prior) > self.p.unusual_max_share:
                continue
            a, b = _usual_hours(hours)
            name = r["member_name"] or f"member #{r['member_id']}"
            out.append(self._finding(
                "unusual_time", "medium", f"Unusual access time: {name}",
                f"{name} was allowed in at {self._hm(t)}. In the previous {self.p.unusual_history_days} days {name} came in "
                f"{len(prior)} times, {near} of them within an hour of this time; most visits were between {a:02d}:00 and {b:02d}:00. "
                "AccessEngine allowed it because the face matched; this finding does not change that.",
                f"Confirm with {name} that it was them.",
                [f"Access at {self._hm(t)}", f"Usual: {a:02d}:00–{b:02d}:00 ({len(prior)} visits)", f"Similarity {r['similarity']:.2f}" if r["similarity"] is not None else "Face matched"],
                [r], member_id=r["member_id"], member_name=name))
        return out

    def _expired_holds(self, rows: list[dict]) -> list[dict]:
        expired = [r for r in rows if r["kind"] == "TIMEOUT"]
        if not expired:
            return []
        return [self._finding(
            "hold_expired", "low", "HOLD requests not answered",
            f"{len(expired)} HOLD request(s) were not answered within {self.ap.hold_timeout_s:.0f} s, so AccessEngine denied them.",
            "Turn on WhatsApp / SMS alerts so you can answer HOLD requests in time.",
            [f"{len(expired)} HOLD(s) expired", "Denied automatically"], expired)]

    def _manual_overrides(self, roots: list[dict]) -> list[dict]:
        out = []
        for r in roots:
            if r["outcome"] == "ALLOW" and r["kind"] == "MANUAL":
                out.append(self._finding(
                    "manual_override", "low", "Door unlocked by manual override",
                    f"The door was unlocked by manual override at {self._hm(r['created_at'])} ({r['reason']}). "
                    "AccessEngine recorded it as a MANUAL ALLOW.",
                    "Make sure this was you. If not, change the admin token.",
                    [f"Manual unlock at {self._hm(r['created_at'])}", r["reason"]], [r]))
        return out

    def _statistical(self, since: float, until: float) -> list[dict]:
        """Hours with far more unknown faces, HOLDs, denied members or overrides than this home's own last 21 days.

        Statistical (z-score) baseline chosen in the Stage 7 evaluation (docs/ml-evaluation.md). Low severity: shown
        in Security Events, never sent as an alert. Needs 14 days of history with at least 20 attempts.
        """
        from .anomaly import RateBaseline, window_features

        hist_from = since - 21 * 86400
        rows = self.db.query("SELECT id, created_at, outcome, kind, member_id FROM access_decisions "
                             "WHERE parent_id IS NULL AND created_at >= ? AND created_at <= ? ORDER BY id", (hist_from, until))
        past = [r for r in rows if r["created_at"] < since]
        if len(past) < 20 or since - past[0]["created_at"] < 14 * 86400:
            return []
        hour = lambda t: self.local_time(t).hour  # noqa: E731
        start = past[0]["created_at"] - past[0]["created_at"] % 3600
        base = RateBaseline().fit(window_features(past, start, since - since % 3600, 3600.0, hour))
        now_rows = [r for r in rows if r["created_at"] >= since]
        out = []
        for w in window_features(now_rows, since - since % 3600, until, 3600.0, hour):
            why = base.explain(w)
            if not why:
                continue
            inside = [r for r in now_rows if w["start"] <= r["created_at"] < w["start"] + 3600]
            out.append(self._finding(
                "unusual_rate", "low", "Unusual activity for this home (statistical)",
                f"Between {self._hm(w['start'])} and {self._hm(w['start'] + 3600)} there was far more than this home's usual "
                f"hourly level over the previous 21 days: {'; '.join(why)}. This is a statistical comparison, not a rule match.",
                "Look at the attempts in this hour. Unusual is not the same as dangerous: a party or a delivery day also looks like this.",
                why, inside, key=int(w["start"])))
        return out

    def _notification_problems(self, since: float, until: float) -> list[dict]:
        out = []
        evs = self.db.query(
            "SELECT id, created_at, type, message FROM events WHERE type IN ('notification_failed','notification_not_configured') "
            "AND created_at >= ? AND created_at <= ? ORDER BY id", (since, until))
        failed = [e for e in evs if e["type"] == "notification_failed"]
        missing = [e for e in evs if e["type"] == "notification_not_configured"]
        if failed:
            out.append(self._finding(
                "notification_failed", "medium", "Alerts could not be delivered",
                f"{len(failed)} alert(s) to the homeowner failed on every channel. Latest: {failed[-1]['message']}.",
                "Check the notification settings and your phone number.",
                [f"{len(failed)} failed alert(s)", failed[-1]["message"]], failed, event_ids=[e["id"] for e in failed],
                key=failed[0]["id"]))
        if missing:
            out.append(self._finding(
                "notification_not_configured", "low", "WhatsApp / SMS alerts are not set up",
                f"{len(missing)} alert(s) were not sent because WhatsApp / SMS is not configured.",
                "Connect the notification service in Settings so alerts reach your phone.",
                [f"{len(missing)} alert(s) not sent"], missing, event_ids=[e["id"] for e in missing], key=missing[0]["id"]))
        return out
