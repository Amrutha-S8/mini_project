"""Security Events feed: read-only queries over the recorded `events` and `access_decisions` tables.

Categories (tabs on the Security Events page):
  all            every security-relevant event (per-frame camera chatter is left out)
  access         every AccessEngine decision: ALLOW, DENY, HOLD, HOLD resolutions and expiries
  suspicious     security alerts, unknown persons, uncertain recognition, unknown faces denied
  alerts         warning/critical events the homeowner should look at (also feeds the header bell)
  notifications  SMS / email delivery history
  guests         visitor requests, approvals, guest face registration, returning guests, revocation, expiry
"""

from __future__ import annotations

import csv
import io
from datetime import datetime
from typing import Optional

from ..db import Database
from ..events import event_row

CATEGORIES = ("all", "access", "suspicious", "alerts", "notifications", "guests")
RANGES = {"24h": 86400, "7d": 7 * 86400, "30d": 30 * 86400, "90d": 90 * 86400}  # "today" = since local midnight (main.py)
NOISE = ("face_detected", "member_recognized")  # one per camera track; the decision row says the same thing
NOTIFICATION_TYPES = ("notification_sent", "notification_failed", "notification_not_configured", "notification_accepted", "notification_unconfirmed", "notification_fallback")
UNKNOWN_DENY = ("(type = 'access_decision' AND member_id IS NULL AND json_extract(data_json, '$.guest_id') IS NULL "
                "AND json_extract(data_json, '$.outcome') IN ('DENY','HOLD') AND json_extract(data_json, '$.kind') = 'AUTO' "
                "AND json_extract(data_json, '$.member_name') IS NULL AND json_extract(data_json, '$.guest_name') IS NULL)")
GUEST_SQL = "(type IN ('visitor','guest') OR (type = 'access_decision' AND json_extract(data_json, '$.guest_id') IS NOT NULL))"

CATEGORY_SQL = {
    "all": f"type NOT IN ({','.join(repr(t) for t in NOISE)})",
    "access": "type = 'access_decision'",
    "suspicious": f"(type IN ('security_alert','unknown_person','recognition_uncertain') OR {UNKNOWN_DENY})",
    "alerts": "(severity IN ('warning','critical') AND type NOT IN ('notification_not_configured','notification_sent','notification_accepted','camera_disconnected'))",
    "notifications": f"type IN ({','.join(repr(t) for t in NOTIFICATION_TYPES)})",
    # visitor requests, approvals, face registration, returning guests, guest decisions, revocation, expiry
    "guests": GUEST_SQL,
}


# Event type filter (inside any tab). Decisions are read from the AccessEngine record carried by the event.
_DEC = "type = 'access_decision' AND json_extract(data_json, '$.outcome') = "
KIND_SQL = {
    "granted": f"({_DEC}'ALLOW')",
    "denied": f"({_DEC}'DENY' AND NOT {UNKNOWN_DENY})",
    "unknown": f"(type = 'unknown_person' OR {UNKNOWN_DENY})",
    "hold": f"({_DEC}'HOLD' AND NOT {UNKNOWN_DENY})",
    "guest": GUEST_SQL,
    "manual": f"({_DEC}'ALLOW' AND json_extract(data_json, '$.kind') = 'MANUAL' AND json_extract(data_json, '$.guest_id') IS NULL "
              "AND json_extract(data_json, '$.parent_id') IS NULL)",
    "door": "type = 'door_state'",
    "camera": "(type IN ('camera_connected','camera_disconnected') OR (type = 'security_alert' AND json_extract(data_json, '$.source') = 'security-monitor'))",
    "system": "type = 'system'",
    "notify_failed": "type IN ('notification_failed','notification_not_configured','notification_unconfirmed')",
}
SEVERITIES = ("info", "warning", "critical")

SEARCH_MAX = 100
SEARCH_FIELDS = ("message", "type", "IFNULL(camera_id, '')", "IFNULL(json_extract(data_json, '$.member_name'), '')",
                 "IFNULL(json_extract(data_json, '$.guest_name'), '')",
                 "IFNULL(json_extract(data_json, '$.reason'), '')", "IFNULL(json_extract(data_json, '$.outcome'), '')")


def _like(text: str) -> str:
    return "%" + text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"


def _where(category: str, since: Optional[float], member: Optional[str], after_id: Optional[int] = None,
           until: Optional[float] = None, q: Optional[str] = None, kind: Optional[str] = None,
           severity: Optional[str] = None) -> tuple[str, list]:
    if category not in CATEGORY_SQL:
        raise ValueError(f"category must be one of {', '.join(CATEGORIES)}")
    sql, params = [CATEGORY_SQL[category]], []
    if kind:
        if kind not in KIND_SQL:
            raise ValueError(f"kind must be one of {', '.join(KIND_SQL)}")
        sql.append(KIND_SQL[kind])
    if severity:
        if severity not in SEVERITIES:
            raise ValueError(f"severity must be one of {', '.join(SEVERITIES)}")
        sql.append("severity = ?")
        params.append(severity)
    if since is not None:
        sql.append("created_at >= ?")
        params.append(since)
    if until is not None:
        sql.append("created_at <= ?")
        params.append(until)
    q = (q or "").strip()[:SEARCH_MAX]
    if q:
        # free text over the recorded message, type, camera, member name, decision reason and outcome; "#123" = event id.
        # Parameterised LIKE with escaped wildcards: the text is data, never SQL.
        for word in q.split()[:6]:
            if word.startswith("#") and word[1:].isdigit():
                sql.append("(id = ? OR decision_id = ?)")
                params += [int(word[1:]), int(word[1:])]
                continue
            sql.append("(" + " OR ".join(f"{f} LIKE ? ESCAPE '\\'" for f in SEARCH_FIELDS) + ")")
            params += [_like(word)] * len(SEARCH_FIELDS)
    if after_id is not None:
        sql.append("id > ?")
        params.append(after_id)
    if member:
        if member == "unknown":
            sql.append(f"(type IN ('unknown_person','recognition_uncertain') OR {UNKNOWN_DENY})")
        elif member.isdigit():
            sql.append("member_id = ?")
            params.append(int(member))
        else:
            raise ValueError("member must be a member id or 'unknown'")
    return " AND ".join(sql), params


def _enrich(db: Database, items: list[dict]) -> list[dict]:
    """Add each decision's current HOLD state and, for notifications, what the alert was about."""
    dids = [e["decision_id"] for e in items if e["decision_id"]]
    if dids:
        rows = db.query(f"SELECT id, hold_state FROM access_decisions WHERE id IN ({','.join('?' * len(dids))})", tuple(dids))
        state = {r["id"]: r["hold_state"] for r in rows}
        for e in items:
            if e["decision_id"]:
                e["hold_state"] = state.get(e["decision_id"])
    refs = [(e.get("data") or {}).get("for_event") for e in items if e["type"] in NOTIFICATION_TYPES]
    refs = [r for r in refs if isinstance(r, int)]
    if refs:
        msgs = {r["id"]: r["message"] for r in db.query(f"SELECT id, message FROM events WHERE id IN ({','.join('?' * len(refs))})", tuple(refs))}
        for e in items:
            ref = (e.get("data") or {}).get("for_event")
            if e["type"] in NOTIFICATION_TYPES and ref in msgs:
                e["for_message"] = msgs[ref]
    return items


def list_events(db: Database, category: str, since: Optional[float], member: Optional[str], page: int, page_size: int,
                after_id: Optional[int] = None, until: Optional[float] = None, q: Optional[str] = None,
                kind: Optional[str] = None, severity: Optional[str] = None) -> dict:
    where, params = _where(category, since, member, after_id, until, q, kind, severity)
    total = db.one(f"SELECT COUNT(*) AS n FROM events WHERE {where}", tuple(params))["n"]
    rows = db.query(f"SELECT * FROM events WHERE {where} ORDER BY id DESC LIMIT ? OFFSET ?",
                    tuple(params + [page_size, (page - 1) * page_size]))
    return {"items": _enrich(db, [event_row(r) for r in rows]), "total": total, "page": page, "page_size": page_size}


def event_detail(db: Database, event_id: int) -> Optional[dict]:
    row = db.one("SELECT * FROM events WHERE id = ?", (event_id,))
    if row is None:
        return None
    event = _enrich(db, [event_row(row)])[0]
    decision = chain = None
    if event["decision_id"]:
        decision = db.one("SELECT * FROM access_decisions WHERE id = ?", (event["decision_id"],))
    elif event["camera_id"] and (event.get("data") or {}).get("track_id") is not None:
        # camera events (unknown person, uncertain) -> the AccessEngine decision made for the same tracked face
        decision = db.one(
            "SELECT * FROM access_decisions WHERE camera_id = ? AND track_id = ? AND parent_id IS NULL AND ABS(created_at - ?) < 600 "
            "ORDER BY id LIMIT 1", (event["camera_id"], event["data"]["track_id"], event["created_at"]))
    if decision:
        root_id = decision["parent_id"] or decision["id"]
        chain = db.query("SELECT * FROM access_decisions WHERE id = ? OR parent_id = ? ORDER BY id", (root_id, root_id))
    # camera evidence for the same tracked face (the unknown_person event carries the snapshot)
    evidence = None
    track = (decision or {}).get("track_id") if decision else (event.get("data") or {}).get("track_id")
    cam = (decision or {}).get("camera_id") if decision else event["camera_id"]
    if track is not None and cam:
        ev = db.one(
            "SELECT * FROM events WHERE camera_id = ? AND json_extract(data_json, '$.track_id') = ? AND snapshot IS NOT NULL "
            "AND ABS(created_at - ?) < 600 ORDER BY id DESC LIMIT 1", (cam, track, event["created_at"]))
        if ev:
            evidence = {"event_id": ev["id"], "message": ev["message"], "created_at": ev["created_at"]}
    related_ids = [event_id] + ([decision["id"]] if decision else [])
    notes = db.query(
        f"SELECT * FROM events WHERE type IN ({','.join(repr(t) for t in NOTIFICATION_TYPES)}) "
        "AND json_extract(data_json, '$.for_event') = ? ORDER BY id", (event_id,))
    door = []
    if chain:
        ids = [d["id"] for d in chain]
        door = db.query(f"SELECT * FROM events WHERE type = 'door_state' AND decision_id IN ({','.join('?' * len(ids))}) ORDER BY id", tuple(ids))
    return {"event": event, "decision": decision, "chain": chain or [], "evidence": evidence,
            "notifications": [event_row(n) for n in notes], "door": [event_row(d) for d in door], "related_ids": related_ids}


def _safe_cell(value) -> str:
    """Neutralise spreadsheet formulas (CSV injection) in exported text."""
    text = "" if value is None else str(value)
    return "'" + text if text[:1] in ("=", "+", "-", "@", "\t", "\r") else text


def export_csv(db: Database, category: str, since: Optional[float], member: Optional[str], limit: int = 10000,
               until: Optional[float] = None, q: Optional[str] = None, kind: Optional[str] = None, severity: Optional[str] = None) -> str:
    where, params = _where(category, since, member, until=until, q=q, kind=kind, severity=severity)
    rows = [event_row(r) for r in db.query(f"SELECT * FROM events WHERE {where} ORDER BY id DESC LIMIT ?", tuple(params + [limit]))]
    _enrich(db, rows)
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["id", "time", "type", "severity", "outcome", "decision_kind", "member", "camera", "message", "hold_state"])
    for e in rows:
        d = e.get("data") or {}
        w.writerow([_safe_cell(x) for x in (
            e["id"], datetime.fromtimestamp(e["created_at"]).isoformat(timespec="seconds"), e["type"], e["severity"],
            d.get("outcome") if e["type"] == "access_decision" else "", d.get("kind") if e["type"] == "access_decision" else "",
            d.get("member_name") or (e["member_id"] or ""), e["camera_id"] or "", e["message"], e.get("hold_state") or "",
        )])
    return buf.getvalue()

