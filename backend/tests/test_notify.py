"""Notifications: WhatsApp first, SMS fallback, not-configured handling, rate limiting."""

from __future__ import annotations

import json
from dataclasses import replace

from app.db import Database
from app.events import EventLog
from app.notify import Notifier

CREDS = dict(twilio_account_sid="ACtest", twilio_auth_token="secret-token", twilio_whatsapp_from="+15550001", twilio_sms_from="+15550002", homeowner_phone="+919800000000")


SID = "SM" + "0" * 32


class Transport:
    """Fake Twilio. `statuses` answer the sends (POST); `polls` answer the status checks (GET)."""

    def __init__(self, *statuses, polls=("delivered",)):
        self.statuses = list(statuses)
        self.polls = list(polls)
        self.calls = []  # sends only
        self.checks = []

    def __call__(self, url, form, auth):
        if form is None:
            self.checks.append(url)
            st = self.polls.pop(0) if len(self.polls) > 1 else self.polls[0]
            return 200, json.dumps({"sid": SID, "status": st, "error_code": 63016 if st == "undelivered" else None})
        self.calls.append((url, form, auth))
        code = self.statuses.pop(0)
        return code, json.dumps({"sid": SID, "status": "queued"} if 200 <= code < 300 else {"message": "error"})


def make(settings, clock, transport, **creds):
    db = Database(":memory:")
    ev = EventLog(db, clock=clock)
    n = Notifier(replace(settings, **creds), db, ev, transport=transport, clock=clock, sleep=lambda s: None,
                 background_confirm=False, confirm_timeout=20, poll_interval=5)
    ev.add_listener(n.on_event)
    return db, ev, n


def statuses(db):
    return [(r["channel"], r["status"]) for r in db.query("SELECT channel, status FROM notifications ORDER BY id")]


def test_not_configured_is_recorded(settings, clock):
    t = Transport()
    db, ev, n = make(settings, clock, t)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1})
    n.drain()
    assert t.calls == []
    assert db.one("SELECT channel, status FROM notifications") == {"channel": "none", "status": "not_configured"}
    assert [e["type"] for e in ev.list()][0] == "notification_not_configured"


def test_whatsapp_success(settings, clock):
    t = Transport(201)
    db, ev, n = make(settings, clock, t, **CREDS)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1})
    n.drain()
    url, form, auth = t.calls[0]
    assert url.endswith("/Accounts/ACtest/Messages.json")
    assert form["From"] == "whatsapp:+15550001" and form["To"] == "whatsapp:+919800000000"
    # accepted first, delivered only once Twilio confirms it
    assert statuses(db) == [("whatsapp", "accepted"), ("whatsapp", "delivered")]
    assert t.checks[0].endswith(f"/Messages/{SID}.json")


def test_sms_fallback_when_whatsapp_fails(settings, clock):
    t = Transport(400, 201)
    db, ev, n = make(settings, clock, t, **CREDS)
    ev.emit("unknown_person", "critical", "Unknown person detected", data={"track_id": 1})
    n.drain()
    assert [c[1]["From"] for c in t.calls] == ["whatsapp:+15550001", "+15550002"]
    assert statuses(db) == [("whatsapp", "failed"), ("sms", "accepted"), ("sms", "delivered")]


def test_all_channels_fail(settings, clock):
    t = Transport(500, 500)
    db, ev, n = make(settings, clock, t, **CREDS)
    assert n.send_now(None, "x")["status"] == "failed"
    assert ev.list()[0]["type"] == "notification_failed"


def test_rate_limit_per_track(settings, clock):
    t = Transport(201, 201, 201)
    db, ev, n = make(settings, clock, t, **CREDS)
    for _ in range(3):
        ev.emit("unknown_person", "critical", "Unknown person detected", data={"track_id": 4})
    n.drain()
    assert len(t.calls) == 1
    clock.advance(settings.notify_cooldown_s + 1)
    ev.emit("unknown_person", "critical", "Unknown person detected", data={"track_id": 4})
    n.drain()
    assert len(t.calls) == 2


def test_hold_decisions_notify_but_allow_does_not(settings, clock):
    t = Transport(201)
    db, ev, n = make(settings, clock, t, **CREDS)
    ev.emit("access_decision", "info", "ALLOW", decision_id=1, data={"outcome": "ALLOW", "member_name": "A"})
    ev.emit("access_decision", "warning", "HOLD", decision_id=2, data={"outcome": "HOLD", "member_name": None})
    n.drain()
    assert len(t.calls) == 1 and "ON HOLD" in t.calls[0][1]["Body"]


def test_queued_is_not_reported_as_delivered(settings, clock):
    t = Transport(201, polls=("queued",))
    db, ev, n = make(settings, clock, t, **CREDS)
    r = n.send_now(None, "x")
    assert r["status"] == "accepted" and statuses(db) == [("whatsapp", "accepted")]
    assert len(t.checks) == 5  # checked until the 20 s timeout (every 5 s)
    types = [e["type"] for e in ev.list()]
    assert "notification_unconfirmed" in types and "notification_sent" not in types


def test_sent_to_carrier_is_not_called_delivered(settings, clock):
    t = Transport(201, polls=("sent",))
    db, ev, n = make(settings, clock, t, **CREDS)
    assert n.send_now(None, "x")["status"] == "sent"
    sent = [e for e in ev.list() if e["type"] == "notification_sent"][0]
    assert "not confirmed delivery" in sent["message"]


def test_whatsapp_undelivered_after_acceptance_falls_back_to_sms(settings, clock):
    t = Transport(201, 201, polls=("undelivered", "delivered"))
    db, ev, n = make(settings, clock, t, **CREDS)
    assert n.send_now(None, "x") == {"status": "delivered", "channel": "sms"}
    assert statuses(db) == [("whatsapp", "accepted"), ("whatsapp", "failed"), ("sms", "accepted"), ("sms", "delivered")]
    assert "63016" in db.query("SELECT detail FROM notifications WHERE status = 'failed'")[0]["detail"]


def test_provider_text_never_stores_phone_numbers(settings, clock):
    class Bad:
        def __call__(self, url, form, auth):
            return 400, '{"message": "The To number whatsapp:+91 98000 00000 / 919800000000 is invalid (from +15550001)"}'
    db, ev, n = make(settings, clock, Bad(), **CREDS)
    n.send_now(None, "x")
    stored = json.dumps(db.query("SELECT detail FROM notifications")) + json.dumps([e["data"] for e in ev.list()])
    assert "9800000000" not in stored and "15550001" not in stored and "[number]" in stored


def test_full_queue_drops_nothing(settings, clock):
    """More alerts than the in-memory queue holds: every one is saved first, so none is lost (was: 101st dropped)."""
    t = Transport(*([201] * 101), polls=("delivered",))
    db, ev, n = make(settings, clock, t, **CREDS)
    for i in range(101):
        ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="c", data={"track_id": i})
    assert db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'pending'")["n"] == 101
    n.drain()
    while n.run_due_retries():
        pass
    assert len(t.calls) == 101 and db.one("SELECT COUNT(*) AS n FROM notification_jobs WHERE state = 'delivered'")["n"] == 101
    assert not any(e["type"] == "notification_failed" for e in ev.list())
