"""Security event log: persisted to SQLite, then pushed to WebSocket subscribers and listeners."""

from __future__ import annotations

import asyncio
import json
import logging
import threading
import time
from typing import Any, Callable

from .db import Database

log = logging.getLogger("shs.events")

EVENT_TYPES = {
    "settings",  # homeowner changed an Access Control setting (audit trail)
    "camera_connected",
    "camera_disconnected",
    "camera_error",
    "face_detected",
    "member_recognized",
    "unknown_person",
    "recognition_uncertain",
    "access_decision",
    "door_state",
    "notification_sent",
    "notification_failed",
    "notification_not_configured", "notification_accepted", "notification_unconfirmed",
    "enrollment",
    "system",
    "security_alert",  # advisory finding from app.security.analysis (never an access decision)
    "visitor",  # visitor request steps: new request, one-time code sent / verified / failed, cancelled, expired
    "guest",  # guest approved / rejected, face registered / deleted, recognized, revoked, deactivated, expired
}
SEVERITIES = {"info", "warning", "critical"}


def event_row(row: dict) -> dict:
    out = dict(row)
    data = out.pop("data_json", None)
    out["data"] = json.loads(data) if data else None
    out["has_snapshot"] = bool(out.pop("snapshot", None))
    return out


class EventLog:
    def __init__(self, db: Database, clock: Callable[[], float] = time.time):
        self.db = db
        self.clock = clock
        self._subs: set[tuple[asyncio.AbstractEventLoop, asyncio.Queue]] = set()
        self._listeners: list[Callable[[dict], None]] = []
        self._lock = threading.Lock()

    def add_listener(self, fn: Callable[[dict], None]) -> None:
        self._listeners.append(fn)

    def emit(
        self,
        type: str,
        severity: str,
        message: str,
        *,
        camera_id: str | None = None,
        member_id: int | None = None,
        decision_id: int | None = None,
        data: dict[str, Any] | None = None,
        snapshot: str | None = None,
    ) -> dict:
        if type not in EVENT_TYPES:
            raise ValueError(f"unknown event type {type}")
        if severity not in SEVERITIES:
            raise ValueError(f"unknown severity {severity}")
        now = self.clock()
        with self.db.tx() as c:
            cur = c.execute(
                "INSERT INTO events (created_at, type, severity, message, camera_id, member_id, decision_id, data_json, snapshot) VALUES (?,?,?,?,?,?,?,?,?)",
                (now, type, severity, message, camera_id, member_id, decision_id, json.dumps(data) if data else None, snapshot),
            )
            eid = int(cur.lastrowid)
        event = {
            "id": eid, "created_at": now, "type": type, "severity": severity, "message": message, "camera_id": camera_id,
            "member_id": member_id, "decision_id": decision_id, "data": data, "has_snapshot": bool(snapshot),
        }
        self._broadcast(event)
        for fn in list(self._listeners):
            try:
                fn(event)
            except Exception:  # a listener must never break event logging
                log.exception("event listener failed")
        return event

    def attach_snapshot(self, event_id: int, path: str) -> None:
        with self.db.tx() as c:
            c.execute("UPDATE events SET snapshot = ? WHERE id = ?", (path, event_id))

    def list(self, limit: int = 50, since: float | None = None, types: list[str] | None = None, before_id: int | None = None) -> list[dict]:
        sql, params = "SELECT * FROM events WHERE 1=1", []
        if since is not None:
            sql += " AND created_at >= ?"
            params.append(since)
        if before_id is not None:
            sql += " AND id < ?"
            params.append(before_id)
        if types:
            sql += f" AND type IN ({','.join('?' * len(types))})"
            params.extend(types)
        sql += " ORDER BY id DESC LIMIT ?"
        params.append(max(1, min(limit, 500)))
        return [event_row(r) for r in self.db.query(sql, tuple(params))]

    def get(self, event_id: int) -> dict | None:
        row = self.db.one("SELECT * FROM events WHERE id = ?", (event_id,))
        return row

    # --- WebSocket fan-out
    def subscribe(self) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=200)
        with self._lock:
            self._subs.add((asyncio.get_running_loop(), q))
        return q

    def unsubscribe(self, q: asyncio.Queue) -> None:
        with self._lock:
            self._subs = {s for s in self._subs if s[1] is not q}

    def _broadcast(self, event: dict) -> None:
        with self._lock:
            subs = list(self._subs)
        for loop, q in subs:
            try:
                loop.call_soon_threadsafe(_put, q, event)
            except RuntimeError:  # loop closed
                self.unsubscribe(q)


def _put(q: asyncio.Queue, event: dict) -> None:
    if q.full():
        try:
            q.get_nowait()  # drop the oldest for slow consumers
        except asyncio.QueueEmpty:
            pass
    q.put_nowait(event)
