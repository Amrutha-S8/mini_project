"""Homeowner notifications: WhatsApp (Twilio) first, SMS (Twilio) as fallback.

Runs on a background worker thread so the camera pipeline is never blocked by the network.
If no credentials are configured, every alert is recorded as `not_configured` (never silently dropped).
Notifications are informational only; they cannot change access state.
"""

from __future__ import annotations

import base64
import logging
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

Transport = Callable[[str, dict, tuple[str, str]], tuple[int, str]]


def twilio_transport(url: str, form: dict, auth: tuple[str, str]) -> tuple[int, str]:
    body = urllib.parse.urlencode(form).encode()
    req = urllib.request.Request(url, data=body, method="POST")
    token = base64.b64encode(f"{auth[0]}:{auth[1]}".encode()).decode()
    req.add_header("Authorization", f"Basic {token}")
    req.add_header("Content-Type", "application/x-www-form-urlencoded")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, resp.read(2000).decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read(2000).decode(errors="replace")


class Notifier:
    def __init__(self, settings: Settings, db: Database, events, transport: Transport = twilio_transport, clock=time.time,
                 prefs: Callable[[], AlertPrefs] | None = None):
        self.s = settings
        # homeowner alert preferences (Settings page); without a store, the .env cooldown and the original rules apply
        self.prefs = prefs or (lambda: AlertPrefs(cooldown_seconds=settings.notify_cooldown_s))
        self.db = db
        self.events = events
        self.transport = transport
        self.clock = clock
        self._q: queue.Queue = queue.Queue(maxsize=100)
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
        """Remove credentials from provider error text before it is stored or shown."""
        for secret in (self.s.twilio_auth_token, self.s.twilio_account_sid):
            if secret:
                text = text.replace(secret, "[redacted]")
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
        self._last_sent[key] = now
        try:
            self._q.put_nowait((event["id"], text))
        except queue.Full:
            log.warning("notification queue full; dropping alert for event %s", event["id"])

    def send_now(self, event_id: int | None, text: str) -> dict:
        """Synchronous send (used by the worker and by POST /api/notifications/test)."""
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
        url = f"https://api.twilio.com/2010-04-01/Accounts/{self.s.twilio_account_sid}/Messages.json"
        errors = []
        for channel, from_, to in attempts:
            try:
                status, body = self.transport(url, {"From": from_, "To": to, "Body": text}, (self.s.twilio_account_sid, self.s.twilio_auth_token))  # type: ignore[arg-type]
            except Exception as e:  # network error
                status, body = 0, str(e)
            if 200 <= status < 300:
                self._record(event_id, channel, "sent", f"HTTP {status}")
                if self.events:
                    self.events.emit("notification_sent", "info", f"Homeowner notified via {channel.upper()}", data={"for_event": event_id, "channel": channel})
                return {"status": "sent", "channel": channel}
            detail = self._redact(f"HTTP {status}: {body[:300]}")
            errors.append(f"{channel}: {detail}")
            self._record(event_id, channel, "failed", detail)
        if self.events:
            self.events.emit("notification_failed", "warning", "Homeowner notification failed on all channels", data={"for_event": event_id, "errors": errors})
        return {"status": "failed", "channel": None, "errors": errors}

    def _run(self) -> None:
        while not self._stop.is_set():
            item = self._q.get()
            if item is None:
                break
            try:
                self.send_now(*item)
            except Exception:
                log.exception("notification worker error")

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


def _fmt(ts: float) -> str:
    return time.strftime("%d %b %Y %H:%M:%S", time.localtime(ts))
