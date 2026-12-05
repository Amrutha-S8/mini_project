"""Approval links for a waiting visitor (an AccessEngine HOLD), sent in the WhatsApp alert.

A link only opens the app's approval page. It never opens the door: the administrator, signed in with the admin
token, presses Approve or Reject there, and AccessEngine decides (resolve_hold) as for any other HOLD.

Token: "<hold id>.<expiry>.<nonce>.<signature>", signature = HMAC-SHA256(server key, "<hold id>.<expiry>.<nonce>"),
server key in <data_dir>/approval.key (created on first use, never sent anywhere). Only a hash of the nonce is
stored, one link per HOLD: issuing a new link for the same HOLD makes the earlier one invalid. A link works until the
HOLD's own timeout, and once: the first decision made with it uses it up.
"""

from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import time
from pathlib import Path
from typing import Callable

from .db import Database



class ApprovalError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


def _key(data_dir: Path) -> bytes:
    p = Path(data_dir) / "approval.key"
    if not p.is_file():
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(secrets.token_bytes(32))
        try:
            os.chmod(p, 0o600)
        except OSError:
            pass
    return p.read_bytes()


class ApprovalLinks:
    def __init__(self, db: Database, data_dir: Path, clock: Callable[[], float] = time.time):
        self.db, self.clock = db, clock
        self.key = _key(data_dir)  # the approval_links table is part of the database schema (db.py)

    def _sig(self, hold_id: int, exp: int, nonce: str) -> str:
        return hmac.new(self.key, f"{hold_id}.{exp}.{nonce}".encode(), hashlib.sha256).hexdigest()[:40]

    def issue(self, hold_id: int, expires_at: float) -> str:
        exp = int(expires_at)
        nonce = secrets.token_urlsafe(18)
        with self.db.tx() as c:
            c.execute("INSERT INTO approval_links (hold_id, nonce_hash, created_at, expires_at) VALUES (?,?,?,?) "
                      "ON CONFLICT(hold_id) DO UPDATE SET nonce_hash = excluded.nonce_hash, created_at = excluded.created_at, "
                      "expires_at = excluded.expires_at WHERE used_at IS NULL",
                      (hold_id, hashlib.sha256(nonce.encode()).hexdigest(), self.clock(), exp))
        return f"{hold_id}.{exp}.{nonce}.{self._sig(hold_id, exp, nonce)}"

    def check(self, token: str) -> dict:
        """The link's row when the token is genuine. Raises ApprovalError: 404 unknown / forged, 410 expired, 409 used."""
        parts = (token or "").split(".")
        if len(parts) != 4 or not parts[0].isdigit() or not parts[1].isdigit() or len(token) > 200:
            raise ApprovalError(404, "this approval link is not valid")
        hold_id, exp, nonce, sig = int(parts[0]), int(parts[1]), parts[2], parts[3]
        if not hmac.compare_digest(sig, self._sig(hold_id, exp, nonce)):
            raise ApprovalError(404, "this approval link is not valid")
        row = self.db.one("SELECT * FROM approval_links WHERE hold_id = ?", (hold_id,))
        if row is None or not hmac.compare_digest(row["nonce_hash"], hashlib.sha256(nonce.encode()).hexdigest()) or int(row["expires_at"]) != exp:
            raise ApprovalError(404, "this approval link was replaced or is not valid")
        if row["used_at"] is not None:
            raise ApprovalError(409, f"this approval link was already used ({row['used_action']})")
        if self.clock() > exp:
            raise ApprovalError(410, "this approval link has expired; the door stays closed")
        return row

    def claim(self, hold_id: int, action: str, actor: str) -> bool:
        """Mark the link used, once (False when another request used it first)."""
        with self.db.tx() as c:
            return c.execute("UPDATE approval_links SET used_at = ?, used_action = ?, used_by = ? WHERE hold_id = ? AND used_at IS NULL",
                             (self.clock(), action, actor, hold_id)).rowcount == 1

    def unclaim(self, hold_id: int) -> None:
        with self.db.tx() as c:
            c.execute("UPDATE approval_links SET used_at = NULL, used_action = NULL, used_by = NULL WHERE hold_id = ?", (hold_id,))
