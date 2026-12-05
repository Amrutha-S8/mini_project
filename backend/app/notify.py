"""Homeowner notifications: WhatsApp (primary, your own account as a linked device) and SMS through MSG91 (backup).

The homeowner chooses in Settings which of the two carry alerts (both by default). They are independent: each alert
is one job per channel, and a channel that fails never stops or delays the other. There is no email.

Every alert is one row per channel in `notification_jobs` before anything is sent, so queued sends, retries and the
delivery state survive a restart. The unique `dedupe` key ('<event id>:<channel>:<text hash>') means one alert is sent
at most once per channel, and the repeat limit (Settings) stops the same alert being sent again within minutes.
A message is retried (30 s, 2 min, 5 min) only when it certainly never reached the provider.

The unknown-visitor alert (AccessEngine's approval request) goes by WhatsApp with the visitor's photo and two
signed approval links (approvals.py) that only open the app's approval page; by SMS as one short line.

Delivery is reported only as far as the provider confirms it:
  submitted  MSG91 accepted the request / WhatsApp Web accepted the message (not yet on WhatsApp's server)
  sent       WhatsApp's server has it (ack 1)
  delivered  WhatsApp reported it delivered to the phone (ack 2+), or MSG91's delivery report (webhook) said delivered
  failed     refused by the provider, or WhatsApp / MSG91 reported a failure
Notifications are informational only: they cannot change access state, and AccessEngine never waits for them.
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
from typing import Callable

from .config import Settings
from .db import Database
from .prefs import AlertPrefs
from .providers import SendResult, Transport, msg91_transport, parse_dlr, send_sms

log = logging.getLogger("shs.notify")

RETRY_DELAYS_S = (30.0, 120.0, 300.0)  # after a send that certainly never reached the provider
CHANNELS = ("whatsapp", "sms")
NAMES = {"whatsapp": "WhatsApp", "sms": "SMS"}
PHOTO_WAIT_S = 8.0  # the camera saves the visitor's photo right after AccessEngine's decision: wait this long for it
ACK_POLL_S = 5.0
SKIPPED = "skipped: the visitor request was already answered or expired before the alert could be sent"

# what the homeowner sees (delivery is only claimed when the provider confirms it)
STATUS_LABEL = {
    "pending": "Pending",
    "retrying": "Pending (provider not reached; retrying automatically)",
    "sending": "Sending",
    "submitted": "Submitted (accepted by the provider, delivery not confirmed yet)",
    "sent": "Sent (on WhatsApp's server, not delivered to the phone yet)",
    "delivered": "Delivered (confirmed by the provider)",
    "failed": "Failed",
    "skipped": "Not sent (the visitor request was already answered or expired)",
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


def visitor_alert(event: dict | None) -> bool:
    """An unknown visitor's approval request (AccessEngine HOLD for a face that matched nobody)."""
    d = (event or {}).get("data") or {}
    return bool(event and event.get("type") == "access_decision" and d.get("outcome") == "HOLD" and d.get("kind") == "AUTO"
                and not d.get("member_id") and not d.get("member_name") and not d.get("guest_id") and not d.get("guest_name"))


class Notifier:
    def __init__(self, settings: Settings, db: Database, events, transport: Transport = msg91_transport, clock=time.time,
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
        self._last_sent: dict[str, float] = {}
        self._last_ack_poll = 0.0
        self._thread: threading.Thread | None = None
        self._stop = threading.Event()

    # --- configuration (never exposes secrets)
    def _who(self) -> dict:
        r = self.recipient() or {}
        return {"name": (r.get("name") or "").strip(), "phone": (r.get("phone") or "").strip()}

    @property
    def sms_provider_ready(self) -> bool:
        return bool(self.s.msg91_authkey and self.s.msg91_template_id)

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
                "sms": [n for n, v in (("MSG91 auth key", s.msg91_authkey), ("MSG91 template ID", s.msg91_template_id),
                                       ("your phone number", who["phone"])) if not v]}

    def sms_on(self) -> bool:
        return getattr(self.prefs(), "method", "sms") in ("sms", "both")

    def whatsapp_on(self) -> bool:
        """The WhatsApp switch in Settings; always off when WhatsApp is turned off in backend/.env (SHS_WHATSAPP=0)."""
        return bool(getattr(self.s, "whatsapp_enabled", True)) and bool(getattr(self.prefs(), "whatsapp", True))

    def method(self) -> str:
        """For the API: "sms" while the SMS backup is on, else "none" (WhatsApp has its own switch)."""
        return "sms" if self.sms_on() else "none"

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

    def callback_url(self) -> str | None:
        """Where MSG91 posts delivery reports (set this URL in MSG91 panel > Webhook). Needs a public https address."""
        base = self.public_url()
        if base and self.s.msg91_webhook_token:
            return f"{base}/api/notifications/msg91-dlr/{self.s.msg91_webhook_token}"
        return None

    def _redact(self, text: str) -> str:
        if self.s.msg91_authkey:
            text = text.replace(self.s.msg91_authkey, "[redacted]")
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
        if event.get("type") == "unknown_person" and event.get("has_snapshot"):
            self._photo_saved()
        prefs = self.prefs()
        if not getattr(prefs, "alerts_enabled", True):
            return
        found = self.message_for(event, prefs)
        if found is not None:
            key, text, short = found
            self._enqueue(key, event["id"], text, short)

    def message_for(self, event: dict, prefs) -> tuple[str, str, str] | None:
        """(repeat-limit key, full text for WhatsApp, short line for the SMS template) or None. Entry alerts come only from the decisions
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
                        f"waits for your approval: approve or reject it in the app within {wait} s, otherwise it expires and stays closed.",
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

    def _photo_saved(self) -> None:
        """The camera saved a visitor's photo: WhatsApp alerts waiting for one are due now (instead of at the next check)."""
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

    # --- sending
    def _event(self, event_id) -> dict | None:
        if event_id is None:
            return None
        r = self.db.one("SELECT * FROM events WHERE id = ?", (event_id,))
        if r is None:
            return None
        out = dict(r)
        out["data"] = json.loads(out.pop("data_json") or "null") or {}
        return out

    def visitor_photo(self, ev: dict) -> bytes | None:
        """The photo the camera saved of this visitor (the unknown_person event of the same face and camera)."""
        d = ev.get("data") or {}
        rows = self.db.query("SELECT snapshot, data_json FROM events WHERE type = 'unknown_person' AND snapshot IS NOT NULL "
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

    def visitor_message(self, ev: dict) -> str:
        """The WhatsApp text of an approval request, with the two signed links (or how to answer when there is no address)."""
        d = ev.get("data") or {}
        hold_id = d.get("id") or ev.get("decision_id")
        lt = time.localtime(ev["created_at"])
        wait = round(self.s.policy.hold_timeout_s)
        lines = ["*SMART HOME SECURITY ALERT*", "", "An unknown visitor has been detected.", "Please review the attached photograph.", "",
                 "Visitor: Unknown", f"Date: {time.strftime('%d %b %Y', lt)}", f"Time: {time.strftime('%H:%M:%S', lt)}",
                 "Status: Waiting for administrator approval.", ""]
        base = (self.public_url() or "").rstrip("/")
        if base and self.approvals is not None and hold_id:
            token = self.approvals.issue(int(hold_id), ev["created_at"] + self.s.policy.hold_timeout_s)
            lines += [f"APPROVE ACCESS: {base}/#/approval/{token}?a=approve", "", f"REJECT ACCESS: {base}/#/approval/{token}?a=reject", "",
                      f"The links work once, for {wait // 60 if wait % 60 == 0 else wait} {'minute(s)' if wait % 60 == 0 else 'seconds'}, "
                      "and ask for your admin token. If nobody answers, the door stays closed."]
        else:
            lines += ["Approve or reject it in the app (Live Monitoring). Approval links need the public address "
                      "(SHS_TUNNEL=quick or SHS_PUBLIC_BASE_URL).", f"If nobody answers within {wait} s, the door stays closed."]
        return "\n".join(lines)

    def _deliver(self, j: dict, ev: dict | None) -> SendResult:
        who, ch = self._who(), j["channel"]
        if ch == "sms":
            when = time.strftime("%d %b %H:%M", time.localtime(ev["created_at"] if ev else self.clock()))
            return send_sms(self.transport, self.s, who["phone"], self.s.msg91_template_id,
                            {"name": who["name"] or "Homeowner", "alert": j["short"] or j["body"][:30], "time": when})
        if visitor_alert(ev):
            return self.wa.send(who["phone"], self.visitor_message(ev), self.visitor_photo(ev))
        return self.wa.send(who["phone"], j["body"])

    def _hold_open(self, ev: dict) -> bool:
        d = ev.get("data") or {}
        row = self.db.one("SELECT hold_state FROM access_decisions WHERE id = ?", (d.get("id") or ev.get("decision_id"),))
        return row is not None and row["hold_state"] == "pending"

    def _send_job(self, job_id: int, test: bool = False) -> dict:
        j = self.job(job_id)
        ch, event_id = j["channel"], j["event_id"]
        if ch not in CHANNELS or not self.channels()[ch]:
            missing = self.missing().get(ch, ["a channel"])
            self._transition(job_id, ("sending",), "failed", last_error="not configured")
            self._record(event_id, ch or "none", "not_configured", f"{NAMES.get(ch, 'message')} not sent: needs {', '.join(missing)}")
            if self.events and not test:
                self.events.emit("notification_not_configured", "warning", f"Alert not sent by {NAMES.get(ch, 'message')}: it needs to be set up",
                                 data={"for_event": event_id, "channel": ch})
            return {"status": "not_configured", "channel": ch, "missing": missing}
        ev = self._event(event_id)
        if visitor_alert(ev):
            if not self._hold_open(ev):  # answered in the app or expired before it could be sent: an approval request is pointless now
                # stored as failed with a "skipped:" reason (the job states are fixed by the database schema)
                self._transition(job_id, ("sending",), "failed", last_error=SKIPPED)
                self._record(event_id, ch, "skipped", "not sent: the visitor request was already answered or expired")
                return {"status": "skipped", "channel": ch}
            if ch == "whatsapp" and self.visitor_photo(ev) is None and self.clock() - ev["created_at"] < PHOTO_WAIT_S:
                # the camera saves the photo just after the decision: look again in a second (not counted as an attempt)
                self._transition(job_id, ("sending",), "pending", next_at=self.clock() + 1.0)
                return {"status": "waiting_photo", "channel": ch}
        res = self._deliver(j, ev)
        tried = ",".join(dict.fromkeys(x for x in ((j["tried"] or "").split(",") + [ch]) if x))
        if res.ok:
            self._transition(job_id, ("sending",), "awaiting", sid=res.ref, tried=tried, last_error=None, provider_state="submitted")
            ref = res.ref[-8:] if res.ref else "id not returned"
            detail = {"sms": f"submitted to MSG91 (request {ref}); waiting for the delivery report",
                      "whatsapp": f"accepted by WhatsApp Web (message {ref}); waiting for WhatsApp's delivery status"}[ch]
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
        """A definitive failure, recorded as an event. The other channel is independent and carries its own copy."""
        if self.events:
            self.events.emit("notification_failed", "warning", f"Alert not delivered by {NAMES[ch]} ({err})",
                             data={"for_event": j["event_id"], "channel": ch})

    def send_test(self, channel: str | None = None) -> dict:
        """Settings > Send test: one message per chosen channel (or exactly `channel`), no retry.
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

    def poll_whatsapp(self) -> int:
        """Ask the bridge what WhatsApp reported for messages not yet delivered (last 24 h). Returns the changes applied."""
        rows = self.db.query("SELECT * FROM notification_jobs WHERE channel = 'whatsapp' AND state = 'awaiting' AND sid IS NOT NULL "
                             "AND updated_at >= ? ORDER BY id DESC LIMIT 100", (self.clock() - 86400,))
        if not self.wa.ready():
            return 0
        acks = self.wa.acks([r["sid"] for r in rows]) if rows else {}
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
            elif st == "failed" and self._transition(j["id"], ("awaiting",), "failed", provider_state="failed", last_error="WhatsApp reported an error"):
                self._record(j["event_id"], "whatsapp", "failed", "WhatsApp reported that the message could not be sent")
                if not (j["dedupe"] or "").startswith("test:"):
                    self._failed(j, "whatsapp", "WhatsApp reported an error")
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

    # --- delivery reports (MSG91 webhook; the route checks the secret token)
    def handle_dlr(self, payload) -> list[tuple[str, str, str]]:
        """Apply a MSG91 delivery report. Returns the reports that matched no alert job."""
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

    def history(self, limit: int = 30) -> list[dict]:
        """Recent messages with their delivery state and last error. Bodies are alert texts (never keys or tokens)."""
        rows = self.db.query("SELECT j.*, e.type AS event_type FROM notification_jobs j LEFT JOIN events e ON e.id = j.event_id "
                             "ORDER BY j.id DESC LIMIT ?", (limit,))
        out = []
        for j in rows:
            st = job_status(j)
            label = STATUS_LABEL.get(st, st)
            if st == "delivered":
                label = ("Delivered and read (reported by WhatsApp)" if j.get("provider_state") == "read" else
                         "Delivered (reported by WhatsApp)" if j["channel"] == "whatsapp" else "Delivered (confirmed by MSG91)")
            out.append({"id": j["id"], "created_at": j["created_at"], "updated_at": j["updated_at"], "event_id": j["event_id"],
                        "event_type": "test" if (j["dedupe"] or "").startswith("test:") else j["event_type"], "text": j["body"][:200],
                        "status": st, "label": label, "channel": j["channel"], "tried": j["tried"] or "", "attempt": j["attempt"],
                        "next_at": j["next_at"] if st == "retrying" else None, "error": j["last_error"],
                        "read": j.get("provider_state") == "read", "ref_tail": (j["sid"] or "")[-6:] or None})
        return out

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
