"""Notifications: WhatsApp first, SMS fallback, not-configured handling, rate limiting."""

from __future__ import annotations

from dataclasses import replace

from app.db import Database
from app.events import EventLog
from app.notify import Notifier

CREDS = dict(twilio_account_sid="ACtest", twilio_auth_token="secret-token", twilio_whatsapp_from="+15550001", twilio_sms_from="+15550002", homeowner_phone="+919800000000")


class Transport:
    def __init__(self, *statuses):
        self.statuses = list(statuses)
        self.calls = []

    def __call__(self, url, form, auth):
        self.calls.append((url, form, auth))
        return self.statuses.pop(0), "{}"


def make(settings, clock, transport, **creds):
    db = Database(":memory:")
    ev = EventLog(db, clock=clock)
    n = Notifier(replace(settings, **creds), db, ev, transport=transport, clock=clock)
    ev.add_listener(n.on_event)
    return db, ev, n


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
    assert db.one("SELECT channel, status FROM notifications") == {"channel": "whatsapp", "status": "sent"}


def test_sms_fallback_when_whatsapp_fails(settings, clock):
    t = Transport(400, 201)
    db, ev, n = make(settings, clock, t, **CREDS)
    ev.emit("unknown_person", "critical", "Unknown person detected", data={"track_id": 1})
    n.drain()
    assert [c[1]["From"] for c in t.calls] == ["whatsapp:+15550001", "+15550002"]
    assert [r["status"] for r in db.query("SELECT channel, status FROM notifications ORDER BY id")] == ["failed", "sent"]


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
