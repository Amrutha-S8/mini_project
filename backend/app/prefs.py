"""Homeowner preferences for alerts and the camera (Page 6 Settings), persisted in the `settings` table.

None of these change access decisions. Alert preferences only decide which recorded events also send a
SMS / email message; every event is still recorded and shown in the app. The camera frame rate only sets how
often the browser sends frames for recognition. AccessEngine still makes every ALLOW / DENY / HOLD decision.
"""

from __future__ import annotations

import threading
from dataclasses import asdict, dataclass, fields, replace
from typing import Generic, TypeVar

from .access.settings import SettingsError
from .db import Database

ALERT_LEVELS = ("off", "high", "medium")
METHODS = ("sms", "none", "email", "both")  # the SMS backup: "sms" on, "none" off. Email was removed: old "email" = off, old "both" = on
COOLDOWN_MIN_S, COOLDOWN_MAX_S = 30.0, 3600.0
FRAME_RATE_MIN, FRAME_RATE_MAX = 1, 10


@dataclass(frozen=True)
class AlertPrefs:
    alerts_enabled: bool = True  # main Security Alerts switch: off = no message for any event (all still recorded)
    method: str = "sms"  # SMS backup (TextBee): "sms" on, "none" off
    whatsapp: bool = True  # WhatsApp (your own account, linked device): the main channel
    notify_repeated_failures: bool = True  # analysis finding: repeated failed attempts
    notify_unknown_person: bool = True
    notify_hold: bool = True
    notify_manual_override: bool = True
    security_alert_level: str = "high"
    cooldown_seconds: float = 120.0
    # added with guest registration: each one only chooses whether a recorded event also sends a message
    notify_guests: bool = True  # new visitor requests, phone verified (approval needed), approval/rejection, codes not delivered
    notify_access_granted: bool = False  # AccessEngine ALLOW for a member or guest (off by default: every SMS costs money)
    notify_access_denied: bool = True  # AccessEngine DENY for a known member or guest (deactivated, schedule, expired, revoked)
    notify_tampering: bool = True  # camera disconnected, covered or frozen; untrusted text in view
    notify_system: bool = True  # important failures: recognition unavailable, repeated wrong admin tokens, restore staged

    def to_dict(self) -> dict:
        return asdict(self)

    def validated(self) -> "AlertPrefs":
        for name in ("alerts_enabled", "notify_repeated_failures", "notify_unknown_person", "notify_hold", "notify_manual_override",
                     "notify_guests", "notify_access_granted", "notify_access_denied", "notify_tampering", "notify_system", "whatsapp"):
            if not isinstance(getattr(self, name), bool):
                raise SettingsError(f"{name} must be true or false")
        if self.method not in METHODS:
            raise SettingsError("method must be sms or none")
        legacy = {"email": "none", "both": "sms"}.get(self.method)
        if legacy:
            return replace(self, method=legacy).validated()
        if self.security_alert_level not in ALERT_LEVELS:
            raise SettingsError(f"security_alert_level must be one of {', '.join(ALERT_LEVELS)}")
        try:
            secs = float(self.cooldown_seconds)
        except (TypeError, ValueError):
            raise SettingsError("cooldown_seconds must be a number")
        if not COOLDOWN_MIN_S <= secs <= COOLDOWN_MAX_S:
            raise SettingsError(f"cooldown_seconds must be between {COOLDOWN_MIN_S:.0f} and {COOLDOWN_MAX_S:.0f}")
        return replace(self, cooldown_seconds=secs)


@dataclass(frozen=True)
class CameraPrefs:
    frame_rate: int = 7  # frames per second the browser sends for recognition

    def to_dict(self) -> dict:
        return asdict(self)

    def validated(self) -> "CameraPrefs":
        if isinstance(self.frame_rate, bool) or not isinstance(self.frame_rate, (int, float)) or int(self.frame_rate) != self.frame_rate:
            raise SettingsError("frame_rate must be a whole number")
        if not FRAME_RATE_MIN <= int(self.frame_rate) <= FRAME_RATE_MAX:
            raise SettingsError(f"frame_rate must be between {FRAME_RATE_MIN} and {FRAME_RATE_MAX}")
        return replace(self, frame_rate=int(self.frame_rate))


P = TypeVar("P", AlertPrefs, CameraPrefs)


class PrefsStore(Generic[P]):
    """Thread-safe current values, loaded from and saved to the `settings` table under `prefix`."""

    def __init__(self, db: Database, prefix: str, defaults: P):
        self.db, self.prefix = db, prefix
        self._names = [f.name for f in fields(defaults)]
        self._lock = threading.RLock()
        saved = {k[len(prefix):]: v for k, v in db.get_settings().items() if k.startswith(prefix)}
        try:
            self._current: P = replace(defaults, **{k: v for k, v in saved.items() if k in self._names}).validated()
        except (SettingsError, TypeError, ValueError):
            self._current = defaults  # corrupt saved values: fall back to defaults

    def get(self) -> P:
        with self._lock:
            return self._current

    def update(self, **changes) -> tuple[P, dict]:
        unknown = set(changes) - set(self._names)
        if unknown:
            raise SettingsError(f"unknown setting(s): {', '.join(sorted(unknown))}")
        with self._lock:
            old = self._current
            new = replace(old, **{k: v for k, v in changes.items() if v is not None}).validated()
            diff = {k: (getattr(old, k), getattr(new, k)) for k in self._names if getattr(old, k) != getattr(new, k)}
            if diff:
                self.db.put_settings({self.prefix + k: getattr(new, k) for k in diff})
                self._current = new
            return new, diff


def mask_phone(number: str | None) -> str | None:
    """'+15551234567' -> '•••• 4567'. The full number is never sent to the browser."""
    digits = "".join(ch for ch in (number or "") if ch.isdigit())
    return f"•••• {digits[-4:]}" if len(digits) >= 4 else ("set" if number else None)
