"""Signed HttpOnly admin session cookies and one-time phone pairing codes.

Never stores, returns, logs, or embeds SHS_ADMIN_TOKEN anywhere:
- Signing key lives in <data_dir>/session.key (created on first use, chmod 0600).
- Session cookie value: "<exp>.<sid>.<hmac_sha256>".
- Pairing codes are random 192-bit URL-safe tokens stored only as SHA-256 hashes in memory,
  valid for 5 minutes and consumed atomically on first POST use.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import os
import secrets
import shutil
import subprocess
import threading
import time
from pathlib import Path
from typing import Callable, Optional

log = logging.getLogger("shs.auth")

COOKIE_NAME = "shs_admin_session"
SESSION_TTL_S = 30 * 86400  # 30 days
PAIR_TTL_S = 300  # 5 minutes
_MAX_PAIR_CODES = 20


def _load_key(data_dir: Path) -> bytes:
    p = Path(data_dir) / "session.key"
    if not p.is_file():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(secrets.token_bytes(32))
        try:
            os.chmod(p, 0o600)
        except OSError:
            pass
    return p.read_bytes()


class AdminSessions:
    def __init__(self, data_dir: Path, clock: Callable[[], float] = time.time, ttl_s: int = SESSION_TTL_S):
        self.clock = clock
        self.ttl_s = ttl_s
        self._key = _load_key(data_dir)
        self._lock = threading.Lock()
        self._pair_hashes: dict[str, float] = {}  # sha256(code) -> expires_at

    def _sign(self, exp: int, sid: str) -> str:
        return hmac.new(self._key, f"{exp}.{sid}".encode(), hashlib.sha256).hexdigest()

    def mint_cookie(self, ttl_s: Optional[int] = None) -> tuple[str, int]:
        """Return (cookie_value, max_age_s)."""
        max_age = int(self.ttl_s if ttl_s is None else ttl_s)
        exp = int(self.clock()) + max_age
        sid = secrets.token_urlsafe(16)
        return f"{exp}.{sid}.{self._sign(exp, sid)}", max_age

    def verify_cookie(self, value: Optional[str]) -> bool:
        """Return True iff the cookie has a valid signature and has not expired."""
        if not value or len(value) > 200:
            return False
        parts = value.split(".")
        if len(parts) != 3 or not parts[0].isdigit():
            return False
        exp, sid, sig = int(parts[0]), parts[1], parts[2]
        if not sid or len(sig) != 64:
            return False
        if not hmac.compare_digest(sig, self._sign(exp, sid)):
            return False
        return self.clock() <= exp

    def _prune_locked(self, now: float) -> None:
        expired = [h for h, exp in self._pair_hashes.items() if now > exp]
        for h in expired:
            self._pair_hashes.pop(h, None)

    def issue_pair_code(self, ttl_s: int = PAIR_TTL_S) -> tuple[str, int]:
        """Create a single-use pairing code and return (code, expires_in_s). Stores only its SHA-256 hash."""
        code = secrets.token_urlsafe(24)
        digest = hashlib.sha256(code.encode()).hexdigest()
        now = self.clock()
        with self._lock:
            self._prune_locked(now)
            if len(self._pair_hashes) >= _MAX_PAIR_CODES:
                # Evict oldest expiry first to bound memory
                oldest = min(self._pair_hashes, key=self._pair_hashes.get)
                self._pair_hashes.pop(oldest, None)
            self._pair_hashes[digest] = now + ttl_s
        return code, int(ttl_s)

    def consume_pair_code(self, code: Optional[str]) -> bool:
        """Atomically verify and delete a single-use pairing code. Returns True at most once."""
        if not code or len(code) > 128:
            return False
        digest = hashlib.sha256(code.encode()).hexdigest()
        now = self.clock()
        with self._lock:
            self._prune_locked(now)
            matched: Optional[str] = None
            for stored in self._pair_hashes:
                if hmac.compare_digest(stored, digest):
                    matched = stored
            if matched is None:
                return False
            exp = self._pair_hashes.pop(matched)
            return now <= exp


def qr_data_url(text: str, node: str | None = None) -> Optional[str]:
    """Generate a PNG data URL QR code using the existing bridge qrcode package (no new deps)."""
    base_dir = Path(__file__).resolve().parent.parent
    candidates = [
        base_dir / "whatsapp_bridge" / "node_modules" / "qrcode",
        base_dir / "baileys_bridge" / "node_modules" / "qrcode",
    ]
    pkg = next((p for p in candidates if p.is_dir()), None)
    node_bin = node or shutil.which("node")
    if pkg is None or not node_bin:
        return None
    script = (
        "const QR = require(process.argv[1]);"
        "QR.toDataURL(process.argv[2], {margin: 1, width: 220})"
        ".then(u => process.stdout.write(u))"
        ".catch(() => process.exit(1));"
    )
    try:
        res = subprocess.run(
            [node_bin, "-e", script, str(pkg), text],
            capture_output=True,
            text=True,
            timeout=5,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except (OSError, subprocess.SubprocessError) as e:
        log.warning("QR generation failed: %s", type(e).__name__)
        return None
    out = res.stdout.strip()
    return out if res.returncode == 0 and out.startswith("data:image/png;base64,") else None
