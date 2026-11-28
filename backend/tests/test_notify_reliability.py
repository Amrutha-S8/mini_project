"""Stage 6: controlled retry, no duplicates, WhatsApp→SMS fallback kept, real Twilio status shapes, signed snapshot media.

Twilio is a FAKE transport here (no account in the test environment). Real delivery is tested on the laptop.
"""

from __future__ import annotations

import json
import socket
import urllib.error
from dataclasses import replace
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi.testclient import TestClient

from app.config import _https_or_none
from app.main import create_app
from app.notify import RETRY_DELAYS_S
from conftest import FakeAnalyzer
from test_notify import CREDS, SID, Transport, make, statuses


class Flaky(Transport):
    """Fake Twilio that first raises the given errors on sends, then behaves like Transport."""

    def __init__(self, errors, *statuses, polls=("delivered",)):
        super().__init__(*statuses, polls=polls)
        self.errors = list(errors)
        self.raised = 0

    def __call__(self, url, form, auth):
        if form is not None and self.errors:
            self.raised += 1
            raise self.errors.pop(0)
        return super().__call__(url, form, auth)


def eid(ev):
    return ev.emit("system", "warning", "test alert")["id"]


def refused():
    return urllib.error.URLError(ConnectionRefusedError(111, "Connection refused"))


def test_network_failure_is_retried_once_then_delivered(settings, clock):
    t = Flaky([refused(), refused()], 201, polls=("queued", "delivered"))  # both channels unreachable, then fine
    db, ev, n = make(settings, clock, t, **CREDS)
    r = n.send_now(eid(ev), "alert")
    assert r["status"] == "retrying" and n.pending_retries() == 1
    assert n.run_due_retries() == 0  # not due yet
    clock.advance(RETRY_DELAYS_S[0])
    assert n.run_due_retries() == 1 and n.pending_retries() == 0
    assert len(t.calls) == 1  # exactly one message reached Twilio
    assert statuses(db)[-1] == ("whatsapp", "delivered")
    assert ("none", "retrying") in statuses(db)


def test_retry_gives_up_after_three_and_reports(settings, clock):
    t = Flaky([refused()] * 8)
    db, ev, n = make(settings, clock, t, **CREDS)
    assert n.send_now(eid(ev), "alert")["status"] == "retrying"
    for delay in RETRY_DELAYS_S:
        clock.advance(delay)
        n.run_due_retries()
    assert n.pending_retries() == 0 and t.raised == 8  # 1 + 3 retries, two channels each
    failed = [e for e in ev.list() if e["type"] == "notification_failed"]
    assert len(failed) == 1 and "after all retries" in failed[0]["message"] and failed[0]["data"]["retries"] == 3


@pytest.mark.parametrize("make_error,expect", [
    (lambda: urllib.error.URLError(socket.timeout("timed out")), "timeout"),  # may have reached Twilio: no resend
    (lambda: None, "http500"),
])
def test_ambiguous_failures_are_not_retried(settings, clock, make_error, expect):
    t = Flaky([make_error(), make_error()]) if expect == "timeout" else Transport(500, 500)
    db, ev, n = make(settings, clock, t, **CREDS)
    assert n.send_now(eid(ev), "alert")["status"] == "failed"
    assert n.pending_retries() == 0
    msg = [e for e in ev.list() if e["type"] == "notification_failed"][0]["message"]
    assert "not retried" in msg


def test_rate_limit_and_unavailable_are_retried(settings, clock):
    t = Transport(429, 503, 201, polls=("delivered",))
    db, ev, n = make(settings, clock, t, **CREDS)
    assert n.send_now(eid(ev), "alert")["status"] == "retrying"
    clock.advance(RETRY_DELAYS_S[0])
    n.run_due_retries()
    assert statuses(db)[-1] == ("whatsapp", "delivered") and len(t.calls) == 3


def test_fallback_to_sms_is_kept_and_twilio_refusal_is_not_retried(settings, clock):
    t = Transport(400, 201, polls=("delivered",))  # WhatsApp refused by Twilio, SMS works
    db, ev, n = make(settings, clock, t, **CREDS)
    assert n.send_now(eid(ev), "alert")["status"] == "delivered"
    assert [c[1]["To"] for c in t.calls] == ["whatsapp:+919800000000", "+919800000000"]
    t2 = Transport(400, 401)
    db2, ev2, n2 = make(settings, clock, t2, **CREDS)
    assert n2.send_now(eid(ev2), "alert")["status"] == "failed" and n2.pending_retries() == 0  # config errors: retry would not help


def test_no_duplicate_retries_or_alerts(settings, clock):
    t = Flaky([refused()] * 4)
    db, ev, n = make(settings, clock, t, **CREDS)
    one = eid(ev)
    n.send_now(one, "alert")
    n.send_now(one, "alert")  # the same alert failing twice schedules one retry
    assert n.pending_retries() == 1
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1})
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1})
    assert n._q.qsize() == 1  # same tracked face within the repeat limit: one message


def test_real_twilio_status_sequence(settings, clock):
    # shapes as Twilio returns them: POST -> queued; GET -> sending, sent, then undelivered with error 63016
    t = Transport(201, 201, polls=("sending", "sent", "undelivered", "delivered"))
    db, ev, n = make(settings, clock, t, **CREDS)
    r = n.send_now(eid(ev), "alert")
    s = statuses(db)
    assert ("whatsapp", "failed") in s and r == {"status": "delivered", "channel": "sms"}  # WhatsApp undelivered -> SMS
    failed = db.one("SELECT detail FROM notifications WHERE channel = 'whatsapp' AND status = 'failed'")["detail"]
    assert "undelivered" in failed and "63016" in failed and SID in failed


# ------------------------------------------------------------------ snapshot as WhatsApp media
def test_public_base_must_be_https():
    assert _https_or_none(" https://door.example.net/ ") == "https://door.example.net"
    assert _https_or_none("") is None
    with pytest.raises(ValueError):
        _https_or_none("http://door.example.net")


def wait_calls(t, n, timeout=5.0):
    """The notifier's own worker thread (started by the app) may send the alert; wait for it."""
    import time

    end = time.time() + timeout
    while len(t.calls) < n and time.time() < end:
        time.sleep(0.02)
    return t.calls


def snapshot_app(settings, clock, transport, base):
    s = replace(settings, public_base_url=base, **CREDS)
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), notifier_transport=transport, clock=clock, background=False)
    s.snapshots_dir.mkdir(parents=True, exist_ok=True)
    (s.snapshots_dir / "unknown-1.jpg").write_bytes(b"\xff\xd8\xff snapshot \xff\xd9")
    return app


def test_no_media_without_public_address(settings, clock):
    t = Transport(201, polls=("delivered",))
    app = snapshot_app(settings, clock, t, None)
    with TestClient(app):
        app.state.notifier.background_confirm = False
        app.state.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1},
                              snapshot="unknown-1.jpg")
        app.state.notifier.drain()
        wait_calls(t, 1)
    assert t.calls and "MediaUrl" not in t.calls[0][1]  # default: the snapshot never leaves the laptop


def test_signed_snapshot_link(settings, clock):
    t = Transport(201, 201, polls=("delivered",))
    app = snapshot_app(settings, clock, t, "https://door.example.net")
    with TestClient(app) as c:
        app.state.notifier.background_confirm = False
        e = app.state.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door",
                                  data={"track_id": 1}, snapshot="unknown-1.jpg")
        app.state.notifier.drain()
        form = wait_calls(t, 1)[0][1]
        url = urlparse(form["MediaUrl"])
        assert url.scheme == "https" and url.netloc == "door.example.net" and url.path == f"/api/media/snapshot/{e['id']}.jpg"
        q = parse_qs(url.query)
        path = f"{url.path}?{url.query}"
        r = c.get(path)
        assert r.status_code == 200 and r.content.startswith(b"\xff\xd8") and r.headers["cache-control"] == "no-store"
        assert "test-admin-token" not in form["MediaUrl"]
        bad = path.replace(q["sig"][0], "0" * 64)
        assert c.get(bad).status_code == 404
        other = c.get(path.replace(f"/{e['id']}.jpg", f"/{e['id'] + 1}.jpg"))  # signature is for one event
        assert other.status_code == 404
        assert c.get(path.replace(f"exp={q['exp'][0]}", f"exp={int(q['exp'][0]) + 3600}")).status_code == 404  # tampered expiry
        clock.advance(901)
        assert c.get(path).status_code == 404  # expired after 15 minutes
        audit = c.get("/api/system/logs", headers={"Authorization": "Bearer test-admin-token"}).json()["audit"]
        assert any(a["action"] == "snapshot_link_fetched" for a in audit)
    # SMS never carries media
    t2 = Transport(400, 201, polls=("delivered",))
    app2 = snapshot_app(settings, clock, t2, "https://door.example.net")
    with TestClient(app2):
        app2.state.notifier.background_confirm = False
        app2.state.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door",
                               data={"track_id": 2}, snapshot="unknown-1.jpg")
        app2.state.notifier.drain()
        wait_calls(t2, 2)
    assert "MediaUrl" in t2.calls[0][1] and "MediaUrl" not in t2.calls[1][1]


def test_whatsapp_template_is_used_when_configured(settings, clock):
    t = Transport(201, polls=("delivered",))
    db, ev, n = make(settings, clock, t, twilio_whatsapp_content_sid="HX" + "1" * 32, **CREDS)
    assert n.send_now(eid(ev), "Unknown person at front-door")["status"] == "delivered"
    form = t.calls[0][1]
    assert form["ContentSid"] == "HX" + "1" * 32 and json.loads(form["ContentVariables"]) == {"1": "Unknown person at front-door"}
    assert "Body" not in form and "MediaUrl" not in form


def test_whatsapp_outside_window_falls_back_to_sms(settings, clock):
    # Twilio accepts free-form WhatsApp, then reports undelivered with 63016 (outside the 24 h window): SMS is sent
    t = Transport(201, 201, polls=("undelivered", "delivered"))
    db, ev, n = make(settings, clock, t, **CREDS)
    r = n.send_now(eid(ev), "alert")
    assert r == {"status": "delivered", "channel": "sms"} and "63016" in statuses_detail(db, "whatsapp")


def statuses_detail(db, channel):
    return " ".join(r["detail"] for r in db.query("SELECT detail FROM notifications WHERE channel = ?", (channel,)))
