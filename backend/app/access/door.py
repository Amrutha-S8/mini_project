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

    # an ALLOW must reach the door right after AccessEngine records it; an old or reused decision is refused
    MAX_DECISION_AGE_S = 30.0

    def unlock(self, decision: Decision, relock_seconds: float | None = None) -> None:
        if not is_sealed(decision):
            raise DoorRefused("unlock requires a recorded AccessEngine decision")
        if decision.outcome is not Outcome.ALLOW:
            raise DoorRefused(f"unlock requires ALLOW, got {decision.outcome.value}")
        if relock_seconds is not None and relock_seconds <= 0:
            raise DoorRefused("relock duration must be positive")
        with self._lock:
            now = self.clock()
            self._check_recorded(decision, now)
            # log first: if the audit row cannot be written, the door stays locked
            self._log("UNLOCKED", decision.id, f"ALLOW decision #{decision.id} ({decision.member_name or 'member'})", emit=False)
            was = self.state
            self.state = "UNLOCKED"
            if relock_seconds is not None:
                self.unlocked_until = now + relock_seconds
            elif was != "UNLOCKED":
                self.since = now
                # auto relock off: stays unlocked until POST /api/door/lock (locking is always allowed)
                self.unlocked_until = now + self.unlock_seconds if self.auto_relock else None
            # already open: the relock deadline is kept. A repeated ALLOW (the same person still in view) never extends
            # how long the door stays open; it relocks at the deadline set when it opened.
            self.last_decision_id = decision.id
            self._emit("UNLOCKED", decision.id, f"ALLOW decision #{decision.id} ({decision.member_name or 'member'})")

    def _check_recorded(self, decision: Decision, now: float) -> None:
        """The decision must exist in access_decisions as an ALLOW, be recent, and not have unlocked the door before."""
        row = self.db.one("SELECT outcome, created_at FROM access_decisions WHERE id = ?", (decision.id,))
        if row is None or row["outcome"] != "ALLOW":
            raise DoorRefused(f"decision #{decision.id} is not a recorded ALLOW")
        if not -1.0 <= now - row["created_at"] <= self.MAX_DECISION_AGE_S:
            raise DoorRefused(f"decision #{decision.id} is too old to unlock the door")
        if self.db.one("SELECT 1 AS x FROM door_state_log WHERE decision_id = ? AND state = 'UNLOCKED'", (decision.id,)):
            raise DoorRefused(f"decision #{decision.id} has already been used")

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

    def seconds_to_relock(self) -> float | None:
        with self._lock:
            return None if self.state != "UNLOCKED" or self.unlocked_until is None else self.unlocked_until - self.clock()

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
                "server_time": self.clock(),  # lets a client measure its clock offset against unlocked_until
            }

    def _log(self, state: str, decision_id: int | None, reason: str, emit: bool = True) -> None:
        with self.db.tx() as c:
            c.execute(
                "INSERT INTO door_state_log (created_at, state, decision_id, reason) VALUES (?,?,?,?)",
                (self.clock(), state, decision_id, reason),
            )
        if emit:
            self._emit(state, decision_id, reason)

    def _emit(self, state: str, decision_id: int | None, reason: str) -> None:
        if self.events is not None:
            self.events.emit("door_state", "info", f"Door {state.lower()}: {reason}", decision_id=decision_id, data={"state": state})
