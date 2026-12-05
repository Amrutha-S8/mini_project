"""Homeowner notifications: SMS through MSG91, Email through SMTP and WhatsApp through Meta's WhatsApp Cloud API.

Which channel(s) carry alerts is the homeowner's choice (Settings > Notifications): SMS, Email, SMS + Email or none,
plus "also by WhatsApp".
With only one channel chosen, a message that channel definitively failed to submit is sent once by the other channel
if it is set up, and that switch is recorded as an event (never silent). With SMS + Email both are sent.

Every alert is one row per channel in `notification_jobs` before anything is sent, so queued sends, retries and the
delivery state survive a restart. The unique `dedupe` key ('<event id>:<channel>:<text hash>') means one alert is sent
at most once per channel. A message is retried (30 s, 2 min, 5 min) only when it certainly never reached the provider.

Delivery is reported only as far as the provider confirms it:
  submitted  MSG91 accepted the request (request id) / the mail server accepted the email
  delivered  MSG91's delivery report / WhatsApp's status webhook said delivered (or read). Email is never reported
             delivered (SMTP cannot know).
  failed     refused by the provider, or MSG91's delivery report said failed / rejected / blocked
Notifications are informational only: they cannot change access state, and AccessEngine never waits for them.
"""

from __future__ import annotations

import hashlib
import logging
import queue
import re
import sqlite3
import threading
import time
from typing import Callable

from .config import Settings
from .db import Database
from .prefs import AlertPrefs
from .providers import (Mailer, SendResult, Transport, json_transport, msg91_transport, parse_dlr, parse_whatsapp_statuses, send_email, send_sms,
                        send_whatsapp, smtp_send)

log = logging.getLogger("shs.notify")

RETRY_DELAYS_S = (30.0, 120.0, 300.0)  # after a send that certainly never reached the provider
CHANNELS = ("sms", "email", "whatsapp")
NAMES = {"sms": "SMS", "email": "Email", "whatsapp": "WhatsApp"}
REPORTED = ("sms", "whatsapp")  # channels whose provider reports delivery later (webhook)

# notification_jobs.state -> what the homeowner sees (delivery is only claimed when the provider confirms it)
STATUS_LABEL = {
    "pending": "Pending",
    "retrying": "Pending (provider not reached; retrying automatically)",
    "sending": "Sending",
    "submitted": "Submitted (accepted by the provider, delivery not confirmed yet)",
    "delivered": "Delivered (confirmed by the provider)",
    "failed": "Failed",
    "interrupted": "Not confirmed: the backend stopped while sending (not resent)",
}

# system events that are important failures (others, e.g. "backup downloaded", only appear in the app)
SYSTEM_ALERTS = ("Face recognition unavailable", "Too many wrong admin tokens", "Database restore", "Database unavailable")


def job_status(j: dict) -> str:
    st = j["state"]
    if st == "pending":
        return "retrying" if j.get("attempt") else "pending"
    return {"awaiting": "submitted", "sent": "submitted"}.get(st, st)


class Notifier:
    def __init__(self, settings: Settings, db: Database, events, transport: Transport = msg91_transport, clock=time.time,
                 prefs: Callable[[], AlertPrefs] | None = None, mailer: Mailer = smtp_send,
                 recipient: Callable[[], dict] | None = None, whatsapp_transport: Transport = json_transport, **_unused):
        self.s = settings
        self.prefs = prefs or (lambda: AlertPrefs(cooldown_seconds=settings.notify_cooldown_s))
        self.db, self.events, self.transport, self.mailer, self.clock = db, events, transport, mailer, clock
        self.wa_transport = whatsapp_transport
        # homeowner name / phone / email (the profile in the database; .env values are the fallback for older installs)
        self.recipient = recipient or (lambda: {"name": "", "phone": self.s.homeowner_phone or "", "email": self.s.homeowner_email or ""})
        self._q: queue.Queue = queue.Queue(maxsize=100)
        self._busy = 0
        self._enqueue_lock = threading.Lock()
        self._last_sent: dict[str, float] = {}
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()

    # --- configuration (never exposes secrets)
    def _who(self) -> dict:
        r = self.recipient() or {}
        return {"name": (r.get("name") or "").strip(), "phone": (r.get("phone") or "").strip(), "email": (r.get("email") or "").strip()}

    @property
    def sms_provider_ready(self) -> bool:
        return bool(self.s.msg91_authkey and self.s.msg91_template_id)

    @property
    def email_provider_ready(self) -> bool:
        return bool(self.s.smtp_host and self.s.smtp_from)

    @property
    def whatsapp_provider_ready(self) -> bool:
        return bool(self.s.whatsapp_token and self.s.whatsapp_phone_number_id)

    @property
    def whatsapp_configured(self) -> bool:
        return self.whatsapp_provider_ready and bool(self._who()["phone"])

    @property
    def sms_configured(self) -> bool:
        return self.sms_provider_ready and bool(self._who()["phone"])

    @property
    def email_configured(self) -> bool:
        return self.email_provider_ready and bool(self._who()["email"])

    def channels(self) -> dict:
        return {"sms": self.sms_configured, "email": self.email_configured, "whatsapp": self.whatsapp_configured}

    def missing(self) -> dict:
        """What each channel still needs, as plain names (for the administrator's Connect Service view)."""
        s, who = self.s, self._who()
        return {"sms": [n for n, v in (("MSG91 auth key", s.msg91_authkey), ("MSG91 template ID", s.msg91_template_id),
                                       ("your phone number", who["phone"])) if not v],
                "email": [n for n, v in (("SMTP server", s.smtp_host), ("sender email", s.smtp_from),
                                         ("your email address", who["email"])) if not v],
                "whatsapp": [n for n, v in (("WhatsApp access token", s.whatsapp_token), ("WhatsApp phone number ID", s.whatsapp_phone_number_id),
                                            ("your phone number", who["phone"])) if not v]}

    def method(self) -> str:
        m = getattr(self.prefs(), "method", "sms")
        return m if m in ("sms", "email", "both", "none") else "sms"

    def whatsapp_on(self) -> bool:
        return bool(getattr(self.prefs(), "whatsapp", False))

    def targets(self) -> list[str]:
        out = {"sms": ["sms"], "email": ["email"], "both": ["sms", "email"], "none": []}[self.method()]
        return out + (["whatsapp"] if self.whatsapp_on() else [])

    def ready(self) -> bool:
        return any(self.channels()[c] for c in self.targets())

    def last_delivery(self) -> dict | None:
        r = self.db.one("SELECT created_at, event_id, channel, status, detail FROM notifications ORDER BY id DESC LIMIT 1")
        return dict(r) if r else None

    def latest_error(self) -> dict | None:
        r = self.db.one("SELECT created_at, channel, status, detail FROM notifications WHERE status IN ('failed','not_configured') "
                        "AND (channel != 'none' OR status = 'not_configured') ORDER BY id DESC LIMIT 1")
        return dict(r) if r else None

    def whatsapp_callback_url(self) -> str | None:
        """Where Meta posts WhatsApp statuses (App Dashboard > WhatsApp > Configuration > Webhook). Needs a public https address."""
        if self.s.public_base_url and self.s.whatsapp_webhook_token:
            return f"{self.s.public_base_url}/api/notifications/whatsapp-webhook/{self.s.whatsapp_webhook_token}"
        return None

    def callback_url(self) -> str | None:
        """Where MSG91 posts delivery reports (set this URL in MSG91 panel > Webhook). Needs a public https address."""
        if self.s.public_base_url and self.s.msg91_webhook_token:
            return f"{self.s.public_base_url}/api/notifications/msg91-dlr/{self.s.msg91_webhook_token}"
        return None

    def _redact(self, text: str) -> str:
        for secret in (self.s.msg91_authkey, self.s.smtp_password, self.s.whatsapp_token, self.s.whatsapp_app_secret):
            if secret:
                text = text.replace(secret, "[redacted]")
        who = self._who()
        digits = re.sub(r"\D", "", who["phone"])
        if len(digits) >= 6:
            text = re.sub(r"\+?" + r"[\s-]?".join(digits), "[number]", text)
        if who["email"]:
            text = text.replace(who["email"], "[email]")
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
        """After a restart: pending jobs stay due; a send cut off mid-request is NOT repeated (the provider may have it)."""
        cut = self.db.query("SELECT id, event_id, channel FROM notification_jobs WHERE state = 'sending'")
        for j in cut:
            if self._transition(j["id"], ("sending",), "interrupted", last_error="backend stopped while sending"):
                self._record(j["event_id"], j["channel"] or "none", "failed", "not resent: the backend stopped while sending, so the provider may "
                             "already have the message and a resend could duplicate it")
                if self.events:
                    self.events.emit("notification_failed", "warning", "Alert not confirmed: the backend stopped while sending it (not resent)",
                                     data={"for_event": j["event_id"], "job": j["id"]})
        pending = self.db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'pending'")["n"]
        if cut or pending:
            log.info("notifications restored: %d pending, %d interrupted (not resent)", pending, len(cut))
        return {"pending": pending, "interrupted": len(cut)}

    # --- which events send a message (AlertPrefs decides; every event is recorded in the app either way)
    def on_event(self, event: dict) -> None:
        prefs = self.prefs()
        if not getattr(prefs, "alerts_enabled", True):
            return
        found = self.message_for(event, prefs)
        if found is not None:
            key, text, short = found
            self._enqueue(key, event["id"], text, short)

    def message_for(self, event: dict, prefs) -> tuple[str, str, str] | None:
        """(repeat-limit key, full text for email, short line for SMS) or None. Entry alerts come only from the decisions
        AccessEngine recorded (access_decision events), never from the camera's own guess."""
        etype, d, at = event["type"], event.get("data") or {}, _fmt(event["created_at"])
        name = self._who()["name"]
        hi = f"Hi {name}, " if name else ""
        if etype == "access_decision":
            out, kind = d.get("outcome"), d.get("kind")
            who = d.get("member_name") or (f"{d['guest_name']} (guest)" if d.get("guest_name") else None)
            unknown = not d.get("member_id") and not d.get("member_name") and not d.get("guest_id") and not d.get("guest_name")
            if out == "DENY" and kind == "AUTO" and unknown:
                if not prefs.notify_unknown_person:
                    return None
                # one alert per camera within the repeat limit: the same visitor looking away and back gets a new
                # track id, which must not send a second SMS (every decision is still recorded in the app)
                return (f"unknown:{event.get('camera_id')}",
                        f"{hi}Smart Home Security: an UNKNOWN FACE was denied entry at {event.get('camera_id') or 'the door'} ({at}). "
                        "The door stayed locked.", "Unknown face denied")
            if out == "DENY" and kind in ("AUTO", "TIMEOUT") and getattr(prefs, "notify_access_denied", True):
                reason = d.get("reason") or "not allowed"
                return (f"deny:{d.get('member_id')}:{d.get('guest_id')}:{kind}",
                        f"{hi}Smart Home Security: ENTRY DENIED to {who or 'a visitor'}: {reason} ({at}). The door stayed locked.",
                        f"Entry denied: {who or 'visitor'}")
            if out == "HOLD":
                if not prefs.notify_hold:
                    return None
                return (f"hold:{event.get('decision_id')}", f"{hi}Smart Home Security: access ON HOLD for {who or 'a person'} ({at}). "
                        "Review it in the app.", f"On hold: {who or 'visitor'}")
            if out == "ALLOW" and kind == "MANUAL" and not d.get("parent_id") and not d.get("guest_id"):
                if not prefs.notify_manual_override:
                    return None
                return (f"override:{event.get('decision_id')}", f"{hi}Smart Home Security: door unlocked by MANUAL OVERRIDE ({at}).",
                        "Manual override unlock")
            # a guest coming in follows "Visitors and guests" (on by default); members follow "Every entry granted" (off by default)
            wanted = prefs.notify_guests if d.get("guest_id") else getattr(prefs, "notify_access_granted", False)
            if out == "ALLOW" and who and wanted and (kind == "AUTO" or d.get("guest_id") and not d.get("parent_id")):
                how = {"otp": "one-time code", "homeowner": "your approval"}.get(d.get("evidence") or "", "face")
                return (f"allow:{d.get('member_id')}:{d.get('guest_id')}:{how}", f"{hi}Smart Home Security: access GRANTED to {who} by {how} ({at}). "
                        "The door relocks automatically.", f"Entry: {who}")
            return None
        if etype == "security_alert":
            kind = d.get("kind")
            if d.get("source") == "security-monitor":  # camera covered / frozen / interrupted, untrusted text
                if not prefs.notify_tampering:
                    return None
                return (f"tamper:{event.get('camera_id')}:{kind}", f"{hi}Smart Home Security CAMERA ALERT: {event['message']} ({at}).",
                        "Camera disconnected/tampered")
            if kind == "repeated_denied":
                if not getattr(prefs, "notify_repeated_failures", True):
                    return None
                return (f"alert:{d.get('fingerprint')}", f"{hi}Smart Home Security alert: {event['message']} ({at}).", "Repeated failed attempts")
            sev = event.get("severity")
            if sev == "critical" and prefs.security_alert_level in ("high", "medium") or sev == "warning" and prefs.security_alert_level == "medium":
                return (f"alert:{d.get('fingerprint')}", f"{hi}Smart Home Security alert: {event['message']} ({at}).", "Suspicious activity")
            return None
        if etype in ("visitor", "guest") and prefs.notify_guests:
            step = d.get("step")
            short = {"requested": "New visitor at door", "approval_needed": "Visitor needs approval", "approved": "Guest approved",
                     "rejected": "Visitor rejected", "code_failed": "Visitor code not delivered", "revoked": "Guest access revoked"}
            if step in short:
                return (f"{etype}:{step}:{d.get('request_id') or d.get('guest_id')}",
                        f"{hi}Smart Home Security: {event['message']} ({at})." + (" Approve or reject in Access Management." if step == "approval_needed" else ""),
                        short[step])
            return None
        if (etype == "camera_error" or etype == "system" and event["message"].startswith(SYSTEM_ALERTS)) and prefs.notify_system:
            return (f"system:{hashlib.sha256(event['message'].encode()).hexdigest()[:12]}",
                    f"{hi}Smart Home Security system warning: {event['message'][:300]} ({at}).", "System warning")
        return None

    def request(self, key: str, event_id: int | None, text: str) -> bool:
        """Queue one message for a caller outside the event stream (the AI agent). The repeat limit applies."""
        if not getattr(self.prefs(), "alerts_enabled", True):
            return False
        return self._enqueue(key, event_id, text[:600], "Security report")

    def _enqueue(self, key: str, event_id: int | None, text: str, short: str) -> bool:
        now = self.clock()
        cooldown = self.prefs().cooldown_seconds
        with self._enqueue_lock:  # check-then-set must be atomic: two threads must not both pass the repeat limit
            if len(self._last_sent) > 1000:
                self._last_sent = {k: t for k, t in self._last_sent.items() if now - t < cooldown}
            last = self._last_sent.get(key)
            if last is not None and now - last < cooldown:
                return False
            chans = self.targets()
            jobs = [j for j in (self._new_job(event_id, text, short, c, state="pending", next_at=now) for c in chans) if j is not None]
            if not jobs:
                return False  # this exact alert already has its jobs
            self._last_sent[key] = now
        for j in jobs:
            try:
                self._q.put_nowait(j)
            except queue.Full:
                log.warning("notification queue full; job %s waits for the next worker pass", j)
        return True

    # --- jobs (notification_jobs)
    def _new_job(self, event_id, text, short, channel, state: str = "sending", next_at: float | None = None, dedupe: str | None = None) -> int | None:
        if dedupe is None and event_id is not None:
            dedupe = f"{event_id}:{channel}:{hashlib.sha256(text.encode()).hexdigest()[:16]}"
        now = self.clock()
        try:
            with self.db.tx() as c:
                cur = c.execute("INSERT INTO notification_jobs (created_at, updated_at, event_id, body, short, dedupe, state, next_at, channel) "
                                "VALUES (?,?,?,?,?,?,?,?,?)", (now, now, event_id, text, short, dedupe, state, next_at, channel))
                return int(cur.lastrowid)
        except sqlite3.IntegrityError:
            return None

    def _transition(self, job_id: int, frm: tuple, to: str, **fields) -> bool:
        """Atomic state change; False when the job was not in one of `frm` (someone else already handled it)."""
        sets, params = ["state = ?", "updated_at = ?"], [to, self.clock()]
        for k, v in fields.items():
            sets.append(f"{k} = ?")
            params.append(v)
        params += [job_id, *frm]
        with self.db.tx() as c:
            return c.execute(f"UPDATE notification_jobs SET {', '.join(sets)} WHERE id = ? AND state IN ({','.join('?' * len(frm))})",
                             tuple(params)).rowcount == 1

    def job(self, job_id: int) -> dict | None:
        return self.db.one("SELECT * FROM notification_jobs WHERE id = ?", (job_id,))

    def pending_retries(self) -> int:
        return self.db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'pending' AND attempt > 0")["n"]

    # --- sending
    def _deliver(self, channel: str, text: str, short: str) -> SendResult:
        who = self._who()
        when = time.strftime("%d %b %H:%M", time.localtime(self.clock()))
        if channel == "sms":
            return send_sms(self.transport, self.s, who["phone"], self.s.msg91_template_id,
                            {"name": who["name"] or "Homeowner", "alert": short, "time": when})
        if channel == "whatsapp":
            return send_whatsapp(self.wa_transport, self.s, who["phone"], {"name": who["name"] or "Homeowner", "alert": short, "time": when})
        return send_email(self.mailer, self.s, who["email"], f"Smart Home Security: {short}", text)

    def _send_job(self, job_id: int, test: bool = False) -> dict:
        j = self.job(job_id)
        ch, event_id = j["channel"], j["event_id"]
        if ch not in CHANNELS or not self.channels()[ch]:
            missing = self.missing().get(ch, ["a channel"])
            self._transition(job_id, ("sending",), "failed", last_error="not configured")
            self._record(event_id, ch or "none", "not_configured", f"{NAMES.get(ch, 'message')} not sent: needs {', '.join(missing)}")
            if self.events and not test:
                self.events.emit("notification_not_configured", "warning", "Alert not sent: the notification service needs to be connected",
                                 data={"for_event": event_id, "channel": ch})
            return {"status": "not_configured", "channel": ch, "missing": missing}
        res = self._deliver(ch, j["body"], j["short"] or j["body"][:30])
        tried = ",".join(dict.fromkeys(x for x in ((j["tried"] or "").split(",") + [ch]) if x))
        if res.ok:
            state = "awaiting" if ch in REPORTED else "sent"
            self._transition(job_id, ("sending",), state, sid=res.ref, tried=tried, last_error=None)
            ref = res.ref[-8:] if res.ref else "id not returned"
            detail = {"sms": f"submitted to MSG91 (request {ref}); waiting for the delivery report",
                      "whatsapp": f"accepted by WhatsApp (message {ref}); waiting for the delivery status"}.get(
                ch, "accepted by the mail server (email delivery is not reported back)")
            self._record(event_id, ch, "submitted", detail)
            if self.events and not test:
                self.events.emit("notification_accepted", "info", f"Alert submitted by {NAMES[ch]}; delivery not confirmed yet",
                                 data={"for_event": event_id, "channel": ch})
            return {"status": "submitted", "channel": ch}
        err = self._redact(res.error or "not sent")
        attempt = j["attempt"]
        if res.retry_safe and not test and attempt < len(RETRY_DELAYS_S):
            delay = RETRY_DELAYS_S[attempt]
            plan = f"retry {attempt + 1} of {len(RETRY_DELAYS_S)} in {delay:.0f} s"
            self._transition(job_id, ("sending",), "pending", attempt=attempt + 1, next_at=self.clock() + delay, last_error=err[:500], tried=tried)
            self._record(event_id, ch, "retrying", f"{err}; {plan}")
            return {"status": "retrying", "channel": ch, "errors": [err], "retry": plan}
        self._transition(job_id, ("sending",), "failed", last_error=err[:500], tried=tried)
        self._record(event_id, ch, "failed", err + (" (after all retries)" if res.retry_safe and not test else ""))
        if not test:
            self._failed(j, ch, err)
        return {"status": "failed", "channel": ch, "errors": [err]}

    def _failed(self, j: dict, ch: str, err: str) -> None:
        """A definitive failure. With one channel chosen, send it once by the other channel if that one is set up."""
        other = "email" if ch == "sms" else "sms"
        # WhatsApp is sent next to the chosen method, so the other channels already carry the alert: no fallback
        fallback = (ch != "whatsapp" and self.method() in ("sms", "email") and not (j["dedupe"] or "").startswith(("test:", "fallback:"))
                    and other not in self.targets() and self.channels()[other])
        if self.events:
            self.events.emit("notification_failed", "warning", f"Alert not delivered by {NAMES[ch]} ({err})"
                             + (f"; sending it by {NAMES[other]} instead" if fallback else ""),
                             data={"for_event": j["event_id"], "channel": ch, "fallback": other if fallback else None})
        if fallback:
            jid = self._new_job(j["event_id"], j["body"], j["short"], other, state="pending", next_at=self.clock(),
                                dedupe=f"fallback:{j['id']}:{other}")
            if jid is not None:
                try:
                    self._q.put_nowait(jid)
                except queue.Full:
                    pass

    def send_test(self, channel: str | None = None) -> dict:
        """Settings > Send Test Message: one message per chosen channel (or exactly `channel`), no retry, no fallback.
        The answer says only what the provider has confirmed so far."""
        chans = [channel] if channel else self.targets()
        if any(c not in CHANNELS for c in chans):
            raise ValueError("channel must be sms, email or whatsapp")
        name = self._who()["name"]
        out = []
        for c in chans:
            text = (f"Hi {name}, " if name else "") + f"this is a test message from Smart Home Security ({_fmt(self.clock())}). Your {NAMES[c]} alerts work."
            jid = self._new_job(None, text, "Test message", c, dedupe=f"test:{c}:{time.time_ns()}")
            r = self._send_job(jid, test=True)
            out.append({**r, "job_id": jid, "state": job_status(self.job(jid))})
        return {"results": out, "method": self.method()}

    def send_otp(self, to: str, code: str, minutes: int, request_id: int) -> dict:
        """A visitor's one-time code by SMS, now, on the calling thread. Nothing is queued or stored with the code:
        it exists only in this request to MSG91. Only the outcome is recorded, with the number masked."""
        masked = to[:3] + "•" * max(0, len(to) - 6) + to[-3:]
        if not self.sms_provider_ready:
            self._record(None, "sms", "not_configured", f"visitor code for request #{request_id} to {masked} not sent: SMS service not connected")
            return {"ok": False, "detail": "the SMS service is not connected on this system"}
        tid = self.s.msg91_otp_template_id or self.s.msg91_template_id
        variables = {"otp": code} if self.s.msg91_otp_template_id else {"name": "Visitor", "alert": f"Visitor code {code}", "time": f"valid {minutes} min"}
        res = send_sms(self.transport, self.s, to, tid, variables)
        if not res.ok:
            self._record(None, "sms", "failed", f"visitor code for request #{request_id} to {masked}: {self._redact(res.error or '')}")
            return {"ok": False, "detail": res.error or "the SMS was refused"}
        self._record(None, "sms", "submitted", f"visitor code for request #{request_id} to {masked} submitted to MSG91")
        return {"ok": True, "detail": "submitted to MSG91", "sid": res.ref, "status": "submitted"}

    # --- delivery reports (MSG91 webhook; the route checks the secret token)
    def handle_dlr(self, payload) -> list[tuple[str, str, str]]:
        """Apply a MSG91 delivery report. Returns the reports that matched no alert job (maybe a visitor code)."""
        unmatched = []
        for ref, status, desc in parse_dlr(payload):
            j = self.db.one("SELECT * FROM notification_jobs WHERE sid = ? AND channel = 'sms' ORDER BY id DESC LIMIT 1", (ref,))
            if j is None:
                unmatched.append((ref, status, desc))
                continue
            if status == "delivered" and self._transition(j["id"], ("awaiting",), "delivered"):
                self._record(j["event_id"], "sms", "delivered", f"MSG91 delivery report: {desc or 'DELIVERED'}")
                if self.events and j["event_id"] is not None:
                    self.events.emit("notification_sent", "info", "Homeowner notified by SMS: delivered (confirmed by MSG91)",
                                     data={"for_event": j["event_id"], "channel": "sms", "delivery": "delivered"})
            elif status == "failed" and self._transition(j["id"], ("awaiting",), "failed", last_error=f"delivery report: {desc}"):
                self._record(j["event_id"], "sms", "failed", f"MSG91 delivery report: {desc or 'FAILED'}")
                if not (j["dedupe"] or "").startswith("test:"):
                    self._failed(j, "sms", f"MSG91 reported {desc or 'failed'}")
        return unmatched

    def handle_whatsapp(self, payload) -> int:
        """Apply WhatsApp status webhooks. 'sent' is only noted; delivered / read / failed change the job. Returns matches."""
        n = 0
        for ref, status, desc in parse_whatsapp_statuses(payload):
            j = self.db.one("SELECT * FROM notification_jobs WHERE sid = ? AND channel = 'whatsapp' ORDER BY id DESC LIMIT 1", (ref,))
            if j is None:
                continue
            n += 1
            if status in ("delivered", "read"):
                if self._transition(j["id"], ("awaiting",), "delivered"):
                    self._record(j["event_id"], "whatsapp", "delivered", f"WhatsApp status: {status}")
                    if self.events and j["event_id"] is not None:
                        self.events.emit("notification_sent", "info", f"Homeowner notified by WhatsApp: {status} (confirmed by WhatsApp)",
                                         data={"for_event": j["event_id"], "channel": "whatsapp", "delivery": "delivered", "read": status == "read"})
                elif status == "read" and j["state"] == "delivered":
                    self._record(j["event_id"], "whatsapp", "read", "WhatsApp status: read")
            elif status == "failed" and self._transition(j["id"], ("awaiting",), "failed", last_error=f"WhatsApp status: {desc}"[:500]):
                self._record(j["event_id"], "whatsapp", "failed", f"WhatsApp status: {desc}")
                if not (j["dedupe"] or "").startswith("test:"):
                    self._failed(j, "whatsapp", desc)
        return n

    def history(self, limit: int = 30) -> list[dict]:
        """Recent messages with their delivery state and last error. Bodies are alert texts (never codes or keys)."""
        rows = self.db.query("SELECT j.*, e.type AS event_type FROM notification_jobs j LEFT JOIN events e ON e.id = j.event_id "
                             "ORDER BY j.id DESC LIMIT ?", (limit,))
        out = []
        for j in rows:
            st = job_status(j)
            label = STATUS_LABEL.get(st, st)
            if st == "submitted" and j["channel"] == "email":
                label = "Submitted (accepted by the mail server; email delivery is not reported back)"
            if st == "delivered":
                label = f"Delivered (confirmed by {'WhatsApp' if j['channel'] == 'whatsapp' else 'MSG91'})"
            out.append({"id": j["id"], "created_at": j["created_at"], "updated_at": j["updated_at"], "event_id": j["event_id"],
                        "event_type": "test" if (j["dedupe"] or "").startswith("test:") else j["event_type"], "text": j["body"][:200],
                        "status": st, "label": label, "channel": j["channel"], "tried": j["tried"] or "", "attempt": j["attempt"],
                        "next_at": j["next_at"] if st == "retrying" else None, "error": j["last_error"],
                        "ref_tail": (j["sid"] or "")[-6:] or None})
        return out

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
        if j is None or (j["next_at"] or 0) > self.clock() or not self._transition(job_id, ("pending",), "sending"):
            return None  # not due yet, or another pass already took it
        try:
            return self._send_job(job_id)
        except Exception as e:
            log.exception("sending notification job %s failed", job_id)
            self._transition(job_id, ("sending",), "failed", last_error=f"internal error: {type(e).__name__}")  # not resent automatically
            return {"status": "failed", "channel": j["channel"], "errors": [type(e).__name__]}

    def run_due_retries(self) -> int:
        """Send every pending job that is due: first sends that were queued (also before a restart) and timed retries."""
        due = self.db.query("SELECT id FROM notification_jobs WHERE state = 'pending' AND next_at <= ? ORDER BY next_at, id LIMIT 20", (self.clock(),))
        return sum(1 for r in due if self._process(r["id"]) is not None)

    def wait_idle(self, timeout: float = 5.0) -> bool:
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
            c.execute("INSERT INTO notifications (created_at, event_id, channel, status, detail) VALUES (?,?,?,?,?)",
                      (self.clock(), event_id, channel, status, detail))


def _fmt(ts: float) -> str:
    return time.strftime("%d %b %Y %H:%M:%S", time.localtime(ts))
