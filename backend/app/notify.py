"""Homeowner notifications: WhatsApp first (your own account as a linked device), SMS through TextBee as the backup.

Order: an alert goes by WhatsApp. The SMS (TextBee: your Android phone sends it from its own SIM) is sent only when
WhatsApp cannot carry it: WhatsApp is turned off, not linked or not connected right now, refused the message, or
WhatsApp reported that it failed. When both are queued (WhatsApp waiting to reconnect, SMS waiting for internet), the
first one that gets the message out wins and the other is not sent, so the homeowner gets one message, not two.
Each channel can be switched off in Settings; TEXTBEE_ENABLED=0 / SHS_WHATSAPP=0 in backend/.env turn one off for good.

Offline first: every alert is a row in `notification_jobs` (SQLite) before anything is sent, so the queue survives
a restart. A send that certainly never reached the provider (no internet, WhatsApp not connected, rate limit) is
retried with backoff (5 s, 10, 30, 60, 120, 300, 600, then every 15 min) for up to 24 hours. A send that may have reached the
provider (timeout, no answer) is never repeated automatically, because a repeat could arrive twice. The unique
`dedupe` key ('<event id>:<channel>:<text hash>') means one alert is sent at most once per channel.

An AccessEngine HOLD can be sent with signed APPROVE / DENY buttons when a button provider is configured. Unknown
visitors include their saved photo; uncertain matches to an enrolled member have no visitor photo. Native button sends
omit approval URLs, and a failed native send is never downgraded to ordinary WhatsApp text. Without a button provider,
the existing signed-link message is retained for unknown visitors. Once a request is over
(answered, or expired while the message waited for internet), no approval action is sent, and nothing is ever approved
automatically.

Delivery is reported only as far as the provider confirms it:
  submitted  WhatsApp Cloud API / WhatsApp Web / TextBee accepted the message
  sent       WhatsApp's server has it (one tick) / the Android phone sent the SMS
  delivered  WhatsApp reported it delivered (two ticks) / TextBee reported the SMS delivered
  failed     refused by the provider, or WhatsApp / TextBee reported a failure
Notifications are informational only: they cannot change access state, and AccessEngine never waits for them.

MESSAGE FORMATTING: Native visitor alerts use the requested HOME ACCESS REQUEST heading, request details, waiting
status and quick-reply buttons. WhatsApp controls the button colors and rendering.
"""

from __future__ import annotations

import hashlib
import json
import logging
import queue
import re
import sqlite3
import threading
import time
import urllib.error
import urllib.request
from typing import Callable

from .config import Settings
from .db import Database
from .prefs import AlertPrefs
from .providers import SendResult, Transport, http_transport, send_sms, sms_status
from . import perf

log = logging.getLogger("shs.notify")

RETRY_DELAYS_S = (5.0, 10.0, 30.0, 60.0, 120.0, 300.0, 600.0, 900.0)  # OPTIMIZATION: First retry 5s (was 30s), then every 15 min; only sends that certainly never arrived
RETRY_MAX_AGE_S = 24 * 3600.0  # an alert still unsent after a day is reported failed (a day-old alert is no use)
CHANNELS = ("whatsapp", "sms")
NAMES = {"whatsapp": "WhatsApp", "sms": "SMS"}
PROVIDER = {"whatsapp": "whatsapp", "sms": "textbee"}
PHOTO_WAIT_S = 8.0  # the camera saves the visitor's photo right after AccessEngine's decision: wait this long for it
ACK_POLL_S = 5.0  # WhatsApp acks come from the bridge on this computer
SMS_POLL_S = 30.0  # TextBee status: one request per waiting SMS at most every 30 s

# what the homeowner sees (delivery is only claimed when the provider confirms it)
STATUS_LABEL = {
    "pending": "Queued",
    "retrying": "Queued (provider not reached; retrying automatically)",
    "sending": "Sending",
    "submitted": "Submitted (accepted by the provider, delivery not confirmed yet)",
    "sent": "Sent (not confirmed as delivered yet)",
    "delivered": "Delivered (confirmed by the provider)",
    "failed": "Failed",
    "expired": "Expired (request expired before delivery)",
    "skipped": "Not sent",
    "interrupted": "Not confirmed: the backend stopped while sending (not resent)",
}

# system events that are important failures (others, e.g. "backup downloaded", only appear in the app)
SYSTEM_ALERTS = ("Face recognition unavailable", "Too many wrong admin tokens", "Database restore", "Database unavailable")


def job_status(j: dict) -> str:
    st = j["state"]
    if st == "pending":
        return "retrying" if j.get("attempt") else "pending"
    if st == "failed" and (j.get("last_error") or "").startswith("skipped:"):
        return "skipped"
    if st == "awaiting" and j.get("provider_state") == "sent":
        return "sent"
    return {"awaiting": "submitted", "sent": "submitted"}.get(st, st)


def access_hold_alert(event: dict | None) -> bool:
    """An automatic AccessEngine HOLD that can still receive an administrator decision."""
    d = (event or {}).get("data") or {}
    return bool(event and event.get("type") == "access_decision" and d.get("outcome") == "HOLD" and d.get("kind") == "AUTO")


def visitor_alert(event: dict | None) -> bool:
    """An unknown visitor's approval request (an access HOLD for a face that matched nobody)."""
    d = (event or {}).get("data") or {}
    return bool(access_hold_alert(event)
                and not d.get("member_id") and not d.get("member_name") and not d.get("guest_id") and not d.get("guest_name"))


def is_pending_visitor_hold(event: dict | None) -> bool:
    """Any pending visitor HOLD approval request: unknown visitor OR uncertain face match.
    
    This catches ALL pending HOLD requests that require admin approval:
    - Unknown person (no enrolled member matched)
    - Uncertain match (enrolled member matched but below confidence threshold)
    - Any HOLD outcome = "HOLD" with kind = "AUTO"
    
    Returns True if this is a HOLD that should use native button delivery.
    """
    if event is None:
        return False
    d = event.get("data") or {}
    if event.get("type") != "access_decision":
        return False
    if d.get("outcome") != "HOLD" or d.get("kind") != "AUTO":
        return False
    # Pending HOLD: either unknown visitor OR uncertain enrolled member
    # Both need admin approval and should get native buttons
    return True


def retry_delay(attempt: int) -> float:
    return RETRY_DELAYS_S[min(attempt, len(RETRY_DELAYS_S) - 1)]


class Notifier:
    def __init__(self, settings: Settings, db: Database, events, transport: Transport = http_transport, clock=time.time,
                 prefs: Callable[[], AlertPrefs] | None = None, recipient: Callable[[], dict] | None = None, whatsapp=None,
                 approvals=None, public_url: Callable[[], str | None] | None = None, **_unused):
        from .whatsapp import NoWhatsApp

        self.s = settings
        self.prefs = prefs or (lambda: AlertPrefs(cooldown_seconds=settings.notify_cooldown_s))
        self.db, self.events, self.transport, self.clock = db, events, transport, clock
        self.wa = whatsapp or NoWhatsApp()
        self.approvals = approvals
        self.public_url = public_url or (lambda: self.s.public_base_url)
        # homeowner name / phone (the profile in the database; the .env value is the fallback for older installs)
        self.recipient = recipient or (lambda: {"name": "", "phone": self.s.homeowner_phone or ""})
        self._q: queue.Queue = queue.Queue(maxsize=100)
        self._busy = 0
        self._enqueue_lock = threading.Lock()
        self._photo_lock = threading.Lock()
        self._photo_seq = 0
        self._last_sent: dict[str, float] = {}
        self._last_ack_poll = 0.0
        self._last_sms_poll = 0.0
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()

    # --- configuration (never exposes secrets)
    def _who(self) -> dict:
        r = self.recipient() or {}
        return {"name": (r.get("name") or "").strip(), "phone": (r.get("phone") or "").strip()}

    def _event(self, event_id: int | None) -> dict | None:
        """Get a single event from the event log by ID, with proper structure."""
        if event_id is None or self.events is None:
            return None
        row = self.events.get(event_id)
        if row is None:
            log.warning("Notifier._event: event %s not found in EventLog", event_id)
            return None
        from .events import event_row
        try:
            return event_row(dict(row))
        except Exception as e:
            log.error("Notifier._event: failed to parse event %s: %s", event_id, type(e).__name__)
            return None

    @property
    def sms_provider_ready(self) -> bool:
        """TextBee set up: enabled in backend/.env and an API key (the device id is optional)."""
        return bool(getattr(self.s, "textbee_enabled", True) and self.s.textbee_api_key)

    @property
    def whatsapp_provider_ready(self) -> bool:
        """Linked: a session exists (maybe reconnecting right now), or connected."""
        return bool(getattr(self.wa, "has_session", False)) or self.wa.ready()

    @property
    def sms_configured(self) -> bool:
        return self.sms_provider_ready and bool(self._who()["phone"])

    @property
    def whatsapp_configured(self) -> bool:
        return self.whatsapp_provider_ready and bool(self._who()["phone"])

    def channels(self) -> dict:
        return {"whatsapp": self.whatsapp_configured, "sms": self.sms_configured}

    def missing(self) -> dict:
        """What each channel still needs, as plain names (for the Settings page)."""
        s, who = self.s, self._who()
        return {"whatsapp": [n for n, v in (("WhatsApp linked (scan the QR code)", self.whatsapp_provider_ready), ("your phone number", who["phone"])) if not v],
                "sms": [n for n, v in (("TextBee turned on (TEXTBEE_ENABLED=1)", getattr(s, "textbee_enabled", True)),
                                       ("TextBee API key", s.textbee_api_key), ("your phone number", who["phone"])) if not v]}

    def sms_on(self) -> bool:
        """The SMS backup switch in Settings; always off when TEXTBEE_ENABLED=0."""
        return bool(getattr(self.s, "textbee_enabled", True)) and getattr(self.prefs(), "method", "sms") in ("sms", "both")

    def whatsapp_on(self) -> bool:
        """The WhatsApp switch in Settings; always off when WhatsApp is turned off in backend/.env (SHS_WHATSAPP=0)."""
        return bool(getattr(self.s, "whatsapp_enabled", True)) and bool(getattr(self.prefs(), "whatsapp", True))

    def method(self) -> str:
        """For the API: "sms" while the SMS backup is on, else "none" (WhatsApp has its own switch)."""
        return "sms" if getattr(self.prefs(), "method", "sms") in ("sms", "both") else "none"

    def targets(self) -> list[str]:
        return (["whatsapp"] if self.whatsapp_on() else []) + (["sms"] if self.sms_on() else [])

    def ready(self) -> bool:
        return any(self.channels()[c] for c in self.targets())

    def last_delivery(self) -> dict | None:
        r = self.db.one("SELECT created_at, event_id, channel, status, detail FROM notifications ORDER BY id DESC LIMIT 1")
        return dict(r) if r else None

    def latest_error(self, channel: str | None = None) -> dict | None:
        r = self.db.one("SELECT created_at, channel, status, detail FROM notifications WHERE status IN ('failed','not_configured') "
                        "AND (channel != 'none' OR status = 'not_configured')" + (" AND channel = ?" if channel else "") + " ORDER BY id DESC LIMIT 1",
                        (channel,) if channel else ())
        return dict(r) if r else None

    def _redact(self, text: str) -> str:
        for secret in (self.s.textbee_api_key, self.s.textbee_device_id):
            if secret:
                text = text.replace(secret, "[redacted]")
        digits = re.sub(r"\D", "", self._who()["phone"])
        if len(digits) >= 6:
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
        if event.get("type") in ("unknown_person", "recognition_uncertain") and event.get("has_snapshot"):
            self._photo_saved()
        prefs = self.prefs()
        if not getattr(prefs, "alerts_enabled", True):
            return
        found = self.message_for(event, prefs)
        if found is not None:
            key, text, short = found
            self._enqueue(key, event["id"], text, short)

    def message_for(self, event: dict, prefs) -> tuple[str, str, str] | None:
        """(repeat-limit key, full text, short title) or None. Entry alerts come only from the decisions
        AccessEngine recorded (access_decision events), never from the camera's own guess."""
        etype, d, at = event["type"], event.get("data") or {}, _fmt(event["created_at"])
        name = self._who()["name"]
        hi = f"Hi {name}, " if name else ""
        if etype == "access_decision":
            out, kind = d.get("outcome"), d.get("kind")
            who = d.get("member_name") or (f"{d['guest_name']} (guest)" if d.get("guest_name") else None)
            unknown = not d.get("member_id") and not d.get("member_name") and not d.get("guest_id") and not d.get("guest_name")
            if out == "HOLD" and kind == "AUTO" and unknown:
                if not prefs.notify_unknown_person:
                    return None
                # the approval request itself. AccessEngine opens one request per visitor, so it is keyed by the request:
                # every new request is sent (WhatsApp adds the photo and the approval links when it sends)
                wait = round(self.s.policy.hold_timeout_s)
                return (f"unknown-hold:{d.get('id') or event.get('decision_id')}",
                        f"{hi}Smart Home Security: an UNKNOWN PERSON is at {event.get('camera_id') or 'the door'} ({at}). The door is closed and "
                        f"waits for your approval: approve or reject it with the WhatsApp link within {wait} s, otherwise it expires and stays closed.",
                        "Unknown visitor detected")
            if out == "DENY" and kind == "AUTO" and unknown:  # older records (unknown faces were denied before approvals existed)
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
                return (f"hold:{event.get('decision_id')}", f"{hi}Smart Home Security: access ON HOLD for {who or 'a person'} ({at}): "
                        "the face was not recognised clearly. The door stays closed; the request expires and they can try again "
                        "at the camera.", f"On hold: {who or 'visitor'}")
            if out == "ALLOW" and kind == "MANUAL" and not d.get("parent_id") and not d.get("guest_id"):
                if not prefs.notify_manual_override:
                    return None
                return (f"override:{event.get('decision_id')}", f"{hi}Smart Home Security: door unlocked by MANUAL OVERRIDE ({at}).",
                        "Manual override unlock")
            # a guest coming in follows "Visitors and guests" (on by default); members follow "Every entry granted" (off by default)
            wanted = prefs.notify_guests if d.get("guest_id") else getattr(prefs, "notify_access_granted", False)
            if out == "ALLOW" and who and wanted and (kind == "AUTO" or d.get("guest_id") and not d.get("parent_id")):
                how = {"homeowner": "your approval"}.get(d.get("evidence") or "", "face")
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
            if step == "trusted_scan_started":
                label = d.get("visitor_name") or (f"Request #{d.get('hold_id')}" if d.get("hold_id") else "visitor")
                return (
                    f"trusted:scan_started:{d.get('enrollment_id')}:{int(event['created_at'])}",
                    f"{hi}Smart Home Security: Trusted Friend face scanning started for {label} ({at}). "
                    "Please open Live Monitoring to complete the face scan. The door stays locked.",
                    "Trusted Friend scan started",
                )
            if step == "trusted_registered":
                return (
                    f"trusted:registered:{d.get('enrollment_id')}:{d.get('guest_id')}",
                    event["message"],
                    "Trusted Friend registered",
                )
            if step == "trusted_scan_failed":
                why = d.get("reason") or "face enrollment did not complete"
                who_lbl = d.get("visitor_name") or (f"Request #{d.get('hold_id')}" if d.get("hold_id") else "visitor")
                return (
                    f"trusted:scan_failed:{d.get('enrollment_id')}:{int(event['created_at'])}",
                    f"{hi}Smart Home Security: Trusted Friend face enrollment failed for {who_lbl}: {why} ({at}). "
                    "The visitor was NOT saved as trusted and the door stays locked. You can retry enrollment.",
                    "Trusted Friend scan failed",
                )
            if step == "trusted_one_time_approved":
                return (
                    f"trusted:once:{d.get('hold_id')}",
                    f"{hi}Smart Home Security: Request #{d.get('hold_id')} APPROVED ONCE ({at}). "
                    "The door opened for one-time entry and relocks automatically. Visitor was NOT saved as a Trusted Friend.",
                    "One-time access approved",
                )
            if step == "trusted_denied":
                return (
                    f"trusted:denied:{d.get('hold_id')}",
                    f"{hi}Smart Home Security: Request #{d.get('hold_id')} DENIED ({at}). The door stays locked.",
                    "Access denied",
                )
            short = {"requested": "New visitor at door", "approval_needed": "Visitor needs approval", "approved": "Guest approved",
                     "rejected": "Visitor rejected", "revoked": "Guest access revoked"}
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
        t0 = time.perf_counter()
        now = self.clock()
        cooldown = self.prefs().cooldown_seconds
        with self._enqueue_lock:  # check-then-set must be atomic: two threads must not both pass the repeat limit
            if len(self._last_sent) > 1000:
                self._last_sent = {k: t for k, t in self._last_sent.items() if now - t < cooldown}
            last = self._last_sent.get(key)
            if last is not None and now - last < cooldown:
                return False
            
            # Keep the button request on the dedicated provider path when either native provider is enabled.
            is_pending_hold = key.startswith("unknown-hold:") or key.startswith("hold:")  # Covers both unknown and uncertain
            buttons_enabled = self.s.whatsapp_buttons or self.s.whatsapp_cloud_enabled
            
            chans = self.targets()
            backup_now = "whatsapp" in chans and "sms" in chans and not (self.wa.ready() and self.whatsapp_configured)
            if "whatsapp" in chans and "sms" in chans and not backup_now:
                chans = ["whatsapp"]  # WhatsApp is connected: the SMS is only the backup (sent if WhatsApp fails)
            if backup_now and not self.sms_configured:
                chans = ["whatsapp"]  # TextBee is not set up: no SMS (WhatsApp waits to reconnect)
                backup_now = False
            
            # Access requests use the separate button sender instead of the ordinary linked-device sender.
            # CRITICAL FIX: Create approval tokens NOW (at job creation time), not later at send time.
            # This ensures buttons work even if the HOLD expires between job creation and sending.
            approve_id, deny_id = None, None
            if is_pending_hold and buttons_enabled and "whatsapp" in chans:
                log.info("[HOLD] Access request with buttons enabled: creating approval tokens now and using the dedicated button sender")
                ev = self._event(event_id)
                if ev and is_pending_visitor_hold(ev):
                    tokens = self._new_approval_tokens(ev)
                    if tokens:
                        approve_id, deny_id = tokens.get("approve"), tokens.get("reject")
                        log.info("[HOLD] Created approval tokens for event_id=%s", event_id)
                    else:
                        log.error("[HOLD] Failed to create approval tokens for event_id=%s", event_id)
                jobs = [j for j in (self._new_job(event_id, text, short, "whatsapp", state="pending", next_at=now, approve_id=approve_id, deny_id=deny_id) for c in ["whatsapp"]) if j is not None]
            else:
                jobs = [j for j in (self._new_job(event_id, text, short, c, state="pending", next_at=now) for c in chans) if j is not None]
            
            if not jobs:
                return False  # this exact alert already has its jobs
            self._last_sent[key] = now
        
        queue_ms = (time.perf_counter() - t0) * 1000
        perf.record("alert_enqueue", "whatsapp_queue", queue_ms, {"channels": len(jobs), "event_id": event_id})
        
        if backup_now and self.events and len(jobs) == 2:
            self.events.emit("notification_fallback", "info", "WhatsApp is not connected right now; sending the alert by SMS as well "
                             "(whichever goes out first is the only one sent)", data={"for_event": event_id, "channel": "sms", "from": "whatsapp"})
        for j in jobs:
            try:
                self._q.put_nowait(j)
            except queue.Full:
                log.warning("notification queue full; job %s waits for the next worker pass", j)
        return True

    # --- jobs (notification_jobs)
    def _new_job(self, event_id, text, short, channel, state: str = "sending", next_at: float | None = None, dedupe: str | None = None, approve_id: str | None = None, deny_id: str | None = None) -> int | None:
        if dedupe is None and event_id is not None:
            dedupe = f"{event_id}:{channel}:{hashlib.sha256(text.encode()).hexdigest()[:16]}"
        now = self.clock()
        try:
            with self.db.tx() as c:
                cur = c.execute("INSERT INTO notification_jobs (created_at, updated_at, event_id, body, short, dedupe, state, next_at, channel, approve_id, deny_id) "
                                "VALUES (?,?,?,?,?,?,?,?,?,?,?)", (now, now, event_id, text, short, dedupe, state, next_at, channel, approve_id, deny_id))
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

    def _photo_saved(self) -> None:
        """The camera saved a visitor's photo: WhatsApp alerts waiting for one are due now (instead of at the next check)."""
        with self._photo_lock:
            self._photo_seq += 1
            now = self.clock()
            with self.db.tx() as c:
                ids = [r["id"] for r in c.execute("SELECT id FROM notification_jobs WHERE state = 'pending' AND channel = 'whatsapp' AND attempt = 0 "
                                                  "AND next_at > ? AND created_at >= ?", (now, now - PHOTO_WAIT_S - 5)).fetchall()]
                for i in ids:
                    c.execute("UPDATE notification_jobs SET next_at = ? WHERE id = ? AND state = 'pending'", (now, i))
        for i in ids:
            try:
                self._q.put_nowait(i)
            except queue.Full:
                pass

    def pending_retries(self) -> int:
        return self.db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'pending' AND attempt > 0")["n"]

    def queued(self) -> int:
        """Alerts waiting to be sent (first try or retry), e.g. while there is no internet."""
        return self.db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'pending'")["n"]

    # --- the unknown-visitor alert: written when it is sent
    def visitor_photo(self, ev: dict) -> bytes | None:
        """The photo the camera saved of this visitor (the unknown_person event of the same face and camera)."""
        d = ev.get("data") or {}
        rows = self.db.query("SELECT snapshot, data_json FROM events WHERE type IN ('unknown_person', 'recognition_uncertain') AND snapshot IS NOT NULL "
                             "AND camera_id IS ? AND created_at >= ? AND created_at <= ? ORDER BY id DESC LIMIT 20",
                             (ev.get("camera_id"), ev["created_at"] - 120, ev["created_at"] + 60))
        best = None
        for r in rows:
            try:
                track = (json.loads(r["data_json"] or "{}") or {}).get("track_id")
            except ValueError:
                track = None
            if d.get("track_id") is not None and track == d.get("track_id"):
                best = r["snapshot"]
                break
            best = best or r["snapshot"]
        if not best:
            return None
        p = (self.s.snapshots_dir / best).resolve()
        if p.parent != self.s.snapshots_dir.resolve() or not p.is_file():
            return None
        try:
            return p.read_bytes()
        except OSError:
            return None

    def _hold_id(self, ev: dict) -> int | None:
        d = ev.get("data") or {}
        v = d.get("id") or ev.get("decision_id")
        return int(v) if v else None

    def hold_outcome(self, ev: dict) -> str:
        """'pending' while the request can still be answered, else how it ended: approved / rejected / expired / closed."""
        hid = self._hold_id(ev)
        hold = self.db.one("SELECT hold_state, created_at FROM access_decisions WHERE id = ?", (hid,)) if hid else None
        if hold is None:
            return "closed"
        if hold["hold_state"] == "pending":
            # past its timeout but not yet closed by housekeeping: already expired for every purpose here
            return "pending" if self.clock() < hold["created_at"] + self.s.policy.hold_timeout_s else "expired"
        last = self.db.one("SELECT outcome, kind FROM access_decisions WHERE parent_id = ? ORDER BY id DESC LIMIT 1", (hid,))
        if hold["hold_state"] == "expired" or last and last["kind"] == "TIMEOUT":
            return "expired"
        if last and last["outcome"] == "ALLOW":
            return "approved"
        if last and last["outcome"] == "DENY":
            return "rejected"
        return "closed"

    def _new_approval_tokens(self, ev: dict) -> dict[str, str] | None:
        """Signed one-time approve / reject tokens for this request, also without a public address (buttons need none)."""
        hid = self._hold_id(ev)
        if self.approvals is None or not hid:
            return None
        hold = self.db.one("SELECT created_at FROM access_decisions WHERE id = ?", (hid,))
        return self.approvals.issue(hid, (hold["created_at"] if hold else ev["created_at"]) + self.s.policy.hold_timeout_s)

    def _links(self, ev: dict) -> dict[str, str] | None:
        """{"approve": token, "reject": token} signed for this request (each for one action), or None (no public address)."""
        base, hid = (self.public_url() or "").rstrip("/"), self._hold_id(ev)
        if not base or self.approvals is None or not hid:
            return None
        hold = self.db.one("SELECT created_at FROM access_decisions WHERE id = ?", (hid,))
        return self.approvals.issue(hid, (hold["created_at"] if hold else ev["created_at"]) + self.s.policy.hold_timeout_s)

    ENDED = {
        "expired": "Expired. Nobody answered in time; the door stayed closed.",
        "approved": "Approved by the administrator; the door was opened.",
        "rejected": "Rejected by the administrator; the door stayed closed.",
        "closed": "The request is over; the door stayed closed.",
    }

    def button_message(self, ev: dict, data: dict[str, str] | None = None) -> str:
        """The details sent with native APPROVE / DENY buttons for one pending HOLD."""
        data = data or self.button_template_data(ev)
        return "\n".join([
            "*HOME ACCESS REQUEST*",
            "",
            data["subject"],
            f"Request ID: #{data['request_id']}",
            data["date_line"],
            "",
            f"*{data['status']}*",
        ])

    def button_template_data(self, ev: dict) -> dict[str, str]:
        """Positional variables for the approved Cloud API template, also used to render the linked-device message."""
        lt = time.localtime(ev["created_at"])
        d = ev.get("data") or {}
        unknown = visitor_alert(ev)
        name = d.get("member_name") or d.get("guest_name")
        subject = ("Unknown person detected at your entrance." if unknown else
                   f"The face was not recognised clearly for {name}." if name else
                   "The face was not recognised clearly.")
        time_label = "Visitor date and time" if unknown else "Request date and time"
        hold_id = self._hold_id(ev)
        return {
            "subject": subject,
            "request_id": str(hold_id) if hold_id else "-",
            "date_line": f"{time_label}: {time.strftime('%d %b %Y, %H:%M:%S', lt)}",
            "status": "WAITING FOR ADMIN APPROVAL",
        }

    def visitor_message(self, ev: dict, outcome: str | None = None, channel: str = "whatsapp", links: dict | None = None) -> str:
        """The text of an approval request. While it waits: with the signed links. When it is over: what happened, no link."""
        outcome = outcome or self.hold_outcome(ev)
        lt = time.localtime(ev["created_at"])
        date, when = time.strftime('%d %b %Y', lt), time.strftime('%H:%M:%S', lt)
        wait = round(self.s.policy.hold_timeout_s)
        span = f"{wait // 60} minute(s)" if wait % 60 == 0 else f"{wait} seconds"
        links = (links or self._links(ev)) if outcome == "pending" else None
        rid = f"#{self._hold_id(ev)}" if self._hold_id(ev) else "-"
        cam = ev.get("camera_id") or "the door"
        
        d = ev.get("data") or {}
        unknown = visitor_alert(ev)
        who_name = d.get("member_name") or d.get("guest_name")
        if channel == "sms":
            sms_who = "Unknown visitor" if unknown else (f"{who_name} (uncertain match)" if who_name else "Unknown visitor")
            req_tag = f"REQ-{self._hold_id(ev)}" if self._hold_id(ev) else "-"
            if outcome != "pending":
                return (f"Smart Home Security Alert: {sms_who} (request {rid} / {req_tag}) came to {cam} on {date} at {when}. "
                        f"{self.ENDED[outcome]} No action is needed.")
            text = (f"Smart Home Security Alert: {sms_who} detected at {cam} on {date} at {when} "
                    f"(request {rid} / {req_tag}). The door is closed and waits for administrator approval (WAITING FOR ADMIN APPROVAL).")
            base = (self.public_url() or "").rstrip("/")
            if links:
                return text + (f" APPROVE: {base}/#/approval/{links['approve']} REJECT: {base}/#/approval/{links['reject']} "
                               f"(works once, for {span}, needs your admin token).")
            return text + f" No approval link (no public address is set up): the request expires after {span} and the door stays closed."
        
        # WhatsApp formatting - compact, clean card text without wrapping dividers
        visitor_label = "Unknown" if unknown else (f"{who_name} (uncertain match)" if who_name else "Unknown Visitor")
        headline = ("An unknown visitor has been detected." if unknown
                    else f"The face was not recognised clearly for {who_name}." if who_name
                    else "A visitor's face was not recognised clearly.")
        if outcome != "pending":
            lines = [
                "🔒 *HOME ACCESS REQUEST* · SMART HOME SECURITY ALERT",
                f"{'Unknown visitor' if unknown else 'Visitor'} request (Request ID: {rid}) has been completed. It carries no approval link.",
                f"Status: {self.ENDED[outcome]}",
                f"Date: {date} · Time: {when} · Location: {cam}",
                "No action is needed.",
            ]
            return "\n".join(lines)

        req_tag = f"REQ-{self._hold_id(ev)}" if self._hold_id(ev) else "-"
        lines = [
            "🚨 *HOME ACCESS REQUEST* · SMART HOME SECURITY ALERT",
            f"{headline} Please review the attached photograph.",
            "",
            f"Visitor: {visitor_label} | Request ID: {rid} ({req_tag})",
            f"Date: {date} · Time: {when} · Location: {cam}",
            "Status: Waiting for administrator approval. (*WAITING FOR ADMIN APPROVAL*)",
            "",
        ]

        base = (self.public_url() or "").rstrip("/")
        if links:
            lines += [
                f"APPROVE ACCESS: {base}/#/approval/{links['approve']}",
                f"REJECT ACCESS: {base}/#/approval/{links['reject']}",
                "",
                f"⏱️ One-time links ({span}). Open to APPROVE (10 s auto-relock) or DENY. Unanswered stays locked.",
            ]
        else:
            lines += [
                "⚠️ No approval link is available because no public address is configured; this request cannot be answered.",
                f"The request will expire after {span} and the door stays locked.",
            ]

        return "\n".join(lines)

    # --- sending
    def _deliver(self, j: dict, ev: dict | None) -> SendResult:
        who, ch = self._who(), j["channel"]
        if ch == "sms":
            text = self.visitor_message(ev, channel="sms") if is_pending_visitor_hold(ev) else j["body"]
            return send_sms(self.transport, self.s, who["phone"], text)

        is_hold = is_pending_visitor_hold(ev)
        buttons_enabled = bool(getattr(self.s, "whatsapp_buttons", False) or getattr(self.s, "whatsapp_cloud_enabled", False))
        if ev:
            event_data = ev.get("data") or {}
            log.info("[HOLD-ROUTING] event_id=%s type=%s outcome=%s kind=%s is_hold=%s buttons_enabled=%s",
                     ev.get("id"), ev.get("type"), event_data.get("outcome"), event_data.get("kind"), is_hold, buttons_enabled)
        else:
            log.info("[HOLD-ROUTING] event=None is_hold=%s buttons_enabled=%s", is_hold, buttons_enabled)

        # [HOLD] Pending visitor HOLD with native buttons enabled -> ButtonBridge only, never plain-text fallback
        if is_hold and buttons_enabled:
            photo = self.visitor_photo(ev)
            hold_id = self._hold_id(ev)
            outcome = self.hold_outcome(ev)
            if outcome != "pending":
                ended_text = (
                    self.visitor_message(ev, outcome, channel="whatsapp") if visitor_alert(ev)
                    else f"Smart Home Security: request #{hold_id or '-'} has ended ({self.ENDED.get(outcome, outcome)}). No action is needed."
                )
                return self.wa.send(who["phone"], ended_text, photo)

            has_buttons_provider = getattr(self.wa, "buttons", None) is not None
            log.info("[HOLD-ROUTING] ROUTE: ButtonBridge | has_buttons_provider=%s | photo=%dB",
                     has_buttons_provider, len(photo) if photo else 0)
            if not has_buttons_provider:
                err = "native button provider (Baileys bridge) is not available for visitor approval requests"
                log.error("[HOLD] FAIL-CLOSED: %s | hold_id=%s", err, hold_id)
                return SendResult(False, error=err, retry_safe=False)

            approve_id = j.get("approve_id")
            deny_id = j.get("deny_id")
            if not (approve_id and deny_id):
                log.warning("[HOLD] Creating approval tokens at send time | hold_id=%s", hold_id)
                links = self._new_approval_tokens(ev)
                if not links:
                    err = "could not create signed approval buttons for this HOLD request"
                    log.error("[HOLD] FAIL-CLOSED: %s | hold_id=%s", err, hold_id)
                    return SendResult(False, error=err, retry_safe=False)
                approve_id = links["approve"]
                deny_id = links["reject"]

            template_data = self.button_template_data(ev)
            button_text = self.button_message(ev, template_data)
            digits = "".join(c for c in (who["phone"] or "") if c.isdigit())
            masked = f"••••{digits[-4:]}" if len(digits) >= 4 else "••••"
            log.info("[HOLD-DEBUG] ButtonBridge invoked | to=%s | hold_id=%s | text_len=%d | with_image=%s",
                     masked, hold_id, len(button_text), bool(photo))

            result = self.wa.send(
                who["phone"],
                button_text,
                photo,
                buttons={"approve": approve_id, "deny": deny_id, "template_data": template_data},
            )
            if result.ok:
                log.info("[HOLD-DEBUG] ButtonBridge accepted | ref_tail=%s | hold_id=%s",
                         (result.ref or "")[-12:] or "none", hold_id)
                return result
            log.error("[HOLD-DEBUG] ButtonBridge failed (fail-closed) | error=%s | hold_id=%s",
                      self._redact(result.error or "unknown")[:120], hold_id)
            return result

        # Non-button mode for ANY automatic HOLD (unknown visitor OR uncertain face match) -> signed web links + photo
        if access_hold_alert(ev):
            return self.wa.send(who["phone"], self.visitor_message(ev, channel="whatsapp"), self.visitor_photo(ev))

        return self.wa.send(who["phone"], j["body"])

    def _is_alert(self, j: dict) -> bool:
        return j["event_id"] is not None and not (j["dedupe"] or "").startswith("test:")

    def _send_job(self, job_id: int, test: bool = False) -> dict:
        j = self.job(job_id)
        ch, event_id = j["channel"], j["event_id"]
        request_id = j.get("id") or job_id
        
        if ch not in CHANNELS or not self.channels()[ch]:
            missing = self.missing().get(ch, ["a channel"])
            self._transition(job_id, ("sending",), "failed", last_error="not configured")
            self._record(event_id, ch or "none", "not_configured", f"{NAMES.get(ch, 'message')} not sent: needs {', '.join(missing)}")
            if self.events and not test:
                self.events.emit("notification_not_configured", "warning", f"Alert not sent by {NAMES.get(ch, 'message')}: it needs to be set up",
                                 data={"for_event": event_id, "channel": ch})
            if not test:
                self._fallback(j, f"WhatsApp is not set up ({', '.join(missing)})")
            return {"status": "not_configured", "channel": ch, "missing": missing}
        ev = self._event(event_id)
        if (visitor_alert(ev) and ch == "whatsapp" and self.clock() - ev["created_at"] < PHOTO_WAIT_S
                and self.hold_outcome(ev) == "pending"):
            with self._photo_lock:
                if self.visitor_photo(ev) is None:
                    # the camera saves the photo just after the decision: look again in a second (not counted as an attempt)
                    log.info(f"WHATSAPP_WAITING_PHOTO request_id={request_id} event_id={event_id}")
                    self._transition(job_id, ("sending",), "pending", next_at=self.clock() + 1.0)
                    return {"status": "waiting_photo", "channel": ch}

        log.info(f"WHATSAPP_SEND_STARTED request_id={request_id} event_id={event_id} ch={ch}")
        res = self._deliver(j, ev)
        tried = ",".join(dict.fromkeys(x for x in ((j["tried"] or "").split(",") + [ch]) if x))

        if res.ok:
            log.info(f"WHATSAPP_PROVIDER_ACCEPTED request_id={request_id} event_id={event_id} ref_tail={(res.ref or '')[-12:]}")
            self._transition(job_id, ("sending",), "awaiting", sid=res.ref, tried=tried, last_error=None, provider_state="submitted",
                             provider=PROVIDER[ch])
            ref = res.ref[-8:] if res.ref else "id not returned"
            if ch == "sms":
                detail = f"accepted by TextBee (batch {ref}); waiting for your Android phone to send it"
            else:
                provider_name = "WhatsApp Cloud API" if (res.ref or "").startswith("c:") else ("Baileys buttons" if (res.ref or "").startswith("b:") else "WhatsApp Web")
                detail = f"accepted by {provider_name} (message {ref}); waiting for WhatsApp's delivery status"
            self._record(event_id, ch, "submitted", detail)
            if self.events and not test:
                self.events.emit("notification_accepted", "info", f"Alert submitted by {NAMES[ch]}; delivery not confirmed yet",
                                 data={"for_event": event_id, "channel": ch})
            if not test and self._is_alert(j):
                self._cancel_others(j, f"skipped: already sent by {NAMES[ch]}")
            return {"status": "submitted", "channel": ch}
        
        err = self._redact(res.error or "not sent")
        log.error(f"WHATSAPP_SEND_FAILED request_id={request_id} event_id={event_id} error={err}")
        attempt = j["attempt"]
        if res.retry_safe and not test and self.clock() - j["created_at"] < RETRY_MAX_AGE_S:
            delay = retry_delay(attempt)
            plan = f"retry {attempt + 1} in {delay:.0f} s"
            self._transition(job_id, ("sending",), "pending", attempt=attempt + 1, next_at=self.clock() + delay, last_error=err[:500], tried=tried)
            self._record(event_id, ch, "retrying", f"{err}; {plan}")
            if ch == "whatsapp":
                self._fallback(j, err)  # WhatsApp is waiting: the SMS backup goes now (whichever is sent first wins)
            return {"status": "retrying", "channel": ch, "errors": [err], "retry": plan}
        self._transition(job_id, ("sending",), "failed", last_error=err[:500], tried=tried)
        self._record(event_id, ch, "failed", err + (" (gave up after 24 hours)" if res.retry_safe and not test else ""))
        if not test:
            self._failed(j, ch, err)
        return {"status": "failed", "channel": ch, "errors": [err]}

    def _cancel_others(self, j: dict, why: str) -> None:
        """One message per alert: the other channel's copy that is still queued is not sent any more."""
        with self.db.tx() as c:
            rows = c.execute("SELECT id, channel FROM notification_jobs WHERE event_id = ? AND id != ? AND body = ? AND state = 'pending' "
                             "AND (dedupe IS NULL OR dedupe NOT LIKE 'test:%')", (j["event_id"], j["id"], j["body"])).fetchall()
        for r in rows:
            if self._transition(r["id"], ("pending",), "failed", last_error=why):
                self._record(j["event_id"], r["channel"], "skipped", why.replace("skipped: ", "not sent: "))

    def _fallback(self, j: dict, reason: str) -> None:
        """WhatsApp could not carry this alert: send it by SMS (once), if the SMS backup is on and set up."""
        if j["channel"] != "whatsapp" or not self._is_alert(j) or not self.sms_on() or not self.sms_configured:
            return
        jid = self._new_job(j["event_id"], j["body"], j["short"], "sms", state="pending", next_at=self.clock())
        if jid is None:
            return  # this alert already has its SMS
        if self.events:
            self.events.emit("notification_fallback", "info", f"WhatsApp could not send the alert ({reason[:120]}); sending it by SMS instead",
                             data={"for_event": j["event_id"], "channel": "sms", "from": "whatsapp"})
        try:
            self._q.put_nowait(jid)
        except queue.Full:
            pass

    def _failed(self, j: dict, ch: str, err: str) -> None:
        """A definitive failure, recorded as an event; a WhatsApp failure moves the alert to the SMS backup."""
        if self.events:
            self.events.emit("notification_failed", "warning", f"Alert not delivered by {NAMES[ch]} ({err})",
                             data={"for_event": j["event_id"], "channel": ch})
        if ch == "whatsapp":
            self._fallback(j, err)

    def whatsapp_cloud_status(self, sid: str, status: str) -> bool:
        """Apply a Meta delivery webhook to the matching notification job exactly once."""
        job = self.db.one("SELECT * FROM notification_jobs WHERE channel = 'whatsapp' AND sid = ?", (sid,))
        if job is None:
            return False
        if status == "sent" and job["state"] == "awaiting" and job["provider_state"] != "sent":
            with self.db.tx() as c:
                changed = c.execute(
                    "UPDATE notification_jobs SET provider_state = 'sent', updated_at = ? WHERE id = ? AND state = 'awaiting'",
                    (self.clock(), job["id"]),
                ).rowcount == 1
            if changed:
                self._record(job["event_id"], "whatsapp", "sent", "WhatsApp Cloud API accepted the message")
            return changed
        if status in ("delivered", "read") and job["state"] == "awaiting":
            if not self._transition(job["id"], ("awaiting",), "delivered", provider_state=status):
                return False
            self._record(job["event_id"], "whatsapp", "delivered", f"WhatsApp Cloud API reported {status}")
            if self.events and job["event_id"] is not None:
                self.events.emit("notification_sent", "info", f"Homeowner notified by WhatsApp: {status} (Meta webhook)",
                                 data={"for_event": job["event_id"], "channel": "whatsapp", "delivery": "delivered",
                                       "read": status == "read"})
            return True
        if status == "read" and job["state"] == "delivered" and job["provider_state"] != "read":
            with self.db.tx() as c:
                changed = c.execute(
                    "UPDATE notification_jobs SET provider_state = 'read', updated_at = ? WHERE id = ? AND state = 'delivered'",
                    (self.clock(), job["id"]),
                ).rowcount == 1
            if changed:
                self._record(job["event_id"], "whatsapp", "delivered", "WhatsApp Cloud API reported read")
            return changed
        if status == "failed" and job["state"] == "awaiting":
            error = "WhatsApp Cloud API reported a delivery failure"
            if not self._transition(job["id"], ("awaiting",), "failed", provider_state="failed", last_error=error):
                return False
            self._record(job["event_id"], "whatsapp", "failed", error)
            if self._is_alert(job):
                self._failed(job, "whatsapp", error)
            return True
        return False

    def send_test(self, channel: str | None = None) -> dict:
        """Settings > Send test: one message per channel that is on (or exactly `channel`), no retry, no fallback.
        The answer says only what the provider has confirmed so far."""
        chans = [channel] if channel else self.targets()
        if any(c not in CHANNELS for c in chans):
            raise ValueError("channel must be whatsapp or sms")
        name = self._who()["name"]
        out = []
        for c in chans:
            text = (f"Hi {name}, " if name else "") + f"this is a test message from Smart Home Security ({_fmt(self.clock())}). Your {NAMES[c]} alerts work."
            jid = self._new_job(None, text, "Test message", c, dedupe=f"test:{c}:{time.time_ns()}")
            r = self._send_job(jid, test=True)
            out.append({**r, "job_id": jid, "state": job_status(self.job(jid))})
        return {"results": out, "method": self.method(), "whatsapp": self.whatsapp_on()}

    # --- delivery status
    def poll_whatsapp(self) -> int:
        """Ask the bridge what WhatsApp reported for messages not yet delivered (last 24 h). Returns the changes applied."""
        rows = self.db.query("SELECT * FROM notification_jobs WHERE channel = 'whatsapp' AND state = 'awaiting' AND sid IS NOT NULL "
                             "AND updated_at >= ? ORDER BY id DESC LIMIT 100", (self.clock() - 86400,))
        if not self.wa.ready():
            return 0
        acks = self.wa.acks([r["sid"] for r in rows]) if rows else {}
        ack_errors = self.wa.ack_errors([r["sid"] for r in rows]) if (rows and hasattr(self.wa, "ack_errors")) else {}
        n = 0
        for j in rows:
            st = acks.get(j["sid"])
            if st == "sent" and j["provider_state"] != "sent":
                with self.db.tx() as c:
                    c.execute("UPDATE notification_jobs SET provider_state = 'sent', updated_at = ? WHERE id = ? AND state = 'awaiting'", (self.clock(), j["id"]))
                self._record(j["event_id"], "whatsapp", "sent", "WhatsApp: on WhatsApp's server (one grey tick)")
                n += 1
            elif st in ("delivered", "read") and self._transition(j["id"], ("awaiting",), "delivered", provider_state=st):
                self._record(j["event_id"], "whatsapp", "delivered", f"WhatsApp: {st} (two {'blue' if st == 'read' else 'grey'} ticks)")
                if self.events and j["event_id"] is not None:
                    self.events.emit("notification_sent", "info", f"Homeowner notified by WhatsApp: {st} (reported by WhatsApp)",
                                     data={"for_event": j["event_id"], "channel": "whatsapp", "delivery": "delivered", "read": st == "read"})
                n += 1
            elif st == "failed":
                err = self._redact(ack_errors.get(j["sid"]) or "WhatsApp reported an error")
                if self._transition(j["id"], ("awaiting",), "failed", provider_state="failed", last_error=err):
                    self._record(j["event_id"], "whatsapp", "failed", f"WhatsApp reported that the message could not be sent ({err})")
                    if self._is_alert(j):
                        self._failed(j, "whatsapp", err)
                    n += 1
        # a delivered message that is read later: noted, the state stays delivered
        unread = self.db.query("SELECT * FROM notification_jobs WHERE channel = 'whatsapp' AND state = 'delivered' AND provider_state = 'delivered' "
                               "AND sid IS NOT NULL AND updated_at >= ? ORDER BY id DESC LIMIT 50", (self.clock() - 86400,))
        read = self.wa.acks([j["sid"] for j in unread]) if unread else {}
        for j in unread:
            if read.get(j["sid"]) == "read":
                with self.db.tx() as c:
                    c.execute("UPDATE notification_jobs SET provider_state = 'read', updated_at = ? WHERE id = ?", (self.clock(), j["id"]))
                self._record(j["event_id"], "whatsapp", "read", "WhatsApp: read (two blue ticks)")
                n += 1
        return n

    def poll_sms(self) -> int:
        """Ask TextBee for the status of SMS accepted in the last 24 h (each at most every 30 s). Returns the changes applied.
        Stops at the first request that gets no answer (no internet): the rest waits for the next pass."""
        if not self.sms_provider_ready:
            return 0
        now = self.clock()
        rows = self.db.query("SELECT * FROM notification_jobs WHERE channel = 'sms' AND state = 'awaiting' AND provider = 'textbee' AND sid IS NOT NULL "
                             "AND updated_at >= ? AND (checked_at IS NULL OR checked_at <= ?) ORDER BY id DESC LIMIT 10",
                             (now - 86400, now - SMS_POLL_S))
        n = 0
        for j in rows:
            st, err = sms_status(self.transport, self.s, j["sid"])
            with self.db.tx() as c:
                c.execute("UPDATE notification_jobs SET checked_at = ? WHERE id = ?", (self.clock(), j["id"]))
            if st is None:
                if err == "unreachable":
                    break
                continue
            if st in ("dispatched", "sent") and j["provider_state"] != st:
                with self.db.tx() as c:
                    c.execute("UPDATE notification_jobs SET provider_state = ?, updated_at = ? WHERE id = ? AND state = 'awaiting'", (st, self.clock(), j["id"]))
                self._record(j["event_id"], "sms", "sent" if st == "sent" else "submitted",
                             "TextBee: sent by your Android phone" if st == "sent" else "TextBee: passed to your Android phone")
                n += 1
            elif st == "delivered" and self._transition(j["id"], ("awaiting",), "delivered", provider_state="delivered"):
                self._record(j["event_id"], "sms", "delivered", "TextBee: delivered (reported by your Android phone)")
                if self.events and j["event_id"] is not None:
                    self.events.emit("notification_sent", "info", "Homeowner notified by SMS: delivered (reported by TextBee)",
                                     data={"for_event": j["event_id"], "channel": "sms", "delivery": "delivered"})
                n += 1
            elif st == "failed" and self._transition(j["id"], ("awaiting",), "failed", provider_state="failed",
                                                     last_error=self._redact(f"TextBee reported a failure{': ' + err if err else ''}")[:500]):
                self._record(j["event_id"], "sms", "failed", self._redact(f"TextBee reported that the SMS failed{': ' + err if err else ''}"))
                if self._is_alert(j):
                    self._failed(j, "sms", "TextBee reported a failure")
                n += 1
        return n

    def history(self, limit: int = 30) -> list[dict]:
        """Recent messages with their delivery state and last error. Bodies are alert texts (never keys or tokens)."""
        rows = self.db.query("SELECT j.*, e.type AS event_type, ad.hold_state AS hold_state FROM notification_jobs j "
                             "LEFT JOIN events e ON e.id = j.event_id "
                             "LEFT JOIN access_decisions ad ON ad.id = e.decision_id "
                             "ORDER BY j.id DESC LIMIT ?", (limit,))
        out = []
        for j in rows:
            st = job_status(j)
            if st in ("pending", "retrying") and j.get("hold_state") == "expired":
                st = "expired"
            label = STATUS_LABEL.get(st, st)
            if st == "sent":
                label = ("Sent (on WhatsApp's server, not delivered to the phone yet)" if j["channel"] == "whatsapp"
                         else "Sent by your Android phone (delivery not confirmed yet)")
            if st == "submitted" and j["channel"] == "sms" and j.get("provider_state") == "dispatched":
                label = "Submitted (passed to your Android phone, not sent yet)"
            if st == "delivered":
                label = ("Delivered and read (reported by WhatsApp)" if j.get("provider_state") == "read" else
                         "Delivered (reported by WhatsApp)" if j["channel"] == "whatsapp" else "Delivered (reported by TextBee)")
            if st == "skipped":
                label = "Not sent: " + (j["last_error"] or "")[len("skipped: "):]
            out.append({"id": j["id"], "created_at": j["created_at"], "updated_at": j["updated_at"], "event_id": j["event_id"],
                        "event_type": "test" if (j["dedupe"] or "").startswith("test:") else j["event_type"], "text": j["body"][:200],
                        "status": st, "label": label, "channel": j["channel"], "tried": j["tried"] or "", "attempt": j["attempt"],
                        "next_at": j["next_at"] if st == "retrying" else None, "error": j["last_error"] if st != "skipped" else None,
                        "read": j.get("provider_state") == "read", "ref_tail": (j["sid"] or "")[-6:] or None})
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
                    if time.time() - self._last_ack_poll >= ACK_POLL_S:
                        self._last_ack_poll = time.time()
                        self.poll_whatsapp()
                    if time.time() - self._last_sms_poll >= SMS_POLL_S:
                        self._last_sms_poll = time.time()
                        self.poll_sms()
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
