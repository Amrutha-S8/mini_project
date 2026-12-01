"""One-time codes for visitors: 6 random digits, stored only as a salted HMAC, single use, short-lived.

* Generated with `secrets` (cryptographic randomness).
* Stored as HMAC-SHA256(server key, salt + code). The server key is a random file in the data folder (data/otp.key,
  readable only by this user where the OS supports it), so a copy of the database alone does not allow checking codes.
* Expire after `otp_ttl_s` (5 minutes), lock after `otp_max_attempts` wrong tries, and a new code replaces the old one.
* The code is never written to the database, the event log, the notification log or an API response. It exists only
  in the SMS text sent to the visitor's phone.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
from pathlib import Path

from ..db import Database

CODE = re.compile(r"^\d{6}$")


class OtpError(Exception):
    pass


def load_key(data_dir: Path) -> bytes:
    path = Path(data_dir) / "otp.key"
    if path.is_file():
        key = bytes.fromhex(path.read_text().strip())
        if len(key) >= 32:
            return key
    path.parent.mkdir(parents=True, exist_ok=True)
    key = secrets.token_bytes(32)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(key.hex())
    return key


def new_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _digest(key: bytes, salt: str, code: str) -> str:
    return hmac.new(key, f"{salt}:{code}".encode(), hashlib.sha256).hexdigest()


class OtpStore:
    def __init__(self, db: Database, key: bytes, ttl_s: float, max_attempts: int):
        self.db, self.key, self.ttl_s, self.max_attempts = db, key, ttl_s, max_attempts

    def issue(self, request_id: int, now: float) -> str:
        """Create a new code for the request (earlier codes stop working) and return it, for the SMS only."""
        code, salt = new_code(), secrets.token_hex(16)
        with self.db.tx() as c:
            c.execute("UPDATE otp_codes SET state = 'superseded' WHERE request_id = ? AND state = 'active'", (request_id,))
            c.execute("INSERT INTO otp_codes (request_id, created_at, code_hash, salt, expires_at, max_attempts, state) "
                      "VALUES (?,?,?,?,?,?,'active')", (request_id, now, _digest(self.key, salt, code), salt, now + self.ttl_s, self.max_attempts))
        return code

    def withdraw(self, request_id: int) -> None:
        """The SMS could not be sent: the code must not stay usable."""
        with self.db.tx() as c:
            c.execute("UPDATE otp_codes SET state = 'superseded' WHERE request_id = ? AND state = 'active'", (request_id,))

    def active(self, request_id: int) -> dict | None:
        return self.db.one("SELECT id, created_at, expires_at, attempts, max_attempts FROM otp_codes WHERE request_id = ? AND state = 'active' "
                           "ORDER BY id DESC LIMIT 1", (request_id,))

    def verify(self, request_id: int, code: str, now: float) -> tuple[bool, str, int]:
        """(ok, message, attempts left). Every try is counted inside one transaction, so parallel guesses cannot exceed the limit."""
        code = (code or "").strip()
        with self.db.tx() as c:
            row = c.execute("SELECT * FROM otp_codes WHERE request_id = ? AND state = 'active' ORDER BY id DESC LIMIT 1", (request_id,)).fetchone()
            if row is None:
                return False, "no valid code: request a new code", 0
            if now >= row["expires_at"]:
                c.execute("UPDATE otp_codes SET state = 'expired' WHERE id = ?", (row["id"],))
                return False, "the code has expired: request a new code", 0
            attempts = row["attempts"] + 1
            left = row["max_attempts"] - attempts
            good = bool(CODE.match(code)) and hmac.compare_digest(_digest(self.key, row["salt"], code), row["code_hash"])
            if good:
                c.execute("UPDATE otp_codes SET state = 'used', used_at = ?, attempts = ? WHERE id = ?", (now, attempts, row["id"]))
                return True, "code verified", left
            state = "locked" if left <= 0 else "active"
            c.execute("UPDATE otp_codes SET attempts = ?, state = ? WHERE id = ?", (attempts, state, row["id"]))
        if left <= 0:
            return False, "too many wrong codes: this code no longer works, request a new code", 0
        return False, f"wrong code ({left} {'try' if left == 1 else 'tries'} left)", left

    def expire_old(self, now: float) -> int:
        with self.db.tx() as c:
            return c.execute("UPDATE otp_codes SET state = 'expired' WHERE state = 'active' AND expires_at <= ?", (now,)).rowcount
