"""Homeowner notifications: WhatsApp (Twilio) first, SMS (Twilio) as fallback.

Runs on a background worker thread so the camera pipeline is never blocked by the network.
If no credentials are configured, every alert is recorded as `not_configured` (never silently dropped).
Notifications are informational only; they cannot change access state.

Delivery is reported only as far as Twilio confirms it. Twilio answers a send with "queued", which is
recorded as `accepted`. The notifier then asks Twilio for the message status and records:
  delivered  Twilio confirmed delivery to the phone (or the message was read)
  sent       Twilio handed it to the carrier / WhatsApp, but has not confirmed delivery
  failed     Twilio reported failed / undelivered (WhatsApp failure falls back to SMS)
  accepted   still queued when the check timed out (event `notification_unconfirmed`)
"""

from __future__ import annotations

import base64
import hashlib
import json
import logging
import re
import queue
import sqlite3
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Callable

from .config import Settings
from .db import Database
from .prefs import AlertPrefs

log = logging.getLogger("shs.notify")

# transport(url, form, auth): POST the form, or GET the url when form is None. Returns (HTTP status, body).
Transport = Callable[[str, "dict | None", tuple[str, str]], tuple[int, str]]

DELIVERED, SENT, FAILED = {"delivered", "read"}, {"sent"}, {"failed", "undelivered", "canceled"}


def twilio_transport(url: str, form: dict | None, auth: tuple[str, str]) -> tuple[int, str]:
    body = urllib.parse.urlencode(form).encode() if form is not None else None
    req = urllib.request.Request(url, data=body, method="POST" if form is not None else "GET")
    token = base64.b64encode(f"{auth[0]}:{auth[1]}".encode()).decode()
    req.add_header("Authorization", f"Basic {token}")
    if form is not None:
        req.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, resp.read(2000).decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read(2000).decode(errors="replace")


RETRY_DELAYS_S = (30.0, 120.0, 300.0)  # after a send that never reached Twilio

# Twilio error codes seen when messages do not arrive, in words the homeowner can act on.
# https://www.twilio.com/docs/api/errors
TWILIO_ERRORS = {
    20003: "Twilio rejected the Account SID / Auth Token (wrong or rotated credentials)",
    20005: "the Twilio account is suspended or closed",
    20008: "these are Twilio TEST credentials: they never send real messages (use the live Account SID and Auth Token)",
    20403: "this Twilio account has no permission for this action (check the account's permissions or upgrade it)",
    21266: "the sender and the destination are the same number",
    21612: "Twilio cannot send between this sender and this destination (unsupported route or country)",
    20404: "Twilio could not find this resource: check the Account SID",
    21211: "the destination number is not a valid phone number (use +country code, e.g. +919812345678)",
    21212: "the sender number is not valid",
    21408: "SMS to this country is not enabled: Twilio Console > Messaging > Settings > Geo permissions",
    21606: "the SMS sender number is not an SMS-capable number in this Twilio account",
    21608: "trial account: the destination number is not verified (Twilio Console > Phone Numbers > Verified Caller IDs), or upgrade the account",
    21610: "the recipient replied STOP to this sender; they must reply START to receive messages again",
    21614: "the destination is not a mobile number",
    21659: "the sender is not a Twilio phone number in this account",
    30003: "the phone is switched off or unreachable",
    30004: "the message was blocked by the recipient or their carrier",
    30005: "the destination number is unknown or no longer active",
    30006: "the destination is a landline or the carrier cannot deliver SMS",
    30007: "the carrier filtered the message (spam filtering; for India, SMS to +91 numbers may need DLT-registered senders)",
    30008: "the carrier could not deliver the message (unknown error from the carrier)",
    30034: "US A2P 10DLC: the sender number is not registered for sending SMS in the US",
    63003: "WhatsApp could not reach this number (is WhatsApp installed for it?)",
    63007: "the WhatsApp sender is not set up in this Twilio account (TWILIO_WHATSAPP_FROM)",
    63015: "WhatsApp sandbox: the homeowner's phone has not joined the sandbox (send 'join <code>' to the sandbox number first)",
    63016: "WhatsApp only delivers free text within 24 h of the recipient's last message: set an approved template "
           "(TWILIO_WHATSAPP_CONTENT_SID), or send any message to the WhatsApp sender to reopen the window",
    63018: "the WhatsApp rate limit was reached; try again later",
    63024: "the recipient is not a valid WhatsApp user",
}


# system events that are important failures (others, e.g. "backup downloaded", only appear in the app)
SYSTEM_ALERTS = ("Face recognition unavailable", "Too many wrong admin tokens", "Database restore", "Database unavailable")


def explain(code) -> str | None:
    try:
        return TWILIO_ERRORS.get(int(code)) if code not in (None, "") else None
    except (TypeError, ValueError):
        return None


# notification_jobs.state -> what the homeowner sees (delivery is only claimed when Twilio confirms it)
STATUS_LABEL = {
    "pending": "Pending (waiting to be sent)",
    "retrying": "Retrying (Twilio not reached; a new attempt is scheduled)",
    "sending": "Sending to Twilio",
    "queued": "Sent to Twilio: accepted and queued, delivery not confirmed yet",
    "sent": "Sent by Twilio to the carrier / WhatsApp, delivery not confirmed",
    "delivered": "Delivered (confirmed by Twilio)",
    "failed": "Failed",
    "interrupted": "Not confirmed: the backend stopped while sending (not resent)",
}


def job_status(j: dict) -> str:
    st = j["state"]
    if st == "pending":
        return "retrying" if j.get("attempt") else "pending"
    return {"awaiting": "queued"}.get(st, st)


class SendError(Exception):
    """Transport failure with a safe-to-retry flag (True only when the request certainly did not reach Twilio)."""

    def __init__(self, msg: str, retry_safe: bool):
        super().__init__(msg)
        self.retry_safe = retry_safe


def classify_transport_error(e: BaseException) -> bool:
    """True when the request certainly never reached the provider (safe to retry without a duplicate)."""
    import socket

    reason = getattr(e, "reason", e)
    if isinstance(reason, (TimeoutError, socket.timeout)) or "timed out" in str(reason).lower():
        return False  # may have been received: retrying could send the message twice
    return isinstance(reason, (ConnectionRefusedError, socket.gaierror, ConnectionResetError)) or isinstance(e, SendError) and e.retry_safe


class Notifier:
    def __init__(self, settings: Settings, db: Database, events, transport: Transport = twilio_transport, clock=time.time,
                 prefs: Callable[[], AlertPrefs] | None = None, confirm_timeout: float = 90.0, poll_interval: float = 5.0,
                 sleep: Callable[[float], None] = time.sleep, background_confirm: bool = True):
        self.s = settings
        self.confirm_timeout, self.poll_interval, self.sleep = confirm_timeout, poll_interval, sleep
        self.background_confirm = background_confirm  # tests confirm inline
        # homeowner alert preferences (Settings page); without a store, the .env cooldown and the original rules apply
        self.prefs = prefs or (lambda: AlertPrefs(cooldown_seconds=settings.notify_cooldown_s))
        self.db = db
        self.events = events
        self.transport = transport
        self.clock = clock
        self._q: queue.Queue = queue.Queue(maxsize=100)
        self._busy = 0  # items the worker thread is processing right now
        self._enqueue_lock = threading.Lock()
        self._last_sent: dict[str, float] = {}
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()

    # --- configuration (never exposes secrets)
    @property
    def whatsapp_configured(self) -> bool:
        s = self.s
        return bool(s.twilio_account_sid and s.twilio_auth_token and s.twilio_whatsapp_from and s.homeowner_phone)

    @property
    def sms_configured(self) -> bool:
        s = self.s
        return bool(s.twilio_account_sid and s.twilio_auth_token and s.twilio_sms_from and s.homeowner_phone)

    def channels(self) -> dict:
        return {"whatsapp": self.whatsapp_configured, "sms": self.sms_configured}

    def ready(self) -> bool:
        """At least one channel that the chosen mode uses is configured."""
        return bool(self._attempts())

    def missing(self) -> dict:
        """Names of the .env variables each channel still needs. Names only, never values."""
        s = self.s
        shared = [n for n, v in (("TWILIO_ACCOUNT_SID", s.twilio_account_sid), ("TWILIO_AUTH_TOKEN", s.twilio_auth_token),
                                 ("HOMEOWNER_PHONE", s.homeowner_phone)) if not v]
        return {"whatsapp": shared + ([] if s.twilio_whatsapp_from else ["TWILIO_WHATSAPP_FROM"]),
                "sms": shared + ([] if s.twilio_sms_from else ["TWILIO_SMS_FROM"])}

    def last_delivery(self) -> dict | None:
        r = self.db.one("SELECT created_at, event_id, channel, status, detail FROM notifications ORDER BY id DESC LIMIT 1")
        return dict(r) if r else None

    def _redact(self, text: str) -> str:
        """Remove credentials and phone numbers from provider text before it is stored or shown."""
        s = self.s
        for secret in (s.twilio_auth_token, s.twilio_account_sid):
            if secret:
                text = text.replace(secret, "[redacted]")
        for number in (s.homeowner_phone, s.twilio_whatsapp_from, s.twilio_sms_from):
            digits = re.sub(r"\D", "", number or "")
            if len(digits) >= 6:
                # +91 98123 45678, 919812345678, whatsapp:+91... in any spacing
                text = re.sub(r"\+?" + r"[\s-]?".join(digits), "[number]", text)
        return text

    # --- lifecycle
    def start(self) -> None:
        self.restore()
        if self._thread is None:
            self._thread = threading.Thread(target=self._run, name="notifier", daemon=True)
            self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        self._q.put(None)

    def restore(self) -> dict:
        """After a restart: pending jobs stay due; a send cut off mid-request is NOT repeated (Twilio may have it);
        messages Twilio accepted but had not confirmed are checked again."""
        now = self.clock()
        cut = self.db.query("SELECT id, event_id FROM notification_jobs WHERE state = 'sending'")
        for j in cut:
            if self._transition(j["id"], ("sending",), "interrupted", last_error="backend stopped while sending"):
                self._record(j["event_id"], "none", "failed", "not resent: the backend stopped while sending, so Twilio may already "
                             "have the message and a resend could duplicate it")
                if self.events:
                    self.events.emit("notification_failed", "warning", "Alert not confirmed: the backend stopped while sending it (not resent)",
                                     data={"for_event": j["event_id"], "job": j["id"]})
        waiting = self.db.query("SELECT * FROM notification_jobs WHERE state IN ('awaiting','sent') AND sid IS NOT NULL AND created_at >= ? "
                                "ORDER BY id DESC LIMIT 20", (now - 86400,))
        if waiting and (self.whatsapp_configured or self.sms_configured):
            for j in waiting:
                self._spawn(self._confirm, j["id"], j["event_id"], j["body"], j["channel"], j["sid"], j["attempt"])
        pending = self.db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'pending'")["n"]
        if cut or waiting or pending:
            log.info("notifications restored: %d pending, %d being checked with Twilio, %d interrupted (not resent)", pending, len(waiting), len(cut))
        return {"pending": pending, "checking": len(waiting), "interrupted": len(cut)}

    # --- event listener
    def on_event(self, event: dict) -> None:
        etype = event["type"]
        prefs = self.prefs()
        if etype == "unknown_person":
            if not prefs.notify_unknown_person:
                return
            key = f"unknown:{event.get('camera_id')}:{(event.get('data') or {}).get('track_id')}"
            text = f"Smart Home Security alert: unknown person detected at {event.get('camera_id') or 'camera'} ({_fmt(event['created_at'])})."
        elif etype == "access_decision" and (event.get("data") or {}).get("outcome") == "HOLD":
            if not prefs.notify_hold:
                return
            key = f"hold:{event.get('decision_id')}"
            who = (event.get("data") or {}).get("member_name") or "a person"
            text = f"Smart Home Security: access ON HOLD for {who} ({_fmt(event['created_at'])}). Review it in the app."
        elif (etype == "access_decision" and (event.get("data") or {}).get("outcome") == "ALLOW"
              and (event.get("data") or {}).get("kind") == "MANUAL" and not (event.get("data") or {}).get("parent_id")
              and not (event.get("data") or {}).get("guest_id")):
            # a manual-override unlock is security-relevant even when the homeowner did it
            if not prefs.notify_manual_override:
                return
            key = f"override:{event.get('decision_id')}"
            text = f"Smart Home Security: door unlocked by MANUAL OVERRIDE ({_fmt(event['created_at'])})."
        elif etype == "security_alert" and (event.get("data") or {}).get("source") == "security-monitor":
            # camera covered / frozen / interrupted, untrusted text in view (tampering indicators)
            if not prefs.notify_tampering:
                return
            key = f"tamper:{event.get('camera_id')}:{(event.get('data') or {}).get('kind')}"
            text = f"Smart Home Security TAMPER ALERT: {event['message']} ({_fmt(event['created_at'])})."
        elif etype == "security_alert" and (event.get("severity") == "critical" and prefs.security_alert_level in ("high", "medium")
                                             or event.get("severity") == "warning" and prefs.security_alert_level == "medium"):
            # analysis finding (critical = high, warning = medium), e.g. repeated failed attempts. Advisory: it cannot change access
            key = f"alert:{(event.get('data') or {}).get('fingerprint')}"
            text = f"Smart Home Security alert: {event['message']} ({_fmt(event['created_at'])})."
        else:
            found = self._more(event, prefs)
            if found is None:
                return
            key, text = found
        self._enqueue(key, event["id"], text)

    def _more(self, event: dict, prefs) -> tuple[str, str] | None:
        """Guest steps, access granted / denied and system failures. None = this event sends nothing."""
        etype, d, at = event["type"], event.get("data") or {}, _fmt(event["created_at"])
        step = d.get("step")
        if etype in ("visitor", "guest") and prefs.notify_guests:
            texts = {
                "requested": f"Smart Home Security: new visitor at the door. {event['message']}. They are verifying their phone with a one-time code.",
                "approval_needed": f"Smart Home Security: {event['message']}. Approve or reject in Access Management ({at}).",
                "approved": f"Smart Home Security: {event['message']} ({at}).",
                "rejected": f"Smart Home Security: {event['message']} ({at}).",
                "code_failed": f"Smart Home Security: a visitor's one-time code could not be delivered. {event['message']} ({at}).",
                "revoked": f"Smart Home Security: {event['message']} ({at}).",
            }
            if step in texts:
                return f"{etype}:{step}:{d.get('request_id') or d.get('guest_id')}", texts[step]
            return None
        if etype == "access_decision":
            out, kind = d.get("outcome"), d.get("kind")
            who = d.get("member_name") or (f"{d['guest_name']} (guest)" if d.get("guest_name") else None)
            if out == "ALLOW" and kind == "AUTO" and who and prefs.notify_access_granted:
                how = {"otp": "one-time code", "face": "face"}.get(d.get("evidence") or "face", "face")
                return f"allow:{d.get('member_id')}:{d.get('guest_id')}", f"Smart Home Security: access GRANTED to {who} by {how} ({at}). The door relocks automatically."
            if out == "ALLOW" and kind == "MANUAL" and d.get("guest_id") and not d.get("parent_id") and prefs.notify_access_granted:
                return f"admit:{d.get('id')}", f"Smart Home Security: approved visitor {who} let in ({at})."
            if out == "DENY" and kind == "AUTO" and who and prefs.notify_access_denied:
                # a known member or guest who may not enter now: unauthorised access attempt (unknown faces have their own alert)
                return f"deny:{d.get('member_id')}:{d.get('guest_id')}", f"Smart Home Security: access DENIED to {who}: {d.get('reason')} ({at})."
            return None
        if (etype == "camera_error" or etype == "system" and event["message"].startswith(SYSTEM_ALERTS)) and prefs.notify_system:
            return f"system:{hashlib.sha256(event['message'].encode()).hexdigest()[:12]}", f"Smart Home Security system problem: {event['message'][:300]} ({at})."
        return None

    def request(self, key: str, event_id: int | None, text: str) -> bool:
        """Queue one message for a caller outside the event stream (the AI agent). The repeat limit applies.
        False when it was not queued."""
        return self._enqueue(key, event_id, text[:600])

    def _enqueue(self, key: str, event_id: int | None, text: str) -> bool:
        now = self.clock()
        cooldown = self.prefs().cooldown_seconds
        with self._enqueue_lock:  # check-then-set must be atomic: two threads must not both pass the repeat limit
            if len(self._last_sent) > 1000:  # forget keys older than the repeat limit (one per camera track otherwise)
                self._last_sent = {k: t for k, t in self._last_sent.items() if now - t < cooldown}
            last = self._last_sent.get(key)
            if last is not None and now - last < cooldown:
                return False
            job = self._new_job(event_id, text, state="pending", next_at=now)  # persisted first: a crash cannot lose it
            if job is None:
                return False  # this exact alert already has a job
            self._last_sent[key] = now
        try:
            self._q.put_nowait(job)
        except queue.Full:
            log.warning("notification queue full; job %s waits for the next worker pass", job)  # still pending in the database
        return True

    # --- jobs (notification_jobs)
    def _new_job(self, event_id, text, state: str = "sending", next_at: float | None = None, dedupe: str | None = None) -> int | None:
        if dedupe is None:
            dedupe = f"{event_id}:{hashlib.sha256(text.encode()).hexdigest()[:16]}" if event_id is not None else None
        now = self.clock()
        try:
            with self.db.tx() as c:
                cur = c.execute("INSERT INTO notification_jobs (created_at, updated_at, event_id, body, dedupe, state, next_at) "
                                "VALUES (?,?,?,?,?,?,?)", (now, now, event_id, text, dedupe, state, next_at))
                return int(cur.lastrowid)
        except sqlite3.IntegrityError:
            return None

    def _transition(self, job_id: int, frm: tuple, to: str, where_sid: str | None = None, **fields) -> bool:
        """Atomic state change; False when the job was not in one of `frm` (someone else already handled it)."""
        sets, params = ["state = ?", "updated_at = ?"], [to, self.clock()]
        for k, v in fields.items():
            sets.append(f"{k} = ?")
            params.append(v)
        where = f"id = ? AND state IN ({','.join('?' * len(frm))})"
        params += [job_id, *frm]
        if where_sid is not None:
            where += " AND sid = ?"
            params.append(where_sid)
        with self.db.tx() as c:
            return c.execute(f"UPDATE notification_jobs SET {', '.join(sets)} WHERE {where}", tuple(params)).rowcount == 1

    def job(self, job_id: int) -> dict | None:
        return self.db.one("SELECT * FROM notification_jobs WHERE id = ?", (job_id,))

    def pending_retries(self) -> int:
        return self.db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'pending' AND attempt > 0")["n"]

    def _attempts(self, skip: str = "", only: str | None = None) -> list:
        """Channels for one alert, in order. SHS_NOTIFY_CHANNEL: whatsapp_then_sms (SMS when WhatsApp fails), whatsapp, sms."""
        mode = getattr(self.s, "notify_channel", "whatsapp_then_sms")
        want = (only,) if only else {"whatsapp": ("whatsapp",), "sms": ("sms",)}.get(mode, ("whatsapp", "sms"))
        out = []
        if "whatsapp" in want and self.whatsapp_configured and "whatsapp" not in skip:
            out.append(("whatsapp", f"whatsapp:{self.s.twilio_whatsapp_from}", f"whatsapp:{self.s.homeowner_phone}"))
        if "sms" in want and self.sms_configured and "sms" not in skip:
            out.append(("sms", self.s.twilio_sms_from, self.s.homeowner_phone))
        return out

    # --- sending
    def send_test(self, channel: str, text: str) -> dict:
        """Settings > Test SMS / Test WhatsApp: one message on exactly that channel, no fallback and no timed retry.
        The answer says only what Twilio has confirmed so far; the job's status is then updated by polling or callback."""
        if channel not in ("sms", "whatsapp"):
            raise ValueError("channel must be sms or whatsapp")
        attempts = self._attempts(only=channel)
        if not attempts:
            missing = self.missing()[channel]
            self._record(None, channel, "not_configured", f"test {channel} not sent: missing {', '.join(missing)}")
            return {"status": "not_configured", "channel": channel, "missing": missing}
        job_id = self._new_job(None, text, dedupe=f"test:{channel}:{time.time_ns()}")
        res = self._send(job_id, None, text, attempts, [], attempt=len(RETRY_DELAYS_S))
        j = self.job(job_id) or {}
        return {**res, "job_id": job_id, "state": job_status(j) if j else None}

    def history(self, limit: int = 30) -> list[dict]:
        """Recent alerts with their delivery state, the channel Twilio accepted, and the last error explained.
        Bodies are alert texts (never codes or credentials); the recipient is not included."""
        rows = self.db.query("SELECT j.*, e.type AS event_type FROM notification_jobs j LEFT JOIN events e ON e.id = j.event_id "
                             "ORDER BY j.id DESC LIMIT ?", (limit,))
        out = []
        for j in rows:
            st = job_status(j)
            out.append({"id": j["id"], "created_at": j["created_at"], "updated_at": j["updated_at"], "event_id": j["event_id"],
                        "event_type": "test" if (j["dedupe"] or "").startswith("test:") else j["event_type"], "text": j["body"][:200],
                        "status": st, "label": STATUS_LABEL.get(st, st), "channel": j["channel"], "tried": j["tried"] or "",
                        "attempt": j["attempt"], "next_at": j["next_at"] if st == "retrying" else None,
                        "error": j["last_error"], "sid_tail": (j["sid"] or "")[-6:] or None})
        return out

    def latest_error(self) -> dict | None:
        # the provider's reason (channel sms / whatsapp), not the summary note recorded after it (channel 'none')
        r = self.db.one("SELECT created_at, channel, status, detail FROM notifications WHERE status IN ('failed','not_configured') "
                        "AND (channel != 'none' OR status = 'not_configured') ORDER BY id DESC LIMIT 1")
        return dict(r) if r else None

    def send_now(self, event_id: int | None, text: str, attempt: int = 0, job_id: int | None = None) -> dict:
        """Send now (used by the worker and by POST /api/notifications/test).

        Returns as soon as Twilio has accepted the message (status "accepted") or every channel has failed.
        Delivery is then checked with Twilio (in the background unless background_confirm is False) and recorded.
        """
        if not (self.whatsapp_configured or self.sms_configured):
            self._record(event_id, "none", "not_configured", "no Twilio credentials / phone numbers configured")
            if job_id is not None:
                self._transition(job_id, ("sending",), "failed", last_error="not configured")
            if self.events:
                self.events.emit("notification_not_configured", "warning", "Alert not sent: notifications are not configured", data={"for_event": event_id})
            return {"status": "not_configured", "channel": None}
        if job_id is None:
            job_id = self._new_job(event_id, text)
            if job_id is None:
                return {"status": "duplicate", "channel": None}  # this alert was already sent or is being sent
        return self._send(job_id, event_id, text, self._attempts(), [], attempt)

    # --- one-time codes for visitors (SMS to the visitor's own number)
    @property
    def otp_configured(self) -> bool:
        s = self.s
        return bool(s.twilio_account_sid and s.twilio_auth_token and s.twilio_sms_from)

    def send_otp(self, to: str, text: str, request_id: int) -> dict:
        """Send a visitor's one-time code by SMS, now, on the calling thread.

        Unlike alerts, nothing is queued, retried or stored: the text holds the code, so it is never written to
        notification_jobs, the notification log or an event, and Twilio's reply (which echoes the body) is not kept.
        Only the outcome is recorded, with the number masked. Returns {"ok": bool, "detail": str}.
        """
        masked = to[:3] + "•" * max(0, len(to) - 6) + to[-3:]
        if not self.otp_configured:
            self._record(None, "sms", "not_configured", f"visitor code for request #{request_id} to {masked} not sent: "
                         "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_SMS_FROM are needed")
            return {"ok": False, "detail": "SMS is not configured on this system (Twilio account, token and SMS number)"}
        try:
            form = {"From": self.s.twilio_sms_from, "To": to, "Body": text}
            if self.callback_url():
                form["StatusCallback"] = self.callback_url()
            status, body = self.transport(f"{self._base()}/Messages.json", form, self._auth())
        except Exception as e:  # network error: not retried (a retry could deliver two different codes)
            self._record(None, "sms", "failed", f"visitor code for request #{request_id} to {masked}: network error {type(e).__name__}")
            return {"ok": False, "detail": "the SMS service could not be reached"}
        info = _json(body)
        tw = str(info.get("status") or "").lower()
        if not 200 <= status < 300 or tw in FAILED:
            code = info.get("code")
            self._record(None, "sms", "failed", f"visitor code for request #{request_id} to {masked}: HTTP {status}"
                         + (f", Twilio error {code}" if isinstance(code, int) else ""))
            return {"ok": False, "detail": f"the SMS was refused (HTTP {status}" + (f", Twilio error {code}" if isinstance(code, int) else "") + ")"}
        self._record(None, "sms", "accepted", f"visitor code for request #{request_id} to {masked} accepted by Twilio ({tw or 'queued'})")
        sid = info.get("sid") if isinstance(info.get("sid"), str) and re.fullmatch(r"[A-Z]{2}[0-9a-f]{32}", info.get("sid")) else None
        return {"ok": True, "detail": "accepted by Twilio", "sid": sid, "status": tw or "queued"}

    def message_status(self, sid: str) -> tuple[str, str | None] | None:
        """Twilio's current status and error explanation for one message. Only these two fields are read: the reply also
        holds the message body (for a visitor code, the code), which is discarded."""
        try:
            status, body = self.transport(f"{self._base()}/Messages/{sid}.json", None, self._auth())
        except Exception:
            return None
        if not 200 <= status < 300:
            return None
        info = _json(body)
        code = info.get("error_code")
        return str(info.get("status") or "").lower(), (f"Twilio error {code}: {explain(code) or 'see the Twilio error list'}" if code else None)

    def callback_url(self) -> str | None:
        """Where Twilio posts status updates (only with an https address Twilio can reach)."""
        return f"{self.s.public_base_url}/api/notifications/twilio-status" if self.s.public_base_url else None

    # --- snapshot as WhatsApp media (off unless SHS_PUBLIC_BASE_URL is an https URL Twilio can reach)
    def media_url(self, event_id: int | None) -> str | None:
        from .media import signed_snapshot_url

        if not event_id or not self.s.public_base_url or not self.s.admin_token:
            return None
        row = self.db.one("SELECT snapshot FROM events WHERE id = ?", (event_id,))
        if not row or not row["snapshot"]:
            return None
        return signed_snapshot_url(self.s.public_base_url, self.s.admin_token, event_id, self.clock())

    def _base(self) -> str:
        return f"https://api.twilio.com/2010-04-01/Accounts/{self.s.twilio_account_sid}"

    def _auth(self) -> tuple[str, str]:
        return (self.s.twilio_account_sid, self.s.twilio_auth_token)  # type: ignore[return-value]

    def _spawn(self, fn, *args) -> None:
        if self.background_confirm:
            threading.Thread(target=fn, args=args, name="notify-confirm", daemon=True).start()
        else:
            fn(*args)

    def _send(self, job_id: int, event_id, text, attempts: list, errors: list, attempt: int = 0) -> dict:
        retry_safe = bool(attempts)  # every channel failed before reaching Twilio
        for n, (channel, from_, to) in enumerate(attempts):
            form = {"From": from_, "To": to, "Body": text}
            media = self.media_url(event_id) if channel == "whatsapp" else None
            if channel == "whatsapp" and self.s.twilio_whatsapp_content_sid:
                # approved template: allowed outside the 24 h window (free text there fails with Twilio error 63016).
                # The template's {{1}} receives the alert text; template media is set in the template itself.
                form = {"From": from_, "To": to, "ContentSid": self.s.twilio_whatsapp_content_sid,
                        "ContentVariables": json.dumps({"1": text[:900]})}
            elif media:
                form["MediaUrl"] = media
            if self.callback_url():
                form["StatusCallback"] = self.callback_url()
            job = self.job(job_id) or {}
            tried = ",".join(dict.fromkeys(x for x in ((job.get("tried") or "").split(",") + [channel]) if x))
            with self.db.tx() as c:  # recorded before the request: Twilio may act on it even if the reply is an error
                c.execute("UPDATE notification_jobs SET tried = ? WHERE id = ?", (tried, job_id))
            try:
                status, body = self.transport(f"{self._base()}/Messages.json", form, self._auth())
            except Exception as e:  # network error
                status, body = 0, str(getattr(e, "reason", e))
                retry_safe = retry_safe and classify_transport_error(e)
            else:
                retry_safe = retry_safe and status in (429, 502, 503, 504)  # not processed; a 500 is ambiguous
            info = _json(body)
            tw = str(info.get("status") or "").lower()
            if not 200 <= status < 300 or tw in FAILED:
                why = explain(info.get("code") or info.get("error_code"))
                raw = f"HTTP {status}" + (f", Twilio error {info.get('code') or info.get('error_code')}" if info.get("code") or info.get("error_code") else "")
                detail = self._redact(f"{raw}: {why}" if why else (f"HTTP {status}: {body[:300]}" if status else f"network error: {body[:200]}"))
                errors.append(f"{channel}: {detail}")
                self._record(event_id, channel, "failed", detail)
                if 200 <= status < 300:
                    retry_safe = False  # Twilio received it and reported failure: never resend automatically
                continue
            sid = info.get("sid") if isinstance(info.get("sid"), str) and re.fullmatch(r"[A-Z]{2}[0-9a-f]{32}", info.get("sid")) else None
            self._transition(job_id, ("sending",), "awaiting", channel=channel, sid=sid)
            self._record(event_id, channel, "accepted", f"accepted by Twilio ({tw or 'queued'})" + (f", message {sid}" if sid else ", no message id returned"))
            if self.events:
                self.events.emit("notification_accepted", "info", f"Alert accepted by Twilio for {channel.upper()}; waiting for delivery confirmation",
                                 data={"for_event": event_id, "channel": channel})
            if sid is None:
                self._unconfirmed(event_id, channel, "Twilio returned no message id, so delivery cannot be checked")
                return {"status": "accepted", "channel": channel}
            if not self.background_confirm:
                return self._confirm(job_id, event_id, text, channel, sid, attempt)
            self._spawn(self._confirm, job_id, event_id, text, channel, sid, attempt)
            return {"status": "accepted", "channel": channel}
        if retry_safe and attempts and attempt < len(RETRY_DELAYS_S):
            delay = RETRY_DELAYS_S[attempt]
            plan = f"retry {attempt + 1} of {len(RETRY_DELAYS_S)} in {delay:.0f} s"
            self._transition(job_id, ("sending",), "pending", attempt=attempt + 1, next_at=self.clock() + delay, last_error="; ".join(errors)[:500])
            self._record(event_id, "none", "retrying", f"not sent (Twilio not reached); {plan}")
            return {"status": "retrying", "channel": None, "errors": errors, "retry": plan}
        why = "" if not attempts else (" after all retries" if retry_safe else
                                       " (not retried: Twilio received or refused the request, or it timed out, so a retry could send a duplicate or fail again)")
        self._transition(job_id, ("sending",), "failed", last_error=("; ".join(errors) or "no channel left")[:500])
        if attempts and not retry_safe:
            self._record(event_id, "none", "failed", "not retried" + why[len(" (not retried"):].rstrip(")"))
        if self.events:
            self.events.emit("notification_failed", "warning", f"Homeowner notification failed on all channels{why}",
                             data={"for_event": event_id, "errors": errors, "retries": attempt})
        return {"status": "failed", "channel": None, "errors": errors}

    def _confirm(self, job_id, event_id, text, channel, sid, attempt=0) -> dict:
        """Ask Twilio for the message status until it is final or confirm_timeout passes."""
        waited, tw, info = 0.0, "", {}
        while True:
            try:
                status, body = self.transport(f"{self._base()}/Messages/{sid}.json", None, self._auth())
                info = _json(body) if 200 <= status < 300 else {}
                tw = str(info.get("status") or "").lower()
            except Exception:
                log.exception("could not check notification status")
            j = self.job(job_id)
            if j is None or j["sid"] != sid or j["state"] not in ("awaiting", "sent"):
                return {"status": (j or {}).get("state", "unknown"), "channel": channel}  # a status callback already settled it
            if tw in DELIVERED or tw in FAILED or waited >= self.confirm_timeout:
                break
            self.sleep(self.poll_interval)
            waited += self.poll_interval
        return self.apply_status(job_id, sid, tw, info.get("error_code"), source="poll") or {"status": "accepted", "channel": channel}

    def apply_status(self, job_id: int, sid: str, tw: str, error_code=None, source: str = "callback") -> dict | None:
        """Apply a Twilio message status (from polling or a verified status callback). Safe to call twice."""
        j = self.job(job_id)
        if j is None or j["sid"] != sid:
            return None
        event_id, text, channel = j["event_id"], j["body"], j["channel"]
        via = "status callback" if source == "callback" else "Twilio"
        if tw in DELIVERED:
            if not self._transition(job_id, ("awaiting", "sent"), "delivered", where_sid=sid):
                return {"status": self.job(job_id)["state"], "channel": channel}
            self._record(event_id, channel, "delivered", f"Twilio status {tw}, message {sid} ({via})")
            if self.events:
                self.events.emit("notification_sent", "info", f"Homeowner notified via {channel.upper()}: delivered (confirmed by Twilio)",
                                 data={"for_event": event_id, "channel": channel, "delivery": "delivered"})
            return {"status": "delivered", "channel": channel}
        if tw in FAILED:
            if not self._transition(job_id, ("awaiting", "sent"), "sending", where_sid=sid):
                return {"status": self.job(job_id)["state"], "channel": channel}  # already handled: no second fallback
            detail = self._redact(f"Twilio status {tw}" + (f", error {error_code}" if error_code else "") + f", message {sid} ({via})"
                                  + (f": {explain(error_code)}" if explain(error_code) else ""))
            self._record(event_id, channel, "failed", detail)
            # WhatsApp failed after acceptance: try SMS (never the same channel again). A test message (no event) tests
            # exactly one channel, so it never falls back.
            rest = [] if (j.get("dedupe") or "").startswith("test:") else self._attempts(skip=j["tried"])
            if rest:
                # only in "WhatsApp, SMS if WhatsApp fails" mode (WhatsApp only / SMS only never switch), and never silently
                if self.events:
                    self.events.emit("notification_failed", "warning", f"Alert not delivered by {channel.upper()} ({detail}); sending it by "
                                     f"{rest[0][0].upper()} as chosen in Settings", data={"for_event": event_id, "channel": channel, "fallback": rest[0][0]})
                return self._send(job_id, event_id, text, rest, [f"{channel}: {detail}"], attempt=len(RETRY_DELAYS_S))  # no timed retry
            self._transition(job_id, ("sending",), "failed", last_error=detail)
            if self.events:
                self.events.emit("notification_failed", "warning", "Homeowner notification failed on all channels",
                                 data={"for_event": event_id, "errors": [f"{channel}: {detail}"]})
            return {"status": "failed", "channel": None, "errors": [detail]}
        if tw in SENT or source == "poll":
            if tw in SENT:
                if self._transition(job_id, ("awaiting",), "sent", where_sid=sid):
                    self._record(event_id, channel, "sent", f"Twilio status sent (handed to the carrier), delivery not confirmed, message {sid} ({via})")
                    if self.events:
                        self.events.emit("notification_sent", "info", f"Alert sent via {channel.upper()}; Twilio has not confirmed delivery to the phone",
                                         data={"for_event": event_id, "channel": channel, "delivery": "sent"})
                return {"status": self.job(job_id)["state"], "channel": channel}  # "delivered" stays delivered
            self._unconfirmed(event_id, channel, f"still '{tw or 'unknown'}' at Twilio after {self.confirm_timeout:.0f} s, message {sid}")
            return {"status": "accepted", "channel": channel}
        return {"status": j["state"], "channel": channel}  # queued / sending / accepted: nothing to record yet

    def handle_status_callback(self, form: dict) -> str:
        """A Twilio status callback whose signature the route has already verified."""
        sid, tw = str(form.get("MessageSid") or ""), str(form.get("MessageStatus") or form.get("SmsStatus") or "").lower()
        if form.get("AccountSid") != self.s.twilio_account_sid or not re.fullmatch(r"[A-Z]{2}[0-9a-f]{32}", sid):
            return "ignored"
        j = self.db.one("SELECT id FROM notification_jobs WHERE sid = ? ORDER BY id DESC LIMIT 1", (sid,))
        if j is None:
            return "unknown message"
        r = self.apply_status(j["id"], sid, tw, form.get("ErrorCode"), source="callback")
        return (r or {}).get("status", "ignored")

    def _unconfirmed(self, event_id, channel, why: str) -> None:
        if self.events:
            self.events.emit("notification_unconfirmed", "warning", f"Alert delivery by {channel.upper()} not confirmed: {why}",
                             data={"for_event": event_id, "channel": channel})

    # --- worker
    def _run(self) -> None:
        while not self._stop.is_set():
            try:
                item = self._q.get(timeout=1.0)
            except queue.Empty:
                item = False
            if item is None:
                break
            try:
                self._busy += 1
                try:
                    if item:
                        self._process(item)
                    self.run_due_retries()
                finally:
                    self._busy -= 1
            except Exception:
                log.exception("notification worker error")

    def _process(self, job_id: int) -> dict | None:
        j = self.job(job_id)
        if j is None or not self._transition(job_id, ("pending",), "sending"):
            return None  # another pass already took it
        try:
            return self.send_now(j["event_id"], j["body"], attempt=j["attempt"], job_id=job_id)
        except Exception as e:
            log.exception("sending notification job %s failed", job_id)
            # not resent automatically: the request may already have reached Twilio
            self._transition(job_id, ("sending",), "failed", last_error=f"internal error: {type(e).__name__}")
            return {"status": "failed", "channel": None, "errors": [type(e).__name__]}

    def run_due_retries(self) -> int:
        """Send every pending job that is due: first sends that were queued (also before a restart) and timed retries."""
        due = self.db.query("SELECT id FROM notification_jobs WHERE state = 'pending' AND next_at <= ? ORDER BY next_at, id LIMIT 20", (self.clock(),))
        return sum(1 for r in due if self._process(r["id"]) is not None)

    def wait_idle(self, timeout: float = 5.0) -> bool:
        """True once nothing is queued or being sent (tests and orderly shutdown)."""
        end = time.time() + timeout
        while time.time() < end:
            if self._q.empty() and self._busy == 0:
                return True
            time.sleep(0.01)
        return False

    def drain(self, timeout: float = 2.0) -> None:
        """Process queued alerts synchronously (tests)."""
        end = time.time() + timeout
        while time.time() < end:
            try:
                item = self._q.get_nowait()
            except queue.Empty:
                break
            if item:
                self._process(item)
        self.wait_idle(timeout)

    def _record(self, event_id, channel, status, detail) -> None:
        with self.db.tx() as c:
            c.execute(
                "INSERT INTO notifications (created_at, event_id, channel, status, detail) VALUES (?,?,?,?,?)",
                (self.clock(), event_id, channel, status, detail),
            )


def twilio_signature(auth_token: str, url: str, params: dict) -> str:
    """X-Twilio-Signature: base64(HMAC-SHA1(auth token, url + every POST parameter name+value sorted by name))."""
    import hmac

    data = url + "".join(f"{k}{params[k]}" for k in sorted(params))
    return base64.b64encode(hmac.new(auth_token.encode(), data.encode(), hashlib.sha1).digest()).decode()


def _json(body: str) -> dict:
    try:
        v = json.loads(body)
        return v if isinstance(v, dict) else {}
    except (ValueError, TypeError):
        return {}


def _fmt(ts: float) -> str:
    return time.strftime("%d %b %Y %H:%M:%S", time.localtime(ts))
