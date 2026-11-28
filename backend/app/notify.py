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
import json
import logging
import re
import queue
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
        self._retries: list[tuple[float, int | None, str, int]] = []  # (due, event_id, text, attempt)
        self._retry_lock = threading.Lock()
        self._busy = 0  # items the worker thread is processing right now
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
        if self._thread is None:
            self._thread = threading.Thread(target=self._run, name="notifier", daemon=True)
            self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        self._q.put(None)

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
              and (event.get("data") or {}).get("kind") == "MANUAL" and not (event.get("data") or {}).get("parent_id")):
            # a manual-override unlock is security-relevant even when the homeowner did it
            if not prefs.notify_manual_override:
                return
            key = f"override:{event.get('decision_id')}"
            text = f"Smart Home Security: door unlocked by MANUAL OVERRIDE ({_fmt(event['created_at'])})."
        elif etype == "security_alert" and (event.get("severity") == "critical" and prefs.security_alert_level in ("high", "medium")
                                             or event.get("severity") == "warning" and prefs.security_alert_level == "medium"):
            # analysis finding (critical = high, warning = medium), e.g. repeated failed attempts. Advisory: it cannot change access
            key = f"alert:{(event.get('data') or {}).get('fingerprint')}"
            text = f"Smart Home Security alert: {event['message']} ({_fmt(event['created_at'])})."
        else:
            return
        now = self.clock()
        last = self._last_sent.get(key)
        if last is not None and now - last < prefs.cooldown_seconds:
            return
        try:
            self._q.put_nowait((event["id"], text))
        except queue.Full:
            log.warning("notification queue full; alert for event %s not sent", event["id"])
            self._record(event["id"], "none", "failed", "not sent: more than 100 alerts were waiting")
            if self.events:
                self.events.emit("notification_failed", "warning", "Alert not sent: too many alerts waiting", data={"for_event": event["id"], "errors": ["queue full"]})
            return
        self._last_sent[key] = now  # only after it is really queued, so a dropped alert can be retried

    def request(self, key: str, event_id: int | None, text: str) -> bool:
        """Queue one message for a caller outside the event stream (the AI agent). The repeat limit applies.
        False when it was not queued."""
        now = self.clock()
        last = self._last_sent.get(key)
        if last is not None and now - last < self.prefs().cooldown_seconds:
            return False
        try:
            self._q.put_nowait((event_id, text[:600]))
        except queue.Full:
            return False
        self._last_sent[key] = now
        return True

    def send_now(self, event_id: int | None, text: str, attempt: int = 0) -> dict:
        """Send now (used by the worker and by POST /api/notifications/test).

        Returns as soon as Twilio has accepted the message (status "accepted") or every channel has failed.
        Delivery is then checked with Twilio (in the background unless background_confirm is False) and recorded.
        """
        if not (self.whatsapp_configured or self.sms_configured):
            self._record(event_id, "none", "not_configured", "no Twilio credentials / phone numbers configured")
            if self.events:
                self.events.emit("notification_not_configured", "warning", "Alert not sent: notifications are not configured", data={"for_event": event_id})
            return {"status": "not_configured", "channel": None}
        attempts = []
        if self.whatsapp_configured:
            attempts.append(("whatsapp", f"whatsapp:{self.s.twilio_whatsapp_from}", f"whatsapp:{self.s.homeowner_phone}"))
        if self.sms_configured:
            attempts.append(("sms", self.s.twilio_sms_from, self.s.homeowner_phone))
        self._attempt = attempt
        return self._send(event_id, text, attempts, [])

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

    def _send(self, event_id, text, attempts: list, errors: list) -> dict:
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
                detail = self._redact(f"HTTP {status}: {body[:300]}" if status else f"network error: {body[:200]}")
                errors.append(f"{channel}: {detail}")
                self._record(event_id, channel, "failed", detail)
                if 200 <= status < 300:
                    retry_safe = False  # Twilio received it and reported failure: never resend automatically
                continue
            sid = info.get("sid") if isinstance(info.get("sid"), str) and re.fullmatch(r"[A-Z]{2}[0-9a-f]{32}", info.get("sid")) else None
            self._record(event_id, channel, "accepted", f"accepted by Twilio ({tw or 'queued'})" + (f", message {sid}" if sid else ", no message id returned"))
            if self.events:
                self.events.emit("notification_accepted", "info", f"Alert accepted by Twilio for {channel.upper()}; waiting for delivery confirmation",
                                 data={"for_event": event_id, "channel": channel})
            rest = attempts[n + 1:]
            if sid is None:
                self._unconfirmed(event_id, channel, "Twilio returned no message id, so delivery cannot be checked")
            elif self.background_confirm:
                threading.Thread(target=self._confirm, args=(event_id, text, channel, sid, rest, errors), name="notify-confirm", daemon=True).start()
            else:
                return self._confirm(event_id, text, channel, sid, rest, errors)
            return {"status": "accepted", "channel": channel}
        attempt = getattr(self, "_attempt", 0) + 1
        plan = self._schedule_retry(event_id, text, attempt) if retry_safe and attempts else None
        if plan:
            self._record(event_id, "none", "retrying", f"not sent (Twilio not reached); {plan}")
            return {"status": "retrying", "channel": None, "errors": errors, "retry": plan}
        why = "" if not attempts else (" after all retries" if retry_safe else
                                       " (not retried: Twilio received or refused the request, or it timed out, so a retry could send a duplicate or fail again)")
        if attempts and not retry_safe:
            self._record(event_id, "none", "failed", "not retried" + why[len(" (not retried"):].rstrip(")"))
        if self.events:
            self.events.emit("notification_failed", "warning", f"Homeowner notification failed on all channels{why}",
                             data={"for_event": event_id, "errors": errors, "retries": attempt - 1})
        return {"status": "failed", "channel": None, "errors": errors}

    def _confirm(self, event_id, text, channel, sid, rest, errors) -> dict:
        """Ask Twilio for the message status until it is final or confirm_timeout passes."""
        waited, tw, info = 0.0, "", {}
        while True:
            try:
                status, body = self.transport(f"{self._base()}/Messages/{sid}.json", None, self._auth())
                info = _json(body) if 200 <= status < 300 else {}
                tw = str(info.get("status") or "").lower()
            except Exception:
                log.exception("could not check notification status")
            if tw in DELIVERED or tw in FAILED or waited >= self.confirm_timeout:
                break
            self.sleep(self.poll_interval)
            waited += self.poll_interval
        if tw in DELIVERED:
            self._record(event_id, channel, "delivered", f"Twilio status {tw}, message {sid}")
            if self.events:
                self.events.emit("notification_sent", "info", f"Homeowner notified via {channel.upper()}: delivered (confirmed by Twilio)",
                                 data={"for_event": event_id, "channel": channel, "delivery": "delivered"})
            return {"status": "delivered", "channel": channel}
        if tw in FAILED:
            code = info.get("error_code")
            detail = self._redact(f"Twilio status {tw}" + (f", error {code}" if code else "") + f", message {sid}")
            errors.append(f"{channel}: {detail}")
            self._record(event_id, channel, "failed", detail)
            return self._send(event_id, text, rest, errors)  # WhatsApp failed after acceptance: try SMS
        if tw in SENT:
            self._record(event_id, channel, "sent", f"Twilio status sent (handed to the carrier), delivery not confirmed, message {sid}")
            if self.events:
                self.events.emit("notification_sent", "info", f"Alert sent via {channel.upper()}; Twilio has not confirmed delivery to the phone",
                                 data={"for_event": event_id, "channel": channel, "delivery": "sent"})
            return {"status": "sent", "channel": channel}
        self._unconfirmed(event_id, channel, f"still '{tw or 'unknown'}' at Twilio after {self.confirm_timeout:.0f} s, message {sid}")
        return {"status": "accepted", "channel": channel}

    def _unconfirmed(self, event_id, channel, why: str) -> None:
        if self.events:
            self.events.emit("notification_unconfirmed", "warning", f"Alert delivery by {channel.upper()} not confirmed: {why}",
                             data={"for_event": event_id, "channel": channel})

    def _run(self) -> None:
        while not self._stop.is_set():
            try:
                item = self._q.get(timeout=1.0)
            except queue.Empty:
                item = False
            if item is None:
                break
            try:
                if item:
                    self._busy += 1
                    try:
                        self.send_now(*item)
                    finally:
                        self._busy -= 1
                self.run_due_retries()
            except Exception:
                log.exception("notification worker error")

    def wait_idle(self, timeout: float = 5.0) -> bool:
        """True once nothing is queued or being sent (tests and orderly shutdown)."""
        end = time.time() + timeout
        while time.time() < end:
            if self._q.empty() and self._busy == 0:
                return True
            time.sleep(0.01)
        return False

    # --- controlled retry (only for sends that never reached Twilio)
    def _schedule_retry(self, event_id, text, attempt: int) -> str | None:
        if attempt > len(RETRY_DELAYS_S):
            return None
        delay = RETRY_DELAYS_S[attempt - 1]
        with self._retry_lock:
            if any(r[1] == event_id and r[2] == text for r in self._retries):
                return "already scheduled"
            self._retries.append((self.clock() + delay, event_id, text, attempt))
        return f"retry {attempt} of {len(RETRY_DELAYS_S)} in {delay:.0f} s"

    def run_due_retries(self) -> int:
        now = self.clock()
        with self._retry_lock:
            due = [r for r in self._retries if r[0] <= now]
            self._retries = [r for r in self._retries if r[0] > now]
        for _, event_id, text, attempt in due:
            self.send_now(event_id, text, attempt=attempt)
        return len(due)

    def pending_retries(self) -> int:
        with self._retry_lock:
            return len(self._retries)

    def drain(self, timeout: float = 2.0) -> None:
        """Process queued alerts synchronously (tests)."""
        end = time.time() + timeout
        while time.time() < end:
            try:
                item = self._q.get_nowait()
            except queue.Empty:
                return
            if item is not None:
                self.send_now(*item)

    def _record(self, event_id, channel, status, detail) -> None:
        with self.db.tx() as c:
            c.execute(
                "INSERT INTO notifications (created_at, event_id, channel, status, detail) VALUES (?,?,?,?,?)",
                (self.clock(), event_id, channel, status, detail),
            )


def _json(body: str) -> dict:
    try:
        v = json.loads(body)
        return v if isinstance(v, dict) else {}
    except (ValueError, TypeError):
        return {}


def _fmt(ts: float) -> str:
    return time.strftime("%d %b %Y %H:%M:%S", time.localtime(ts))
