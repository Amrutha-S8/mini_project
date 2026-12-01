"""Visitor requests and guest management.

First visit:   unknown face (AccessEngine DENY, door locked) -> visitor enters name, mobile, purpose -> one-time code by SMS
               -> code verified -> homeowner approves (sets the permission) or rejects -> visitor consents (or declines) to
               face registration -> five-angle face scan -> registered guest.
Later visits:  the camera recognises the guest -> AccessEngine checks the permission -> ALLOW / DENY. No code, no approval.
Fallback:      face uncertain or not registered -> the guest asks for a one-time code -> AccessEngine.otp_entry decides.

This service never unlocks anything and never creates decisions. It records the steps, sends the codes and hands the
evidence (a verified code, an approval) to AccessEngine, which re-reads it from the database before deciding.
"""

from __future__ import annotations

import hashlib
import hmac
import logging
import re
import secrets
import time
from datetime import datetime
from typing import Callable

from ..access.engine import AccessEngine, GuestAccessError
from ..db import Database
from . import permission
from .otp import OtpStore, load_key
from .store import (delete_guest_faces, get_guest, get_request, guest_by_phone, guest_visits, list_guests, mask_phone,
                    normalize_phone, public_request, update_guest)
from .store import create_guest as _create_guest

log = logging.getLogger("shs.guests")

HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
OPEN_STATES = ("otp_sent", "otp_failed", "verified")
MAX_VALID_DAYS = 366


class VisitorError(Exception):
    def __init__(self, status: int, message: str, **extra):
        super().__init__(message)
        self.status, self.message, self.extra = status, message, extra


def _text(value, field: str, max_len: int, required: bool) -> str | None:
    v = " ".join(str(value or "").split())
    if any(ord(ch) < 32 for ch in v):
        raise VisitorError(422, f"{field} contains control characters")
    if required and not v:
        raise VisitorError(422, f"{field} is required")
    if len(v) > max_len:
        raise VisitorError(422, f"{field} must be at most {max_len} characters")
    return v or None


def validate_schedule(s) -> dict | None:
    if s in (None, {}, ""):
        return None
    if not isinstance(s, dict) or set(s) - {"days", "start", "end"}:
        raise VisitorError(422, "schedule must be {days, start, end}")
    days, start, end = s.get("days"), s.get("start"), s.get("end")
    if days is not None and (not isinstance(days, list) or not days or any(not isinstance(d, int) or d not in range(7) for d in days)):
        raise VisitorError(422, "schedule.days must be a non-empty list of 0..6 (Monday=0)")
    for k, v in (("start", start), ("end", end)):
        if v is not None and (not isinstance(v, str) or not HHMM.match(v)):
            raise VisitorError(422, f"schedule.{k} must be HH:MM")
    if (start is None) != (end is None):
        raise VisitorError(422, "schedule needs both start and end, or neither")
    if start and start == end:
        raise VisitorError(422, "schedule.start and schedule.end must differ (the window would be empty)")
    out = {k: v for k, v in (("days", sorted(set(days)) if days else None), ("start", start), ("end", end)) if v is not None}
    return out or None


class VisitorService:
    def __init__(self, settings, db: Database, events, notifier, engine: AccessEngine, reload_gallery: Callable[[], None],
                 clock: Callable[[], float] = time.time, local_time: Callable[[float], datetime] = datetime.fromtimestamp):
        self.s, self.db, self.events, self.notifier, self.engine = settings, db, events, notifier, engine
        self.reload_gallery, self.clock, self.local_time = reload_gallery, clock, local_time
        self.otp = OtpStore(db, load_key(settings.data_dir), settings.otp_ttl_s, settings.otp_max_attempts)

    # ------------------------------------------------------------ visitor's screen
    def start(self, name, phone, purpose, camera_id, host: str) -> tuple[dict, str]:
        now = self.clock()
        number = normalize_phone(phone or "")
        if number is None:
            raise VisitorError(422, "enter the mobile number in international format, e.g. +91 98123 45678")
        purpose = _text(purpose, "purpose", 120, False)
        camera_id = _text(camera_id, "camera", 40, False) or "front-door"
        recent = self.db.one("SELECT COUNT(*) AS n FROM visitor_requests WHERE host = ? AND created_at >= ?", (host, now - 3600))["n"]
        if recent >= self.s.visitor_host_hourly_limit:
            raise VisitorError(429, "too many visitor requests from this device; try again later")
        guest = guest_by_phone(self.db, number)
        if guest and guest["status"] == "revoked":
            self._event("visitor", "warning", f"Visitor request refused: guest access for {guest['name']} was revoked", step="refused_revoked",
                        guest=guest)
            raise VisitorError(403, "guest access for this number was revoked; please contact the homeowner")
        if guest and guest["status"] != "active":
            self._event("visitor", "warning", f"Visitor request refused: {guest['name']} (guest) is deactivated", step="refused_deactivated",
                        guest=guest)
            raise VisitorError(403, "guest access for this number is turned off; please contact the homeowner")
        kind = "access" if guest else "register"
        name = guest["name"] if guest else _text(name, "name", 60, True)
        self._phone_limit(number, now)
        token = secrets.token_urlsafe(24)
        with self.db.tx() as c:
            # one open request per phone number: an earlier unfinished one stops here
            c.execute(f"UPDATE visitor_requests SET state = 'cancelled', updated_at = ? WHERE phone = ? AND state IN ({','.join('?' * len(OPEN_STATES))})",
                      (now, number, *OPEN_STATES))
            cur = c.execute("INSERT INTO visitor_requests (created_at, updated_at, kind, name, phone, purpose, state, camera_id, guest_id, client_hash, host) "
                            "VALUES (?,?,?,?,?,?,'otp_sent',?,?,?,?)",
                            (now, now, kind, name, number, purpose, camera_id, guest["id"] if guest else None, _hash(token), host))
            rid = int(cur.lastrowid)
        if kind == "register":
            self._event("visitor", "warning", f"New visitor request: {name}" + (f" ({purpose})" if purpose else ""), step="requested", rid=rid,
                        camera_id=camera_id)
        else:
            self._event("visitor", "info", f"Registered guest {name} asked for a one-time code", step="code_requested", rid=rid, guest=guest,
                        camera_id=camera_id)
        try:
            self._send_code(get_request(self.db, rid))  # type: ignore[arg-type]
        except VisitorError as e:
            if e.status != 503:
                raise
            # not delivered: the request is kept as otp_failed (nothing verified) so this screen can show why and resend later
        return self.view(rid), token

    def resend(self, rid: int, token: str) -> dict:
        req = self._own(rid, token)
        if req["state"] not in ("otp_sent", "otp_failed"):
            raise VisitorError(409, "a new code is not needed for this request")
        now = self.clock()
        if req["last_otp_at"] and now - req["last_otp_at"] < self.s.otp_resend_cooldown_s:
            wait = int(self.s.otp_resend_cooldown_s - (now - req["last_otp_at"])) + 1
            raise VisitorError(429, f"wait {wait} s before asking for a new code", retry_after=wait)
        if req["otp_sends"] >= self.s.otp_max_sends:
            raise VisitorError(429, "no more codes for this request; start again later")
        self._phone_limit(req["phone"], now)
        self._send_code(req)
        return self.view(rid)

    def verify(self, rid: int, token: str, code: str) -> dict:
        req = self._own(rid, token)
        if req["state"] != "otp_sent":
            raise VisitorError(409, "this request is not waiting for a code")
        now = self.clock()
        ok, msg, left = self.otp.verify(rid, code, now)
        if not ok:
            self._event("visitor", "warning", f"One-time code not accepted for {req['name'] or 'visitor'}: {msg}", step="code_rejected", rid=rid)
            raise VisitorError(400, msg, attempts_left=left)
        with self.db.tx() as c:
            c.execute("UPDATE visitor_requests SET state = 'verified', verified_at = ?, updated_at = ? WHERE id = ? AND state = 'otp_sent'", (now, now, rid))
        if req["kind"] == "register":
            # the event is the approval request: the notifier sends it to the homeowner (no code, phone masked)
            self._event("visitor", "warning", f"Visitor {req['name']} ({mask_phone(req['phone'])}) verified their phone and asks to enter"
                        + (f" ({req['purpose']})" if req["purpose"] else ""), step="approval_needed", rid=rid)
            return self.view(rid)
        self._event("visitor", "info", f"Guest {req['name']} verified a one-time code", step="verified", rid=rid)
        try:
            self.engine.otp_entry(rid, req["camera_id"])  # AccessEngine decides and records; the door opens only on its ALLOW
        except GuestAccessError as e:
            raise VisitorError(409, str(e))
        return self.view(rid)

    def cancel(self, rid: int, token: str) -> dict:
        req = self._own(rid, token)
        if req["state"] in OPEN_STATES:
            now = self.clock()
            with self.db.tx() as c:
                c.execute("UPDATE visitor_requests SET state = 'cancelled', updated_at = ? WHERE id = ?", (now, rid))
            self.otp.withdraw(rid)
            self._event("visitor", "info", f"Visitor request #{rid} cancelled at the door", step="cancelled", rid=rid)
        return self.view(rid)

    def consent(self, rid: int, token: str, give: bool) -> dict:
        req = self._own(rid, token)
        guest = self._face_guest(req)
        now = self.clock()
        update_guest(self.db, guest["id"], now, face_consent="given" if give else "declined", face_consent_at=now)
        if give:
            self._event("guest", "info", f"{guest['name']} (guest) agreed to face registration", step="consent_given", guest=guest, rid=rid)
        else:
            self._event("guest", "info", f"{guest['name']} (guest) declined face registration: entry stays by one-time code", step="consent_declined",
                        guest=guest, rid=rid)
        return self.view(rid)

    def face_guest_for_scan(self, rid: int, token: str) -> dict:
        """The guest whose face this visitor screen may register now (consent given, within the time window)."""
        req = self._own(rid, token)
        guest = self._face_guest(req)
        if guest["face_consent"] != "given":
            raise VisitorError(409, "the guest has not agreed to face registration")
        return guest

    def face_registered(self, rid: int, guest: dict, angles: list[str]) -> dict:
        self.reload_gallery()
        self._event("guest", "info", f"Face registered for {guest['name']} (guest): {', '.join(angles)}", step="face_registered", guest=guest,
                    rid=rid)
        return self.view(rid)

    def view(self, rid: int) -> dict:
        req = get_request(self.db, rid)
        if req is None:
            raise VisitorError(404, "visitor request not found")
        out = public_request(req)
        otp = self.otp.active(rid) if req["state"] == "otp_sent" else None
        now = self.clock()
        out["code"] = None if otp is None else {"expires_at": otp["expires_at"], "attempts_left": otp["max_attempts"] - otp["attempts"],
                                                 "resend_after": (req["last_otp_at"] or 0) + self.s.otp_resend_cooldown_s,
                                                 "sends_left": max(0, self.s.otp_max_sends - req["otp_sends"])}
        # delivery of the code SMS as Twilio reports it: queued / sent / delivered, or "failed: <reason>"
        out["code_delivery"] = req.get("otp_delivery")
        if req["state"] == "otp_failed":
            out["resend_after"] = (req["last_otp_at"] or 0) + self.s.otp_resend_cooldown_s
            out["sends_left"] = max(0, self.s.otp_max_sends - req["otp_sends"])
        guest = get_guest(self.db, req["guest_id"]) if req["guest_id"] else None
        out["guest"] = self._guest_summary(guest, now) if guest else None
        out["face_registration"] = self._face_offer(req, guest, now)
        if req["entry_decision_id"]:
            d = self.db.one("SELECT id, outcome, reason, created_at FROM access_decisions WHERE id = ?", (req["entry_decision_id"],))
            out["entry"] = d
        else:
            out["entry"] = None
        return out

    # ------------------------------------------------------------ homeowner (admin routes)
    def requests(self, states: tuple[str, ...] | None = None, limit: int = 50) -> list[dict]:
        sql, params = "SELECT * FROM visitor_requests", []
        if states:
            sql += f" WHERE state IN ({','.join('?' * len(states))})"
            params += list(states)
        rows = self.db.query(sql + " ORDER BY id DESC LIMIT ?", (*params, limit))
        return [self.view(r["id"]) for r in rows]

    def approve(self, rid: int, actor: str, body: dict) -> dict:
        req = get_request(self.db, rid)
        if req is None:
            raise VisitorError(404, "visitor request not found")
        if req["kind"] != "register" or req["state"] != "verified":
            raise VisitorError(409, f"only a verified first-time request can be approved (this one is {req['state']})")
        now = self.clock()
        if now - (req["verified_at"] or 0) > self.s.visitor_approval_timeout_s:
            self._expire_request(req, "not approved in time")
            raise VisitorError(409, "this request expired before it was approved")
        perm = self.permission_from(body, now, require_until=False)
        note = _text(body.get("note"), "note", 200, False)
        if guest_by_phone(self.db, req["phone"]):
            raise VisitorError(409, "a guest with this phone number already exists")
        with self.db.tx() as c:
            gid = _create_guest(c, name=req["name"], phone=req["phone"], purpose=req["purpose"], approved_by=actor, now=now, **perm)
            n = c.execute("UPDATE visitor_requests SET state = 'approved', guest_id = ?, decided_at = ?, decided_by = ?, decision_note = ?, "
                          "updated_at = ? WHERE id = ? AND state = 'verified'", (gid, now, actor, note, now, rid)).rowcount
            if n != 1:
                raise VisitorError(409, "the request changed while it was being approved")
        guest = get_guest(self.db, gid)
        self._event("guest", "info", f"Guest approved: {guest['name']} ({self._describe(guest)})", step="approved", guest=guest, rid=rid,
                    actor=actor)
        out = {"request": self.view(rid), "guest": self.guest_view(gid), "entry": None, "entry_error": None}
        if body.get("admit_now"):
            try:
                d = self.engine.admit_approved_visitor(rid, actor)
                out["entry"] = d.to_dict()
            except GuestAccessError as e:
                out["entry_error"] = str(e)
            out["request"] = self.view(rid)
        return out

    def reject(self, rid: int, actor: str, note) -> dict:
        req = get_request(self.db, rid)
        if req is None:
            raise VisitorError(404, "visitor request not found")
        if req["state"] not in ("verified", "otp_sent", "otp_failed"):
            raise VisitorError(409, f"this request is already {req['state']}")
        note = _text(note, "note", 200, False)
        now = self.clock()
        with self.db.tx() as c:
            c.execute("UPDATE visitor_requests SET state = 'rejected', decided_at = ?, decided_by = ?, decision_note = ?, updated_at = ? WHERE id = ?",
                      (now, actor, note, now, rid))
        self.otp.withdraw(rid)
        self._event("guest", "warning", f"Visitor rejected: {req['name'] or 'visitor'}" + (f" ({note})" if note else ""), step="rejected", rid=rid,
                    actor=actor)
        return self.view(rid)

    def permission_from(self, body: dict, now: float, require_until: bool, current: dict | None = None) -> dict:
        mode = body.get("access_mode", (current or {}).get("access_mode", "once"))
        if mode not in ("once", "recurring"):
            raise VisitorError(422, "access_mode must be once or recurring")
        vf = body.get("valid_from", (current or {}).get("valid_from", now))
        vu = body.get("valid_until", (current or {}).get("valid_until") if current else (now + 86400 if mode == "once" else now + 30 * 86400))
        try:
            vf = float(vf if vf is not None else now)
            vu = None if vu is None else float(vu)
        except (TypeError, ValueError):
            raise VisitorError(422, "valid_from and valid_until must be timestamps")
        if not (now - 366 * 86400 <= vf <= now + MAX_VALID_DAYS * 86400):
            raise VisitorError(422, "valid_from is out of range")
        if mode == "once" and vu is None:
            raise VisitorError(422, "one-time access needs an end date")
        if vu is not None and (vu <= vf or vu > now + MAX_VALID_DAYS * 86400):
            raise VisitorError(422, f"valid_until must be after valid_from and within {MAX_VALID_DAYS} days")
        if require_until and vu is None and mode != "recurring":
            raise VisitorError(422, "valid_until is required")
        sched = validate_schedule(body.get("schedule", (current or {}).get("schedule")))
        return {"access_mode": mode, "valid_from": vf, "valid_until": vu, "schedule": sched}

    def guest_view(self, gid: int) -> dict:
        g = get_guest(self.db, gid)
        if g is None:
            raise VisitorError(404, "guest not found")
        return self._guest_summary(g, self.clock(), full=True)

    def guests(self) -> list[dict]:
        now = self.clock()
        return [self._guest_summary(g, now) for g in list_guests(self.db)]

    def update_permission(self, gid: int, actor: str, body: dict) -> dict:
        g = self._guest(gid)
        now = self.clock()
        allowed = {"access_mode", "valid_from", "valid_until", "schedule", "name", "purpose"}
        if set(body) - allowed:
            raise VisitorError(422, f"unknown field(s): {', '.join(sorted(set(body) - allowed))}")
        perm = self.permission_from(body, now, require_until=False, current=g)
        extra = {}
        if "name" in body:
            extra["name"] = _text(body["name"], "name", 60, True)
        if "purpose" in body:
            extra["purpose"] = _text(body["purpose"], "purpose", 120, False)
        g2 = update_guest(self.db, gid, now, **perm, **extra, expired_notified_at=None)
        self._event("guest", "info", f"Guest permission changed: {g2['name']} ({self._describe(g2)})", step="permission_changed", guest=g2,
                    actor=actor)
        return self.guest_view(gid)

    def set_status(self, gid: int, actor: str, action: str, reason=None) -> dict:
        g = self._guest(gid)
        now = self.clock()
        reason = _text(reason, "reason", 200, False)
        if action == "deactivate":
            update_guest(self.db, gid, now, status="deactivated")
            self._event("guest", "warning", f"Guest deactivated: {g['name']}", step="deactivated", guest=g, actor=actor)
        elif action == "revoke":
            update_guest(self.db, gid, now, status="revoked", revoked_at=now, revoked_by=actor, revoke_reason=reason)
            self._close_open_requests(g, now, "guest access revoked")
            self._event("guest", "warning", f"Guest access revoked: {g['name']}" + (f" ({reason})" if reason else ""), step="revoked", guest=g,
                        actor=actor)
        elif action == "reactivate":
            update_guest(self.db, gid, now, status="active", revoked_at=None, revoked_by=None, revoke_reason=None, expired_notified_at=None)
            self._event("guest", "info", f"Guest re-enabled: {g['name']} ({self._describe(get_guest(self.db, gid))})", step="reactivated",
                        guest=g, actor=actor)
        else:
            raise VisitorError(422, "action must be deactivate, revoke or reactivate")
        return self.guest_view(gid)

    def delete_faces(self, gid: int, actor: str) -> dict:
        g = self._guest(gid)
        n = delete_guest_faces(self.db, gid, self.clock())
        update_guest(self.db, gid, self.clock(), face_consent="pending", face_consent_at=None)
        self.reload_gallery()
        self._event("guest", "info", f"Face data deleted for {g['name']} (guest): {n} embedding(s)", step="face_deleted", guest=g, actor=actor)
        return self.guest_view(gid)

    # ------------------------------------------------------------ code SMS delivery (Twilio's own status, not just "accepted")
    OTP_POLL_S = 5.0
    OTP_TRACK_S = 300.0

    def otp_delivery(self, rid: int, status: str, error: str | None) -> None:
        """A Twilio status for a visitor's code SMS (polled or from a verified callback). On failure the code is withdrawn:
        it never reached the phone, so it must not stay usable, and the visitor sees why and may ask for a new code."""
        req = get_request(self.db, rid)
        if req is None or req["state"] != "otp_sent":
            return
        if status in ("failed", "undelivered", "canceled"):
            why = error or f"Twilio reported the SMS as {status}"
            with self.db.tx() as c:
                c.execute("UPDATE visitor_requests SET state = 'otp_failed', otp_delivery = ?, updated_at = ? WHERE id = ? AND state = 'otp_sent'",
                          (f"failed: {why}", self.clock(), rid))
            self.otp.withdraw(rid)
            self._event("visitor", "warning", f"One-time code for {req['name'] or 'visitor'} was not delivered to {mask_phone(req['phone'])}: {why}",
                        step="code_failed", rid=rid)
        elif status and status != req["otp_delivery"]:
            with self.db.tx() as c:
                c.execute("UPDATE visitor_requests SET otp_delivery = ? WHERE id = ?", (status, rid))

    def otp_callback(self, sid: str, status: str, error: str | None) -> bool:
        r = self.db.one("SELECT id FROM visitor_requests WHERE otp_sid = ?", (sid,))
        if r is None:
            return False
        self.otp_delivery(r["id"], status, error)
        return True

    def _poll_otp(self, now: float) -> None:
        if self.notifier is None:
            return
        polled = getattr(self, "_polled", {})
        self._polled = polled
        for r in self.db.query("SELECT id, otp_sid FROM visitor_requests WHERE state = 'otp_sent' AND otp_sid IS NOT NULL "
                               "AND otp_delivery IN ('queued','accepted','sending','sent') AND last_otp_at >= ?", (now - self.OTP_TRACK_S,)):
            if now - polled.get(r["id"], 0) < self.OTP_POLL_S:
                continue
            polled[r["id"]] = now
            got = self.notifier.message_status(r["otp_sid"])
            if got:
                self.otp_delivery(r["id"], *got)

    # ------------------------------------------------------------ housekeeping (every second from main)
    def tick(self) -> None:
        now = self.clock()
        self.otp.expire_old(now)
        self._poll_otp(now)
        for r in self.db.query("SELECT * FROM visitor_requests WHERE state IN ('otp_sent','otp_failed') AND updated_at < ?",
                               (now - self.s.otp_ttl_s - 600,)):
            self._expire_request(r, "the one-time code was not entered")
        for r in self.db.query("SELECT * FROM visitor_requests WHERE state = 'verified' AND kind = 'register' AND verified_at < ?",
                               (now - self.s.visitor_approval_timeout_s,)):
            self._expire_request(r, "the homeowner did not answer in time")
        for g in self.db.query("SELECT id, name FROM guests WHERE status = 'active' AND valid_until IS NOT NULL AND valid_until <= ? "
                               "AND expired_notified_at IS NULL", (now,)):
            with self.db.tx() as c:
                c.execute("UPDATE guests SET expired_notified_at = ? WHERE id = ?", (now, g["id"]))
            self._event("guest", "info", f"Guest permission expired: {g['name']}", step="expired", guest=g)

    # ------------------------------------------------------------ helpers
    def _send_code(self, req: dict) -> None:
        now = self.clock()
        code = self.otp.issue(req["id"], now)
        minutes = max(1, round(self.s.otp_ttl_s / 60))
        text = f"Smart Home Security: your visitor code is {code}. It expires in {minutes} minutes. Do not share it."
        result = self.notifier.send_otp(req["phone"], text, req["id"]) if self.notifier is not None else {"ok": False, "detail": "no SMS service"}
        del code, text
        with self.db.tx() as c:
            c.execute("UPDATE visitor_requests SET otp_sends = otp_sends + 1, last_otp_at = ?, state = ?, updated_at = ?, otp_sid = ?, "
                      "otp_delivery = ? WHERE id = ?",
                      (now, "otp_sent" if result["ok"] else "otp_failed", now, result.get("sid"),
                       (result.get("status") or "queued") if result["ok"] else f"failed: {result['detail']}", req["id"]))
        if result["ok"]:
            self._event("visitor", "info", f"One-time code sent to {mask_phone(req['phone'])} for {req['name'] or 'visitor'}", step="code_sent",
                        rid=req["id"])
            return
        self.otp.withdraw(req["id"])
        self._event("visitor", "warning", f"One-time code could not be sent to {mask_phone(req['phone'])}: {result['detail']}", step="code_failed",
                    rid=req["id"])
        raise VisitorError(503, f"the one-time code could not be sent: {result['detail']}", request=self.view(req["id"]))

    def _phone_limit(self, number: str, now: float) -> None:
        n = self.db.one("SELECT COUNT(*) AS n FROM otp_codes o JOIN visitor_requests r ON r.id = o.request_id "
                        "WHERE r.phone = ? AND o.created_at >= ?", (number, now - 3600))["n"]
        if n >= self.s.otp_phone_hourly_limit:
            raise VisitorError(429, "too many codes for this number in the last hour; try again later")

    def _own(self, rid: int, token: str) -> dict:
        req = get_request(self.db, rid)
        if req is None or not token or not hmac.compare_digest(_hash(token), req["client_hash"]):
            raise VisitorError(404, "visitor request not found")  # same answer for a wrong token: ids cannot be probed
        return req

    def _guest(self, gid: int) -> dict:
        g = get_guest(self.db, gid)
        if g is None:
            raise VisitorError(404, "guest not found")
        return g

    def _face_offer(self, req: dict, guest: dict | None, now: float) -> dict:
        """Whether this visitor screen may offer face registration now, and why not."""
        if guest is None:
            return {"available": False, "reason": "after homeowner approval"}
        if guest["face_registered"]:
            return {"available": False, "reason": "face already registered"}
        if guest["status"] != "active":
            return {"available": False, "reason": "guest access is not active"}
        if guest["access_mode"] == "once" and guest["uses"] >= 1:
            return {"available": False, "reason": "one-time access already used"}
        since = req["decided_at"] if req["state"] == "approved" else (self._decided_at(req) if req["state"] == "admitted" else None)
        if since is None or now - since > self.s.guest_face_window_s:
            return {"available": False, "reason": "not offered for this request"}
        return {"available": True, "consent": guest["face_consent"], "reason": None}

    def _decided_at(self, req: dict) -> float | None:
        if req["entry_decision_id"]:
            d = self.db.one("SELECT created_at FROM access_decisions WHERE id = ?", (req["entry_decision_id"],))
            return d["created_at"] if d else None
        return None

    def _face_guest(self, req: dict) -> dict:
        guest = get_guest(self.db, req["guest_id"]) if req["guest_id"] else None
        offer = self._face_offer(req, guest, self.clock())
        if not offer["available"]:
            raise VisitorError(409, f"face registration is not available: {offer['reason']}")
        return guest  # type: ignore[return-value]

    def _guest_summary(self, g: dict, now: float, full: bool = False) -> dict:
        out = {k: g.get(k) for k in ("id", "name", "purpose", "status", "access_mode", "valid_from", "valid_until", "schedule", "uses",
                                     "face_consent", "face_registered_at", "approved_by", "approved_at", "revoked_at", "revoke_reason",
                                     "last_visit_at", "created_at", "face_count", "face_registered")}
        out["phone_masked"] = mask_phone(g["phone"])
        out["permission"] = permission.state(g, now, self.local_time(now))
        out["describe"] = self._describe(g)
        if full:
            out["visits"] = guest_visits(self.db, g["id"])
        return out

    def _describe(self, g: dict) -> str:
        fmt = lambda t: datetime.fromtimestamp(t).strftime("%d %b %Y %H:%M")  # noqa: E731
        mode = "one-time" if g["access_mode"] == "once" else "recurring"
        span = f"from {fmt(g['valid_from'])}" + (f" until {fmt(g['valid_until'])}" if g.get("valid_until") else ", no end date")
        s = g.get("schedule")
        days = "" if not s else " · " + (",".join("MTWTFSS"[d] for d in s["days"]) if s.get("days") else "every day") + (
            f" {s['start']}–{s['end']}" if s.get("start") else "")
        return f"{mode} {span}{days}"

    def _expire_request(self, r: dict, why: str) -> None:
        now = self.clock()
        with self.db.tx() as c:
            n = c.execute("UPDATE visitor_requests SET state = 'expired', updated_at = ? WHERE id = ? AND state = ?", (now, r["id"], r["state"])).rowcount
        if n:
            self.otp.withdraw(r["id"])
            self._event("visitor", "info", f"Visitor request #{r['id']} ({r['name'] or 'visitor'}) expired: {why}", step="expired", rid=r["id"])

    def _close_open_requests(self, g: dict, now: float, why: str) -> None:
        with self.db.tx() as c:
            c.execute(f"UPDATE visitor_requests SET state = 'cancelled', updated_at = ? WHERE guest_id = ? AND state IN ({','.join('?' * len(OPEN_STATES))})",
                      (now, g["id"], *OPEN_STATES))

    def _event(self, etype: str, sev: str, message: str, *, step: str, rid: int | None = None, guest: dict | None = None,
               camera_id: str | None = None, actor: str | None = None) -> dict | None:
        if self.events is None:
            return None
        data = {"step": step, "request_id": rid}
        if guest:
            data.update(guest_id=guest["id"], guest_name=guest["name"])
        if actor:
            data["actor"] = actor
        return self.events.emit(etype, sev, message, camera_id=camera_id, data=data)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()
