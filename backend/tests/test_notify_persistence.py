"""Persistent notification jobs (restart safety) and verified Twilio status callbacks.

Twilio is a FAKE transport here. A "restart" is a new Notifier on the same SQLite file, as after a backend restart.
"""

from __future__ import annotations

import logging
import threading
import urllib.error
from dataclasses import replace
from urllib.parse import urlencode

from fastapi.testclient import TestClient

from app.db import Database
from app.events import EventLog
from app.main import create_app
from app.notify import RETRY_DELAYS_S, Notifier, twilio_signature
from conftest import FakeAnalyzer
from test_notify import CREDS, SID, Transport

SID2 = "SM" + "1" * 32


class Script(Transport):
    """Fake Twilio: `plan` items are HTTP codes or exceptions for sends; each 2xx gets a new SID."""

    def __init__(self, *plan, polls=("delivered",)):
        super().__init__(polls=polls)
        self.plan = list(plan)
        self.lock = threading.Lock()

    def __call__(self, url, form, auth):
        import json

        if form is None:
            return super().__call__(url, form, auth)
        with self.lock:
            step = self.plan.pop(0) if self.plan else 201
            if isinstance(step, Exception):
                raise step
            self.calls.append((url, form, auth))
            sid = SID if len(self.calls) == 1 else "SM" + format(len(self.calls), "032x")
        return step, json.dumps({"sid": sid, "status": "queued"} if 200 <= step < 300 else {"message": "error"})


def refused():
    return urllib.error.URLError(ConnectionRefusedError(111, "Connection refused"))


def boot(settings, clock, transport, path, **kw):
    """One backend lifetime: database file + event log + notifier (restore() is what start() runs first)."""
    db = Database(path)
    ev = EventLog(db, clock=clock)
    n = Notifier(replace(settings, **{**CREDS, **kw}), db, ev, transport=transport, clock=clock, sleep=lambda s: None,
                 background_confirm=False, confirm_timeout=20, poll_interval=5)
    ev.add_listener(n.on_event)
    n.restore()
    return db, ev, n


def states(db):
    return [r["state"] for r in db.query("SELECT state FROM notification_jobs ORDER BY id")]


def alert(ev, i=1):
    return ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": i})


# 1 + 2: a pending retry survives a restart and is sent afterwards
def test_pending_retry_survives_restart_and_is_retried(settings, clock, tmp_path):
    t = Script(refused(), refused())
    db, ev, n = boot(settings, clock, t, tmp_path / "a.db")
    e = ev.emit("system", "warning", "test")
    assert n.send_now(e["id"], "alert")["status"] == "retrying"
    db.close()  # backend stops
    db, ev, n = boot(settings, clock, t, tmp_path / "a.db")  # backend starts again
    assert n.pending_retries() == 1 and n.run_due_retries() == 0  # still waiting for its time
    clock.advance(RETRY_DELAYS_S[0])
    assert n.run_due_retries() == 1
    assert states(db) == ["delivered"] and len(t.calls) == 1


def test_alert_queued_before_restart_is_sent_after_it(settings, clock, tmp_path):
    t = Script()
    db, ev, n = boot(settings, clock, t, tmp_path / "b.db")
    alert(ev)  # queued, worker never ran (backend killed)
    assert states(db) == ["pending"]
    db.close()
    db, ev, n = boot(settings, clock, t, tmp_path / "b.db")
    assert n.run_due_retries() == 1 and states(db) == ["delivered"] and len(t.calls) == 1


# 3: delivered is never sent again
def test_delivered_notification_is_not_sent_again(settings, clock, tmp_path):
    t = Script()
    db, ev, n = boot(settings, clock, t, tmp_path / "c.db")
    e = ev.emit("system", "warning", "test")
    assert n.send_now(e["id"], "alert")["status"] == "delivered"
    db.close()
    db, ev, n = boot(settings, clock, t, tmp_path / "c.db")
    clock.advance(3600)
    assert n.run_due_retries() == 0
    assert n.send_now(e["id"], "alert")["status"] == "duplicate"  # the same alert again: refused, not resent
    assert len(t.calls) == 1


# 4: retry limit holds across restarts
def test_retry_limit_across_restarts(settings, clock, tmp_path):
    t = Script(*([refused()] * 8))
    db, ev, n = boot(settings, clock, t, tmp_path / "d.db")
    e = ev.emit("system", "warning", "test")
    n.send_now(e["id"], "alert")
    for delay in RETRY_DELAYS_S:
        db.close()
        db, ev, n = boot(settings, clock, t, tmp_path / "d.db")
        clock.advance(delay)
        n.run_due_retries()
    job = db.one("SELECT * FROM notification_jobs")
    assert job["state"] == "failed" and job["attempt"] == 3 and "Connection refused" in job["last_error"]
    assert not t.plan and len(t.calls) == 0  # 4 rounds x 2 channels, nothing reached Twilio
    clock.advance(3600)
    assert n.run_due_retries() == 0
    assert any("after all retries" in x["message"] for x in ev.list() if x["type"] == "notification_failed")


# 5: several alerts, two workers racing (e.g. the worker thread and a drain): each message exactly once
def test_many_alerts_two_workers_no_duplicates(settings, clock, tmp_path):
    t = Script()
    db, ev, n = boot(settings, clock, t, tmp_path / "e.db")
    for i in range(12):
        alert(ev, i)
    other = Notifier(replace(settings, **CREDS), db, ev, transport=t, clock=clock, sleep=lambda s: None, background_confirm=False)
    th = [threading.Thread(target=x.run_due_retries) for x in (n, other, n, other)]
    for x in th:
        x.start()
    for x in th:
        x.join()
    n.drain()
    bodies = [c[1]["Body"] for c in t.calls]
    assert len(bodies) == 12 and states(db) == ["delivered"] * 12


# 6: WhatsApp fails after acceptance -> SMS, once, even when poll and callback both report it
def test_whatsapp_failure_falls_back_to_sms_once(settings, clock, tmp_path):
    t = Script(201, 201, polls=("undelivered", "delivered"))
    db, ev, n = boot(settings, clock, t, tmp_path / "f.db")
    e = ev.emit("system", "warning", "test")
    assert n.send_now(e["id"], "alert") == {"status": "delivered", "channel": "sms"}
    job = db.one("SELECT * FROM notification_jobs")
    assert job["tried"] == "whatsapp,sms" and job["channel"] == "sms"
    # a late callback for the WhatsApp message: ignored (no second SMS)
    assert n.handle_status_callback({"AccountSid": CREDS["twilio_account_sid"], "MessageSid": SID, "MessageStatus": "undelivered"}) == "unknown message"
    assert len(t.calls) == 2


def test_send_cut_off_by_restart_is_not_repeated(settings, clock, tmp_path):
    t = Script()
    db, ev, n = boot(settings, clock, t, tmp_path / "g.db")
    e = ev.emit("system", "warning", "test")
    with db.tx() as c:  # what a crash in the middle of the HTTPS request leaves behind
        c.execute("INSERT INTO notification_jobs (created_at, updated_at, event_id, body, dedupe, state) VALUES (?,?,?,?,?, 'sending')",
                  (clock(), clock(), e["id"], "alert", f"{e['id']}:x"))
    db.close()
    db, ev, n = boot(settings, clock, t, tmp_path / "g.db")
    assert states(db) == ["interrupted"] and len(t.calls) == 0
    assert any("stopped while sending" in x["message"] for x in ev.list())


def test_unconfirmed_message_is_checked_again_after_restart(settings, clock, tmp_path):
    t = Script(201, polls=("queued",))  # Twilio keeps it queued past the first check
    db, ev, n = boot(settings, clock, t, tmp_path / "h.db")
    e = ev.emit("system", "warning", "test")
    assert n.send_now(e["id"], "alert")["status"] == "accepted"
    assert states(db) == ["awaiting"]
    db.close()
    t.polls = ["delivered"]
    db, ev, n = boot(settings, clock, t, tmp_path / "h.db")  # restore() polls Twilio again
    assert states(db) == ["delivered"] and len(t.calls) == 1


# ------------------------------------------------------------------ status callbacks (HTTP)
BASE = "https://door.example.net"
URL = BASE + "/api/notifications/twilio-status"


def test_signature_matches_twilio_documented_example():
    p = {"CallSid": "CA1234567890ABCDE", "Caller": "+12349013030", "Digits": "1234", "From": "+12349013030", "To": "+18005551212"}
    assert twilio_signature("12345", "https://mycompany.com/myapp.php?foo=1&bar=2", p) == "0/KCTR6DLpKmkAf8muzZqo1nDgQ="


def app_with(settings, clock, t, base=BASE):
    s = replace(settings, public_base_url=base, **CREDS)
    return create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), notifier_transport=t, clock=clock, background=False)


def post(c, form, token=CREDS["twilio_auth_token"], url=URL, sig=None):
    sig = sig if sig is not None else twilio_signature(token, url, form)
    return c.post("/api/notifications/twilio-status", content=urlencode(form),
                  headers={"Content-Type": "application/x-www-form-urlencoded", "X-Twilio-Signature": sig})


def test_callbacks_update_status_and_reject_forgeries(settings, clock, caplog):
    t = Script(201, polls=("queued",))
    app = app_with(settings, clock, t)
    with TestClient(app) as c:
        n = app.state.notifier
        n.background_confirm, n.sleep = False, (lambda s: None)
        n.confirm_timeout = 0
        e = app.state.events.emit("system", "warning", "test")
        assert n.send_now(e["id"], "alert")["status"] == "accepted"
        assert t.calls[0][1]["StatusCallback"] == URL  # Twilio is told where to report
        base = {"AccountSid": CREDS["twilio_account_sid"], "MessageSid": SID, "From": "whatsapp:+15550001", "To": "whatsapp:+919800000000"}
        caplog.set_level(logging.INFO)
        assert post(c, {**base, "MessageStatus": "delivered"}, token="wrong-token").status_code == 403  # forged
        assert post(c, {**base, "MessageStatus": "delivered"}, sig="").status_code == 403  # unsigned
        signed = {**base, "MessageStatus": "sent"}
        tampered = {**signed, "MessageStatus": "delivered"}  # signature of "sent", body says delivered
        assert post(c, tampered, sig=twilio_signature(CREDS["twilio_auth_token"], URL, signed)).status_code == 403
        assert n.job(1)["state"] == "awaiting"  # nothing changed so far
        r = post(c, signed)
        assert r.status_code == 200 and r.json()["result"] == "sent" and n.job(1)["state"] == "sent"
        assert post(c, {**base, "MessageStatus": "delivered"}).json()["result"] == "delivered"
        assert post(c, {**base, "MessageStatus": "sent"}).json()["result"] == "delivered"  # late "sent" cannot downgrade
        assert post(c, {**base, "AccountSid": "AC" + "9" * 32, "MessageStatus": "failed"}).json()["result"] == "ignored"
        assert post(c, {**base, "MessageSid": SID2, "MessageStatus": "failed"}).json()["result"] == "unknown message"
        rows = [(r["channel"], r["status"]) for r in app.state.db.query("SELECT channel, status FROM notifications ORDER BY id")]
        assert rows == [("whatsapp", "accepted"), ("whatsapp", "sent"), ("whatsapp", "delivered")]
        log_text = caplog.text
        assert "9800000000" not in log_text and CREDS["twilio_auth_token"] not in log_text  # phone and token never logged


def test_callback_failure_triggers_sms_fallback_once(settings, clock):
    t = Script(201, 201, polls=("queued",))
    app = app_with(settings, clock, t)
    with TestClient(app) as c:
        n = app.state.notifier
        n.background_confirm, n.sleep, n.confirm_timeout = False, (lambda s: None), 0
        e = app.state.events.emit("system", "warning", "test")
        n.send_now(e["id"], "alert")
        form = {"AccountSid": CREDS["twilio_account_sid"], "MessageSid": SID, "MessageStatus": "undelivered", "ErrorCode": "63016"}
        assert post(c, form).status_code == 200
        assert post(c, form).status_code == 200  # Twilio may repeat a callback
        assert [x[1]["To"] for x in t.calls] == ["whatsapp:+919800000000", "+919800000000"]  # exactly one SMS
        failed = app.state.db.one("SELECT detail FROM notifications WHERE status = 'failed'")["detail"]
        assert "63016" in failed and "status callback" in failed


def test_callbacks_disabled_without_public_address(settings, clock):
    app = app_with(settings, clock, Script(), base=None)
    with TestClient(app) as c:
        assert post(c, {"MessageSid": SID, "MessageStatus": "delivered"}).status_code == 404
