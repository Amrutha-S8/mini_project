"""Guest permission rules (pure functions, no I/O). AccessEngine calls `refusal()` before every guest ALLOW.

A guest row passes only when ALL of these hold:
  status is 'active'                     (not deactivated, not revoked)
  valid_from <= now                      (permission has started)
  valid_until is NULL or now < valid_until   (not expired; NULL only for recurring access)
  access_mode 'once' and uses == 0, or 'recurring'
  the current local time is inside the schedule, when one is set (same rules as members)
"""

from __future__ import annotations

from datetime import datetime

from ..access.schedule import within_schedule


def refusal(guest: dict | None, now: float, when: datetime) -> str | None:
    """None when the guest may enter now; otherwise the reason AccessEngine records with the DENY."""
    if guest is None:
        return "matched guest record no longer exists"
    name = guest.get("name") or "guest"
    status = guest.get("status")
    if status == "revoked":
        return f"{name} (guest): access was revoked"
    if status != "active":
        return f"{name} (guest) is deactivated"
    if guest.get("valid_from") is None or now < float(guest["valid_from"]):
        return f"{name} (guest): permission has not started yet"
    until = guest.get("valid_until")
    if until is not None and now >= float(until):
        return f"{name} (guest): permission expired"
    if until is None and guest.get("access_mode") != "recurring":
        return f"{name} (guest): one-time permission without an end date"  # never created by the API; refuse if found
    if guest.get("access_mode") == "once" and int(guest.get("uses") or 0) >= 1:
        return f"{name} (guest): one-time access already used"
    if not within_schedule(guest.get("schedule"), when):
        return f"{name} (guest) is outside their allowed days and hours"
    return None


def state(guest: dict, now: float, when: datetime) -> str:
    """Display state for the homeowner: active | scheduled | expired | used | revoked | deactivated | outside_hours."""
    if guest["status"] == "revoked":
        return "revoked"
    if guest["status"] != "active":
        return "deactivated"
    if now < float(guest["valid_from"]):
        return "scheduled"
    if guest.get("valid_until") is not None and now >= float(guest["valid_until"]):
        return "expired"
    if guest["access_mode"] == "once" and int(guest.get("uses") or 0) >= 1:
        return "used"
    if not within_schedule(guest.get("schedule"), when):
        return "outside_hours"
    return "active"
