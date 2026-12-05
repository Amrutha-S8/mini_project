"""Notifier with MSG91 SMS and SMTP email: queue, retries, restart, duplicates, delivery reports, fallback, event coverage.

FakeMsg91 answers like the MSG91 Flow API ({"type": "success", "message": "<request id>"} / {"type": "error", ...});
FakeMailer stands in for the SMTP server. No real message is sent by these tests (replaces the earlier Twilio tests,
which covered the same behaviours for WhatsApp/SMS through Twilio).
"""

from __future__ import annotations

import json
import smtplib
import socket
import urllib.error
from dataclasses import replace

import pytest

from app.config import _https_or_none
from app.db import Database
from app.events import EventLog
from app.notify import RETRY_DELAYS_S, Notifier
from app.prefs import AlertPrefs
from app.providers import MSG91_FLOW_URL, dlt_value, parse_dlr

KEY = "385291AbCdEfGh12345678"
CREDS = dict(msg91_authkey=KEY, msg91_template_id="6650f1a2d6fc05", smtp_host="smtp.example.com", smtp_from="alerts@example.com",
             smtp_user="alerts@example.com", smtp_password="app-pass-123")
WHO = {"name": "Amrutha", "phone": "+919812345678", "email": "amrutha@example.com"}


class FakeMsg91:
    def __init__(self, *replies):
        self.replies = list(replies)  # (status, body dict) or an exception; default success
        self.calls: list[tuple[str, dict, dict]] = []
        self.n = 0
        self.refuse: dict[str, tuple[int, dict]] = {}  # mobiles -> reply, whatever the order of calls

    def __call__(self, url, body, headers):
        self.calls.append((url, body, headers))
        mobiles = body["recipients"][0]["mobiles"]
        if mobiles in self.refuse:
            return self.refuse[mobiles][0], json.dumps(self.refuse[mobiles][1])
        r = self.replies.pop(0) if self.replies else None
        if isinstance(r, BaseException):
            raise r
        if r is None:
            self.n += 1
            return 200, json.dumps({"type": "success", "message": f"3666416b{self.n:016d}"})
        return r[0], json.dumps(r[1])


class FakeMailer:
    def __init__(self, *errors):
        self.errors = list(errors)
        self.sent = []

    def __call__(self, s, msg):
        e = self.errors.pop(0) if self.errors else None
        if e:
            raise e
        self.sent.append(msg)


def make(settings, clock, sms=None, mail=None, who=WHO, method="sms", db=None, **prefs):
    db = db or Database(":memory:")
    ev = EventLog(db, clock=clock)
    p = {"v": AlertPrefs(method=method, cooldown_seconds=120.0, **prefs)}
    n = Notifier(replace(settings, **CREDS), db, ev, transport=sms or FakeMsg91(), clock=clock, mailer=mail or FakeMailer(),
                 prefs=lambda: p["v"], recipient=lambda: dict(who))
    ev.add_listener(n.on_event)
    n.p = p
    return db, ev, n


def deny_unknown(ev, track=1, camera="front-door"):
    """An unknown visitor at the camera: AccessEngine's approval request (HOLD; the door stays closed)."""
    return ev.emit("access_decision", "critical", "HOLD: unknown person, waiting for administrator approval", camera_id=camera,
                   data={"outcome": "HOLD", "kind": "AUTO", "member_id": None, "member_name": None, "guest_id": None, "track_id": track})


def jobs(db):
    return db.query("SELECT * FROM notification_jobs ORDER BY id")


# ---------------------------------------------------------------- MSG91 request format
def test_sms_uses_the_msg91_flow_api_with_the_key_in_a_header(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    deny_unknown(ev)
    n.drain()
    url, body, headers = t.calls[0]
    assert url == MSG91_FLOW_URL == "https://control.msg91.com/api/v5/flow"
    assert headers == {"authkey": KEY} and KEY not in json.dumps(body)
    r = body["recipients"][0]
    assert body["template_id"] == "6650f1a2d6fc05" and r["mobiles"] == "919812345678" and r["name"] == "Amrutha"
    assert r["alert"] == "Unknown visitor: approve?" and all(len(v) <= 30 for v in r.values())  # DLT variable limit
    j = jobs(db)[0]
    assert j["state"] == "awaiting" and j["sid"].startswith("3666416b") and j["channel"] == "sms"


def test_dlt_values_are_cut_to_30_characters():
    assert dlt_value("x" * 40) == "x" * 29 + "…" and dlt_value("  a   b ") == "a b"


def test_not_configured_is_recorded_and_nothing_is_sent(settings, clock):
    t = FakeMsg91()
    db = Database(":memory:")
    ev = EventLog(db, clock=clock)
    n = Notifier(settings, db, ev, transport=t, clock=clock, recipient=lambda: {"name": "", "phone": "", "email": ""})
    ev.add_listener(n.on_event)
    deny_unknown(ev)
    n.drain()
    assert t.calls == [] and db.one("SELECT status FROM notifications")["status"] == "not_configured"
    assert any(e["type"] == "notification_not_configured" for e in ev.list())
    assert n.channels() == {"sms": False, "email": False, "whatsapp": False} and "MSG91 auth key" in n.missing()["sms"]


# ---------------------------------------------------------------- methods: SMS, Email, SMS + Email
def test_email_method_sends_the_full_text_by_email(settings, clock):
    m = FakeMailer()
    db, ev, n = make(settings, clock, mail=m, method="email")
    deny_unknown(ev)
    n.drain()
    msg = m.sent[0]
    assert msg["To"] == "amrutha@example.com" and msg["From"] == "alerts@example.com" and "Unknown visitor: approve?" in msg["Subject"]
    assert "Hi Amrutha, Smart Home Security: an UNKNOWN PERSON is at front-door" in msg.get_content()
    h = n.history()[0]
    assert h["status"] == "submitted" and "not reported back" in h["label"]  # SMTP acceptance is never "delivered"


def test_both_sends_one_message_per_channel(settings, clock):
    t, m = FakeMsg91(), FakeMailer()
    db, ev, n = make(settings, clock, sms=t, mail=m, method="both")
    deny_unknown(ev)
    n.drain()
    assert len(t.calls) == 1 and len(m.sent) == 1 and sorted(j["channel"] for j in jobs(db)) == ["email", "sms"]


def test_sms_and_email_are_independent(settings, clock):
    _, _, n = make(settings, clock, who={"name": "", "phone": "", "email": "a@b.co"})
    assert n.channels() == {"sms": False, "email": True, "whatsapp": False}
    _, _, n = make(settings, clock, who={"name": "", "phone": "+919812345678", "email": ""})
    assert n.channels() == {"sms": True, "email": False, "whatsapp": False}


# ---------------------------------------------------------------- statuses: submitted is not delivered
def test_submitted_then_delivered_only_by_the_delivery_report(settings, clock):
    db, ev, n = make(settings, clock)
    e = deny_unknown(ev)
    n.drain()
    ref = jobs(db)[0]["sid"]
    assert n.history()[0]["status"] == "submitted"
    report = json.dumps([{"senderId": "SHSALR", "requestId": ref, "report": [{"date": "2026-12-01 10:00:00", "number": "919812345678",
                                                                              "status": "1", "desc": "DELIVERED"}], "userId": "1"}])
    assert n.handle_dlr(report) == []
    assert n.history()[0]["status"] == "delivered"
    assert any(x["type"] == "notification_sent" and x["data"]["for_event"] == e["id"] for x in ev.list())
    n.handle_dlr(json.dumps([{"requestId": ref, "report": [{"status": "2", "desc": "FAILED"}]}]))
    assert n.history()[0]["status"] == "delivered"  # a late/duplicate report cannot undo a confirmed state


def test_failed_delivery_report_falls_back_to_email_once_and_visibly(settings, clock):
    m = FakeMailer()
    db, ev, n = make(settings, clock, mail=m)
    deny_unknown(ev)
    n.drain()
    ref = jobs(db)[0]["sid"]
    for _ in range(2):  # the same report twice: one fallback only
        n.handle_dlr({"data": json.dumps([{"requestId": ref, "report": [{"status": "16", "desc": "REJECTED"}]}])})
        n.drain()
    assert jobs(db)[0]["state"] == "failed" and len(m.sent) == 1
    note = [x for x in ev.list() if x["type"] == "notification_failed"]
    assert len(note) == 1 and "REJECTED" in note[0]["message"] and "sending it by Email instead" in note[0]["message"]


def test_no_fallback_when_both_are_chosen_or_the_other_is_not_set_up(settings, clock):
    t = FakeMsg91((200, {"type": "error", "message": "Invalid template"}))
    db, ev, n = make(settings, clock, sms=t, who={**WHO, "email": ""})
    deny_unknown(ev)
    n.drain()
    assert [j["channel"] for j in jobs(db)] == ["sms"] and jobs(db)[0]["state"] == "failed"
    assert "template ID is wrong" in jobs(db)[0]["last_error"]


# ---------------------------------------------------------------- retries: only when the provider certainly never got it
def test_unreachable_provider_is_retried_then_submitted(settings, clock):
    t = FakeMsg91(urllib.error.URLError(ConnectionRefusedError()))
    db, ev, n = make(settings, clock, sms=t)
    deny_unknown(ev)
    n.drain()
    assert n.history()[0]["status"] == "retrying" and n.pending_retries() == 1
    assert n.run_due_retries() == 0  # not due yet
    clock.advance(RETRY_DELAYS_S[0])
    assert n.run_due_retries() == 1 and n.history()[0]["status"] == "submitted" and len(t.calls) == 2


def test_retries_give_up_after_three_and_report(settings, clock):
    t = FakeMsg91(*[(503, {"type": "error", "message": "busy"})] * 4)
    db, ev, n = make(settings, clock, sms=t, who={**WHO, "email": ""})
    deny_unknown(ev)
    n.drain()
    for d in RETRY_DELAYS_S:
        clock.advance(d)
        n.run_due_retries()
    j = jobs(db)[0]
    assert j["state"] == "failed" and j["attempt"] == 3 and len(t.calls) == 4
    assert "after all retries" in db.one("SELECT detail FROM notifications ORDER BY id DESC LIMIT 1")["detail"]


def test_timeouts_and_refusals_are_not_retried(settings, clock):
    for reply in (urllib.error.URLError(socket.timeout("timed out")), (401, {"type": "error", "message": "Authentication failure"})):
        t = FakeMsg91(reply)
        db, ev, n = make(settings, clock, sms=t, who={**WHO, "email": ""})
        deny_unknown(ev)
        n.drain()
        clock.advance(600)
        n.run_due_retries()
        assert len(t.calls) == 1 and jobs(db)[0]["state"] == "failed"
    assert "rejected the auth key" in jobs(db)[0]["last_error"]


def test_email_errors_are_explained(settings, clock):
    for err, text, retried in ((smtplib.SMTPAuthenticationError(535, b"bad"), "user name or password", False),
                               (smtplib.SMTPRecipientsRefused({"x": (550, b"no")}), "refused the homeowner email", False),
                               (ConnectionRefusedError(), "could not be reached", True)):
        db, ev, n = make(settings, clock, mail=FakeMailer(err), method="email", who={**WHO, "phone": ""})
        deny_unknown(ev)
        n.drain()
        assert text in jobs(db)[0]["last_error"] and (jobs(db)[0]["state"] == "pending") is retried


# ---------------------------------------------------------------- duplicates and restarts
def test_repeat_limit_and_unique_jobs(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    deny_unknown(ev, track=1)
    deny_unknown(ev, track=1)  # same face again within the repeat limit
    n.drain()
    assert len(t.calls) == 1
    clock.advance(121)
    deny_unknown(ev, track=1)
    n.drain()
    assert len(t.calls) == 2
    assert n._new_job(jobs(db)[0]["event_id"], jobs(db)[0]["body"], "x", "sms") is None  # same alert, same channel: refused


def test_same_visitor_with_a_new_track_is_not_alerted_twice(settings, clock):
    """Found with the real camera: a visitor who looks away gets a new track id; that must not send a second SMS."""
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    for track in (1, 2, 3):
        deny_unknown(ev, track=track)
        clock.advance(10)
    deny_unknown(ev, track=4, camera="back-door")  # another camera is another alert
    n.drain()
    assert [c[1]["recipients"][0]["alert"] for c in t.calls] == ["Unknown visitor: approve?", "Unknown visitor: approve?"]
    assert len(db.query("SELECT * FROM events WHERE type = 'access_decision'")) == 4  # all recorded in the app
    clock.advance(121)
    deny_unknown(ev, track=5)
    n.drain()
    assert len(t.calls) == 3  # after the repeat limit the next visit alerts again


def test_many_alerts_two_workers_no_duplicates(settings, clock, tmp_path):
    import threading

    t = FakeMsg91()
    path = tmp_path / "n.db"
    db, ev, n = make(settings, clock, sms=t, db=Database(path))
    for i in range(20):
        deny_unknown(ev, track=i, camera=f"cam-{i}")
    other = Notifier(replace(settings, **CREDS), db, ev, transport=t, clock=clock, recipient=lambda: dict(WHO), prefs=n.prefs)
    ts = [threading.Thread(target=x.run_due_retries) for x in (n, other, n, other)]
    [x.start() for x in ts]
    [x.join() for x in ts]
    n.drain()
    assert len(t.calls) == 20


def test_queued_alert_survives_a_restart_and_a_cut_off_send_is_not_repeated(settings, clock, tmp_path):
    path = tmp_path / "r.db"
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t, db=Database(path))
    deny_unknown(ev, track=1)  # queued, not sent yet
    deny_unknown(ev, track=2, camera="back-door")
    with db.tx() as c:  # the second one was being sent when the backend stopped
        c.execute("UPDATE notification_jobs SET state = 'sending' WHERE id = 2")
    db.close()
    db2 = Database(path)
    n2 = Notifier(replace(settings, **CREDS), db2, EventLog(db2, clock=clock), transport=t, clock=clock, recipient=lambda: dict(WHO))
    r = n2.restore()
    assert r == {"pending": 1, "interrupted": 1}
    n2.run_due_retries()
    assert len(t.calls) == 1 and [j["state"] for j in jobs(db2)] == ["awaiting", "interrupted"]


def test_provider_errors_never_store_the_key_or_the_number(settings, clock):
    t = FakeMsg91((400, {"type": "error", "message": f"Invalid mobile 919812345678 for key {KEY}"}))
    db, ev, n = make(settings, clock, sms=t, who={**WHO, "email": ""})
    deny_unknown(ev)
    n.drain()
    dump = json.dumps(db.query("SELECT * FROM notifications")) + json.dumps(jobs(db)) + json.dumps(ev.list())
    assert KEY not in dump and "9812345678" not in dump


def test_full_queue_drops_nothing(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    for i in range(130):
        deny_unknown(ev, track=i, camera=f"cam-{i}")
    n.drain()
    for _ in range(10):
        n.run_due_retries()
    assert len(t.calls) == 130


# ---------------------------------------------------------------- which events send a message
def test_entry_denied_comes_from_real_deny_decisions(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 7})  # camera guess only
    n.drain()
    assert t.calls == []
    ev.emit("access_decision", "warning", "DENY: Ravi is outside their allowed schedule",
            data={"outcome": "DENY", "kind": "AUTO", "member_id": 2, "member_name": "Ravi", "reason": "Ravi is outside their allowed schedule"})
    ev.emit("access_decision", "info", "ALLOW", data={"outcome": "ALLOW", "kind": "AUTO", "member_id": 2, "member_name": "Ravi"})
    n.drain()
    assert [c[1]["recipients"][0]["alert"] for c in t.calls] == ["Entry denied: Ravi"]  # ALLOW: off by default


def test_a_guest_entering_follows_visitors_and_guests_members_stay_off(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    guest = {"outcome": "ALLOW", "kind": "AUTO", "member_id": None, "guest_id": 4, "guest_name": "Priya", "evidence": "face"}
    ev.emit("access_decision", "info", "ALLOW", decision_id=8, data=guest)
    ev.emit("access_decision", "info", "ALLOW", decision_id=9, data={"outcome": "ALLOW", "kind": "AUTO", "member_id": 2, "member_name": "Ravi"})
    n.drain()
    assert [c[1]["recipients"][0]["alert"] for c in t.calls] == ["Entry: Priya (guest)"]
    n.p["v"] = AlertPrefs(method="sms", cooldown_seconds=120.0, notify_guests=False)
    clock.t += 1000
    ev.emit("access_decision", "info", "ALLOW", decision_id=10, data=guest)
    n.drain()
    assert len(t.calls) == 1  # "Visitors and guests" off: no message


def test_categories_and_the_main_switch(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("security_alert", "critical", "4 failed attempts in 2 min", data={"kind": "repeated_denied", "fingerprint": "f1"})
    ev.emit("security_alert", "warning", "Camera front-door looks covered", camera_id="front-door",
            data={"source": "security-monitor", "kind": "tamper_covered"})
    ev.emit("system", "warning", "Face recognition unavailable: model file missing")
    ev.emit("system", "info", "Database backup downloaded")
    n.drain()
    assert [c[1]["recipients"][0]["alert"] for c in t.calls] == ["Repeated failed attempts", "Camera disconnected/tampered", "System warning"]
    n.p["v"] = replace(n.p["v"], notify_repeated_failures=False)
    ev.emit("security_alert", "critical", "5 failed attempts", data={"kind": "repeated_denied", "fingerprint": "f2"})
    n.p["v"] = replace(n.p["v"], alerts_enabled=False)
    deny_unknown(ev, track=99)
    n.drain()
    assert len(t.calls) == 3


def test_hold_and_manual_override_still_notify(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("access_decision", "warning", "HOLD", decision_id=5, data={"outcome": "HOLD", "kind": "AUTO", "member_name": "Ravi"})
    ev.emit("access_decision", "info", "ALLOW", decision_id=6, data={"outcome": "ALLOW", "kind": "MANUAL", "parent_id": None})
    n.drain()
    assert [c[1]["recipients"][0]["alert"] for c in t.calls] == ["On hold: Ravi", "Manual override unlock"]


# ---------------------------------------------------------------- delivery report parsing (MSG91 documented format)
def test_parse_documented_dlr_format():
    raw = '[{"senderId":"sndotp","requestId":"3364427XXXXXXXXXX7313839","report":[{"date":"2023-04-28 20:27:05","number":"9188XXXXXXXXX","status":"1","desc":"DELIVERED"}],"userId":"000010","campaignName":"API"}]'
    assert parse_dlr(raw) == [("3364427XXXXXXXXXX7313839", "delivered", "DELIVERED")]
    assert parse_dlr({"data": raw})[0][1] == "delivered"
    assert parse_dlr('[{"requestId":"a","report":[{"status":"17","desc":"BLOCKED"}]}]') == [("a", "failed", "BLOCKED")]
    assert parse_dlr("not json") == [] and parse_dlr('[{"report":[]}]') == []


# ---------------------------------------------------------------- unchanged helpers
def test_public_base_must_be_https():
    assert _https_or_none(" https://door.example.net/ ") == "https://door.example.net"
    assert _https_or_none("") is None
    with pytest.raises(ValueError):
        _https_or_none("http://door.example.net")


def test_snapshot_links_were_removed_with_whatsapp():
    """SMS and email carry text only; the signed public snapshot link (WhatsApp media) is gone, module and route."""
    import importlib.util

    assert importlib.util.find_spec("app.media") is None