"""Approval links for a waiting visitor (an AccessEngine HOLD), sent in the WhatsApp alert.

A link only opens the app's approval page. It never opens the door: the administrator, signed in with the admin
token, presses Approve or Reject there, and AccessEngine decides (resolve_hold) as for any other HOLD.

Token: "<hold id>.<expiry>.<nonce>.<a|r>.<signature>", signature = HMAC-SHA256(server key,
"<hold id>.<expiry>.<nonce>.<a|r>"): each link is bound to ONE request and ONE action (a = approve, r = reject); an
Approve link cannot reject and a Reject link cannot approve. The server key is in <data_dir>/approval.key (created on
first use, never sent anywhere). Only a hash of the nonce is stored, one row per HOLD shared by its two links: issuing
new links for the same HOLD makes the earlier ones invalid, and the first decision made with either link uses both up
(claim() is one atomic UPDATE, so two simultaneous presses cannot both decide). Links work until the HOLD's timeout.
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



ACTIONS = {"a": "approve", "r": "reject"}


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

    def _sig(self, hold_id: int, exp: int, nonce: str, act: str) -> str:
        return hmac.new(self.key, f"{hold_id}.{exp}.{nonce}.{act}".encode(), hashlib.sha256).hexdigest()[:40]

    def issue(self, hold_id: int, expires_at: float) -> dict[str, str]:
        """{"approve": token, "reject": token} for one HOLD."""
        exp = int(expires_at)
        nonce = secrets.token_urlsafe(18)
        with self.db.tx() as c:
            c.execute("INSERT INTO approval_links (hold_id, nonce_hash, created_at, expires_at) VALUES (?,?,?,?) "
                      "ON CONFLICT(hold_id) DO UPDATE SET nonce_hash = excluded.nonce_hash, created_at = excluded.created_at, "
                      "expires_at = excluded.expires_at WHERE used_at IS NULL",
                      (hold_id, hashlib.sha256(nonce.encode()).hexdigest(), self.clock(), exp))
        return {action: f"{hold_id}.{exp}.{nonce}.{act}.{self._sig(hold_id, exp, nonce, act)}" for act, action in ACTIONS.items()}

    @staticmethod
    def parse(token: str) -> tuple[int, int, str, str, str] | None:
        parts = (token or "").split(".")
        if len(token or "") > 200 or len(parts) != 5 or not parts[0].isdigit() or not parts[1].isdigit() or parts[3] not in ACTIONS:
            return None
        return int(parts[0]), int(parts[1]), parts[2], parts[3], parts[4]

    def check(self, token: str) -> dict:
        """The link's row plus its signed "action" when the token is genuine.
        Raises ApprovalError: 404 unknown / forged / modified, 409 already used, 410 expired."""
        p = self.parse(token)
        if p is None:
            raise ApprovalError(404, "this approval link is not valid")
        hold_id, exp, nonce, act, sig = p
        if not hmac.compare_digest(sig, self._sig(hold_id, exp, nonce, act)):
            raise ApprovalError(404, "this approval link is not valid")
        row = self.db.one("SELECT * FROM approval_links WHERE hold_id = ?", (hold_id,))
        if row is None:
            raise ApprovalError(404, "this approval link was replaced or is not valid")
        if row["used_at"] is not None:  # the signature is ours: say what happened to this request
            raise ApprovalError(409, f"this approval link was already used ({row['used_action']})")
        if not hmac.compare_digest(row["nonce_hash"], hashlib.sha256(nonce.encode()).hexdigest()) or int(row["expires_at"]) != exp:
            raise ApprovalError(404, "this approval link was replaced or is not valid")
        if self.clock() > exp:
            raise ApprovalError(410, "this approval link has expired; the door stays closed")
        return {**row, "action": ACTIONS[act]}

    def claim(self, hold_id: int, action: str, actor: str) -> bool:
        """Mark the link used, once (False when another request used it first)."""
        with self.db.tx() as c:
            return c.execute("UPDATE approval_links SET used_at = ?, used_action = ?, used_by = ? WHERE hold_id = ? AND used_at IS NULL",
                             (self.clock(), action, actor, hold_id)).rowcount == 1

    def unclaim(self, hold_id: int) -> None:
        with self.db.tx() as c:
            c.execute("UPDATE approval_links SET used_at = NULL, used_action = NULL, used_by = NULL WHERE hold_id = ?", (hold_id,))


# ---- state of a WhatsApp approval request, read from what the database recorded (never stored separately, so it cannot
# disagree with the decision itself). The approval row's claim and AccessEngine's decision are the two facts:
#   PENDING     not answered, still within the HOLD timeout
#   PROCESSING  an answer was claimed (one-time use spent) and AccessEngine has not recorded the decision yet
#   APPROVED    AccessEngine recorded the administrator's ALLOW        DENIED  ... the administrator's DENY
#   EXPIRED     nobody answered in time
#   FAILED      an answer was claimed but no decision was recorded (crash or error); the request ended with the door closed
STATES = ("PENDING", "PROCESSING", "APPROVED", "DENIED", "EXPIRED", "FAILED")


def request_state(db: Database, hold_id: int, now: float, timeout_s: float) -> str | None:
    hold = db.one("SELECT created_at, outcome, hold_state FROM access_decisions WHERE id = ?", (hold_id,))
    if hold is None or hold["outcome"] != "HOLD":
        return None
    link = db.one("SELECT used_at FROM approval_links WHERE hold_id = ?", (hold_id,))
    final = db.one("SELECT outcome, kind FROM access_decisions WHERE parent_id = ? ORDER BY id DESC LIMIT 1", (hold_id,))
    if final is not None and final["kind"] != "TIMEOUT":
        return "APPROVED" if final["outcome"] == "ALLOW" else "DENIED"
    open_ = hold["hold_state"] == "pending" and now <= hold["created_at"] + timeout_s
    if link is not None and link["used_at"] is not None:
        return "PROCESSING" if open_ else "FAILED"
    return "PENDING" if open_ else "EXPIRED"


def stuck_claims(db: Database) -> list[int]:
    """Requests whose answer was claimed but never decided (the backend stopped in between): they cannot be answered again
    (one-time use) and end as FAILED with the door closed. Listed at start so the administrator is told."""
    rows = db.query("SELECT l.hold_id FROM approval_links l JOIN access_decisions h ON h.id = l.hold_id "
                    "WHERE l.used_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM access_decisions d WHERE d.parent_id = l.hold_id "
                    "AND d.kind != 'TIMEOUT')")
    return [r["hold_id"] for r in rows]
