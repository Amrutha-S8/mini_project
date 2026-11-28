"""Authenticated MJPEG view of the entrance camera for other devices (phone, second screen, the 3D scene).

The webcam is opened by the Live Monitoring page on the laptop, which sends frames to /ws/camera. This module
re-serves the newest of those frames as `multipart/x-mixed-replace` (MJPEG), which any <img> tag can show.

Access: always needs the admin token, even from this computer. Because an <img> cannot send an Authorization
header, the client first calls POST /api/camera/stream-ticket with the token and gets a ticket:
* HMAC-SHA256 over camera id + expiry, with a secret that exists only in this backend process,
* valid 60 s to START one stream and single use (a used ticket is refused); a stream ends after 10 minutes,
* `ticket=` values are redacted from the server log like `token=`.
At most 3 viewers at once. Viewing is read-only: it never feeds frames to recognition or AccessEngine.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import secrets
import threading
import time
from typing import Callable

TICKET_TTL_S = 60.0
STREAM_MAX_S = 600.0
MAX_VIEWERS = 3
BOUNDARY = "shsframe"


class StreamTickets:
    def __init__(self, clock: Callable[[], float] = time.time):
        self._key = secrets.token_bytes(32)
        self.clock = clock
        self._used: dict[str, float] = {}  # nonce -> expiry
        self._lock = threading.Lock()

    def issue(self, camera_id: str) -> tuple[str, float]:
        exp = self.clock() + TICKET_TTL_S
        body = f"{camera_id}|{exp:.0f}|{secrets.token_hex(6)}"
        sig = hmac.new(self._key, body.encode(), hashlib.sha256).hexdigest()[:32]
        return base64.urlsafe_b64encode(f"{body}|{sig}".encode()).decode().rstrip("="), exp

    def check(self, ticket: str, camera_id: str) -> bool:
        try:
            raw = base64.urlsafe_b64decode(ticket + "=" * (-len(ticket) % 4)).decode()
            cam, exp, nonce, sig = raw.split("|")
        except (ValueError, UnicodeDecodeError):
            return False
        good = hmac.new(self._key, f"{cam}|{exp}|{nonce}".encode(), hashlib.sha256).hexdigest()[:32]
        now = self.clock()
        if not (hmac.compare_digest(sig, good) and cam == camera_id and now <= float(exp)):
            return False
        with self._lock:
            self._used = {n: e for n, e in self._used.items() if e >= now}
            if nonce in self._used:
                return False  # single use
            self._used[nonce] = float(exp)
        return True


class Viewers:
    """Viewer slots as leases. A lease ends when its stream ends, or at the latest STREAM_MAX_S + 30 s after it began,
    so a client that disconnects before the first frame (the generator never runs) cannot keep a slot forever."""

    def __init__(self, limit: int = MAX_VIEWERS, clock: Callable[[], float] = time.monotonic):
        self.limit, self.clock, self._lock = limit, clock, threading.Lock()
        self._leases: dict[int, float] = {}
        self._next = 0

    @property
    def n(self) -> int:
        with self._lock:
            self._purge()
            return len(self._leases)

    def _purge(self) -> None:
        cutoff = self.clock() - (STREAM_MAX_S + 30)
        self._leases = {k: t for k, t in self._leases.items() if t >= cutoff}

    def acquire(self) -> int | None:
        with self._lock:
            self._purge()
            if len(self._leases) >= self.limit:
                return None
            self._next += 1
            self._leases[self._next] = self.clock()
            return self._next

    def release(self, lease: int | None = None) -> None:
        with self._lock:
            if lease is None and self._leases:
                lease = min(self._leases)
            self._leases.pop(lease, None)


async def mjpeg(latest: Callable[[], tuple[float, bytes] | None], fps: float, viewers: Viewers, limit: int | None = None,
                max_seconds: float = STREAM_MAX_S, lease: int | None = None):
    """Yield MJPEG parts with the newest frame, at most `fps` per second, until the time or frame limit."""
    sent, last_ts, start = 0, None, time.monotonic()
    try:
        while time.monotonic() - start < max_seconds and (limit is None or sent < limit):
            cur = latest()
            if cur is not None and cur[0] != last_ts:
                last_ts, jpeg = cur
                yield (f"--{BOUNDARY}\r\nContent-Type: image/jpeg\r\nContent-Length: {len(jpeg)}\r\n\r\n").encode() + jpeg + b"\r\n"
                sent += 1
            await asyncio.sleep(1.0 / max(1.0, fps))
    finally:
        viewers.release(lease)
