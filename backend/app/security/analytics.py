"""Analytics (Page 5): read-only aggregates over recorded AccessEngine decisions and events.

Counting rules are the same as /api/security/summary (`analysis.attempt_counts`): one attempt = one decision
that does not resolve an earlier HOLD, classified by its final outcome. Every series below is built from the
same attempt rows, so trend buckets, hours of the day and member rows each add up to the totals.

Nothing here writes to the database, imports AccessEngine or the door, or can change access.
"""

from __future__ import annotations

import bisect
import csv
import io
from datetime import datetime, timedelta
from typing import Callable, Optional

from ..db import Database
from .analysis import attempt_counts, attempts, classify, superseded, unknown_face
from .feed import _safe_cell

RANGES = {"24h": 86400, "7d": 7 * 86400, "30d": 30 * 86400, "90d": 90 * 86400}  # plus "today" (local midnight), "all", "custom"
KEYS = ("authorized", "denied", "suspicious", "hold")
PEAK_MIN_ATTEMPTS = 20  # below this many attempts no "busiest hour / day" conclusion is drawn
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")


def _unit(span: float) -> str:
    """Trend bucket size for a window length: hourly up to 2 days, daily up to 62 days, weekly up to a year, else monthly."""
    return "hour" if span <= 2 * 86400 else "day" if span <= 62 * 86400 else "week" if span <= 370 * 86400 else "month"


def rates(t: dict) -> dict:
    """Shares of the access attempts in `t` (same denominator for all: every counted attempt, HOLDs included)."""
    n = t["total"]
    pct = lambda k: round(100.0 * k / n, 1) if n else None  # noqa: E731
    return {"success_pct": pct(t["authorized"]), "denial_pct": pct(t["denied"] + t["suspicious"]), "hold_pct": pct(t["hold"]),
            "denominator": n,
            "definition": "allowed / all access attempts in the period; an attempt is one AccessEngine decision that does not "
                          "resolve an earlier HOLD (a resolved HOLD counts once, under its final outcome). Camera, door and "
                          "system events are not attempts."}


def _zero() -> dict:
    return {"total": 0, **{k: 0 for k in KEYS}}


def _buckets(since: float, until: float, unit: str, local: Callable[[float], datetime]) -> list[float]:
    """Bucket start times (local hour / day / Monday / 1st of month) covering [since, until].

    Hours step in real time (3600 s), so a daylight-saving change gives 23 or 25 distinct hourly buckets, never a
    repeated or zero-width one. Days, weeks and months follow the local calendar (a 23 h or 25 h day is one day)."""
    d = local(since)
    if unit == "hour":
        start = since - (d.minute * 60 + d.second + d.microsecond / 1e6)
        out = []
        t = start
        while t <= until:
            out.append(t)
            t += 3600.0
        return out or [since]
    if unit == "month":
        d = d.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        out = []
        while d.timestamp() <= until:
            out.append(d.timestamp())
            d = d.replace(year=d.year + (d.month == 12), month=d.month % 12 + 1)
        return out or [since]
    else:
        d = d.replace(hour=0, minute=0, second=0, microsecond=0)
        if unit == "week":
            d -= timedelta(days=d.weekday())
        step = timedelta(days=7 if unit == "week" else 1)
    out = []
    while d.timestamp() <= until:
        out.append(d.timestamp())
        d += step
    return out or [since]


VISIT_GAP_S = 300  # unknown-face attempts less than 5 minutes apart are one visit (the same person trying again)


def unknown_visits(times: list[float], gap: float = VISIT_GAP_S) -> int:
    """Number of visits in a sorted list of unknown-face attempt times."""
    visits, last = 0, None
    for t in times:
        if last is None or t - last > gap:
            visits += 1
        last = t
    return visits


def report(db: Database, rng: str, now: float, local: Callable[[float], datetime] = datetime.fromtimestamp,
           window: tuple[float, float] | None = None, member: str | None = None, outcome: str | None = None, q: str | None = None,
           active_sessions: tuple[str, ...] = ()) -> dict:
    """rng: 24h | 7d | 30d | all | custom (then window = (since, until), checked by the caller).

    Filters (all optional, applied to the attempts; alerts and monitoring figures stay period-wide):
    member: a member id, "g<guest id>", "guests" (all guests), "unknown" (unknown faces) or "manual" (manual overrides);
    outcome: allowed | denied | suspicious | hold (the final outcome categories); q: text in the reason or name.
    """
    # rows with a damaged (non-numeric) time are never counted: SQLite sorts text above every number
    first = db.one("SELECT MIN(created_at) AS t FROM access_decisions WHERE typeof(created_at) IN ('real', 'integer')")["t"]
    if rng == "custom":
        since = count_since = window[0]
        now = max(window[0], min(window[1], now))  # never past "now", never before the start
        unit = _unit(now - since)
    elif rng == "all":
        since = first if first is not None else now
        unit = "day" if now - since <= 62 * 86400 else _unit(now - since)
        count_since = 0.0
    elif rng == "today":
        since = count_since = local(now).replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
        unit = "hour"
    else:
        since = count_since = now - RANGES[rng]
        unit = "hour" if rng == "24h" else _unit(RANGES[rng])

    rows = attempts(db, count_since, now)
    reasons = {r["id"]: r for r in db.query(
        "SELECT id, reason, hold_state FROM access_decisions WHERE parent_id IS NULL AND created_at >= ? AND created_at <= ?", (count_since, now))}
    cat_key = {"allowed": "authorized", "denied": "denied", "suspicious": "suspicious", "hold": "hold"}
    needle = (q or "").strip().lower()
    filtered = bool(member or outcome or q)

    def keep(r: dict, reasons: dict = reasons) -> bool:
        if superseded(r):
            return False
        if member == "unknown" and not unknown_face(r):
            return False
        if member == "guests" and r.get("guest_id") is None and not r.get("guest_name"):
            return False
        if member == "manual" and (r["kind"] != "MANUAL" or r.get("guest_id") is not None or r.get("guest_name")):
            return False  # homeowner's manual overrides only (a guest let in on approval is a guest entry)
        if member and member.startswith("g") and member[1:].isdigit():
            if str(r.get("guest_id")) != member[1:]:
                return False
        elif member and member not in ("unknown", "manual", "guests") and str(r["member_id"]) != member:
            return False
        if outcome and classify(r) != cat_key[outcome]:
            return False
        if needle and needle not in f"{r['member_name'] or ''} {r.get('guest_name') or ''} {reasons.get(r['id'], {}).get('reason', '')}".lower():
            return False
        return True

    if filtered:
        rows = [r for r in rows if keep(r)]

    starts = _buckets(since, now, unit, local)
    trend = [{"start": s, "end": (starts[i + 1] if i + 1 < len(starts) else now), **_zero(), "alerts": 0, "alerts_high": 0}
             for i, s in enumerate(starts)]
    for b in trend:
        b["guests"] = b["manual"] = 0
    by_hour = [{"hour": h, **_zero()} for h in range(24)]
    by_weekday = [{"weekday": i, "name": WEEKDAYS[i], **_zero()} for i in range(7)]
    manual = 0
    totals = _zero()
    holds = {"raised": 0, "approved": 0, "denied": 0, "expired": 0, "superseded": 0, "pending": 0}
    people: dict[str, dict] = {}
    names = {m["id"]: m["name"] for m in db.query("SELECT id, name FROM members")}
    gnames = {g["id"]: g["name"] for g in db.query("SELECT id, name FROM guests")}

    for r in rows:
        if superseded(r):  # replaced by newer evidence for the same face, which is counted as its own attempt
            holds["raised"] += 1
            holds["superseded"] += 1
            continue
        cat = classify(r)
        i = max(0, bisect.bisect_right(starts, r["created_at"]) - 1)
        lt = local(r["created_at"])
        for target in (totals, trend[i], by_hour[lt.hour], by_weekday[lt.weekday()]):
            target["total"] += 1
            target[cat] += 1
        if r.get("guest_id") is not None or r.get("guest_name"):
            trend[i]["guests"] += 1
        elif r["kind"] == "MANUAL":
            trend[i]["manual"] += 1
            manual += 1
        extra = reasons.get(r["id"], {})
        if r["outcome"] == "HOLD":
            holds["raised"] += 1
            if r["final"] == "ALLOW":
                holds["approved"] += 1
            elif r["final_kind"] == "TIMEOUT":
                holds["expired"] += 1
            elif r["final"] == "DENY":
                holds["denied"] += 1
            elif extra.get("hold_state") == "pending":
                holds["pending"] += 1
            else:
                holds["superseded"] += 1  # a newer camera decision for the same face replaced it
        # who the attempt was by
        uncertain = r["outcome"] == "HOLD" and str(extra.get("reason", "")).startswith("recognition uncertain")
        if r.get("guest_id") is not None or r.get("guest_name"):
            gid = r.get("guest_id")
            key, kind, mid = (f"g{gid}" if gid is not None else f"removed-guest:{r['guest_name']}"), "guest", None
            name = f"{gnames.get(gid) or r.get('guest_name') or f'Guest #{gid}'} (guest)"
        elif r["kind"] == "MANUAL":
            key, kind, mid, name = "manual", "manual", None, "Manual override"
        elif unknown_face(r):
            key, kind, mid, name = "unknown", "unknown", None, "Unknown visitors"
        elif r["member_id"] is None:  # member deleted later: keep their own row
            mid = None
            key, kind, name = f"removed:{r['member_name']}", "member", f"{r['member_name']} (removed)"
        elif uncertain:
            key, kind, mid, name = "uncertain", "uncertain", None, "Unconfirmed (uncertain match)"
        else:
            mid = r["member_id"]
            key, kind = f"m{mid}", "member"
            name = names.get(mid) or (f"{r['member_name']} (removed)" if r["member_name"] else f"Member #{mid} (removed)")
        p = people.setdefault(key, {"key": key, "kind": kind, "member_id": mid, "guest_id": r.get("guest_id") if kind == "guest" else None,
                                    "name": name, **_zero(), "last_at": None})
        p["total"] += 1
        p[cat] += 1
        p["last_at"] = r["created_at"]

    alerts = db.query("SELECT created_at, severity FROM events WHERE type = 'security_alert' AND created_at >= ? AND created_at <= ?",
                      (count_since, now))
    for a in alerts:
        i = max(0, bisect.bisect_right(starts, a["created_at"]) - 1)
        trend[i]["alerts"] += 1
        if a["severity"] == "critical":
            trend[i]["alerts_high"] += 1

    order = {"member": 0, "guest": 1, "uncertain": 2, "unknown": 3, "manual": 4}
    members = sorted(people.values(), key=lambda p: (order[p["kind"]], -p["total"], p["name"]))
    previous = None
    if rng != "all":
        length = RANGES[rng] if rng in RANGES else now - since
        if filtered:  # the same filters, so a filtered total is compared with a filtered total
            prev = _zero()
            prows = attempts(db, count_since - length, count_since - 1e-6)
            preasons = {r["id"]: r for r in db.query("SELECT id, reason, hold_state FROM access_decisions WHERE parent_id IS NULL "
                                                     "AND created_at >= ? AND created_at <= ?", (count_since - length, count_since - 1e-6))}
            for r in prows:
                if not superseded(r) and keep(r, preasons):
                    c = classify(r)
                    prev["total"] += 1
                    prev[c] += 1
            previous = prev
        else:
            previous = attempt_counts(db, count_since - length, count_since - 1e-6)
    pending_now = db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE hold_state = 'pending'")["n"]
    return {
        "range": rng, "since": since, "until": now, "bucket": unit, "first_record_at": first,
        "totals": totals, "rates": rates(totals), "previous": previous, "trend": trend, "by_hour": by_hour, "by_weekday": by_weekday,
        "peak": _peak(totals, by_hour, by_weekday, unit), "manual_overrides": manual, "hold_outcomes": holds,
        "members": members, "pending_holds_now": pending_now,
        "alerts": {"total": len(alerts), "high": sum(1 for a in alerts if a["severity"] == "critical"),
                   "medium": sum(1 for a in alerts if a["severity"] == "warning")},
        "filters": {"member": member, "outcome": outcome, "q": q or None},
        "unknown_visitors": _unknown_summary(rows, trend, starts),
        "guests": _guest_summary(db, rows, count_since, now),
        "repeated_failures": db.one("SELECT COUNT(*) AS n FROM events WHERE type = 'security_alert' AND created_at >= ? AND created_at <= ? "
                                    "AND json_extract(data_json, '$.kind') = 'repeated_denied'", (count_since, now))["n"],
        "notifications": _notification_summary(db, count_since, now),
        **monitoring_stats(db, count_since, now, active_sessions),
    }


def _peak(totals: dict, by_hour: list[dict], by_weekday: list[dict], unit: str) -> dict:
    """Busiest hour of the day and day of the week, only with enough attempts to say so (PEAK_MIN_ATTEMPTS)."""
    n = totals["total"]
    if n < PEAK_MIN_ATTEMPTS:
        return {"sufficient": False, "attempts": n, "min_attempts": PEAK_MIN_ATTEMPTS, "hour": None, "weekday": None}
    h = max(by_hour, key=lambda x: (x["total"], -x["hour"]))
    w = max(by_weekday, key=lambda x: (x["total"], -x["weekday"]))
    # a weekday is only meaningful when the window covers several of them
    return {"sufficient": True, "attempts": n, "min_attempts": PEAK_MIN_ATTEMPTS,
            "hour": {"hour": h["hour"], "total": h["total"], "share_pct": round(100.0 * h["total"] / n, 1)},
            "weekday": None if unit == "hour" else {"weekday": w["weekday"], "name": w["name"], "total": w["total"],
                                                     "share_pct": round(100.0 * w["total"] / n, 1)}}


def _notification_summary(db: Database, since: float, until: float) -> dict:
    """Homeowner messages in the window by recorded status (never 'delivered' without a provider report)."""
    rows = {(r["channel"], r["status"]): r["n"] for r in db.query(
        "SELECT channel, status, COUNT(*) AS n FROM notifications WHERE created_at >= ? AND created_at <= ? GROUP BY channel, status", (since, until))}
    get = lambda st: sum(n for (_, s), n in rows.items() if s == st)  # noqa: E731
    return {"submitted": get("submitted") + get("accepted") + get("sent"), "delivered": get("delivered"), "failed": get("failed"),
            "not_configured": get("not_configured"), "retrying": get("retrying"),
            "by_channel": {ch: {st: n for (c, st), n in rows.items() if c == ch} for ch in sorted({c for c, _ in rows})}}


def _unknown_summary(rows: list[dict], trend: list[dict], starts: list[float]) -> dict:
    """Unknown faces: attempts (one per AccessEngine decision) and visits (attempts < 5 min apart grouped)."""
    times = sorted(r["created_at"] for r in rows if not superseded(r) and unknown_face(r))
    per = [0] * len(trend)
    groups: list[list[float]] = []
    for t in times:
        if groups and t - groups[-1][-1] <= VISIT_GAP_S:
            groups[-1].append(t)
        else:
            groups.append([t])
    for g in groups:  # a visit belongs to the bucket where it started
        per[max(0, bisect.bisect_right(starts, g[0]) - 1)] += 1
    return {"attempts": len(times), "visits": len(groups), "visit_gap_s": VISIT_GAP_S,
            "largest_visit_attempts": max((len(g) for g in groups), default=0),
            "by_bucket": [{"start": trend[i]["start"], "visits": n} for i, n in enumerate(per)]}


def _guest_summary(db: Database, rows: list[dict], since: float, until: float) -> dict:
    """First-time visitors vs returning registered guests, from visitor requests and the guest decisions in the window.

    first_time_visitors: phone numbers that started a first-visit request (each counted once).
    returning_guests:    registered guests who had an AccessEngine decision in the window after the visit they were approved on
                         (entries by face or one-time code; the homeowner's admit-on-approval entry is the first visit).
    attempts / allowed / denied / hold: guest decisions (same counting as the other figures); by_face / by_code: ALLOWs by evidence.
    """
    req = db.one("SELECT COUNT(DISTINCT phone) AS first_time, COALESCE(SUM(state IN ('approved','admitted')), 0) AS approved, "
                 "COALESCE(SUM(state = 'rejected'), 0) AS rejected, COALESCE(SUM(state = 'verified'), 0) AS awaiting "
                 "FROM visitor_requests WHERE kind = 'register' AND created_at >= ? AND created_at <= ?", (since, until))
    g = [r for r in rows if not superseded(r) and (r.get("guest_id") is not None or r.get("guest_name"))]
    counts = {"authorized": 0, "denied": 0, "suspicious": 0, "hold": 0}
    for r in g:
        counts[classify(r)] += 1
    returning = {r["guest_id"] for r in g if r.get("evidence") in ("face", "otp") and r.get("guest_id") is not None}
    return {"first_time_visitors": req["first_time"] or 0, "approved": req["approved"], "rejected": req["rejected"],
            "awaiting_approval": req["awaiting"], "returning_guests": len(returning), "attempts": len(g),
            "allowed": counts["authorized"], "denied": counts["denied"], "hold": counts["hold"],
            "by_face": sum(1 for r in g if classify(r) == "authorized" and r.get("evidence") == "face"),
            "by_code": sum(1 for r in g if classify(r) == "authorized" and r.get("evidence") == "otp")}


def camera_uptime(db: Database, since: float, until: float, active_sessions: tuple[str, ...] = ()) -> dict:
    """Time with at least one camera session connected, from camera_connected / camera_disconnected events.

    A session still open now counts until `until`. A session that was never closed and is not open now (the backend
    stopped while it ran) has no known end: it is not counted, and reported as `unclosed`."""
    rows = db.query("SELECT type, created_at, json_extract(data_json, '$.session') AS s FROM events "
                    "WHERE type IN ('camera_connected', 'camera_disconnected') AND created_at <= ? ORDER BY id", (until,))
    start: dict[str, float] = {}
    spans: list[tuple[float, float]] = []
    for r in rows:
        if r["type"] == "camera_connected":
            start[r["s"]] = r["created_at"]
        elif r["s"] in start:
            spans.append((start.pop(r["s"]), r["created_at"]))
    unclosed = 0
    for sid, t in start.items():
        if sid in active_sessions:
            spans.append((t, until))
        else:
            unclosed += 1
    first = min((a for a, _ in spans), default=None)
    lo = max(since, first) if first is not None else since
    online = 0.0
    cur_a = cur_b = None
    for a, b in sorted((max(a, lo), min(b, until)) for a, b in spans if b > lo and a < until):
        if cur_b is None or a > cur_b:
            if cur_b is not None:
                online += cur_b - cur_a
            cur_a, cur_b = a, b
        else:
            cur_b = max(cur_b, b)
    if cur_b is not None:
        online += cur_b - cur_a
    covered = max(0.0, until - lo) if first is not None else 0.0
    return {"online_s": round(online), "offline_s": round(max(0.0, covered - online)), "measured_from": lo if first is not None else None,
            "unclosed_sessions": unclosed}


def monitoring_stats(db: Database, since: float, until: float, active_sessions: tuple[str, ...] = ()) -> dict:
    """Tampering, camera and recognition figures for the same window, from recorded events and decisions."""
    w = (since, until)
    mon = {r["k"]: r["n"] for r in db.query(
        "SELECT json_extract(data_json, '$.kind') AS k, COUNT(*) AS n FROM events WHERE type = 'security_alert' "
        "AND json_extract(data_json, '$.source') = 'security-monitor' AND created_at >= ? AND created_at <= ? GROUP BY k", w)}
    liveness = db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE parent_id IS NULL AND reason LIKE '%liveness not confirmed%' "
                      "AND created_at >= ? AND created_at <= ?", w)["n"]
    tokens = db.one("SELECT COUNT(*) AS n FROM events WHERE type = 'system' AND message LIKE 'Too many wrong admin tokens%' "
                    "AND created_at >= ? AND created_at <= ?", w)["n"]
    cam = db.one("SELECT SUM(type = 'camera_connected') AS sessions, SUM(type = 'camera_disconnected') AS disconnects, "
                 "COALESCE(SUM(CASE WHEN type = 'camera_disconnected' THEN json_extract(data_json, '$.frames') END), 0) AS frames "
                 "FROM events WHERE type IN ('camera_connected', 'camera_disconnected') AND created_at >= ? AND created_at <= ?", w)
    rec = db.one("SELECT SUM(kind = 'AUTO' AND outcome = 'ALLOW' AND IFNULL(evidence, 'face') = 'face') AS recognized, "
                 "SUM(kind = 'AUTO' AND outcome = 'HOLD' AND reason LIKE 'recognition uncertain%') AS uncertain, "
                 "SUM(kind = 'AUTO' AND outcome = 'DENY' AND member_id IS NULL AND member_name IS NULL AND guest_id IS NULL AND guest_name IS NULL) AS unknown, "
                 "AVG(CASE WHEN kind = 'AUTO' AND outcome = 'ALLOW' AND IFNULL(evidence, 'face') = 'face' THEN similarity END) AS avg_match, "
                 "MIN(CASE WHEN kind = 'AUTO' AND outcome = 'ALLOW' AND IFNULL(evidence, 'face') = 'face' THEN similarity END) AS min_match "
                 "FROM access_decisions WHERE parent_id IS NULL AND created_at >= ? AND created_at <= ?", w)
    faces = (rec["recognized"] or 0) + (rec["uncertain"] or 0) + (rec["unknown"] or 0)
    camera_tamper = sum(v for k, v in mon.items() if str(k).startswith("tamper_"))
    return {
        "tamper": {"total": camera_tamper + mon.get("untrusted_context", 0) + liveness + tokens, "camera": camera_tamper,
                   "by_kind": {k: v for k, v in mon.items() if k}, "liveness_failed": liveness, "wrong_admin_tokens": tokens},
        "camera": {"sessions": cam["sessions"] or 0, "disconnects": cam["disconnects"] or 0, "frames": int(cam["frames"] or 0),
                   **camera_uptime(db, since, until, active_sessions)},
        "recognition": {"decided_faces": faces, "recognized": rec["recognized"] or 0, "uncertain": rec["uncertain"] or 0, "unknown": rec["unknown"] or 0,
                        "recognized_share": round((rec["recognized"] or 0) / faces, 3) if faces else None,
                        "avg_match_similarity": round(rec["avg_match"], 3) if rec["avg_match"] is not None else None,
                        "min_match_similarity": round(rec["min_match"], 3) if rec["min_match"] is not None else None},
    }


def report_csv(rep: dict, local: Callable[[float], datetime] = datetime.fromtimestamp) -> str:
    buf = io.StringIO()
    w = csv.writer(buf)
    iso = lambda t: local(t).isoformat(timespec="minutes") if t is not None else ""  # noqa: E731
    w.writerow(["section", "label", "start", "end", "total", "allowed", "denied", "suspicious", "hold", "security_alerts"])
    t = rep["totals"]
    w.writerow(["summary", f"range {rep['range']}", iso(rep["since"]), iso(rep["until"]), t["total"], t["authorized"], t["denied"],
                t["suspicious"], t["hold"], rep["alerts"]["total"]])
    if rep["previous"] is not None:
        p = rep["previous"]
        w.writerow(["previous_period", "same length before", "", "", p["total"], p["authorized"], p["denied"], p["suspicious"], p["hold"], ""])
    for b in rep["trend"]:
        w.writerow(["trend", rep["bucket"], iso(b["start"]), iso(b["end"]), b["total"], b["authorized"], b["denied"], b["suspicious"], b["hold"], b["alerts"]])
    for h in rep["by_hour"]:
        w.writerow(["time_of_day", f"{h['hour']:02d}:00", "", "", h["total"], h["authorized"], h["denied"], h["suspicious"], h["hold"], ""])
    for m in rep["members"]:
        w.writerow([_safe_cell(x) for x in ("member", m["name"], "", iso(m["last_at"]), m["total"], m["authorized"], m["denied"], m["suspicious"], m["hold"], "")])
    ho = rep["hold_outcomes"]
    for k in ("raised", "approved", "denied", "expired", "superseded", "pending"):
        w.writerow(["hold_outcomes", k, "", "", ho[k], "", "", "", "", ""])
    for d in rep.get("by_weekday", []):
        w.writerow(["day_of_week", d["name"], "", "", d["total"], d["authorized"], d["denied"], d["suspicious"], d["hold"], ""])
    rt = rep.get("rates") or {}
    one = lambda k, v: w.writerow(["figure", k, "", "", "" if v is None else v, "", "", "", "", ""])  # noqa: E731
    one("success_rate_pct", rt.get("success_pct"))
    one("denial_rate_pct", rt.get("denial_pct"))
    one("hold_rate_pct", rt.get("hold_pct"))
    one("manual_overrides", rep.get("manual_overrides"))
    one("unknown_face_attempts", rep["unknown_visitors"]["attempts"])
    one("unknown_face_visits", rep["unknown_visitors"]["visits"])
    one("repeated_failed_attempt_alerts", rep.get("repeated_failures"))
    one("security_alerts_high", rep["alerts"]["high"])
    one("security_alerts_medium", rep["alerts"]["medium"])
    g = rep["guests"]
    for k in ("first_time_visitors", "returning_guests", "attempts", "allowed", "denied", "hold"):
        one(f"guest_{k}", g[k])
    n = rep.get("notifications") or {}
    for k in ("submitted", "delivered", "failed", "not_configured", "retrying"):
        one(f"notifications_{k}", n.get(k))
    c = rep["camera"]
    for k in ("sessions", "disconnects", "online_s", "offline_s", "unclosed_sessions"):
        one(f"camera_{k}", c.get(k))
    f = rep.get("filters") or {}
    one("filters", _safe_cell(" ".join(f"{k}={v}" for k, v in f.items() if v)) or "none")
    return buf.getvalue()
