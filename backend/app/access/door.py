"""Virtual door. Locked by default; unlocks only for a sealed, recorded AccessEngine ALLOW decision."""

from __future__ import annotations

import threading
import time
from typing import Callable

from ..db import Database
from .decision import Decision, Outcome, is_sealed


class DoorRefused(Exception):
    pass


class VirtualDoor:
    def __init__(self, db: Database, unlock_seconds: float, events=None, clock: Callable[[], float] = time.time, auto_relock: bool = True):
        self.db = db
        self.unlock_seconds = unlock_seconds
        self.auto_relock = auto_relock
        self.events = events
        self.clock = clock
        self._lock = threading.RLock()
        self.state = "LOCKED"
        self.since = clock()
        self.unlocked_until: float | None = None
        self.last_decision_id: int | None = None
        self._log("LOCKED", None, "startup: door starts locked")

    def unlock(self, decision: Decision) -> None:
        if not is_sealed(decision):
            raise DoorRefused("unlock requires a recorded AccessEngine decision")
        if decision.outcome is not Outcome.ALLOW:
            raise DoorRefused(f"unlock requires ALLOW, got {decision.outcome.value}")
        with self._lock:
            now = self.clock()
            was = self.state
            self.state = "UNLOCKED"
            # auto relock off: stays unlocked until POST /api/door/lock (locking is always allowed)
            self.unlocked_until = now + self.unlock_seconds if self.auto_relock else None
            self.last_decision_id = decision.id
            if was != "UNLOCKED":
                self.since = now
            self._log("UNLOCKED", decision.id, f"ALLOW decision #{decision.id} ({decision.member_name or 'member'})")

    def lock(self, reason: str, decision_id: int | None = None) -> None:
        """Locking is always permitted (fail-safe direction)."""
        with self._lock:
            if self.state == "LOCKED":
                return
            self.state = "LOCKED"
            self.since = self.clock()
            self.unlocked_until = None
            self._log("LOCKED", decision_id, reason)

    def configure(self, auto_relock: bool, unlock_seconds: float) -> None:
        """Change relock behaviour. Can only shorten or start a relock countdown, never unlock."""
        with self._lock:
            self.auto_relock, self.unlock_seconds = auto_relock, unlock_seconds
            if self.state == "UNLOCKED":
                if not auto_relock:
                    self.unlocked_until = None
                else:
                    deadline = self.clock() + unlock_seconds
                    self.unlocked_until = deadline if self.unlocked_until is None else min(self.unlocked_until, deadline)

    def tick(self) -> None:
        with self._lock:
            if self.state == "UNLOCKED" and self.unlocked_until is not None and self.clock() >= self.unlocked_until:
                self.lock("auto-relock after unlock window", self.last_decision_id)

    def snapshot(self) -> dict:
        self.tick()
        with self._lock:
            return {
                "state": self.state,
                "since": self.since,
                "unlocked_until": self.unlocked_until,
                "last_decision_id": self.last_decision_id,
                "auto_relock": self.auto_relock,
                "relock_seconds": self.unlock_seconds,
                "virtual": True,
            }

    def _log(self, state: str, decision_id: int | None, reason: str) -> None:
        with self.db.tx() as c:
            c.execute(
                "INSERT INTO door_state_log (created_at, state, decision_id, reason) VALUES (?,?,?,?)",
                (self.clock(), state, decision_id, reason),
            )
        if self.events is not None:
            self.events.emit("door_state", "info", f"Door {state.lower()}: {reason}", decision_id=decision_id, data={"state": state})
