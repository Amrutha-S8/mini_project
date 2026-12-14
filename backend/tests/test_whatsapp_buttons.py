"""WhatsApp APPROVE / DENY buttons, end to end: the real Baileys bridge process (backend/baileys_bridge/bridge.mjs, its HTTP
API and secret) with the bridge's TEST DOUBLE for the Baileys library (BRIDGE_FAKE=1, fake-baileys.mjs), the real app,
the real signed approvals, AccessEngine and virtual door. Nothing reaches WhatsApp: whether the buttons SHOW on a phone
and whether WhatsApp delivers the taps can only be checked on the homeowner's phone.
"""
from __future__ import annotations

import shutil
import time

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.whatsapp import BUTTONS_REF, ButtonBridge, CombinedWhatsApp
from conftest import FakeAnalyzer
from fake_textbee import FakeTextBee
from fake_whatsapp import FakeWhatsApp
from test_notify import visitor

pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed for the WhatsApp buttons bridge")

ADMIN_PHONE = "+91 98123 45678"
ADMIN = "919812345678"
STRANGER = "917000000001"
PHOTO = b"\xff\xd8" + b"visitor-camera-frame" * 60 + b"\xff\xd9"


def wait(fn, timeout=10.0):
    end = time.time() + timeout
    while time.time() < end:
        v = fn()
        if v:
            return v
        time.sleep(0.05)
    raise AssertionError("timed out")


@pytest.fixture
def env(make_settings, clock, tmp_path):
    s = make_settings(env_file=tmp_path / "backend.env", public_base_url="https://door.example.net", whatsapp_buttons=True)
    bb = ButtonBridge(s.data_dir, fake=True)
    wa = FakeWhatsApp()
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False,
                     notifier_transport=FakeTextBee(), whatsapp_bridge=wa, button_bridge=bb)
    with TestClient(app) as c:
        st = app.state
        st.db.put_settings({"profile.name": "Amrutha", "profile.phone": ADMIN_PHONE})
        bb.start()
        wait(lambda: bb.ready())
        yield c, st, bb, wa, clock
    bb.stop()


def relayed(bb):
    code, out = bb._post("/__fake", {"relayed": True})
    assert code == 200
    return out["relayed"]


def tap(bb, button_id, sender=ADMIN, quoted=None, plain=None):
    code, out = bb._post("/__fake", {"tap": {"button_id": button_id, "from": sender, "quoted": quoted, "plainText": plain}})
    assert code == 200, out


def alert(c, st, clock):
    """An unknown visitor waits for approval; the camera photo is saved; the notifier sends the WhatsApp alert."""
    e = visitor(st.db, st.events, clock, settings=st.settings, photo=PHOTO)
    # the notifier's worker may take the alert before the photo is saved; it then waits for the photo (as designed) and the
    # retry pass sends it: wait for that send, like the running app does
    def sent():
        clock.advance(0.5)  # the photo wait is timed by the app clock (frozen in tests): let it move as real time would
        st.notifier.drain()
        st.notifier.run_due_retries()
        return st.db.one("SELECT 1 AS x FROM notification_jobs WHERE channel = 'whatsapp' AND sid IS NOT NULL")
    wait(sent, 10.0)
    return e["decision_id"] if e.get("decision_id") else e["data"]["id"]


def uncertain_member_hold(st, clock):
    member = st.db.create_member("amrutha s", "family", None)
    with st.db.tx() as c:
        hold = c.execute(
            "INSERT INTO access_decisions (created_at, outcome, kind, reason, member_id, member_name, camera_id, track_id, "
            "hold_state, actor) VALUES (?,?,?,?,?,?,?,?,?,?)",
            (clock(), "HOLD", "AUTO", "recognition uncertain", member["id"], member["name"], "front-door", 1, "pending", "access-engine"),
        ).lastrowid
    st.events.emit(
        "access_decision", "warning", "HOLD: recognition uncertain", camera_id="front-door", member_id=member["id"],
        decision_id=hold,
        data={"id": hold, "outcome": "HOLD", "kind": "AUTO", "member_id": member["id"], "member_name": member["name"],
              "guest_id": None, "guest_name": None, "track_id": 1, "camera_id": "front-door"},
    )
    return hold


def buttons_of(msg):
    import json
    return [json.loads(b["buttonParamsJson"]) for b in msg["message"]["interactiveMessage"]["nativeFlowMessage"]["buttons"]]


def process(st, bb, n=1):
    wait(lambda: bb._get(f"/replies?after={bb._after}", quiet=True)["replies"])
    return st.process_button_replies()


def door(st):
    return st.door_state() if hasattr(st, "door_state") else st.engine.door.snapshot()["state"]


def test_one_message_with_the_photo_text_and_two_buttons_signed_for_this_request(env):
    c, st, bb, wa, clock = env
    hold = alert(c, st, clock)
    msgs = [m for m in relayed(bb) if "interactiveMessage" in m["message"]]
    assert len(msgs) == 1 and wa.sent == []  # one message, sent with buttons, not by whatsapp-web.js
    m = msgs[0]
    im = m["message"]["interactiveMessage"]
    assert "messageParamsJson" not in im["nativeFlowMessage"]
    assert m["jid"] == f"{ADMIN}@s.whatsapp.net" and m["nodes"] == ["biz", "bot"]
    assert im["header"]["hasMediaAttachment"] is True and im["header"]["imageMessage"]["fileLength"] == len(PHOTO)  # the real snapshot
    body = im["body"]["text"]
    for line in ("HOME ACCESS REQUEST", "Unknown person detected at your entrance.", f"Request ID: #{hold}",
                 "Visitor date and time:", "WAITING FOR ADMIN APPROVAL"):
        assert line in body, line
    assert "http" not in body and "C:\\" not in body and "/snapshots/" not in body
    b = buttons_of(m)
    assert [x["display_text"] for x in b] == ["🟢 APPROVE", "🔴 DENY"]
    assert b[0]["id"].startswith(f"{hold}.") and b[0]["id"].split(".")[3] == "a" and b[1]["id"].split(".")[3] == "r"
    assert c.get("/api/door").json()["state"] == "LOCKED"  # the waiting request (HOLD) never opens the door
    job = st.db.one("SELECT * FROM notification_jobs WHERE channel = 'whatsapp' ORDER BY id DESC LIMIT 1")
    assert job["sid"].startswith(BUTTONS_REF)


def test_uncertain_member_hold_uses_native_buttons_and_deny_keeps_door_locked(env):
    c, st, bb, wa, clock = env
    hold = uncertain_member_hold(st, clock)
    st.notifier.drain()
    [m] = [m for m in relayed(bb) if "interactiveMessage" in m["message"]]
    assert wa.sent == []
    im = m["message"]["interactiveMessage"]
    body = im["body"]["text"]
    assert "HOME ACCESS REQUEST" in body
    assert "face was not recognised clearly for amrutha s" in body
    assert f"Request ID: #{hold}" in body
    assert "WAITING FOR ADMIN APPROVAL" in body and "http" not in body
    buttons = buttons_of(m)
    assert [x["display_text"] for x in buttons] == ["🟢 APPROVE", "🔴 DENY"]
    assert all(x["id"].startswith(f"{hold}.") for x in buttons)
    job = st.db.one("SELECT sid FROM notification_jobs WHERE channel = 'whatsapp' ORDER BY id DESC LIMIT 1")
    assert job["sid"].startswith(BUTTONS_REF)
    assert c.get("/api/door").json()["state"] == "LOCKED"

    tap(bb, buttons[1]["id"])
    [result] = process(st, bb)
    assert result["accepted"] and result["action"] == "reject"
    assert st.db.one("SELECT outcome FROM access_decisions WHERE parent_id = ?", (hold,))["outcome"] == "DENY"
    assert c.get("/api/door").json()["state"] == "LOCKED"


def test_approve_tap_from_the_admin_opens_the_door_through_accessengine_and_confirms(env):
    c, st, bb, wa, clock = env
    hold = alert(c, st, clock)
    approve = buttons_of([m for m in relayed(bb) if "interactiveMessage" in m["message"]][0])[0]["id"]
    tap(bb, approve)
    [r] = process(st, bb)
    assert r["accepted"] and r["action"] == "approve" and r["door"] == "UNLOCKED"
    d = st.db.one("SELECT * FROM access_decisions WHERE parent_id = ?", (hold,))
    assert d["outcome"] == "ALLOW" and d["kind"] == "MANUAL" and d["actor"] == "admin (WhatsApp button)"
    snap = c.get("/api/door").json()
    assert snap["state"] == "UNLOCKED" and snap["last_decision_id"] == d["id"]
    assert snap["unlocked_until"] - snap["since"] == pytest.approx(snap["relock_seconds"])  # the normal relock
    texts = [m["message"].get("text") for m in relayed(bb) if "text" in m["message"]]
    assert any("APPROVED" in t and "locks automatically" in t for t in texts)
    assert st.db.one("SELECT COUNT(*) n FROM audit_log WHERE action = 'WhatsApp APPROVE/DENY button' AND outcome = 'ok'")["n"] == 1


def test_deny_tap_keeps_the_door_locked_and_confirms(env):
    c, st, bb, wa, clock = env
    hold = alert(c, st, clock)
    deny = buttons_of([m for m in relayed(bb) if "interactiveMessage" in m["message"]][0])[1]["id"]
    tap(bb, deny)
    [r] = process(st, bb)
    assert r["accepted"] and r["action"] == "reject"
    assert st.db.one("SELECT outcome FROM access_decisions WHERE parent_id = ?", (hold,))["outcome"] == "DENY"
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert any("DENIED" in (m["message"].get("text") or "") for m in relayed(bb))


def test_duplicate_and_the_other_button_after_an_answer_are_refused(env):
    c, st, bb, wa, clock = env
    hold = alert(c, st, clock)
    approve, deny = (x["id"] for x in buttons_of([m for m in relayed(bb) if "interactiveMessage" in m["message"]][0]))
    tap(bb, deny)
    assert process(st, bb)[0]["accepted"]
    tap(bb, deny)
    tap(bb, approve)
    time.sleep(0.2)
    rs = st.process_button_replies()
    assert [r["accepted"] for r in rs] == [False, False] and all("already" in r["reason"] for r in rs)
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert st.db.one("SELECT COUNT(*) n FROM access_decisions WHERE parent_id = ?", (hold,))["n"] == 1


def test_expired_request_cannot_be_approved(env):
    c, st, bb, wa, clock = env
    alert(c, st, clock)
    approve = buttons_of([m for m in relayed(bb) if "interactiveMessage" in m["message"]][0])[0]["id"]
    clock.advance(st.settings.policy.hold_timeout_s + 1)
    tap(bb, approve)
    [r] = process(st, bb)
    assert not r["accepted"] and "expired" in r["reason"]
    assert c.get("/api/door").json()["state"] == "LOCKED"


def test_unauthorized_unknown_forged_and_plain_text_replies_never_decide(env):
    c, st, bb, wa, clock = env
    hold = alert(c, st, clock)
    approve = buttons_of([m for m in relayed(bb) if "interactiveMessage" in m["message"]][0])[0]["id"]
    before = len(relayed(bb))
    tap(bb, approve, sender=STRANGER)
    [r] = process(st, bb)
    assert not r["accepted"] and "not the administrator" in r["reason"]
    assert len(relayed(bb)) == before  # nothing is sent to a stranger
    forged = approve[:-4] + ("0000" if not approve.endswith("0000") else "1111")
    tap(bb, forged)
    [r] = process(st, bb)
    assert not r["accepted"] and "not valid" in r["reason"]
    tap(bb, f"{hold}.9999999999.x.a.deadbeef")
    assert not process(st, bb)[0]["accepted"]
    tap(bb, None, plain="APPROVE")  # typed text is not a button: ignored by the bridge
    time.sleep(0.2)
    assert st.process_button_replies() == []
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert st.db.one("SELECT COUNT(*) n FROM access_decisions WHERE parent_id = ?", (hold,))["n"] == 0
    refused = st.db.query("SELECT data_json FROM events WHERE type = 'security_alert' AND data_json LIKE '%whatsapp_button_refused%'")
    assert len(refused) == 3
    assert ADMIN not in str(refused) and STRANGER not in str(refused)  # numbers masked
    # the request still works for the real administrator
    tap(bb, approve)
    assert process(st, bb)[0]["accepted"]


def test_without_the_buttons_device_does_not_send_a_plain_text_fallback(env):
    c, st, bb, wa, clock = env
    bb.stop()
    visitor(st.db, st.events, clock, settings=st.settings, photo=PHOTO)
    st.notifier.drain()
    assert wa.sent == []
    job = st.db.one("SELECT state, last_error FROM notification_jobs WHERE channel = 'whatsapp' ORDER BY id DESC LIMIT 1")
    assert job["state"] == "pending" and "did not answer" in job["last_error"]
    assert c.get("/api/door").json()["state"] == "LOCKED"


def test_uncertain_member_hold_does_not_fall_back_to_whatsapp_text(env):
    c, st, bb, wa, clock = env
    bb.stop()
    uncertain_member_hold(st, clock)
    st.notifier.drain()
    assert wa.sent == []
    job = st.db.one("SELECT state, last_error FROM notification_jobs WHERE channel = 'whatsapp' ORDER BY id DESC LIMIT 1")
    assert job["state"] == "pending" and "did not answer" in job["last_error"]
    assert c.get("/api/door").json()["state"] == "LOCKED"


def test_incomplete_native_button_intent_never_falls_back_to_text(env):
    c, st, bb, wa, clock = env
    for buttons in ({}, {"approve": "only-one-action"}):
        result = st.notifier.wa.send(ADMIN_PHONE, "must not be sent as text", buttons=buttons)
        assert not result.ok
    assert wa.sent == []
    assert relayed(bb) == []


def test_native_button_test_replies_are_recorded_without_access_decision(env):
    c, st, bb, wa, clock = env
    response = c.post("/api/notifications/whatsapp/native-test")
    assert response.status_code == 200
    result = response.json()
    assert result["status"] == "submitted" and result["reference"].startswith(BUTTONS_REF)
    assert result["buttons_requested"] and result["door"] == "LOCKED"
    [message] = [m for m in relayed(bb) if "interactiveMessage" in m["message"]]
    interactive = message["message"]["interactiveMessage"]
    assert "messageParamsJson" not in interactive["nativeFlowMessage"]
    assert "not a visitor request" in interactive["body"]["text"]
    buttons = buttons_of(message)
    assert [b["display_text"] for b in buttons] == ["🟢 APPROVE", "🔴 DENY"]
    assert all(b["id"].startswith("shs-test.") for b in buttons)

    tap(bb, buttons[0]["id"])
    [approve] = process(st, bb)
    tap(bb, buttons[1]["id"])
    [deny] = process(st, bb)
    assert approve == {"accepted": False, "test": True, "action": "approve"}
    assert deny == {"accepted": False, "test": True, "action": "deny"}
    assert st.db.one("SELECT COUNT(*) AS n FROM access_decisions")["n"] == 0
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert st.db.one("SELECT COUNT(*) AS n FROM events WHERE data_json LIKE '%whatsapp_button_test_reply%'")["n"] == 2
    assert wa.sent == []


def test_the_buttons_session_is_separate_from_the_whatsapp_web_session(env):
    c, st, bb, wa, clock = env
    assert bb.session_dir.name == "baileys-session" and bb.session_dir != st.settings.data_dir / "whatsapp-session"
    assert isinstance(st.notifier.wa, CombinedWhatsApp)


# ------------------------------------------------------------ request states, failures, crash recovery, bridge restart
def _ids(bb):
    return [x["id"] for x in buttons_of([m for m in relayed(bb) if "interactiveMessage" in m["message"]][-1])]


def test_states_pending_approved_denied_expired(env):
    c, st, bb, wa, clock = env
    a = alert(c, st, clock)
    assert st.request_state(a) == "PENDING"
    tap(bb, _ids(bb)[0])
    assert process(st, bb)[0]["state"] == "APPROVED" and st.request_state(a) == "APPROVED"
    clock.advance(30)
    d = alert(c, st, clock)
    tap(bb, _ids(bb)[1])
    assert process(st, bb)[0]["state"] == "DENIED"
    clock.advance(30)
    e = alert(c, st, clock)
    clock.advance(st.settings.policy.hold_timeout_s + 1)
    assert st.request_state(e) == "EXPIRED" and st.request_state(d) == "DENIED"


def test_accessengine_error_is_failed_never_retried_and_the_door_stays_locked(env):
    c, st, bb, wa, clock = env
    hold = alert(c, st, clock)
    approve, deny = _ids(bb)
    real = st.engine.resolve_hold
    st.engine.resolve_hold = lambda *a, **k: (_ for _ in ()).throw(RuntimeError("database is locked"))
    try:
        tap(bb, approve)
        [r] = process(st, bb)
    finally:
        st.engine.resolve_hold = real
    assert not r["accepted"] and r["state"] == "PROCESSING"  # claimed, nothing decided
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert st.db.one("SELECT COUNT(*) n FROM access_decisions WHERE parent_id = ?", (hold,))["n"] == 0
    assert any("could not be completed" in (m["message"].get("text") or "") for m in relayed(bb))  # the admin is told
    assert st.db.one("SELECT 1 AS x FROM events WHERE data_json LIKE '%whatsapp_button_failed%'")
    tap(bb, approve)  # no unsafe retry: the one-time answer is used
    tap(bb, deny)
    rs = process(st, bb)
    assert all(not x["accepted"] and "already" in x["reason"] for x in rs)
    clock.advance(st.settings.policy.hold_timeout_s + 1)
    assert st.request_state(hold) == "FAILED" and c.get("/api/door").json()["state"] == "LOCKED"


def test_a_crash_between_claim_and_decision_is_reported_once_and_ends_failed(env):
    c, st, bb, wa, clock = env
    hold = alert(c, st, clock)
    assert st.approvals.claim(hold, "approve", "admin (WhatsApp button) ••••5678")  # the backend stopped right here
    assert st.request_state(hold) == "PROCESSING"
    assert st.report_stuck_claims() == [hold] and st.report_stuck_claims() == []  # at the next start: reported once
    tap(bb, _ids(bb)[0])
    assert not process(st, bb)[0]["accepted"]  # cannot be answered again
    clock.advance(st.settings.policy.hold_timeout_s + 1)
    st.engine.expire_holds()
    assert st.request_state(hold) == "FAILED" and c.get("/api/door").json()["state"] == "LOCKED"


def test_taps_after_a_bridge_restart_are_still_received(env):
    c, st, bb, wa, clock = env
    alert(c, st, clock)
    deny = _ids(bb)[1]
    tap(bb, _ids(bb)[0], sender=STRANGER)
    assert not process(st, bb)[0]["accepted"]  # the cursor moved past seq 1
    bb.stop()
    bb.start()
    wait(lambda: bb.ready())
    tap(bb, deny)  # the new process numbers this tap 1 again
    rs = wait(lambda: st.process_button_replies())
    assert rs[0]["accepted"] and rs[0]["state"] == "DENIED"


def test_the_buttons_bridge_answers_only_with_its_secret_on_localhost(env):
    import urllib.error
    import urllib.request
    c, st, bb, wa, clock = env
    for headers in ({}, {"x-bridge-secret": "x" * 43}):
        req = urllib.request.Request(f"http://127.0.0.1:{bb.port}/replies", headers=headers)
        with pytest.raises(urllib.error.HTTPError) as e:
            urllib.request.urlopen(req, timeout=5)
        assert e.value.code == 403
    src = (bb.bridge_dir / "bridge.mjs").read_text()
    assert 'server.listen(PORT, "127.0.0.1"' in src


def test_buttons_are_off_by_default():
    from app.config import Settings
    assert Settings().whatsapp_buttons is False


def test_malformed_or_boolean_message_ids_are_rejected(tmp_path):
    from app.whatsapp import _valid_message_id

    for bad in (True, False, None, "", "   ", "true", "FALSE", "null", "undefined", 123):
        assert _valid_message_id(bad) is None
    assert _valid_message_id("3EB09B428DAE5E42F3E006") == "3EB09B428DAE5E42F3E006"

    bb = ButtonBridge(tmp_path, fake=True)
    for bad in (True, "true", "", "null", None):
        bb._post = lambda *a, _b=bad, **k: (200, {"id": _b, "buttons": True})
        res = bb.send(ADMIN_PHONE, "test", buttons={"approve": "a", "deny": "d"})
        assert not res.ok and "invalid message id" in (res.error or "")


def test_button_outcome_and_event_lookup_in_notify_config(env):
    c, st, bb, wa, clock = env
    assert st.notifier._event(999999) is None
    hold = alert(c, st, clock)
    assert st.notifier.history()[0]["status"] == "submitted"
    approve, _ = _ids(bb)
    tap(bb, approve)
    [r] = process(st, bb)
    assert r["accepted"] and r["action"] == "approve"
    cfg = c.get("/api/notifications/config").json()
    assert cfg["last_button_event"]["kind"] == "whatsapp_button_accepted"
    assert cfg["last_button_event"]["action"] == "approve"
    assert cfg["last_button_event"]["hold_id"] == hold

