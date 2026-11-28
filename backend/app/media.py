"""Signed, short-lived links to one event snapshot, for Twilio to fetch as WhatsApp media.

Twilio downloads MediaUrl from the internet, so this only works when SHS_PUBLIC_BASE_URL is an https address that
reaches the backend (for example a tunnel). The link:
* names one event, expires after 15 minutes, and carries an HMAC-SHA256 signature keyed from the admin token
  (no admin token = no links),
* serves only the snapshot file recorded for that event, never a path from the request,
* is the only route that needs no token; every fetch is written to the audit log.
"""

from __future__ import annotations

import hashlib
import hmac

MEDIA_TTL_S = 900


def _key(admin_token: str) -> bytes:
    return hashlib.sha256(b"shs-media-v1:" + admin_token.encode()).digest()


def sign(admin_token: str, event_id: int, exp: int) -> str:
    return hmac.new(_key(admin_token), f"{event_id}.{exp}".encode(), hashlib.sha256).hexdigest()


def signed_snapshot_url(base: str, admin_token: str, event_id: int, now: float) -> str:
    exp = int(now + MEDIA_TTL_S)
    return f"{base}/api/media/snapshot/{event_id}.jpg?exp={exp}&sig={sign(admin_token, event_id, exp)}"


def check(admin_token: str | None, event_id: int, exp: int, sig: str, now: float) -> bool:
    if not admin_token or now > exp or exp - now > MEDIA_TTL_S + 5:
        return False
    return hmac.compare_digest(sig.encode(), sign(admin_token, event_id, exp).encode())  # bytes: non-ASCII is a mismatch, not an error
