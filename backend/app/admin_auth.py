"""Signed HttpOnly admin session cookies and one-time phone pairing codes.

Never stores, returns, logs, or embeds SHS_ADMIN_TOKEN anywhere:
- Signing key lives in <data_dir>/session.key (created on first use, chmod 0600).
- Session cookie value: "<exp>.<sid>.<hmac_sha256>".
- Pairing codes are random 192-bit URL-safe tokens stored only as SHA-256 hashes (persisted
  as hashes across restarts), valid for 24 hours and consumed atomically on first POST use.
"""

from __future__ import annotations

import hashlib
import hmac
import json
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
SESSION_TTL_S = 24 * 3600  # 24 hours (86400 s; server-enforced mobile pairing validity)
PAIR_TTL_S = 24 * 3600  # 24 hours (86400 s / 1,440 minutes; server-enforced QR validity)
_MAX_PAIR_CODES = 20
_MAX_SESSIONS = 32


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
        self.data_dir = Path(data_dir)
        self.clock = clock
        self.ttl_s = ttl_s
        self._key = _load_key(self.data_dir)
        self._sessions_file = self.data_dir / "admin_sessions.json"
        self._pairs_file = self.data_dir / "admin_pair_codes.json"
        self._lock = threading.Lock()
        self._pair_hashes: dict[str, dict] = {}  # sha256(code) -> {created_at, expires_at}
        self._sessions: dict[str, dict] = {}  # sid -> {created_at, expires_at, label}
        self._qr_state: str = "none"  # none | waiting | expired | revoked
        self._session_state: str = "none"  # none | active | expired | revoked
        self._load_sessions()
        self._load_pairs()

    def _load_sessions(self) -> None:
        if not self._sessions_file.is_file():
            return
        try:
            raw = json.loads(self._sessions_file.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return
        if not isinstance(raw, dict):
            return
        now = self.clock()
        kept: dict[str, dict] = {}
        had_expired = False
        for k, v in raw.items():
            if isinstance(k, str) and isinstance(v, dict) and isinstance(v.get("expires_at"), (int, float)):
                if now <= float(v["expires_at"]):
                    kept[k] = v
                else:
                    had_expired = True
        self._sessions = kept
        if self._sessions:
            self._session_state = "active"
        elif had_expired:
            self._session_state = "expired"

    def _load_pairs(self) -> None:
        if not self._pairs_file.is_file():
            return
        try:
            raw = json.loads(self._pairs_file.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return
        if not isinstance(raw, dict):
            return
        now = self.clock()
        kept: dict[str, dict] = {}
        had_expired = False
        for h, v in raw.items():
            if isinstance(h, str) and isinstance(v, dict) and isinstance(v.get("expires_at"), (int, float)):
                if now <= float(v["expires_at"]):
                    kept[h] = {"created_at": float(v.get("created_at") or now), "expires_at": float(v["expires_at"])}
                else:
                    had_expired = True
        self._pair_hashes = kept
        if self._pair_hashes:
            self._qr_state = "waiting"
        elif had_expired:
            self._qr_state = "expired"

    def _save_pairs_locked(self) -> None:
        self._pairs_file.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._pairs_file.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._pair_hashes), encoding="utf-8")
        try:
            os.chmod(tmp, 0o600)
        except OSError:
            pass
        tmp.replace(self._pairs_file)

    def _save_sessions_locked(self) -> None:
        self._sessions_file.parent.mkdir(parents=True, exist_ok=True)
        tmp = self._sessions_file.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._sessions), encoding="utf-8")
        try:
            os.chmod(tmp, 0o600)
        except OSError:
            pass
        tmp.replace(self._sessions_file)

    def _prune_sessions_locked(self, now: float) -> bool:
        expired = [k for k, v in self._sessions.items() if now > float(v.get("expires_at", 0))]
        for k in expired:
            self._sessions.pop(k, None)
        if expired and not self._sessions:
            self._session_state = "expired"
        elif self._sessions:
            self._session_state = "active"
        return bool(expired)

    def _sign(self, exp: int, sid: str) -> str:
        return hmac.new(self._key, f"{exp}.{sid}".encode(), hashlib.sha256).hexdigest()

    def _parse_valid_cookie(self, value: Optional[str]) -> tuple[int, str] | None:
        if not value or len(value) > 200:
            return None
        parts = value.split(".")
        if len(parts) != 3 or not parts[0].isdigit():
            return None
        exp, sid, sig = int(parts[0]), parts[1], parts[2]
        if not sid or len(sig) != 64:
            return None
        if not hmac.compare_digest(sig, self._sign(exp, sid)):
            return None
        now = self.clock()
        if now > exp:
            return None
        with self._lock:
            pruned = self._prune_sessions_locked(now)
            rec = self._sessions.get(sid)
            if pruned:
                self._save_sessions_locked()
            if rec is None or now > float(rec.get("expires_at", 0)):
                return None
        return exp, sid

    def mint_cookie(self, ttl_s: Optional[int] = None, label: str = "mobile") -> tuple[str, int]:
        """Return (cookie_value, max_age_s) and persist active session server-side."""
        max_age = int(self.ttl_s if ttl_s is None else ttl_s)
        now = int(self.clock())
        exp = now + max_age
        sid = secrets.token_urlsafe(16)
        clean_label = str(label or "mobile")[:60]
        with self._lock:
            self._prune_sessions_locked(float(now))
            while len(self._sessions) >= _MAX_SESSIONS:
                oldest = min(self._sessions, key=lambda k: float(self._sessions[k].get("created_at", 0)))
                self._sessions.pop(oldest, None)
            self._sessions[sid] = {"created_at": now, "expires_at": exp, "label": clean_label}
            self._session_state = "active"
            self._save_sessions_locked()
        return f"{exp}.{sid}.{self._sign(exp, sid)}", max_age

    def verify_cookie(self, value: Optional[str]) -> bool:
        """Return True iff the cookie has a valid signature, active server record, and has not expired."""
        return self._parse_valid_cookie(value) is not None

    def session_info(self, value: Optional[str]) -> Optional[dict]:
        """Return safe expiration metadata when the cookie is valid, else None."""
        parsed = self._parse_valid_cookie(value)
        if not parsed:
            return None
        exp, sid = parsed
        now = self.clock()
        return {"id": sid[:8], "expires_at": exp, "remaining_s": max(0, int(exp - now))}

    def revoke_cookie(self, value: Optional[str]) -> bool:
        """Invalidate the session corresponding to `value` server-side."""
        parsed = self._parse_valid_cookie(value)
        if not parsed:
            return False
        _, sid = parsed
        with self._lock:
            removed = self._sessions.pop(sid, None) is not None
            if removed:
                if not self._sessions:
                    self._session_state = "revoked"
                self._save_sessions_locked()
            return removed

    def revoke_all(self) -> int:
        """Revoke all paired mobile admin sessions and pending pairing codes on the server."""
        with self._lock:
            count = len(self._sessions)
            self._sessions.clear()
            self._pair_hashes.clear()
            self._session_state = "revoked"
            self._qr_state = "revoked"
            self._save_sessions_locked()
            self._save_pairs_locked()
            return count

    def list_sessions(self) -> list[dict]:
        """Non-secret list of currently active paired sessions and remaining validity."""
        now = self.clock()
        with self._lock:
            if self._prune_sessions_locked(now):
                self._save_sessions_locked()
            items = [
                {
                    "id": sid[:8],
                    "label": str(rec.get("label") or "mobile"),
                    "created_at": rec.get("created_at"),
                    "expires_at": rec.get("expires_at"),
                    "remaining_s": max(0, int(float(rec["expires_at"]) - now)),
                }
                for sid, rec in self._sessions.items()
            ]
        items.sort(key=lambda x: float(x.get("created_at") or 0), reverse=True)
        return items

    def _prune_locked(self, now: float) -> bool:
        expired = [h for h, rec in self._pair_hashes.items() if now > float(rec.get("expires_at", 0))]
        for h in expired:
            self._pair_hashes.pop(h, None)
        if expired and not self._pair_hashes:
            self._qr_state = "expired"
        elif self._pair_hashes:
            self._qr_state = "waiting"
        return bool(expired)

    def issue_pair_code(self, ttl_s: int = PAIR_TTL_S) -> tuple[str, int]:
        """Create a single-use pairing code and return (code, expires_in_s). Stores only its SHA-256 hash."""
        code = secrets.token_urlsafe(24)
        digest = hashlib.sha256(code.encode()).hexdigest()
        now = float(self.clock())
        with self._lock:
            self._prune_locked(now)
            if len(self._pair_hashes) >= _MAX_PAIR_CODES:
                oldest = min(self._pair_hashes, key=lambda h: float(self._pair_hashes[h].get("expires_at", 0)))
                self._pair_hashes.pop(oldest, None)
            self._pair_hashes[digest] = {"created_at": now, "expires_at": now + int(ttl_s)}
            self._qr_state = "waiting"
            self._save_pairs_locked()
        return code, int(ttl_s)

    def pair_code_info(self, code: Optional[str]) -> Optional[dict]:
        """Read-only check of a pairing code without consuming it; returns timing metadata when valid."""
        if not code or len(code) > 128:
            return None
        digest = hashlib.sha256(code.encode()).hexdigest()
        now = float(self.clock())
        with self._lock:
            pruned = self._prune_locked(now)
            if pruned:
                self._save_pairs_locked()
            matched: Optional[str] = None
            for stored in self._pair_hashes:
                if hmac.compare_digest(stored, digest):
                    matched = stored
            if matched is None:
                return None
            rec = self._pair_hashes[matched]
            exp = float(rec["expires_at"])
            if now > exp:
                return None
            return {
                "valid": True,
                "created_at": int(rec["created_at"]),
                "expires_at": int(exp),
                "remaining_s": max(0, int(exp - now)),
                "session_ttl_s": int(self.ttl_s),
            }

    def pair_status(self) -> dict:
        """Non-secret overview of active pairing QR and session states (zero tokens or hashes)."""
        now = float(self.clock())
        with self._lock:
            if self._prune_sessions_locked(now):
                self._save_sessions_locked()
            if self._prune_locked(now):
                self._save_pairs_locked()
            pending_qr = None
            if self._pair_hashes:
                newest = max(self._pair_hashes.values(), key=lambda r: float(r.get("created_at", 0)))
                exp = float(newest["expires_at"])
                pending_qr = {
                    "created_at": int(newest["created_at"]),
                    "expires_at": int(exp),
                    "remaining_s": max(0, int(exp - now)),
                }
            return {
                "pair_ttl_s": PAIR_TTL_S,
                "session_ttl_s": int(self.ttl_s),
                "qr_state": self._qr_state,
                "session_state": self._session_state,
                "pending_qr": pending_qr,
            }

    def consume_pair_code(self, code: Optional[str]) -> bool:
        """Atomically verify and delete a single-use pairing code. Returns True at most once."""
        if not code or len(code) > 128:
            return False
        digest = hashlib.sha256(code.encode()).hexdigest()
        now = float(self.clock())
        with self._lock:
            pruned = self._prune_locked(now)
            matched: Optional[str] = None
            for stored in self._pair_hashes:
                if hmac.compare_digest(stored, digest):
                    matched = stored
            if matched is None:
                if pruned:
                    self._save_pairs_locked()
                return False
            rec = self._pair_hashes.pop(matched)
            exp = float(rec["expires_at"])
            self._qr_state = "none" if now <= exp else "expired"
            self._save_pairs_locked()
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
