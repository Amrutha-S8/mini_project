"""Notifier with WhatsApp (own account, linked device; primary) and MSG91 SMS (backup): queue, retries, restart,
duplicates, delivery reports, independent channels, the visitor photo and the approval links, event coverage.

FakeMsg91 answers like the MSG91 Flow API ({"type": "success", "message": "<request id>"} / {"type": "error", ...});
FakeWhatsApp (tests/fake_whatsapp.py) stands in for the WhatsApp bridge. No real message is sent by these tests.
"""

from __future__ import annotations

import json
import socket
import urllib.error
from dataclasses import replace

import pytest

from app.approvals import ApprovalLinks
from app.config import _https_or_none
from app.db import Database
from app.events import EventLog
from app.notify import PHOTO_WAIT_S, RETRY_DELAYS_S, Notifier
from app.prefs import AlertPrefs
from app.providers import MSG91_FLOW_URL, SendResult, dlt_value, parse_dlr
from fake_whatsapp import FakeWhatsApp

KEY = "385291AbCdEfGh12345678"
CREDS = dict(msg91_authkey=KEY, msg91_template_id="6650f1a2d6fc05")
WHO = {"name": "Amrutha", "phone": "+919812345678"}
PUBLIC = "https://quiet-river-1234.trycloudflare.com"
PHOTO = b"\xff\xd8visitor-photo\xff\xd9"


class FakeMsg91:
    def __init__(self, *replies):
        self.replies = list(replies)  # (status, body dict) or an exception; default success
        self.calls: list[tuple[str, dict, dict]] = []
        self.n = 0

    def __call__(self, url, body, headers):
        self.calls.append((url, body, headers))
        r = self.replies.pop(0) if self.replies else None
        if isinstance(r, BaseException):
            raise r
        if r is None:
            self.n += 1
            return 200, json.dumps({"type": "success", "message": f"3666416b{self.n:016d}"})
        return r[0], json.dumps(r[1])


def make(settings, clock, sms=None, wa=None, who=WHO, method="sms", whatsapp=False, db=None, public=PUBLIC, **prefs):
    """A notifier. By default only the SMS backup is on (the SMS tests); whatsapp=True turns WhatsApp on as well."""
    db = db or Database(":memory:")
    ev = EventLog(db, clock=clock)
    p = {"v": AlertPrefs(method=method, whatsapp=whatsapp, cooldown_seconds=120.0, **prefs)}
    s = replace(settings, **CREDS)
    n = Notifier(s, db, ev, transport=sms or FakeMsg91(), clock=clock, prefs=lambda: p["v"], recipient=lambda: dict(who),
                 whatsapp=wa or FakeWhatsApp(), approvals=ApprovalLinks(db, settings.data_dir, clock=clock), public_url=lambda: public)
    ev.add_listener(n.on_event)
    n.p = p
    return db, ev, n


def visitor(db, ev, clock, track=1, camera="front-door", photo=PHOTO, settings=None):
    """An unknown visitor at the camera: AccessEngine's approval request (a pending HOLD; the door stays closed), and the
    camera's photo of the face (saved just after the decision, like camera.py)."""
    with db.tx() as c:
        hold = c.execute("INSERT INTO access_decisions (created_at, outcome, kind, reason, camera_id, track_id, hold_state, actor) "
                         "VALUES (?,?,?,?,?,?,?,?)", (clock(), "HOLD", "AUTO", "unknown person", camera, track, "pending", "access-engine")).lastrowid
    e = ev.emit("access_decision", "critical", "HOLD: unknown person, waiting for administrator approval", camera_id=camera, decision_id=hold,
                data={"id": hold, "outcome": "HOLD", "kind": "AUTO", "member_id": None, "member_name": None, "guest_id": None, "track_id": track,
                      "camera_id": camera})
    if photo is not None and settings is not None:
        settings.snapshots_dir.mkdir(parents=True, exist_ok=True)
        name = f"unknown-{hold}.jpg"
        (settings.snapshots_dir / name).write_bytes(photo)
        ev.emit("unknown_person", "critical", "Unknown person detected", camera_id=camera, data={"track_id": track}, snapshot=name)
    return e


def jobs(db):
    return db.query("SELECT * FROM notification_jobs ORDER BY id")


# ---------------------------------------------------------------- MSG91 request format
def test_sms_uses_the_msg91_flow_api_with_the_key_in_a_header(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    visitor(db, ev, clock)
    n.drain()
    url, body, headers = t.calls[0]
    assert url == MSG91_FLOW_URL == "https://control.msg91.com/api/v5/flow"
    assert headers == {"authkey": KEY} and KEY not in json.dumps(body)
    r = body["recipients"][0]
    assert body["template_id"] == "6650f1a2d6fc05" and r["mobiles"] == "919812345678" and r["name"] == "Amrutha"
    assert r["alert"] == "Unknown visitor detected" and all(len(v) <= 30 for v in r.values())  # DLT variable limit
    j = jobs(db)[0]
    assert j["state"] == "awaiting" and j["sid"].startswith("3666416b") and j["channel"] == "sms"


def test_dlt_values_are_cut_to_30_characters():
    assert dlt_value("x" * 40) == "x" * 29 + "…" and dlt_value("  a   b ") == "a b"


def test_not_configured_is_recorded_and_nothing_is_sent(settings, clock):
    t = FakeMsg91()
    db = Database(":memory:")
    ev = EventLog(db, clock=clock)
    n = Notifier(settings, db, ev, transport=t, clock=clock, recipient=lambda: {"name": "", "phone": ""},
                 prefs=lambda: AlertPrefs(method="sms", whatsapp=True))
    ev.add_listener(n.on_event)
    visitor(db, ev, clock)
    n.drain()
    assert t.calls == [] and {r["status"] for r in db.query("SELECT status FROM notifications")} == {"not_configured"}
    assert any(e["type"] == "notification_not_configured" for e in ev.list())
    assert n.channels() == {"whatsapp": False, "sms": False}
    assert "MSG91 auth key" in n.missing()["sms"] and "WhatsApp linked (scan the QR code)" in n.missing()["whatsapp"]


# ---------------------------------------------------------------- WhatsApp: the approval request with the photo and the links
def test_unknown_visitor_whatsapp_has_the_photo_the_text_and_two_signed_links(settings, clock):
    wa, t = FakeWhatsApp(), FakeMsg91()
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    e = visitor(db, ev, clock, settings=settings)
    n.drain()
    assert len(wa.sent) == 1 and len(t.calls) == 1  # one WhatsApp, one SMS backup
    m = wa.sent[0]
    assert m["to"] == "+919812345678" and m["image"] == PHOTO
    text = m["text"]
    for line in ("SMART HOME SECURITY ALERT", "An unknown visitor has been detected.", "Please review the attached photograph.",
                 "Visitor: Unknown", "Date: ", "Time: ", "Status: Waiting for administrator approval."):
        assert line in text
    approve = [x for x in text.splitlines() if x.startswith("APPROVE ACCESS: ")][0].split(": ", 1)[1]
    reject = [x for x in text.splitlines() if x.startswith("REJECT ACCESS: ")][0].split(": ", 1)[1]
    assert approve.startswith(PUBLIC + "/#/approval/") and approve.endswith("?a=approve") and reject.endswith("?a=reject")
    token = approve.split("/#/approval/")[1].split("?")[0]
    assert token == reject.split("/#/approval/")[1].split("?")[0]
    assert n.approvals.check(token)["hold_id"] == e["decision_id"]  # genuine, for this HOLD
    assert "2 minute" in text  # the links last as long as the request (2 minutes)
    assert t.calls[0][1]["recipients"][0]["alert"] == "Unknown visitor detected"
    j = [x for x in jobs(db) if x["channel"] == "whatsapp"][0]
    assert j["state"] == "awaiting" and j["sid"] == m["id"] and n.history()[1]["status"] == "submitted"
    assert token not in json.dumps(jobs(db)) and token not in json.dumps(ev.list())  # the link is never stored or logged


def test_without_a_public_address_the_whatsapp_alert_says_to_answer_in_the_app(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none", public=None)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    text = wa.sent[0]["text"]
    assert "APPROVE ACCESS" not in text and "Approve or reject it in the app" in text and wa.sent[0]["image"] == PHOTO


def test_whatsapp_waits_briefly_for_the_photo(settings, clock):
    """The camera saves the photo just after AccessEngine's decision: the WhatsApp alert waits for it (up to 8 s)."""
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    e = visitor(db, ev, clock, photo=None)
    n.drain()
    assert wa.sent == [] and jobs(db)[0]["state"] == "pending" and jobs(db)[0]["attempt"] == 0
    clock.advance(1)
    settings.snapshots_dir.mkdir(parents=True, exist_ok=True)
    (settings.snapshots_dir / "late.jpg").write_bytes(PHOTO)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1}, snapshot="late.jpg")
    n.run_due_retries()
    assert wa.sent[0]["image"] == PHOTO and e["decision_id"]
    # no photo at all: sent without one after the wait
    db2, ev2, n2 = make(settings, clock, wa=(wa2 := FakeWhatsApp()), whatsapp=True, method="none")
    visitor(db2, ev2, clock, camera="side-gate", photo=None)
    n2.drain()
    clock.advance(PHOTO_WAIT_S + 1)
    n2.run_due_retries()
    assert len(wa2.sent) == 1 and wa2.sent[0]["image"] is None


def test_answered_or_expired_request_is_not_sent(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    e = visitor(db, ev, clock, settings=settings)
    with db.tx() as c:
        c.execute("UPDATE access_decisions SET hold_state = 'resolved' WHERE id = ?", (e["decision_id"],))
    n.drain()
    assert wa.sent == [] and n.history()[0]["status"] == "skipped" and "already answered" in n.history()[0]["label"]


def test_whatsapp_statuses_sent_delivered_read_and_failed(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    visitor(db, ev, clock, settings=settings)
    n.drain()
    mid = wa.sent[0]["id"]
    assert n.poll_whatsapp() == 0 and n.history()[0]["status"] == "submitted"
    wa.ack[mid] = "sent"
    assert n.poll_whatsapp() == 1 and n.history()[0]["status"] == "sent"
    wa.ack[mid] = "delivered"
    n.poll_whatsapp()
    h = n.history()[0]
    assert h["status"] == "delivered" and h["label"] == "Delivered (reported by WhatsApp)" and not h["read"]
    assert any(x["type"] == "notification_sent" and x["data"]["channel"] == "whatsapp" for x in ev.list())
    wa.ack[mid] = "read"
    n.poll_whatsapp()
    assert n.history()[0]["label"] == "Delivered and read (reported by WhatsApp)"
    wa.ack[mid] = "failed"
    n.poll_whatsapp()
    assert n.history()[0]["status"] == "delivered"  # a late report cannot undo a confirmed state
    # a message WhatsApp could not send
    visitor(db, ev, clock, track=2, settings=settings)
    n.drain()
    wa.ack[wa.sent[1]["id"]] = "failed"
    n.poll_whatsapp()
    assert n.history()[0]["status"] == "failed"
    assert any(x["type"] == "notification_failed" and "WhatsApp" in x["message"] for x in ev.list())


def test_whatsapp_and_sms_are_independent(settings, clock):
    """One channel failing never stops or delays the other, and there is no fallback copy."""
    wa, t = FakeWhatsApp(), FakeMsg91((401, {"type": "error", "message": "Authentication failure"}))
    wa.replies = [SendResult(False, error="WhatsApp: this number is not on WhatsApp")]
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    assert {j["channel"]: j["state"] for j in jobs(db)} == {"whatsapp": "failed", "sms": "failed"} and len(jobs(db)) == 2
    # WhatsApp down, SMS works (and the other way round)
    wa2 = FakeWhatsApp(state="disconnected")
    wa2.has_session = True  # linked, reconnecting
    db, ev, n = make(settings, clock, wa=wa2, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    st = {j["channel"]: j["state"] for j in jobs(db)}
    assert st == {"whatsapp": "pending", "sms": "awaiting"}  # WhatsApp waits to retry (nothing was sent), SMS went
    wa2.state = "ready"
    clock.advance(RETRY_DELAYS_S[0])
    n.run_due_retries()
    assert len(wa2.sent) == 1 and {j["channel"]: j["state"] for j in jobs(db)} == {"whatsapp": "awaiting", "sms": "awaiting"}


def test_switches_choose_the_channels(settings, clock):
    _, _, n = make(settings, clock, whatsapp=True, method="sms")
    assert n.targets() == ["whatsapp", "sms"]
    _, _, n = make(settings, clock, whatsapp=True, method="none")
    assert n.targets() == ["whatsapp"] and n.method() == "none"
    _, _, n = make(settings, clock, whatsapp=False, method="sms")
    assert n.targets() == ["sms"]
    assert AlertPrefs(method="email").validated().method == "none" and AlertPrefs(method="both").validated().method == "sms"
    assert AlertPrefs().whatsapp is True and AlertPrefs().method == "sms"  # defaults: WhatsApp plus the SMS backup


def test_other_alerts_go_by_whatsapp_as_text(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    ev.emit("access_decision", "warning", "DENY", data={"outcome": "DENY", "kind": "AUTO", "member_id": 2, "member_name": "Ravi",
                                                         "reason": "outside their allowed schedule"})
    n.drain()
    assert wa.sent[0]["image"] is None and "ENTRY DENIED to Ravi" in wa.sent[0]["text"]


def test_send_test_per_channel(settings, clock):
    wa, t = FakeWhatsApp(), FakeMsg91()
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    r = n.send_test()
    assert [x["channel"] for x in r["results"]] == ["whatsapp", "sms"] and all(x["status"] == "submitted" for x in r["results"])
    assert "test message" in wa.sent[0]["text"] and len(t.calls) == 1
    assert n.send_test("whatsapp")["results"][0]["channel"] == "whatsapp"
    with pytest.raises(ValueError):
        n.send_test("email")


# ---------------------------------------------------------------- statuses: submitted is not delivered
def test_submitted_then_delivered_only_by_the_delivery_report(settings, clock):
    db, ev, n = make(settings, clock)
    e = visitor(db, ev, clock)
    n.drain()
    ref = jobs(db)[0]["sid"]
    assert n.history()[0]["status"] == "submitted"
    report = json.dumps([{"senderId": "SHSALR", "requestId": ref, "report": [{"date": "2026-12-01 10:00:00", "number": "919812345678",
                                                                              "status": "1", "desc": "DELIVERED"}], "userId": "1"}])
    assert n.handle_dlr(report) == []
    assert n.history()[0]["status"] == "delivered" and n.history()[0]["label"] == "Delivered (confirmed by MSG91)"
    assert any(x["type"] == "notification_sent" and x["data"]["for_event"] == e["id"] for x in ev.list())
    n.handle_dlr(json.dumps([{"requestId": ref, "report": [{"status": "2", "desc": "FAILED"}]}]))
    assert n.history()[0]["status"] == "delivered"  # a late/duplicate report cannot undo a confirmed state


def test_failed_delivery_report_is_reported_once_without_a_fallback(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa)
    visitor(db, ev, clock)
    n.drain()
    ref = jobs(db)[0]["sid"]
    for _ in range(2):  # the same report twice: one event only
        n.handle_dlr({"data": json.dumps([{"requestId": ref, "report": [{"status": "16", "desc": "REJECTED"}]}])})
        n.drain()
    assert jobs(db)[0]["state"] == "failed" and len(jobs(db)) == 1 and wa.sent == []
    note = [x for x in ev.list() if x["type"] == "notification_failed"]
    assert len(note) == 1 and "REJECTED" in note[0]["message"]


def test_refused_template_is_failed_with_the_reason(settings, clock):
    t = FakeMsg91((200, {"type": "error", "message": "Invalid template"}))
    db, ev, n = make(settings, clock, sms=t)
    visitor(db, ev, clock)
    n.drain()
    assert [j["channel"] for j in jobs(db)] == ["sms"] and jobs(db)[0]["state"] == "failed"
    assert "template ID is wrong" in jobs(db)[0]["last_error"]


# ---------------------------------------------------------------- retries: only when the provider certainly never got it
def test_unreachable_provider_is_retried_then_submitted(settings, clock):
    t = FakeMsg91(urllib.error.URLError(ConnectionRefusedError()))
    db, ev, n = make(settings, clock, sms=t)
    visitor(db, ev, clock)
    n.drain()
    assert n.history()[0]["status"] == "retrying" and n.pending_retries() == 1
    assert n.run_due_retries() == 0  # not due yet
    clock.advance(RETRY_DELAYS_S[0])
    assert n.run_due_retries() == 1 and n.history()[0]["status"] == "submitted" and len(t.calls) == 2


def test_retries_give_up_after_three_and_report(settings, clock):
    t = FakeMsg91(*[(503, {"type": "error", "message": "busy"})] * 4)
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("security_alert", "critical", "4 failed attempts in 2 min", data={"kind": "repeated_denied", "fingerprint": "f1"})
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
        db, ev, n = make(settings, clock, sms=t)
        visitor(db, ev, clock)
        n.drain()
        clock.advance(600)
        n.run_due_retries()
        assert len(t.calls) == 1 and jobs(db)[0]["state"] == "failed"
    assert "rejected the auth key" in jobs(db)[0]["last_error"]


def test_a_whatsapp_send_without_an_answer_is_not_repeated(settings, clock):
    """The bridge took the request but did not answer: WhatsApp may have it, so it is never resent automatically."""
    wa = FakeWhatsApp()
    wa.replies = [SendResult(False, error="the WhatsApp bridge did not answer", retry_safe=False)]
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    visitor(db, ev, clock, settings=settings)
    n.drain()
    clock.advance(600)
    n.run_due_retries()
    assert wa.sent == [] and jobs(db)[0]["state"] == "failed"


# ---------------------------------------------------------------- duplicates and restarts
def test_one_alert_per_approval_request(settings, clock):
    """AccessEngine opens one approval request per visitor: each request is alerted once, and every new one is alerted."""
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    e = visitor(db, ev, clock)
    ev.emit("access_decision", "critical", "HOLD", camera_id="front-door", decision_id=e["decision_id"], data=e["data"])  # the same request again
    n.drain()
    assert len(t.calls) == 1
    visitor(db, ev, clock, track=2)  # a new request (the earlier one was answered or expired)
    n.drain()
    assert len(t.calls) == 2
    assert n._new_job(jobs(db)[0]["event_id"], jobs(db)[0]["body"], "x", "sms") is None  # same alert, same channel: refused


def test_repeat_limit_for_other_alerts(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    for _ in range(2):
        ev.emit("security_alert", "warning", "Camera front-door looks covered", camera_id="front-door",
                data={"source": "security-monitor", "kind": "tamper_covered"})
    n.drain()
    assert len(t.calls) == 1
    clock.advance(121)
    ev.emit("security_alert", "warning", "Camera front-door looks covered", camera_id="front-door",
            data={"source": "security-monitor", "kind": "tamper_covered"})
    n.drain()
    assert len(t.calls) == 2


def test_many_alerts_two_workers_no_duplicates(settings, clock, tmp_path):
    import threading

    t, wa = FakeMsg91(), FakeWhatsApp()
    path = tmp_path / "n.db"
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True, db=Database(path))
    for i in range(20):
        visitor(db, ev, clock, track=i, camera=f"cam-{i}", settings=settings)
    other = Notifier(replace(settings, **CREDS), db, ev, transport=t, clock=clock, recipient=lambda: dict(WHO), prefs=n.prefs, whatsapp=wa,
                     approvals=n.approvals, public_url=lambda: PUBLIC)
    ts = [threading.Thread(target=x.run_due_retries) for x in (n, other, n, other)]
    [x.start() for x in ts]
    [x.join() for x in ts]
    n.drain()
    assert len(t.calls) == 20 and len(wa.sent) == 20


def test_queued_alert_survives_a_restart_and_a_cut_off_send_is_not_repeated(settings, clock, tmp_path):
    path = tmp_path / "r.db"
    t, wa = FakeMsg91(), FakeWhatsApp()
    db, ev, n = make(settings, clock, sms=t, db=Database(path))
    visitor(db, ev, clock, track=1)  # queued, not sent yet
    visitor(db, ev, clock, track=2, camera="back-door")
    with db.tx() as c:  # the second one was being sent when the backend stopped
        c.execute("UPDATE notification_jobs SET state = 'sending' WHERE id = 2")
    db.close()
    db2 = Database(path)
    n2 = Notifier(replace(settings, **CREDS), db2, EventLog(db2, clock=clock), transport=t, clock=clock, recipient=lambda: dict(WHO),
                  prefs=lambda: AlertPrefs(whatsapp=False), whatsapp=wa)
    r = n2.restore()
    assert r == {"pending": 1, "interrupted": 1}
    n2.run_due_retries()
    assert len(t.calls) == 1 and [j["state"] for j in jobs(db2)] == ["awaiting", "interrupted"]


def test_provider_errors_never_store_the_key_or_the_number(settings, clock):
    t = FakeMsg91((400, {"type": "error", "message": f"Invalid mobile 919812345678 for key {KEY}"}))
    wa = FakeWhatsApp()
    wa.replies = [SendResult(False, error="WhatsApp: +91 98123 45678 is not on WhatsApp")]
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    dump = json.dumps(db.query("SELECT * FROM notifications")) + json.dumps(jobs(db)) + json.dumps(ev.list())
    assert KEY not in dump and "9812345678" not in dump and "98123 45678" not in dump


def test_full_queue_drops_nothing(settings, clock):
    t = FakeMsg91()
    db, ev, n = make(settings, clock, sms=t)
    for i in range(130):
        visitor(db, ev, clock, track=i, camera=f"cam-{i}")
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
    n.p["v"] = AlertPrefs(method="sms", whatsapp=False, cooldown_seconds=120.0, notify_guests=False)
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
    visitor(db, ev, clock, track=99)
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


# ---------------------------------------------------------------- removed: email and the Meta Cloud API
def test_public_base_must_be_https():
    assert _https_or_none(" https://door.example.net/ ") == "https://door.example.net"
    assert _https_or_none("") is None
    with pytest.raises(ValueError):
        _https_or_none("http://door.example.net")


def test_email_and_meta_cloud_api_are_gone():
    import app.providers as p
    from app.config import Settings

    for name in ("send_email", "smtp_send", "smtp_check", "Mailer", "send_whatsapp", "parse_whatsapp_statuses", "whatsapp_signature_ok"):
        assert not hasattr(p, name), name
    fields = set(Settings.__dataclass_fields__)
    assert not {f for f in fields if f.startswith("smtp_")} and "homeowner_email" not in fields
    assert not {"whatsapp_token", "whatsapp_phone_number_id", "whatsapp_template", "whatsapp_app_secret"} & fields
