"""Homeowner-adjustable access settings (Access Control Settings panel), persisted in SQLite.

These are switches the homeowner sets through the admin API. They only change what AccessEngine and the
virtual door are *allowed* to do; AccessEngine still makes every ALLOW / DENY / HOLD decision.

* face_access_enabled: when off, a recognised member is not let in automatically. AccessEngine issues a
  HOLD instead, so the homeowner decides. Detection, unknown-person DENY and alerts keep running.
* manual_override_enabled: when off, nobody can grant access by hand: no manual unlock, and a HOLD can
  only be resolved to DENY (or it times out to DENY).
* auto_relock_enabled / relock_seconds: how the virtual door relocks after an ALLOW.
"""

from __future__ import annotations

import threading
from dataclasses import asdict, dataclass, replace

from ..db import Database

RELOCK_MIN_S, RELOCK_MAX_S = 3.0, 300.0


@dataclass(frozen=True)
class AccessSettings:
    face_access_enabled: bool = True
    manual_override_enabled: bool = True
    auto_relock_enabled: bool = True
    relock_seconds: float = 10.0

    def to_dict(self) -> dict:
        return asdict(self)


class SettingsError(ValueError):
    pass


class AccessSettingsStore:
    """Thread-safe current settings, loaded from and saved to the `settings` table."""

    PREFIX = "access."

    def __init__(self, db: Database, defaults: AccessSettings):
        self.db = db
        self._lock = threading.RLock()
        saved = {k[len(self.PREFIX):]: v for k, v in db.get_settings().items() if k.startswith(self.PREFIX)}
        known = {k: v for k, v in saved.items() if k in AccessSettings.__dataclass_fields__}
        try:
            self._current = self._validated(replace(defaults, **known))
        except (SettingsError, TypeError, ValueError):
            self._current = defaults  # corrupt saved values: fall back to safe defaults from .env

    def get(self) -> AccessSettings:
        with self._lock:
            return self._current

    def update(self, **changes) -> tuple[AccessSettings, dict]:
        """Apply and persist changes. Returns (new settings, {field: (old, new)} for fields that changed)."""
        unknown = set(changes) - set(AccessSettings.__dataclass_fields__)
        if unknown:
            raise SettingsError(f"unknown setting(s): {', '.join(sorted(unknown))}")
        with self._lock:
            old = self._current
            new = self._validated(replace(old, **{k: v for k, v in changes.items() if v is not None}))
            diff = {k: (getattr(old, k), getattr(new, k)) for k in AccessSettings.__dataclass_fields__ if getattr(old, k) != getattr(new, k)}
            if diff:
                self.db.put_settings({self.PREFIX + k: getattr(new, k) for k in diff})
                self._current = new
            return new, diff

    @staticmethod
    def _validated(s: AccessSettings) -> AccessSettings:
        for name in ("face_access_enabled", "manual_override_enabled", "auto_relock_enabled"):
            if not isinstance(getattr(s, name), bool):
                raise SettingsError(f"{name} must be true or false")
        try:
            secs = float(s.relock_seconds)
        except (TypeError, ValueError):
            raise SettingsError("relock_seconds must be a number")
        if not RELOCK_MIN_S <= secs <= RELOCK_MAX_S:
            raise SettingsError(f"relock_seconds must be between {RELOCK_MIN_S:.0f} and {RELOCK_MAX_S:.0f}")
        return replace(s, relock_seconds=secs)
