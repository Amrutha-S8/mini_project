"""Notifier: WhatsApp first (own account, linked device), TextBee SMS as the backup. Queue, offline retries, restart,
duplicates, fallback, delivery status, the visitor photo and the approval links, expired requests, event coverage.

FakeTextBee (tests/fake_textbee.py) answers like the TextBee API; FakeWhatsApp (tests/fake_whatsapp.py) stands in for
the WhatsApp bridge. No real message is sent by these tests.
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
from app.notify import PHOTO_WAIT_S, RETRY_DELAYS_S, RETRY_MAX_AGE_S, Notifier, retry_delay
from app.prefs import AlertPrefs
from app.providers import TEXTBEE_BASE_URL, SendResult, check_devices
from fake_textbee import API_KEY, DEVICE, FakeTextBee
from fake_whatsapp import FakeWhatsApp

KEY = API_KEY
CREDS = dict(textbee_api_key=API_KEY, textbee_device_id=DEVICE)
WHO = {"name": "Amrutha", "phone": "+919812345678"}
PUBLIC = "https://quiet-river-1234.trycloudflare.com"
PHOTO = b"\xff\xd8visitor-photo\xff\xd9"


def make(settings, clock, sms=None, wa=None, who=WHO, method="sms", whatsapp=False, db=None, public=PUBLIC, **prefs):
    """A notifier. By default only the SMS backup is on (the SMS tests); whatsapp=True turns WhatsApp on as well."""
    db = db or Database(":memory:")
    ev = EventLog(db, clock=clock)
    p = {"v": AlertPrefs(method=method, whatsapp=whatsapp, cooldown_seconds=120.0, **prefs)}
    s = replace(settings, **CREDS)
    n = Notifier(s, db, ev, transport=sms if sms is not None else FakeTextBee(), clock=clock, prefs=lambda: p["v"], recipient=lambda: dict(who),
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


def expire(db, hold_id, outcome="DENY", kind="TIMEOUT"):
    """What AccessEngine records when the request ends (expired, or answered)."""
    with db.tx() as c:
        c.execute("UPDATE access_decisions SET hold_state = ? WHERE id = ?", ("expired" if kind == "TIMEOUT" else "resolved", hold_id))
        c.execute("INSERT INTO access_decisions (created_at, outcome, kind, reason, parent_id, actor) VALUES (0, ?, ?, 'x', ?, 'x')", (outcome, kind, hold_id))


def jobs(db):
    return db.query("SELECT * FROM notification_jobs ORDER BY id")


def by_channel(db):
    return {j["channel"]: j for j in jobs(db)}


# ---------------------------------------------------------------- 2. TextBee request format (valid configuration)
def test_textbee_request_uses_the_documented_endpoint_and_the_key_in_a_header(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    visitor(db, ev, clock)
    n.drain()
    method, url, body, headers = t.calls[0]
    assert method == "POST" and url == f"{TEXTBEE_BASE_URL}/gateway/send-sms" == "https://api.textbee.dev/api/v1/gateway/send-sms"
    assert headers == {"x-api-key": KEY} and KEY not in json.dumps(body)
    assert body["recipients"] == ["+919812345678"] and body["deviceId"] == DEVICE
    assert "Unknown visitor detected at front-door" in body["message"] and "waits for administrator approval" in body["message"]
    j = jobs(db)[0]
    assert j["state"] == "awaiting" and j["sid"] == t.sms[0]["batch"] and j["channel"] == "sms" and j["provider"] == "textbee"
    assert n.history()[0]["status"] == "submitted"  # accepted by TextBee is not delivered


def test_textbee_without_a_device_id_lets_textbee_choose_the_phone(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    n.s = replace(n.s, textbee_device_id=None)
    n.send_test("sms")
    assert "deviceId" not in t.calls[0][2]


# ---------------------------------------------------------------- 3. missing TextBee API key
def test_missing_api_key_sends_nothing_and_says_what_is_missing(settings, clock):
    t = FakeTextBee()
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
    assert "TextBee API key" in n.missing()["sms"] and "WhatsApp linked (scan the QR code)" in n.missing()["whatsapp"]
    off = Notifier(replace(settings, **CREDS, textbee_enabled=False), db, ev, transport=t, prefs=lambda: AlertPrefs(method="sms"),
                   recipient=lambda: dict(WHO))
    assert off.sms_on() is False and off.targets() == ["whatsapp"] and "TextBee turned on (TEXTBEE_ENABLED=1)" in off.missing()["sms"]


# ---------------------------------------------------------------- 4. invalid TextBee API key / 5. device unavailable / errors
@pytest.mark.parametrize("reply, text, retried", [
    ((401, {"message": "Unauthorized", "statusCode": 401}), "TextBee rejected the API key", False),
    ((400, {"message": "Device not found or not enabled"}), "TextBee device not available", False),
    ((400, {"message": "Please verify your email first"}), "verify the email address", False),
    ((400, {"message": ["recipients must contain valid phone numbers"]}), "refused the phone number", False),
    ((429, {"message": "Too Many Requests"}), "rate limit", True),
    ((503, {"message": "Service Unavailable"}), "busy or unavailable", True),
])
def test_textbee_errors_are_explained_and_only_temporary_ones_retried(settings, clock, reply, text, retried):
    t = FakeTextBee(reply)
    db, ev, n = make(settings, clock, sms=t)
    visitor(db, ev, clock)
    n.drain()
    j = jobs(db)[0]
    assert text in j["last_error"] and (j["state"] == "pending") is retried and KEY not in j["last_error"]


def test_wrong_key_in_the_check_and_in_a_real_send(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    bad = replace(n.s, textbee_api_key="tbk_wrong_key_000000000000")
    assert "rejected the API key" in check_devices(t, bad)["detail"]
    n.s = bad
    r = n.send_test("sms")["results"][0]
    assert r["status"] == "failed" and "rejected the API key" in r["errors"][0]


def test_device_check_reports_the_phone(settings, clock):
    t = FakeTextBee()
    s = replace(settings, **CREDS)
    r = check_devices(t, s)
    assert r["ok"] and r["device"] == "samsung SM-A146B" and r["enabled"] is True and "Connected" in r["detail"] and DEVICE not in json.dumps(r)
    t.devices[0]["enabled"] = False
    assert check_devices(t, s)["ok"] is False and "disabled" in check_devices(t, s)["detail"]
    assert "not one of your registered phones" in check_devices(t, replace(s, textbee_device_id="aaaaaaaaaaaa"))["detail"]
    t.devices = []
    assert "no Android phone is registered" in check_devices(t, s)["detail"]
    t.offline = True
    assert "no internet connection" in check_devices(t, s)["detail"]
    assert check_devices(t, replace(s, textbee_api_key=None))["detail"] == "TextBee API key missing"


def test_textbee_delivery_status_is_followed_and_never_assumed(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    e = visitor(db, ev, clock)
    n.drain()
    batch = t.sms[0]["batch"]
    assert n.poll_sms() == 0 and n.history()[0]["status"] == "submitted"
    clock.advance(31)
    t.status[batch] = "dispatched"
    n.poll_sms()
    assert n.history()[0]["status"] == "submitted" and "passed to your Android phone" in n.history()[0]["label"]
    clock.advance(31)
    t.status[batch] = "sent"
    n.poll_sms()
    assert n.history()[0]["status"] == "sent" and "Sent by your Android phone" in n.history()[0]["label"]
    clock.advance(5)
    t.status[batch] = "delivered"
    assert n.poll_sms() == 0  # asked at most every 30 s per message
    clock.advance(31)
    n.poll_sms()
    assert n.history()[0]["status"] == "delivered" and n.history()[0]["label"] == "Delivered (reported by TextBee)"
    assert any(x["type"] == "notification_sent" and x["data"]["for_event"] == e["id"] for x in ev.list())
    # a failed SMS
    visitor(db, ev, clock, track=2, camera="back-door")
    n.drain()
    t.status[t.sms[1]["batch"]] = "failed"
    clock.advance(31)
    n.poll_sms()
    assert n.history()[0]["status"] == "failed" and "RESULT_ERROR_GENERIC_FAILURE" in n.history()[0]["error"]
    # older SMS rows from the earlier provider are never asked about
    with db.tx() as c:
        c.execute("INSERT INTO notification_jobs (created_at, updated_at, body, state, channel, sid) VALUES (?,?,?,?,?,?)",
                  (clock(), clock(), "old", "awaiting", "sms", "3666416b0000000000000001"))
    calls = len(t.calls)
    clock.advance(31)
    n.poll_sms()
    assert not [c for c in t.calls[calls:] if "3666416b" in c[1]]


# ---------------------------------------------------------------- 1. WhatsApp sending (photo, text, links)
def test_unknown_visitor_whatsapp_has_the_photo_the_text_and_two_signed_links(settings, clock):
    wa, t = FakeWhatsApp(), FakeTextBee()
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    e = visitor(db, ev, clock, settings=settings)
    n.drain()
    assert len(wa.sent) == 1 and t.sms == []  # WhatsApp works: no SMS (the SMS is only the backup)
    m = wa.sent[0]
    assert m["to"] == "+919812345678" and m["image"] == PHOTO
    text = m["text"]
    for line in ("SMART HOME SECURITY ALERT", "An unknown visitor has been detected.", "Please review the attached photograph.",
                 "Visitor: Unknown", f"Request ID: #{e['decision_id']}", "Date: ", "Time: ", "Status: Waiting for administrator approval."):
        assert line in text
    approve = [x for x in text.splitlines() if x.startswith("APPROVE ACCESS: ")][0].split(": ", 1)[1]
    reject = [x for x in text.splitlines() if x.startswith("REJECT ACCESS: ")][0].split(": ", 1)[1]
    assert approve.startswith(PUBLIC + "/#/approval/") and reject.startswith(PUBLIC + "/#/approval/") and approve != reject
    token = approve.split("/#/approval/")[1]
    assert n.approvals.check(token)["action"] == "approve" and n.approvals.check(reject.split("/#/approval/")[1])["action"] == "reject"
    assert n.approvals.check(token)["hold_id"] == e["decision_id"]
    assert "2 minute" in text
    assert [j["channel"] for j in jobs(db)] == ["whatsapp"] and jobs(db)[0]["state"] == "awaiting"
    assert token not in json.dumps(jobs(db)) and token not in json.dumps(ev.list())  # the link is never stored or logged


def test_without_a_public_address_the_whatsapp_alert_says_to_answer_in_the_app(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none", public=None)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    text = wa.sent[0]["text"]
    assert "APPROVE ACCESS" not in text and "cannot be answered" in text and wa.sent[0]["image"] == PHOTO


def test_whatsapp_waits_briefly_for_the_photo(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    visitor(db, ev, clock, photo=None)
    n.drain()
    assert wa.sent == [] and jobs(db)[0]["state"] == "pending" and jobs(db)[0]["attempt"] == 0
    clock.advance(1)
    settings.snapshots_dir.mkdir(parents=True, exist_ok=True)
    (settings.snapshots_dir / "late.jpg").write_bytes(PHOTO)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1}, snapshot="late.jpg")
    n.run_due_retries()
    assert wa.sent[0]["image"] == PHOTO
    db2, ev2, n2 = make(settings, clock, wa=(wa2 := FakeWhatsApp()), whatsapp=True, method="none")
    visitor(db2, ev2, clock, camera="side-gate", photo=None)
    n2.drain()
    clock.advance(PHOTO_WAIT_S + 1)
    n2.run_due_retries()
    assert len(wa2.sent) == 1 and wa2.sent[0]["image"] is None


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
    assert n.history()[0]["status"] == "delivered" and n.history()[0]["label"] == "Delivered (reported by WhatsApp)"
    wa.ack[mid] = "read"
    n.poll_whatsapp()
    assert n.history()[0]["label"] == "Delivered and read (reported by WhatsApp)"
    wa.ack[mid] = "failed"
    n.poll_whatsapp()
    assert n.history()[0]["status"] == "delivered"  # a late report cannot undo a confirmed state


# ---------------------------------------------------------------- 6. WhatsApp disconnected -> TextBee fallback
def test_whatsapp_disconnected_sends_the_sms_backup_once(settings, clock):
    wa, t = FakeWhatsApp(state="disconnected"), FakeTextBee()
    wa.has_session = True  # linked, but not connected right now
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    assert len(t.sms) == 1 and wa.sent == []
    j = by_channel(db)
    assert j["sms"]["state"] == "awaiting" and j["whatsapp"]["state"] == "failed" and j["whatsapp"]["last_error"] == "skipped: already sent by SMS"
    assert n.history()[1]["label"] == "Not sent: already sent by SMS"
    wa.state = "ready"  # WhatsApp comes back: the alert is not sent a second time
    clock.advance(600)
    n.run_due_retries()
    assert wa.sent == [] and len(t.sms) == 1


def test_whatsapp_refusal_and_whatsapp_reported_failure_fall_back_to_sms(settings, clock):
    wa, t = FakeWhatsApp(), FakeTextBee()
    wa.replies = [SendResult(False, error="WhatsApp: +91 98… is not a WhatsApp number")]
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    assert len(t.sms) == 1 and by_channel(db)["whatsapp"]["state"] == "failed"
    assert any(x["type"] == "notification_fallback" for x in ev.list())
    # WhatsApp accepted, then reported that it could not send it
    visitor(db, ev, clock, track=2, camera="back-door", settings=settings)
    n.drain()
    assert len(t.sms) == 1 and len(wa.sent) == 1
    wa.ack[wa.sent[0]["id"]] = "failed"
    n.poll_whatsapp()
    n.drain()
    assert len(t.sms) == 2
    n.poll_whatsapp()
    n.drain()
    assert len(t.sms) == 2  # once only


def test_whatsapp_not_linked_goes_straight_to_sms(settings, clock):
    wa, t = FakeWhatsApp(state="off"), FakeTextBee()
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    assert len(t.sms) == 1 and by_channel(db)["whatsapp"]["last_error"] in ("not configured", "skipped: already sent by SMS")


def test_each_channel_can_be_switched_off(settings, clock):
    wa, t = FakeWhatsApp(state="disconnected"), FakeTextBee()
    wa.has_session = True
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True, method="none")  # SMS backup off: never an SMS
    visitor(db, ev, clock, settings=settings)
    n.drain()
    assert t.sms == [] and [j["channel"] for j in jobs(db)] == ["whatsapp"] and jobs(db)[0]["state"] == "pending"
    db, ev, n = make(settings, clock, sms=(t2 := FakeTextBee()), wa=FakeWhatsApp(), whatsapp=False)  # WhatsApp off: SMS is the channel
    visitor(db, ev, clock, settings=settings)
    n.drain()
    assert len(t2.sms) == 1
    _, _, n = make(settings, clock, whatsapp=True, method="sms")
    assert n.targets() == ["whatsapp", "sms"]
    assert AlertPrefs(method="email").validated().method == "none" and AlertPrefs(method="both").validated().method == "sms"
    assert AlertPrefs().whatsapp is True and AlertPrefs().method == "sms"


def test_sms_not_sent_when_textbee_is_not_configured(settings, clock):
    wa, t = FakeWhatsApp(state="disconnected"), FakeTextBee()
    wa.has_session = True
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    n.s = replace(n.s, textbee_api_key=None)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    assert t.calls == []


# ---------------------------------------------------------------- 7. both providers unavailable / 8.-9. offline and back
def test_offline_both_queued_then_one_message_when_the_internet_is_back(settings, clock):
    wa, t = FakeWhatsApp(state="disconnected"), FakeTextBee()
    wa.has_session = True
    t.offline = True
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    j = by_channel(db)
    assert j["whatsapp"]["state"] == "pending" and j["sms"]["state"] == "pending" and n.queued() == 2
    assert "no internet connection" in j["sms"]["last_error"] and n.history()[0]["status"] == "retrying"
    for _ in range(4):  # still offline: retried with backoff, nothing lost
        clock.advance(retry_delay(9))
        n.run_due_retries()
    assert n.queued() == 2 and t.sms == [] and wa.sent == []
    t.offline = False  # the internet is back (WhatsApp still reconnecting): the SMS goes, WhatsApp is not sent as well
    clock.advance(retry_delay(9))
    n.run_due_retries()
    assert len(t.sms) == 1 and n.queued() == 0
    wa.state = "ready"
    clock.advance(3600)
    n.run_due_retries()
    assert wa.sent == []


def test_internet_back_whatsapp_first_wins(settings, clock):
    wa, t = FakeWhatsApp(state="disconnected"), FakeTextBee()
    wa.has_session = True
    t.offline = True
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    wa.state = "ready"
    clock.advance(RETRY_DELAYS_S[0])
    n.run_due_retries()
    assert len(wa.sent) == 1 and by_channel(db)["sms"]["last_error"] == "skipped: already sent by WhatsApp"
    t.offline = False
    clock.advance(3600)
    n.run_due_retries()
    assert t.sms == []


def test_retry_backoff_and_give_up_after_a_day(settings, clock):
    assert [retry_delay(a) for a in range(8)] == [5, 10, 30, 60, 120, 300, 600, 900]
    t = FakeTextBee()
    t.offline = True
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("security_alert", "critical", "4 failed attempts in 2 min", data={"kind": "repeated_denied", "fingerprint": "f1"})
    n.drain()
    end = clock() + RETRY_MAX_AGE_S + 1000
    while clock() < end:
        clock.advance(900)
        n.run_due_retries()
    j = jobs(db)[0]
    assert j["state"] == "failed" and j["attempt"] > 90
    assert "gave up after 24 hours" in db.query("SELECT detail FROM notifications ORDER BY id DESC LIMIT 1")[0]["detail"]


def test_timeouts_are_not_resent(settings, clock):
    t = FakeTextBee(urllib.error.URLError(socket.timeout("timed out")))
    db, ev, n = make(settings, clock, sms=t)
    visitor(db, ev, clock)
    n.drain()
    clock.advance(600)
    n.run_due_retries()
    assert len([c for c in t.calls if c[0] == "POST"]) == 1 and jobs(db)[0]["state"] == "failed"


def test_a_whatsapp_send_without_an_answer_is_not_repeated(settings, clock):
    wa = FakeWhatsApp()
    wa.replies = [SendResult(False, error="the WhatsApp bridge did not answer", retry_safe=False)]
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    visitor(db, ev, clock, settings=settings)
    n.drain()
    clock.advance(600)
    n.run_due_retries()
    assert wa.sent == [] and jobs(db)[0]["state"] == "failed"


# ---------------------------------------------------------------- 10. queue persistence after restart
def test_queued_alert_survives_a_restart_and_a_cut_off_send_is_not_repeated(settings, clock, tmp_path):
    path = tmp_path / "r.db"
    t, wa = FakeTextBee(), FakeWhatsApp()
    t.offline = True
    db, ev, n = make(settings, clock, sms=t, db=Database(path))
    visitor(db, ev, clock, track=1)  # no internet: queued
    n.drain()
    visitor(db, ev, clock, track=2, camera="back-door")
    with db.tx() as c:  # the second one was being sent when the backend stopped
        c.execute("UPDATE notification_jobs SET state = 'sending' WHERE id = 2")
    db.close()
    db2 = Database(path)
    t.offline = False
    n2 = Notifier(replace(settings, **CREDS), db2, EventLog(db2, clock=clock), transport=t, clock=clock, recipient=lambda: dict(WHO),
                  prefs=lambda: AlertPrefs(whatsapp=False), whatsapp=wa)
    assert n2.restore() == {"pending": 1, "interrupted": 1}
    clock.advance(RETRY_DELAYS_S[0])
    n2.run_due_retries()
    assert len(t.sms) == 1 and [j["state"] for j in jobs(db2)] == ["awaiting", "interrupted"]


# ---------------------------------------------------------------- 11. duplicates
def test_one_alert_per_approval_request(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    e = visitor(db, ev, clock)
    ev.emit("access_decision", "critical", "HOLD", camera_id="front-door", decision_id=e["decision_id"], data=e["data"])  # the same request again
    n.drain()
    assert len(t.sms) == 1
    visitor(db, ev, clock, track=2)
    n.drain()
    assert len(t.sms) == 2
    assert n._new_job(jobs(db)[0]["event_id"], jobs(db)[0]["body"], "x", "sms") is None  # same alert, same channel: refused


def test_repeat_limit_for_other_alerts(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    for _ in range(2):
        ev.emit("security_alert", "warning", "Camera front-door looks covered", camera_id="front-door",
                data={"source": "security-monitor", "kind": "tamper_covered"})
    n.drain()
    assert len(t.sms) == 1
    clock.advance(121)
    ev.emit("security_alert", "warning", "Camera front-door looks covered", camera_id="front-door",
            data={"source": "security-monitor", "kind": "tamper_covered"})
    n.drain()
    assert len(t.sms) == 2


def test_many_alerts_two_workers_no_duplicates(settings, clock, tmp_path):
    import threading

    t, wa = FakeTextBee(), FakeWhatsApp()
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
    assert len(wa.sent) == 20 and t.sms == []


def test_full_queue_drops_nothing(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    for i in range(130):
        visitor(db, ev, clock, track=i, camera=f"cam-{i}")
    n.drain()
    for _ in range(10):
        n.run_due_retries()
    assert len(t.sms) == 130


# ---------------------------------------------------------------- 12. expired approval requests: never an actionable link
def test_an_alert_sent_after_the_request_expired_has_no_link(settings, clock):
    wa, t = FakeWhatsApp(state="disconnected"), FakeTextBee()
    wa.has_session = True
    t.offline = True
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    e = visitor(db, ev, clock, settings=settings)
    n.drain()
    clock.advance(300)  # offline for 5 minutes: the 2-minute request expired meanwhile
    expire(db, e["decision_id"])
    wa.state = "ready"
    n.run_due_retries()
    text = wa.sent[0]["text"]
    assert "Status: Expired. Nobody answered in time; the door stayed closed." in text and "carries no approval link" in text
    assert "APPROVE" not in text and "/#/approval/" not in text and wa.sent[0]["image"] == PHOTO
    # a link made for the earlier (offline) SMS try expired with the request: none of them works now
    assert all(r["expires_at"] <= clock() for r in db.query("SELECT expires_at FROM approval_links"))
    # the SMS of an expired request: information only
    db, ev, n = make(settings, clock, sms=(t2 := FakeTextBee()))
    t2.offline = True
    e = visitor(db, ev, clock)
    n.drain()
    clock.advance(300)
    t2.offline = False
    n.run_due_retries()
    assert "/#/approval/" not in t2.sms[0]["text"] and "Nobody answered in time" in t2.sms[0]["text"] and "No action is needed" in t2.sms[0]["text"]


def test_a_request_answered_before_the_alert_went_says_so(settings, clock):
    wa = FakeWhatsApp(state="disconnected")
    wa.has_session = True
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    e = visitor(db, ev, clock, settings=settings)
    n.drain()
    expire(db, e["decision_id"], outcome="DENY", kind="MANUAL")  # rejected in the app on this laptop, without internet
    wa.state = "ready"
    clock.advance(60)
    n.run_due_retries()
    assert "Rejected by the administrator" in wa.sent[0]["text"] and "/#/approval/" not in wa.sent[0]["text"]


def test_sms_fallback_carries_one_link_while_the_request_waits(settings, clock):
    wa, t = FakeWhatsApp(state="off"), FakeTextBee()
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    e = visitor(db, ev, clock)
    n.drain()
    text = t.sms[0]["text"]
    assert f"APPROVE: {PUBLIC}/#/approval/" in text and f"REJECT: {PUBLIC}/#/approval/" in text and "needs your admin token" in text
    token = text.split("APPROVE: ")[1].split("/#/approval/")[1].split(" ")[0]
    assert n.approvals.check(token)["hold_id"] == e["decision_id"]


# ---------------------------------------------------------------- secrets and events
def test_provider_errors_never_store_the_key_or_the_number(settings, clock):
    t = FakeTextBee((400, {"message": f"Invalid recipient +919812345678 for key {KEY} device {DEVICE}"}))
    wa = FakeWhatsApp()
    wa.replies = [SendResult(False, error="WhatsApp: +91 98123 45678 is not on WhatsApp")]
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    visitor(db, ev, clock, settings=settings)
    n.drain()
    dump = json.dumps(db.query("SELECT * FROM notifications")) + json.dumps(jobs(db)) + json.dumps(ev.list())
    assert KEY not in dump and DEVICE not in dump and "9812345678" not in dump and "98123 45678" not in dump


def test_send_test_per_channel(settings, clock):
    wa, t = FakeWhatsApp(), FakeTextBee()
    db, ev, n = make(settings, clock, sms=t, wa=wa, whatsapp=True)
    r = n.send_test()
    assert [x["channel"] for x in r["results"]] == ["whatsapp", "sms"] and all(x["status"] == "submitted" for x in r["results"])
    assert "test message" in wa.sent[0]["text"] and "test message" in t.sms[0]["text"]
    with pytest.raises(ValueError):
        n.send_test("email")


def test_entry_denied_comes_from_real_deny_decisions(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 7})  # camera guess only
    n.drain()
    assert t.sms == []
    ev.emit("access_decision", "warning", "DENY: Ravi is outside their allowed schedule",
            data={"outcome": "DENY", "kind": "AUTO", "member_id": 2, "member_name": "Ravi", "reason": "Ravi is outside their allowed schedule"})
    ev.emit("access_decision", "info", "ALLOW", data={"outcome": "ALLOW", "kind": "AUTO", "member_id": 2, "member_name": "Ravi"})
    n.drain()
    assert len(t.sms) == 1 and "ENTRY DENIED to Ravi" in t.sms[0]["text"]  # ALLOW: off by default


def test_a_guest_entering_follows_visitors_and_guests_members_stay_off(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    guest = {"outcome": "ALLOW", "kind": "AUTO", "member_id": None, "guest_id": 4, "guest_name": "Priya", "evidence": "face"}
    ev.emit("access_decision", "info", "ALLOW", decision_id=8, data=guest)
    ev.emit("access_decision", "info", "ALLOW", decision_id=9, data={"outcome": "ALLOW", "kind": "AUTO", "member_id": 2, "member_name": "Ravi"})
    n.drain()
    assert len(t.sms) == 1 and "access GRANTED to Priya (guest)" in t.sms[0]["text"]
    n.p["v"] = AlertPrefs(method="sms", whatsapp=False, cooldown_seconds=120.0, notify_guests=False)
    clock.t += 1000
    ev.emit("access_decision", "info", "ALLOW", decision_id=10, data=guest)
    n.drain()
    assert len(t.sms) == 1


def test_categories_and_the_main_switch(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("security_alert", "critical", "4 failed attempts in 2 min", data={"kind": "repeated_denied", "fingerprint": "f1"})
    ev.emit("security_alert", "warning", "Camera front-door looks covered", camera_id="front-door",
            data={"source": "security-monitor", "kind": "tamper_covered"})
    ev.emit("system", "warning", "Face recognition unavailable: model file missing")
    ev.emit("system", "info", "Database backup downloaded")
    n.drain()
    assert [j["short"] for j in jobs(db)] == ["Repeated failed attempts", "Camera disconnected/tampered", "System warning"] and len(t.sms) == 3
    n.p["v"] = replace(n.p["v"], notify_repeated_failures=False)
    ev.emit("security_alert", "critical", "5 failed attempts", data={"kind": "repeated_denied", "fingerprint": "f2"})
    n.p["v"] = replace(n.p["v"], alerts_enabled=False)
    visitor(db, ev, clock, track=99)
    n.drain()
    assert len(t.sms) == 3


def test_hold_and_manual_override_still_notify(settings, clock):
    t = FakeTextBee()
    db, ev, n = make(settings, clock, sms=t)
    ev.emit("access_decision", "warning", "HOLD", decision_id=5, data={"outcome": "HOLD", "kind": "AUTO", "member_name": "Ravi"})
    ev.emit("access_decision", "info", "ALLOW", decision_id=6, data={"outcome": "ALLOW", "kind": "MANUAL", "parent_id": None})
    n.drain()
    assert [j["short"] for j in jobs(db)] == ["On hold: Ravi", "Manual override unlock"]


# ---------------------------------------------------------------- removed: MSG91, email and the Meta Cloud API
def test_public_base_must_be_https():
    assert _https_or_none(" https://door.example.net/ ") == "https://door.example.net"
    assert _https_or_none("") is None
    with pytest.raises(ValueError):
        _https_or_none("http://door.example.net")


def test_msg91_email_and_meta_cloud_api_are_gone():
    import app.providers as p
    from app.config import Settings

    for name in ("send_email", "smtp_send", "Mailer", "send_whatsapp", "parse_whatsapp_statuses", "msg91_transport", "parse_dlr",
                 "MSG91_FLOW_URL", "dlt_value", "explain_msg91"):
        assert not hasattr(p, name), name
    fields = set(Settings.__dataclass_fields__)
    assert not {f for f in fields if f.startswith(("smtp_", "msg91_"))} and "homeowner_email" not in fields
    assert {"textbee_enabled", "textbee_api_key", "textbee_device_id"} <= fields


def test_uncertain_member_hold_in_one_number_mode_sends_photo_and_approval_links(settings, clock):
    wa = FakeWhatsApp()
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    member = db.create_member("Amrutha S", "family", None)
    with db.tx() as c:
        hold = c.execute(
            "INSERT INTO access_decisions (created_at, outcome, kind, reason, member_id, member_name, camera_id, track_id, "
            "hold_state, actor) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (clock(), "HOLD", "AUTO", "recognition uncertain", member["id"], member["name"], "front-door", 7, "pending", "access-engine"),
        ).lastrowid
    settings.snapshots_dir.mkdir(parents=True, exist_ok=True)
    snap_name = f"unknown-{hold}.jpg"
    (settings.snapshots_dir / snap_name).write_bytes(PHOTO)
    ev.emit("recognition_uncertain", "warning", "Recognition uncertain", camera_id="front-door",
            data={"track_id": 7}, snapshot=snap_name)
    ev.emit("access_decision", "warning", "HOLD: recognition uncertain", camera_id="front-door", decision_id=hold,
            data={"id": hold, "outcome": "HOLD", "kind": "AUTO", "member_id": 1, "member_name": "Amrutha S",
                  "guest_id": None, "track_id": 7, "camera_id": "front-door"})
    n.drain()
    assert len(wa.sent) == 1
    msg = wa.sent[0]
    assert msg["image"] == PHOTO
    for snippet in ("HOME ACCESS REQUEST", "Amrutha S", f"Request ID: #{hold}", "WAITING FOR ADMIN APPROVAL", "APPROVE ACCESS:", "REJECT ACCESS:"):
        assert snippet in msg["text"]


def test_expired_pending_hold_job_reports_expired_in_history(settings, clock):
    wa = FakeWhatsApp(state="disconnected")
    wa.has_session = True
    db, ev, n = make(settings, clock, wa=wa, whatsapp=True, method="none")
    e = visitor(db, ev, clock, settings=settings)
    n.drain()
    expire(db, e["decision_id"])
    item = n.history()[0]
    assert item["status"] == "expired" and "Expired" in item["label"]

