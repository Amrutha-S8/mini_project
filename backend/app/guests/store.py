"""Guest records, guest face embeddings and visitor requests (SQLite helpers, no access decisions here)."""

from __future__ import annotations

import json
import re
import time
from typing import Any

from ..db import Database, pack_embedding, unpack_embedding

PHONE = re.compile(r"^\+[1-9]\d{7,14}$")  # E.164


def normalize_phone(value: str) -> str | None:
    """'+91 98123-45678' -> '+919812345678'; None when it is not an international (E.164) number."""
    v = re.sub(r"[\s().-]", "", value or "")
    return v if PHONE.match(v) else None


def mask_phone(phone: str | None) -> str:
    if not phone:
        return ""
    return phone[:3] + "•" * max(0, len(phone) - 6) + phone[-3:]


def _guest(row: dict | None) -> dict | None:
    if row is None:
        return None
    out = dict(row)
    raw = out.pop("schedule_json", None)
    out["schedule"] = json.loads(raw) if raw else None
    out["face_count"] = int(out.get("face_count") or 0)
    out["face_registered"] = out["face_count"] > 0
    return out


GUEST_SQL = "SELECT g.*, (SELECT COUNT(*) FROM guest_faces f WHERE f.guest_id = g.id) AS face_count FROM guests g"


def get_guest(db: Database, guest_id: int) -> dict | None:
    return _guest(db.one(GUEST_SQL + " WHERE g.id = ?", (guest_id,)))


def guest_by_phone(db: Database, phone: str) -> dict | None:
    return _guest(db.one(GUEST_SQL + " WHERE g.phone = ?", (phone,)))


def list_guests(db: Database) -> list[dict]:
    return [_guest(r) for r in db.query(GUEST_SQL + " ORDER BY g.id DESC")]  # type: ignore[misc]


def create_guest(c, *, name: str, phone: str, purpose: str | None, access_mode: str, valid_from: float, valid_until: float | None,
                 schedule: dict | None, approved_by: str, now: float) -> int:
    """Inside the caller's transaction (`c` from db.tx()). A phone number has at most one guest record."""
    cur = c.execute(
        "INSERT INTO guests (name, phone, purpose, status, access_mode, valid_from, valid_until, schedule_json, approved_by, approved_at, "
        "created_at, updated_at) VALUES (?,?,?,'active',?,?,?,?,?,?,?,?)",
        (name, phone, purpose, access_mode, valid_from, valid_until, json.dumps(schedule) if schedule else None, approved_by, now, now, now))
    return int(cur.lastrowid)


def update_guest(db: Database, guest_id: int, now: float, **fields: Any) -> dict | None:
    sets, params = [], []
    for k, v in fields.items():
        if k == "schedule":
            sets.append("schedule_json = ?")
            params.append(json.dumps(v) if v else None)
        else:
            sets.append(f"{k} = ?")
            params.append(v)
    if sets:
        sets.append("updated_at = ?")
        params.append(now)
        with db.tx() as c:
            c.execute(f"UPDATE guests SET {', '.join(sets)} WHERE id = ?", (*params, guest_id))
    return get_guest(db, guest_id)


def store_guest_faces(db: Database, guest_id: int, items: list[tuple[str, list[float], float | None]], now: float) -> list[int]:
    """Replace the guest's face embeddings (one per scan angle) in one transaction."""
    with db.tx() as c:
        c.execute("DELETE FROM guest_faces WHERE guest_id = ?", (guest_id,))
        ids = []
        for angle, emb, det in items:
            cur = c.execute("INSERT INTO guest_faces (guest_id, embedding, dim, det_score, source, created_at) VALUES (?,?,?,?,?,?)",
                            (guest_id, pack_embedding(emb), len(emb), det, f"scan-{angle}", now))
            ids.append(int(cur.lastrowid))
        c.execute("UPDATE guests SET face_registered_at = ?, updated_at = ? WHERE id = ?", (now, now, guest_id))
        return ids


def delete_guest_faces(db: Database, guest_id: int, now: float) -> int:
    with db.tx() as c:
        n = c.execute("DELETE FROM guest_faces WHERE guest_id = ?", (guest_id,)).rowcount
        c.execute("UPDATE guests SET face_registered_at = NULL, updated_at = ? WHERE id = ?", (now, guest_id))
        return n


def all_guest_embeddings(db: Database) -> list[tuple[int, list[float]]]:
    return [(r["guest_id"], unpack_embedding(r["embedding"])) for r in db.query("SELECT guest_id, embedding FROM guest_faces")]


def guest_visits(db: Database, guest_id: int, limit: int = 50) -> list[dict]:
    return db.query("SELECT id, created_at, outcome, kind, reason, evidence, similarity, camera_id, actor FROM access_decisions "
                    "WHERE guest_id = ? ORDER BY id DESC LIMIT ?", (guest_id, limit))


# ---------------------------------------------------------------- visitor requests
def public_request(r: dict) -> dict:
    """What the visitor's screen and the homeowner see. Never the token hash; the phone only masked."""
    return {k: r.get(k) for k in ("id", "created_at", "updated_at", "kind", "name", "purpose", "state", "camera_id", "guest_id",
                                  "verified_at", "decided_at", "decided_by", "decision_note", "entry_decision_id", "otp_sends", "last_otp_at")} | {
        "phone_masked": mask_phone(r.get("phone"))}


def get_request(db: Database, request_id: int) -> dict | None:
    return db.one("SELECT * FROM visitor_requests WHERE id = ?", (request_id,))


def now_ts() -> float:
    return time.time()
