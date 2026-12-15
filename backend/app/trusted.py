"""WhatsApp-based Trusted Friend registration and lifecycle management.

Reuses the existing `guests`, `guest_faces`, `Gallery`, and `AccessEngine` permission pipeline.
A visitor is NEVER marked trusted when registration starts; trust is granted only after a valid
multi-angle face scan passes quality and duplicate checks. Door opening always remains exclusively
inside AccessEngine + VirtualDoor.
"""

from __future__ import annotations

import logging
import os
import secrets
import time
from datetime import datetime
from pathlib import Path
from typing import Callable

from . import photos
from .db import Database, pack_embedding
from .events import EventLog
from .guests import permission
from .guests.store import guest_visits

log = logging.getLogger("shs.trusted")

SCAN_TTL_S = 300.0
SCAN_STEPS = ("front", "left", "right", "front_return")
CONFIRM_REGISTERED_MSG = (
    "Trusted Friend Registered Successfully!\n\n"
    "Face enrollment completed successfully. This visitor is now registered as a Trusted Friend. "
    "Future visits can be automatically authorized while their permission remains active."
)


class TrustedFriendError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def _store_photo(photos_dir: Path, prefix: str, data: bytes, ext: str) -> str:
    photos_dir.mkdir(parents=True, exist_ok=True)
    name = f"{prefix}-{secrets.token_hex(8)}{ext}"
    tmp = photos_dir / f".{name}.tmp"
    tmp.write_bytes(data)
    os.replace(tmp, photos_dir / name)
    return name


def _clean_name(value: str | None) -> str | None:
    if value is None:
        return None
    v = " ".join(str(value).split())
    if not v:
        return None
    if len(v) > 80:
        raise TrustedFriendError(422, "visitor name must be at most 80 characters")
    return v


class TrustedFriendService:
    def __init__(
        self,
        db: Database,
        events: EventLog,
        reload_gallery: Callable[[], None],
        photos_dir: Path,
        clock: Callable[[], float] = time.time,
    ):
        self.db = db
        self.events = events
        self.reload_gallery = reload_gallery
        self.photos_dir = photos_dir
        self.clock = clock

    # ------------------------------------------------------------------ views
    def public_enrollment(self, row: dict | None) -> dict | None:
        if row is None:
            return None
        steps = [s for s in (row.get("completed_steps") or "").split(",") if s]
        return {
            "id": row["id"],
            "hold_id": row["hold_id"],
            "guest_id": row["guest_id"],
            "mode": row["mode"],
            "visitor_name": row["visitor_name"],
            "state": row["state"],
            "step": row["step"],
            "completed_steps": steps,
            "progress": len(steps),
            "total": len(SCAN_STEPS),
            "reason": row["reason"],
            "has_photo": bool(row.get("photo")),
            "approved_by": row["approved_by"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "expires_at": row["expires_at"],
        }

    def public_trusted(self, row: dict) -> dict:
        now = self.clock()
        fc_row = self.db.one("SELECT COUNT(*) AS n FROM guest_faces WHERE guest_id = ?", (row["id"],))
        face_count = int(fc_row["n"]) if fc_row else 0
        perm_state = permission.state(row, now, datetime.fromtimestamp(now))
        return {
            "id": row["id"],
            "name": row["name"],
            "is_trusted": bool(row.get("is_trusted")),
            "status": row["status"],
            "permission": perm_state,
            "describe": (
                "Trusted Friend (recurring access)"
                if row.get("is_trusted") and row.get("valid_until") is None
                else f"{row['access_mode']} access"
            ),
            "access_mode": row["access_mode"],
            "valid_from": row["valid_from"],
            "valid_until": row["valid_until"],
            "face_registered": face_count > 0,
            "face_count": face_count,
            "face_registered_at": row["face_registered_at"],
            "has_photo": bool(row.get("photo")),
            "photo_updated_at": row.get("photo_updated_at"),
            "registered_at": row.get("approved_at") or row["created_at"],
            "registered_by": row.get("registered_by") or row.get("approved_by"),
            "last_visit_at": row.get("last_visit_at"),
            "uses": int(row.get("uses") or 0),
            "revoked_at": row.get("revoked_at"),
            "revoke_reason": row.get("revoke_reason"),
            "source_hold_id": row.get("source_hold_id"),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    # ------------------------------------------------------------------ expiration
    def expire_stale(self) -> int:
        now = self.clock()
        with self.db.tx() as c:
            rows = c.execute(
                "SELECT * FROM trusted_enrollments WHERE state = 'scanning' AND expires_at <= ?",
                (now,),
            ).fetchall()
            for r in rows:
                c.execute(
                    "UPDATE trusted_enrollments SET state = 'failed', reason = ?, updated_at = ? WHERE id = ? AND state = 'scanning'",
                    ("face scanning timed out", now, r["id"]),
                )
        for r in rows:
            self.events.emit(
                "guest",
                "warning",
                f"Trusted Friend face enrollment failed: face scanning timed out ({r['visitor_name'] or 'visitor'})",
                decision_id=r["hold_id"],
                data={
                    "step": "trusted_scan_failed",
                    "enrollment_id": r["id"],
                    "hold_id": r["hold_id"],
                    "guest_id": r["guest_id"],
                    "reason": "face scanning timed out",
                    "visitor_name": r["visitor_name"],
                },
            )
        return len(rows)

    # ------------------------------------------------------------------ enrollment lifecycle
    def start_from_hold(self, hold_id: int, actor: str, visitor_name: str | None = None, *, claim_link=None) -> dict:
        self.expire_stale()
        name = _clean_name(visitor_name)
        hold = self.db.one("SELECT * FROM access_decisions WHERE id = ? AND outcome = 'HOLD'", (hold_id,))
        if hold is None:
            raise TrustedFriendError(404, "access request not found")

        existing = self.db.one("SELECT * FROM trusted_enrollments WHERE hold_id = ?", (hold_id,))
        if existing is not None:
            if existing["state"] == "completed":
                raise TrustedFriendError(409, "this visitor is already registered as a Trusted Friend")
            if existing["state"] == "scanning":
                if name and name != existing["visitor_name"]:
                    with self.db.tx() as c:
                        c.execute(
                            "UPDATE trusted_enrollments SET visitor_name = ?, updated_at = ? WHERE id = ?",
                            (name, self.clock(), existing["id"]),
                        )
                    existing = self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (existing["id"],))
                return self.public_enrollment(existing)  # idempotent while actively scanning
            return self.retry_enrollment(existing["id"], actor, visitor_name=name or existing["visitor_name"])

        # Do not convert a DENIED request into a trusted friend registration.
        final = self.db.one(
            "SELECT outcome FROM access_decisions WHERE parent_id = ? ORDER BY id DESC LIMIT 1",
            (hold_id,),
        )
        if final is not None and final["outcome"] == "DENY":
            raise TrustedFriendError(409, "a denied or expired request cannot be registered as a Trusted Friend")

        now = self.clock()
        expires_at = now + SCAN_TTL_S
        with self.db.tx() as c:
            if claim_link is not None:
                # Record that the approval link started trusted registration; door stays locked.
                c.execute(
                    "UPDATE approval_links SET used_at = ?, used_action = ?, used_by = ? "
                    "WHERE hold_id = ? AND used_at IS NULL",
                    (now, "trust", actor, hold_id),
                )
            # Close a still-pending HOLD without creating a DENY decision (no spurious denied voice/alert).
            c.execute(
                "UPDATE access_decisions SET hold_state = 'resolved' WHERE id = ? AND hold_state = 'pending'",
                (hold_id,),
            )
            cur = c.execute(
                "INSERT INTO trusted_enrollments "
                "(hold_id, guest_id, mode, visitor_name, state, step, completed_steps, reason, approved_by, created_at, updated_at, expires_at) "
                "VALUES (?, NULL, 'register', ?, 'scanning', 'front', '', NULL, ?, ?, ?, ?)",
                (hold_id, name, actor, now, now, expires_at),
            )
            eid = int(cur.lastrowid)

        label = name or f"Request #{hold_id}"
        self.events.emit(
            "guest",
            "info",
            f"Trusted Friend Registration – Face Scanning in Progress ({label})",
            decision_id=hold_id,
            data={
                "step": "trusted_scan_started",
                "enrollment_id": eid,
                "hold_id": hold_id,
                "visitor_name": name,
                "actor": actor,
            },
        )
        return self.public_enrollment(self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,)))

    def start_re_enroll(self, guest_id: int, actor: str) -> dict:
        self.expire_stale()
        guest = self.db.one("SELECT * FROM guests WHERE id = ? AND is_trusted = 1", (guest_id,))
        if guest is None:
            raise TrustedFriendError(404, "Trusted Friend not found")
        now = self.clock()
        expires_at = now + SCAN_TTL_S
        with self.db.tx() as c:
            c.execute(
                "UPDATE trusted_enrollments SET state = 'cancelled', reason = 'replaced by new face scan', updated_at = ? "
                "WHERE guest_id = ? AND state = 'scanning'",
                (now, guest_id),
            )
            cur = c.execute(
                "INSERT INTO trusted_enrollments "
                "(hold_id, guest_id, mode, visitor_name, state, step, completed_steps, reason, approved_by, created_at, updated_at, expires_at) "
                "VALUES (NULL, ?, 're_enroll', ?, 'scanning', 'front', '', NULL, ?, ?, ?, ?)",
                (guest_id, guest["name"], actor, now, now, expires_at),
            )
            eid = int(cur.lastrowid)
        self.events.emit(
            "guest",
            "info",
            f"Trusted Friend face re-enrollment started for {guest['name']}",
            data={
                "step": "trusted_scan_started",
                "enrollment_id": eid,
                "guest_id": guest_id,
                "mode": "re_enroll",
                "visitor_name": guest["name"],
                "actor": actor,
            },
        )
        return self.public_enrollment(self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,)))

    def active_enrollment(self) -> dict | None:
        self.expire_stale()
        row = self.db.one(
            "SELECT * FROM trusted_enrollments WHERE state = 'scanning' ORDER BY updated_at DESC, id DESC LIMIT 1"
        )
        return self.public_enrollment(row)

    def enrollment_for_hold(self, hold_id: int) -> dict | None:
        self.expire_stale()
        row = self.db.one("SELECT * FROM trusted_enrollments WHERE hold_id = ?", (hold_id,))
        return self.public_enrollment(row)

    def get_enrollment(self, eid: int) -> dict | None:
        self.expire_stale()
        return self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,))

    def cancel_enrollment(self, eid: int, actor: str, reason: str = "cancelled by administrator") -> dict:
        row = self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,))
        if row is None:
            raise TrustedFriendError(404, "enrollment session not found")
        if row["state"] != "scanning":
            raise TrustedFriendError(409, f"enrollment is already {row['state']}")
        now = self.clock()
        clean_reason = _clean_name(reason) or "cancelled by administrator"
        with self.db.tx() as c:
            c.execute(
                "UPDATE trusted_enrollments SET state = 'cancelled', reason = ?, updated_at = ? WHERE id = ? AND state = 'scanning'",
                (clean_reason, now, eid),
            )
        self.events.emit(
            "guest",
            "warning",
            f"Trusted Friend face enrollment cancelled ({clean_reason})",
            decision_id=row["hold_id"],
            data={
                "step": "trusted_scan_failed",
                "enrollment_id": eid,
                "hold_id": row["hold_id"],
                "guest_id": row["guest_id"],
                "reason": clean_reason,
                "visitor_name": row["visitor_name"],
                "cancelled": True,
                "actor": actor,
            },
        )
        return self.public_enrollment(self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,)))

    def fail_enrollment(self, eid: int, actor: str, reason: str) -> dict:
        row = self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,))
        if row is None:
            raise TrustedFriendError(404, "enrollment session not found")
        if row["state"] == "completed":
            raise TrustedFriendError(409, "enrollment already completed")
        clean_reason = " ".join((reason or "face enrollment failed").split())[:200]
        now = self.clock()
        with self.db.tx() as c:
            c.execute(
                "UPDATE trusted_enrollments SET state = 'failed', reason = ?, updated_at = ? WHERE id = ?",
                (clean_reason, now, eid),
            )
        self.events.emit(
            "guest",
            "warning",
            f"Trusted Friend face enrollment failed: {clean_reason}",
            decision_id=row["hold_id"],
            data={
                "step": "trusted_scan_failed",
                "enrollment_id": eid,
                "hold_id": row["hold_id"],
                "guest_id": row["guest_id"],
                "reason": clean_reason,
                "visitor_name": row["visitor_name"],
                "actor": actor,
            },
        )
        return self.public_enrollment(self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,)))

    def retry_enrollment(self, eid: int, actor: str, visitor_name: str | None = None) -> dict:
        row = self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,))
        if row is None:
            raise TrustedFriendError(404, "enrollment session not found")
        if row["state"] == "completed":
            raise TrustedFriendError(409, "enrollment already completed")
        name = _clean_name(visitor_name) if visitor_name is not None else row["visitor_name"]
        now = self.clock()
        with self.db.tx() as c:
            c.execute(
                "UPDATE trusted_enrollments SET state = 'scanning', step = 'front', completed_steps = '', "
                "reason = NULL, visitor_name = ?, updated_at = ?, expires_at = ? WHERE id = ?",
                (name, now, now + SCAN_TTL_S, eid),
            )
        self.events.emit(
            "guest",
            "info",
            f"Trusted Friend face scanning restarted ({name or f'enrollment #{eid}'})",
            decision_id=row["hold_id"],
            data={
                "step": "trusted_scan_started",
                "enrollment_id": eid,
                "hold_id": row["hold_id"],
                "guest_id": row["guest_id"],
                "visitor_name": name,
                "actor": actor,
            },
        )
        return self.public_enrollment(self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,)))

    def complete_enrollment(
        self,
        eid: int,
        actor: str,
        name: str | None,
        front_bytes: bytes,
        kind: str,
        front_face,
        faces: dict,
        front_return_face=None,
        extra_front_faces: list | None = None,
    ) -> tuple[dict, dict]:
        row = self.get_enrollment(eid)
        if row is None:
            raise TrustedFriendError(404, "enrollment session not found")
        if row["state"] != "scanning":
            raise TrustedFriendError(409, f"enrollment is {row['state']}, not scanning")

        final_name = _clean_name(name) or _clean_name(row["visitor_name"])
        if row["mode"] == "register" and not final_name:
            raise TrustedFriendError(422, "Enter Trusted Friend Name before completing registration")
        try:
            cleaned, ext = photos.clean(front_bytes, kind)
        except photos.PhotoError as e:
            raise TrustedFriendError(422, str(e))

        now = self.clock()
        items: list[tuple[str, list[float], float | None]] = [
            ("front", front_face.embedding, front_face.det_score),
            *[(f"front-{idx + 2}", f.embedding, f.det_score) for idx, f in enumerate(extra_front_faces or [])],
            *[(a, f.embedding, f.det_score) for a, f in faces.items()],
        ]
        if front_return_face is not None:
            items.append(("front-return", front_return_face.embedding, front_return_face.det_score))

        old_photo: str | None = None
        new_photo: str | None = None
        gid: int

        if row["mode"] == "re_enroll" and row["guest_id"] is not None:
            existing = self.db.one("SELECT * FROM guests WHERE id = ? AND is_trusted = 1", (row["guest_id"],))
            if existing is None:
                raise TrustedFriendError(404, "Trusted Friend no longer exists")
            gid = int(existing["id"])
            old_photo = existing.get("photo")
            new_photo = _store_photo(self.photos_dir, f"trusted-{gid}", cleaned, ext)
            try:
                with self.db.tx() as c:
                    c.execute("DELETE FROM guest_faces WHERE guest_id = ?", (gid,))
                    c.execute(
                        "UPDATE guests SET name = ?, photo = ?, photo_updated_at = ?, face_consent = 'given', "
                        "face_consent_at = ?, face_registered_at = ?, updated_at = ? WHERE id = ?",
                        (final_name or existing["name"], new_photo, now, now, now, now, gid),
                    )
                    for source, emb, score in items:
                        c.execute(
                            "INSERT INTO guest_faces (guest_id, embedding, dim, det_score, source, created_at) "
                            "VALUES (?,?,?,?,?,?)",
                            (gid, pack_embedding(emb), len(emb), score, source, now),
                        )
            except Exception:
                photos.remove(self.photos_dir, new_photo)
                raise
        else:
            temp_name = final_name or f"Trusted Friend #{row['hold_id'] or eid}"
            new_photo = _store_photo(self.photos_dir, f"trusted-new-{eid}", cleaned, ext)
            try:
                with self.db.tx() as c:
                    cur = c.execute(
                        "INSERT INTO guests "
                        "(name, phone, purpose, status, access_mode, valid_from, valid_until, schedule_json, "
                        "uses, face_consent, face_consent_at, face_registered_at, approved_by, approved_at, "
                        "is_trusted, photo, photo_updated_at, source_hold_id, registered_by, created_at, updated_at) "
                        "VALUES (?, NULL, 'Trusted Friend', 'active', 'recurring', ?, NULL, NULL, "
                        "0, 'given', ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)",
                        (
                            temp_name, now, now, now, actor, now,
                            new_photo, now, row["hold_id"], actor, now, now,
                        ),
                    )
                    gid = int(cur.lastrowid)
                    for source, emb, score in items:
                        c.execute(
                            "INSERT INTO guest_faces (guest_id, embedding, dim, det_score, source, created_at) "
                            "VALUES (?,?,?,?,?,?)",
                            (gid, pack_embedding(emb), len(emb), score, source, now),
                        )
            except Exception:
                photos.remove(self.photos_dir, new_photo)
                raise

        if old_photo and old_photo != new_photo:
            photos.remove(self.photos_dir, old_photo)

        completed_steps = [a for a in ("front", "left", "right", "up", "down") if a == "front" or a in faces]
        if front_return_face is not None:
            completed_steps.append("front_return")

        saved_name = self.db.one("SELECT name FROM guests WHERE id = ?", (gid,))["name"]
        with self.db.tx() as c:
            c.execute(
                "UPDATE trusted_enrollments SET state = 'completed', guest_id = ?, visitor_name = ?, "
                "step = 'done', completed_steps = ?, reason = NULL, photo = ?, updated_at = ? WHERE id = ?",
                (gid, saved_name, ",".join(completed_steps), new_photo, now, eid),
            )

        self.reload_gallery()
        guest_row = self.db.one("SELECT * FROM guests WHERE id = ?", (gid,))
        enr_row = self.db.one("SELECT * FROM trusted_enrollments WHERE id = ?", (eid,))
        self.events.emit(
            "guest",
            "info",
            CONFIRM_REGISTERED_MSG,
            decision_id=row["hold_id"],
            data={
                "step": "trusted_registered",
                "enrollment_id": eid,
                "hold_id": row["hold_id"],
                "guest_id": gid,
                "guest_name": guest_row["name"],
                "angles": completed_steps,
                "mode": row["mode"],
            },
        )
        return self.public_trusted(guest_row), self.public_enrollment(enr_row)

    # ------------------------------------------------------------------ management
    def list_trusted(self) -> list[dict]:
        rows = self.db.query("SELECT * FROM guests WHERE is_trusted = 1 ORDER BY id DESC")
        return [self.public_trusted(r) for r in rows]

    def get_trusted(self, gid: int) -> dict:
        row = self.db.one("SELECT * FROM guests WHERE id = ? AND is_trusted = 1", (gid,))
        if row is None:
            raise TrustedFriendError(404, "Trusted Friend not found")
        return {**self.public_trusted(row), "visits": guest_visits(self.db, gid, 50)}

    def photo_file(self, gid: int) -> str | None:
        row = self.db.one("SELECT photo FROM guests WHERE id = ? AND is_trusted = 1", (gid,))
        return row["photo"] if row else None

    def update_trusted(self, gid: int, actor: str, *, name: str | None = None, status: str | None = None, reason: str | None = None) -> dict:
        row = self.db.one("SELECT * FROM guests WHERE id = ? AND is_trusted = 1", (gid,))
        if row is None:
            raise TrustedFriendError(404, "Trusted Friend not found")
        now = self.clock()
        new_name = _clean_name(name) if name is not None else row["name"]
        if name is not None and not new_name:
            raise TrustedFriendError(422, "name is required")
        new_status = status if status is not None else row["status"]
        if new_status not in ("active", "deactivated", "revoked"):
            raise TrustedFriendError(422, "status must be active, deactivated or revoked")

        revoked_at, revoked_by, revoke_reason = row["revoked_at"], row["revoked_by"], row["revoke_reason"]
        if new_status == "revoked":
            revoked_at, revoked_by, revoke_reason = now, actor, (_clean_name(reason) or "revoked by administrator")
        elif new_status == "active":
            revoked_at = revoked_by = revoke_reason = None

        with self.db.tx() as c:
            c.execute(
                "UPDATE guests SET name = ?, status = ?, revoked_at = ?, revoked_by = ?, revoke_reason = ?, updated_at = ? "
                "WHERE id = ?",
                (new_name, new_status, revoked_at, revoked_by, revoke_reason, now, gid),
            )

        if status is not None and status != row["status"]:
            step = {"revoked": "revoked", "deactivated": "deactivated", "active": "reactivated"}[new_status]
            sev = "warning" if new_status in ("revoked", "deactivated") else "info"
            msg = (
                f"Trusted Friend access revoked: {new_name}" if new_status == "revoked"
                else f"Trusted Friend access disabled: {new_name}" if new_status == "deactivated"
                else f"Trusted Friend access enabled: {new_name}"
            )
            self.events.emit(
                "guest",
                sev,
                msg,
                data={"step": step, "guest_id": gid, "guest_name": new_name, "trusted": True, "reason": revoke_reason},
            )
        return self.get_trusted(gid)

    def delete_trusted(self, gid: int, actor: str) -> None:
        row = self.db.one("SELECT * FROM guests WHERE id = ? AND is_trusted = 1", (gid,))
        if row is None:
            raise TrustedFriendError(404, "Trusted Friend not found")
        photo = row.get("photo")
        with self.db.tx() as c:
            c.execute("DELETE FROM guest_faces WHERE guest_id = ?", (gid,))
            c.execute("DELETE FROM guests WHERE id = ? AND is_trusted = 1", (gid,))
        if photo:
            photos.remove(self.photos_dir, photo)
        self.reload_gallery()
        self.events.emit(
            "guest",
            "warning",
            f"Trusted Friend deleted: {row['name']}",
            data={"step": "trusted_deleted", "guest_id": gid, "guest_name": row["name"], "actor": actor},
        )
