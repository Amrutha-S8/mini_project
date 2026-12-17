"""Settings > Notifications through the real app: homeowner details, the WhatsApp link (QR, status, disconnect,
reconnect), the SMS backup (TextBee), Send test, history, delivery status, security, restart persistence, the visitor
request, offline operation and AccessEngine safety. TextBee is FakeTextBee (fake_textbee.py) and WhatsApp is
FakeWhatsApp (fake_whatsapp.py): no real message is sent.
"""

from __future__ import annotations

import json
import re
import struct

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import whatsapp_answer, FakeAnalyzer, frame, photo, remote
from fake_whatsapp import FakeWhatsApp
from fake_textbee import API_KEY as KEY, DEVICE, FakeTextBee

ADMIN = {"Authorization": "Bearer test-admin-token"}
CONNECT = {"textbee_api_key": KEY, "textbee_device_id": DEVICE}
DETAILS = {"name": "Amrutha", "phone": "+91 98123 45678"}


def make(make_settings, clock, tmp_path, sms=None, wa=None, **kw):
    s = make_settings(env_file=tmp_path / "backend.env", public_base_url="https://door.example.net", **kw)
    return create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False,
                      notifier_transport=sms or FakeTextBee(), whatsapp_bridge=wa or FakeWhatsApp())


@pytest.fixture
def sms():
    return FakeTextBee()


@pytest.fixture
def wa():
    return FakeWhatsApp()


@pytest.fixture
def client(make_settings, clock, tmp_path, sms, wa):
    app = make(make_settings, clock, tmp_path, sms, wa)
    with TestClient(app) as c:
        c.env, c.st, c.clock = tmp_path / "backend.env", app.state, clock
        assert c.put("/api/notifications/config", json=CONNECT, headers=ADMIN).status_code == 200
        assert c.patch("/api/profile", json=DETAILS, headers=ADMIN).status_code == 200
        yield c


def status(c):
    return c.get("/api/notifications/config", headers=ADMIN).json()["status"]


# ---------------------------------------------------------------- your details and the two switches
def test_details_are_validated_saved_and_used(client):
    for bad, msg in (({"phone": "98123"}, "country code"), ({"phone": "+91 98\n123"}, "")):
        r = client.patch("/api/profile", json=bad, headers=ADMIN)
        assert r.status_code == 422 and msg in r.text
    p = client.get("/api/profile").json()
    assert p["phone"] == "+919812345678" and p["name"] == "Amrutha"
    st = status(client)
    assert st["sms"] and st["whatsapp_ready"] and st["whatsapp_on"] and st["sms_on"] and st["method"] == "sms" and st["ready"]
    assert "email" not in st and "email_ready" not in st


def test_switches_are_saved_and_survive_a_restart(client, make_settings, clock, tmp_path, sms):
    assert client.patch("/api/settings/alerts", json={"method": "none", "whatsapp": True}, headers=ADMIN).json()["method"] == "none"
    assert client.patch("/api/settings/alerts", json={"method": "pigeon"}, headers=ADMIN).status_code == 422
    assert client.patch("/api/settings/alerts", json={"method": "email"}, headers=ADMIN).json()["method"] == "none"  # old value: SMS off
    app2 = create_app(make_settings(env_file=tmp_path / "backend.env"), analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock,
                      background=False, notifier_transport=sms, whatsapp_bridge=FakeWhatsApp())
    with TestClient(app2) as c2:
        a = c2.get("/api/settings").json()["alerts"]
        assert a["method"] == "none" and a["whatsapp"] is True
        assert c2.get("/api/profile").json()["phone"] == "+919812345678"


# ---------------------------------------------------------------- WhatsApp link (administrator)
def test_whatsapp_qr_link_status_disconnect_and_reconnect(make_settings, clock, tmp_path, sms):
    wa = FakeWhatsApp(state="off")
    app = make(make_settings, clock, tmp_path, sms, wa)
    with TestClient(app) as c:
        v = c.get("/api/notifications/whatsapp", headers=ADMIN).json()
        assert v["state"] == "off" and v["qr"] is None and v["session"] is False
        assert status(c)["whatsapp_state"] == "not_connected"
        v = c.post("/api/notifications/whatsapp/connect", headers=ADMIN).json()
        assert v["state"] == "qr" and v["qr"].startswith("data:image/png;base64,") and v["test_double"] is True
        wa.scan()  # the homeowner scans the QR code with WhatsApp > Linked devices
        v = c.get("/api/notifications/whatsapp", headers=ADMIN).json()
        assert v["state"] == "ready" and v["qr"] is None and v["linked_number"].endswith("22") and "919900011122" not in json.dumps(v)
        assert status(c)["whatsapp_service"] is True
        assert c.post("/api/notifications/whatsapp/reconnect", headers=ADMIN).json()["state"] == "ready" and "restart" in wa.calls
        v = c.post("/api/notifications/whatsapp/disconnect", headers=ADMIN).json()
        assert v["state"] == "off" and v["session"] is False and "logout" in wa.calls
        types = [e["message"] for e in c.get("/api/events?limit=50").json()["items"]]
        assert any("WhatsApp disconnected" in m for m in types)


def test_whatsapp_reconnects_at_start_when_linked_before(make_settings, clock, tmp_path, sms):
    import time

    wa = FakeWhatsApp()  # has a saved session
    app = make(make_settings, clock, tmp_path, sms, wa)
    with TestClient(app):
        for _ in range(100):
            if "start" in wa.calls:
                break
            time.sleep(0.01)
    assert wa.calls[0] == "start" and wa.calls[-1] == "stop"
    wa2 = FakeWhatsApp(state="off")  # never linked: nothing starts until Settings > Connect
    with TestClient(make(make_settings, clock, tmp_path / "n", sms, wa2)):
        pass
    assert "start" not in wa2.calls


def test_unauthorised_devices_cannot_see_the_qr_or_unlink(client):
    other = remote(client)
    for method, path in (("get", "/api/notifications/whatsapp"), ("post", "/api/notifications/whatsapp/connect"),
                         ("post", "/api/notifications/whatsapp/disconnect"), ("post", "/api/notifications/whatsapp/reconnect")):
        assert getattr(other, method)(path).status_code == 401, path
    assert "logout" not in client.st.whatsapp.calls


# ---------------------------------------------------------------- SMS backup set-up (administrator)
def test_sms_setup_saves_to_env_and_never_returns_secrets(client):
    v = client.get("/api/notifications/config", headers=ADMIN).json()
    assert v["textbee"]["api_key_set"] and v["textbee"]["device_id_set"] and v["textbee"]["enabled"] and v["status"]["sms_service"]
    assert v["textbee"]["device_id_tail"] == DEVICE[-4:] and "msg91" not in v and "webhook" not in v and "smtp" not in v
    env = client.env.read_text()
    assert f"TEXTBEE_API_KEY={KEY}" in env and f"TEXTBEE_DEVICE_ID={DEVICE}" in env and "MSG91" not in env and "SMTP" not in env
    everywhere = (json.dumps(v) + client.get("/api/settings").text + json.dumps(client.st.db.query("SELECT * FROM events"))
                  + json.dumps(client.st.db.query("SELECT * FROM audit_log")))
    assert KEY not in everywhere and DEVICE not in everywhere
    assert v["public"] == {"mode": "fixed", "url": "https://door.example.net", "problem": None, "running": True}
    assert v["hold_timeout_s"] == 120


def test_saved_values_survive_a_restart(client, monkeypatch):
    import os

    from app import config

    assert client.put("/api/notifications/config", json={"textbee_enabled": False}, headers=ADMIN).json()["textbee"]["enabled"] is False
    monkeypatch.setattr(os, "environ", dict(os.environ))
    for k in [k for k in os.environ if k.startswith("TEXTBEE_")]:
        os.environ.pop(k)
    os.environ["SHS_DATA_DIR"] = str(client.env.parent)
    config._load_dotenv(client.env)
    s = config.load_settings()
    assert (s.textbee_api_key, s.textbee_device_id, s.textbee_enabled) == (KEY, DEVICE, False)
    assert s.policy.hold_timeout_s == 120  # an approval request waits 2 minutes


def test_setup_validation_and_env_injection(client):
    for bad in ({"textbee_api_key": "short"}, {"textbee_api_key": "has space in the key 123"}, {"textbee_api_key": KEY + "\r\nX=1"},
                {"textbee_device_id": "abc123\nSHS_ADMIN_TOKEN=x"}, {"textbee_enabled": "yes"}, {"msg91_authkey": "385291AbCdEfGh12345678"},
                {"smtp_host": "smtp.gmail.com"}, {"whatsapp_token": "EAAG" + "x" * 40}):
        assert client.put("/api/notifications/config", json=bad, headers=ADMIN).status_code == 422, bad
    env = client.env.read_text()
    assert "SHS_ADMIN_TOKEN=x" not in env and "\nX=1" not in env


def test_unauthorised_devices_cannot_configure_or_send(client):
    other = remote(client)
    assert other.get("/api/notifications/config").status_code == 401
    assert other.put("/api/notifications/config", json={"textbee_device_id": "EVILDEVICE1"}, headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert other.post("/api/notifications/test").status_code == 401
    assert other.post("/api/notifications/textbee/check").status_code == 401
    assert other.patch("/api/profile", json={"phone": "+919800000009"}).status_code == 401
    assert "EVILDEVICE1" not in client.env.read_text()


def test_a_save_that_cannot_be_written_changes_nothing(client, monkeypatch):
    from app import main as main_mod

    monkeypatch.setattr(main_mod, "update_env_file", lambda path, values: (_ for _ in ()).throw(PermissionError("read-only")))
    r = client.put("/api/notifications/config", json={"textbee_device_id": "other123456"}, headers=ADMIN)
    assert r.status_code == 500 and "nothing was changed" in r.json()["detail"]
    assert client.get("/api/notifications/config", headers=ADMIN).json()["textbee"]["device_id_tail"] == DEVICE[-4:]


def test_textbee_check_in_settings(client, sms):
    r = client.post("/api/notifications/textbee/check", headers=ADMIN).json()
    assert r["ok"] and r["status"] == "CONNECTED" and "Connected: samsung SM-A146B" in r["detail"]
    assert r["device_list"] and DEVICE not in str(r["device_list"]) and r["device_list"][0]["id_tail"] == DEVICE[-4:]
    assert [c[0] for c in sms.calls] == ["GET"] and sms.sms == []
    assert client.get("/api/notifications/config", headers=ADMIN).json()["textbee"]["check"]["ok"] is True
    sms.offline = True
    err_r = client.post("/api/notifications/textbee/check", headers=ADMIN).json()
    assert err_r["status"] == "ERROR" and "no internet connection" in err_r["detail"]
    sms.offline = False
    client.put("/api/notifications/config", json={"textbee_api_key": "tbk_wrong_key_0000000000000"}, headers=ADMIN)
    assert client.get("/api/notifications/config", headers=ADMIN).json()["textbee"]["check"] is None  # new key: old result dropped
    bad_r = client.post("/api/notifications/textbee/check", headers=ADMIN).json()
    assert bad_r["status"] == "ERROR" and "rejected the API key" in bad_r["detail"]
    # Disconnect clears the saved TextBee credentials in backend/.env cleanly
    disc = client.put("/api/notifications/config", json={"textbee_api_key": "", "textbee_device_id": "", "textbee_enabled": False}, headers=ADMIN)
    assert disc.status_code == 200
    tb = disc.json()["textbee"]
    assert tb["enabled"] is False and tb["api_key_set"] is False and tb["device_id_set"] is False
    assert client.post("/api/notifications/textbee/check", headers=ADMIN).json()["status"] == "DISCONNECTED"


def test_missing_service_is_reported_plainly(make_settings, clock, tmp_path, sms):
    app = make(make_settings, clock, tmp_path / "x", sms, FakeWhatsApp(state="off"))
    with TestClient(app) as c:
        st = status(c)
        assert st["sms_service"] is False and st["sms_state"] == "not_connected" and st["whatsapp_state"] == "not_connected"
        assert st["ready"] is False
        r = {x["channel"]: x for x in c.post("/api/notifications/test", headers=ADMIN).json()["results"]}
        assert r["sms"]["status"] == "not_configured" and "TextBee API key" in r["sms"]["missing"] and sms.calls == []
        assert r["whatsapp"]["status"] == "not_configured" and "WhatsApp linked (scan the QR code)" in r["whatsapp"]["missing"]


def test_msg91_email_and_meta_routes_are_gone(client):
    assert client.post("/api/notifications/msg91-dlr/abc", content=b"[]").status_code in (404, 405)
    assert client.post("/api/notifications/check-email", headers=ADMIN).status_code in (404, 405)
    assert client.get("/api/notifications/whatsapp-webhook/abc?hub.mode=subscribe").status_code in (404, 405)
    assert client.post("/api/notifications/test?channel=email", headers=ADMIN).status_code == 422


# ---------------------------------------------------------------- Send test
def test_send_test_per_channel(client, sms, wa):
    r = client.post("/api/notifications/test", headers=ADMIN).json()
    assert [x["channel"] for x in r["results"]] == ["whatsapp", "sms"] and {x["status"] for x in r["results"]} == {"submitted"}
    assert "Hi Amrutha" in sms.sms[-1]["text"] and sms.sms[-1]["to"] == "+919812345678" and "Hi Amrutha" in wa.sent[-1]["text"]
    r = client.post("/api/notifications/test?channel=whatsapp", headers=ADMIN).json()
    assert [x["channel"] for x in r["results"]] == ["whatsapp"] and len(sms.sms) == 1
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"]
    assert {x["status"] for x in h} == {"submitted"} and all(x["event_type"] == "test" for x in h)
    assert status(client)["sms_state"] == "ok" and status(client)["whatsapp_state"] == "ok"


def test_refused_test_is_explained_and_not_retried(client, sms):
    sms.replies = [(401, {"message": "Unauthorized"})]
    r = client.post("/api/notifications/test?channel=sms", headers=ADMIN).json()["results"][0]
    assert r["status"] == "failed" and "rejected the API key" in r["errors"][0] and len(sms.calls) == 1
    assert status(client)["sms_state"] == "error"
    assert "API key" in client.get("/api/notifications/history", headers=ADMIN).json()["latest_error"]["detail"]


def test_sms_delivery_status_is_polled(client, sms):
    client.post("/api/notifications/test?channel=sms", headers=ADMIN)
    sms.status[sms.sms[0]["batch"]] = "delivered"
    client.clock.advance(31)
    client.st.notifier.poll_sms()
    assert client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]["status"] == "delivered"


# ---------------------------------------------------------------- real alerts from AccessEngine
def pkt(seq, data):
    return struct.pack(">II", seq, 0) + data


def stream(c, who, n=4):
    with c.websocket_connect("/ws/camera", headers={"origin": "http://127.0.0.1:5173"}) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door", "width": 640, "height": 360, "fps": 5})
        ws.receive_json()
        out = []
        for i in range(n):
            c.clock.advance(0.2)
            ws.send_bytes(pkt(i, frame(who)))
            out.append(ws.receive_json())
    return out


def test_entry_denied_alert_follows_the_real_deny_decision(client, wa):
    m = client.post("/api/members", json={"name": "Ravi"}, headers=ADMIN).json()
    client.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
    client.patch(f"/api/members/{m['id']}", json={"active": False}, headers=ADMIN)
    out = stream(client, "amrutha_close")
    decisions = [f["decision"] for o in out for f in o["faces"] if f["decision"]]
    assert decisions[0]["outcome"] == "DENY" and client.get("/api/door").json()["state"] == "LOCKED"
    client.st.notifier.drain()
    assert any("ENTRY DENIED to Ravi" in m["text"] for m in wa.sent)
    job = client.st.db.one("SELECT * FROM notification_jobs WHERE short = 'Entry denied: Ravi' AND channel = 'whatsapp'")
    ev = client.st.db.one("SELECT decision_id FROM events WHERE id = ?", (job["event_id"],))
    assert ev["decision_id"] == decisions[0]["id"]  # tied to the recorded AccessEngine decision


def unknown_visitor(c):
    out = stream(c, "stranger")
    hold = [f["decision"] for o in out for f in o["faces"] if f.get("decision")]
    assert hold and hold[0]["outcome"] == "HOLD" and hold[0]["member_id"] is None and c.get("/api/door").json()["state"] == "LOCKED"
    c.st.notifier.drain()
    c.clock.advance(1.0)  # the camera saves the photo just after the decision; a WhatsApp alert that looked too early looks again
    c.st.notifier.run_due_retries()
    return hold[0]


def test_unknown_face_sends_one_whatsapp_with_photo_and_no_sms(client, sms, wa):
    """The whole path: camera socket -> AccessEngine HOLD (approval request, door closed) -> one WhatsApp (photo, links);
    WhatsApp is connected, so no SMS. Submitted until the provider reports more. A second look sends nothing more."""
    unknown_visitor(client)
    assert sms.sms == []
    assert len(wa.sent) == 1 and wa.sent[0]["image"] == b"\xff\xd8fake-jpeg-crop\xff\xd9"  # the camera's photo of the face
    assert "APPROVE ACCESS: https://door.example.net/#/approval/" in wa.sent[0]["text"]
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"]
    assert len(h) == 1 and h[0]["status"] == "submitted" and h[0]["event_type"] == "access_decision"
    types = [e["type"] for e in client.get("/api/events?limit=50").json()["items"]]
    assert "unknown_person" in types and "notification_accepted" in types and "notification_sent" not in types  # not "delivered"
    stream(client, "stranger")  # the same visitor again while the request waits
    client.st.notifier.drain()
    assert sms.sms == [] and len(wa.sent) == 1


def test_whatsapp_disconnected_the_visitor_alert_goes_by_sms_with_one_link(client, sms, wa):
    wa.state = "disconnected"  # linked, but the connection dropped
    hold = unknown_visitor(client)
    assert wa.sent == [] and len(sms.sms) == 1 and sms.calls[0][3] == {"x-api-key": KEY}  # the key travels in the header only
    txt = sms.sms[0]["text"]
    assert "Unknown visitor detected at front-door" in txt and f"REQ-{hold['id']}" in txt
    assert "WAITING FOR ADMIN APPROVAL" in txt and "https://door.example.net/#/approval/" in txt
    by = {i["channel"]: i for i in client.get("/api/notifications/history", headers=ADMIN).json()["items"]}
    assert by["sms"]["status"] == "submitted" and by["whatsapp"]["status"] == "skipped"
    assert any(e["type"] == "notification_fallback" for e in client.get("/api/events?limit=50").json()["items"])


def test_both_providers_down_access_engine_and_local_approval_still_work(client, sms, wa):
    """No internet: WhatsApp disconnected, TextBee unreachable. Recognition, AccessEngine, the door and Approve in the app
    work as always; the alert waits in the queue and goes out once when the internet is back."""
    wa.state, sms.offline = "disconnected", True
    hold = unknown_visitor(client)
    assert client.get("/api/door").json()["state"] == "LOCKED"  # nothing is let in because a notification is pending
    assert client.st.notifier.queued() == 2
    r = whatsapp_answer(client, hold['id'], "ALLOW", headers=ADMIN)  # approved on this laptop
    assert r.status_code == 200 and client.get("/api/door").json()["state"] == "UNLOCKED"
    # a registered member is still recognised and let in while both services are down
    m = client.post("/api/members", json={"name": "Asha"}, headers=ADMIN).json()
    client.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
    client.clock.advance(60)
    out = stream(client, "amrutha_close")
    assert any((f.get("decision") or {}).get("outcome") == "ALLOW" and (f.get("decision") or {}).get("member_name") == "Asha"
               for o in out for f in o["faces"])
    # internet back: one message, saying what happened (no approval link for a request that is over)
    sms.offline = False
    client.clock.advance(120)
    client.st.notifier.run_due_retries()
    visitor_sms = [x for x in sms.sms if "unknown visitor" in x["text"].lower()]
    assert len(visitor_sms) == 1 and "/#/approval/" not in visitor_sms[0]["text"] and "Approved by the administrator" in visitor_sms[0]["text"]
    wa.state = "ready"
    client.clock.advance(3600)
    client.st.notifier.run_due_retries()
    assert not [m for m in wa.sent if "unknown visitor" in m["text"].lower()]


def test_door_and_access_engine_work_without_any_provider(make_settings, clock, tmp_path, sms):
    app = make(make_settings, clock, tmp_path / "np", sms, FakeWhatsApp(state="off"))
    with TestClient(app) as c:
        c.clock = clock
        m = c.post("/api/members", json={"name": "Amrutha"}, headers=ADMIN).json()
        c.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
        out = stream(c, "amrutha_close")
        assert any((f.get("decision") or {}).get("outcome") == "ALLOW" for o in out for f in o["faces"])
        assert c.get("/api/door").json()["state"] == "UNLOCKED" and sms.calls == []
        stream(c, "stranger")
        app.state.notifier.drain()
        assert sms.calls == [] and c.get("/api/notifications/history", headers=ADMIN).json()["latest_error"]["status"] == "not_configured"


# ---------------------------------------------------------------- approval links (WhatsApp) -> AccessEngine
def link(wa, act="approve", n=-1):
    """The signed token of the APPROVE (or REJECT) link in the WhatsApp alert."""
    key = "APPROVE ACCESS: " if act == "approve" else "REJECT ACCESS: "
    msgs = [m["text"] for m in wa.sent if any(x.startswith(key) for x in m["text"].splitlines())]
    text = msgs[n]
    url = [x for x in text.splitlines() if x.startswith(key)][0].split(": ", 1)[1]
    return url.split("/#/approval/")[1].split("?")[0]


def decisions_for(c, hold_id):
    return c.st.db.query("SELECT outcome, kind, actor FROM access_decisions WHERE parent_id = ?", (hold_id,))


def test_approval_link_approve_opens_the_door_through_access_engine(client, wa):
    hold = unknown_visitor(client)
    token = link(wa)
    v = client.get(f"/api/approvals/{token}", headers=ADMIN).json()
    assert v["hold_id"] == hold["id"] and v["state"] == "pending" and v["visitor"] == "Unknown" and v["has_photo"] and 0 < v["remaining_s"] <= 120
    assert v["action"] == "approve" and client.get("/api/door").json()["state"] == "LOCKED"  # opening the link decides nothing
    p = client.get(f"/api/approvals/{token}/photo", headers=ADMIN)
    assert p.status_code == 200 and p.headers["content-type"] == "image/jpeg" and p.content.startswith(b"\xff\xd8")
    r = client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["decision"]["outcome"] == "ALLOW" and r.json()["decision"]["parent_id"] == hold["id"]
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    assert [dict(d) for d in decisions_for(client, hold["id"])] == [{"outcome": "ALLOW", "kind": "MANUAL", "actor": "admin (WhatsApp link)"}]
    # used: pressing it again, or the Reject link of the same message afterwards, does nothing
    for act in ("approve", "reject"):
        again = client.post(f"/api/approvals/{link(wa, act)}", json={"action": act}, headers=ADMIN)
        assert again.status_code == 409 and "already used" in again.json()["detail"]
    v = client.get(f"/api/approvals/{token}", headers=ADMIN).json()
    assert v["used"] is True and v["state"] == "resolved" and v["result"]["outcome"] == "ALLOW"
    assert len(decisions_for(client, hold["id"])) == 1


def test_approval_link_reject_keeps_the_door_closed_and_cannot_be_approved_later(client, wa):
    hold = unknown_visitor(client)
    r = client.post(f"/api/approvals/{link(wa, 'reject')}", json={"action": "reject"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["decision"]["outcome"] == "DENY"
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert client.st.db.one("SELECT hold_state FROM access_decisions WHERE id = ?", (hold["id"],))["hold_state"] == "resolved"
    for act in ("reject", "approve"):  # the old links of the message: neither works again
        assert client.post(f"/api/approvals/{link(wa, act)}", json={"action": act}, headers=ADMIN).status_code == 409
    assert client.get("/api/door").json()["state"] == "LOCKED" and len(decisions_for(client, hold["id"])) == 1


def test_each_link_is_bound_to_its_action(client, wa):
    hold = unknown_visitor(client)
    approve, reject = link(wa, "approve"), link(wa, "reject")
    assert approve != reject and approve.split(".")[3] == "a" and reject.split(".")[3] == "r"
    assert client.post(f"/api/approvals/{reject}", json={"action": "approve"}, headers=ADMIN).status_code == 403  # Reject link cannot approve
    assert client.post(f"/api/approvals/{approve}", json={"action": "reject"}, headers=ADMIN).status_code == 403
    hid, exp, nonce, act, sig = reject.split(".")
    flipped = f"{hid}.{exp}.{nonce}.a.{sig}"  # turn the Reject link into an Approve link: the signature no longer fits
    assert client.post(f"/api/approvals/{flipped}", json={"action": "approve"}, headers=ADMIN).status_code == 404
    assert client.get("/api/door").json()["state"] == "LOCKED" and decisions_for(client, hold["id"]) == []
    assert client.post(f"/api/approvals/{reject}", json={"action": "reject"}, headers=ADMIN).status_code == 200  # still usable


def test_expired_forged_modified_and_replaced_links_are_refused(client, wa):
    unknown_visitor(client)
    token = link(wa)
    hid, exp, nonce, act, sig = token.split(".")
    assert client.get(f"/api/approvals/{hid}.{int(exp) + 3600}.{nonce}.{act}.{sig}", headers=ADMIN).status_code == 404  # longer expiry
    assert client.post(f"/api/approvals/{hid}.{exp}.{nonce}.{act}.{'0' * 40}", json={"action": "approve"}, headers=ADMIN).status_code == 404
    assert client.post(f"/api/approvals/{hid}.{exp}.{nonce[:-1]}x.{act}.{sig}", json={"action": "approve"}, headers=ADMIN).status_code == 404
    assert client.post(f"/api/approvals/{hid}.{exp}.{nonce}.{sig}", json={"action": "approve"}, headers=ADMIN).status_code == 404  # old format
    for bad in ("not-a-token", "", "1.2.3.a.4"):
        assert client.post(f"/api/approvals/{bad}", json={"action": "approve"}, headers=ADMIN).status_code in (404, 405)
    client.clock.advance(121)  # the request (and its links) last 2 minutes
    r = client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 410 and "expired" in r.json()["detail"] and client.get("/api/door").json()["state"] == "LOCKED"
    assert client.post(f"/api/approvals/{token}", json={"action": "open"}, headers=ADMIN).status_code == 422


def test_a_link_cannot_answer_another_visitors_request(client, wa):
    first = unknown_visitor(client)
    t1 = link(wa)
    assert client.post(f"/api/approvals/{link(wa, 'reject')}", json={"action": "reject"}, headers=ADMIN).status_code == 200
    client.clock.advance(60)
    stream(client, "stranger")  # a second visitor (new request)
    client.st.notifier.drain()
    client.clock.advance(1.0)
    client.st.notifier.run_due_retries()
    second = client.st.db.one("SELECT id FROM access_decisions WHERE hold_state = 'pending'")
    assert second and second["id"] != first["id"]
    hid, exp, nonce, act, sig = t1.split(".")
    swapped = f"{second['id']}.{exp}.{nonce}.{act}.{sig}"  # the first visitor's link pointed at the second request
    assert client.post(f"/api/approvals/{swapped}", json={"action": "approve"}, headers=ADMIN).status_code == 404
    assert client.post(f"/api/approvals/{t1}", json={"action": "approve"}, headers=ADMIN).status_code == 409  # its own request is over
    assert client.get("/api/door").json()["state"] == "LOCKED" and decisions_for(client, second["id"]) == []


def test_approval_needs_the_admin_token_always(client, wa):
    unknown_visitor(client)
    token = link(wa)
    other = remote(client)
    assert other.get(f"/api/approvals/{token}").status_code == 401
    assert other.get(f"/api/approvals/{token}/photo").status_code == 401
    assert other.post(f"/api/approvals/{token}", json={"action": "approve"}).status_code == 401
    # through the Cloudflare tunnel the request comes from 127.0.0.1, but with Cloudflare's headers: never trusted as this laptop
    tunnel = {"cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "203.0.113.9"}
    assert client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=tunnel).status_code == 401
    assert client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers={**tunnel, "Authorization": "Bearer wrong"}).status_code == 401
    # also on this laptop itself: a decision needs the token (a local program with a link cannot answer)
    assert client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers={"origin": "http://127.0.0.1:5173"}).status_code == 401
    assert client.get("/api/door").json()["state"] == "LOCKED"
    r = other.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 200 and client.get("/api/door").json()["state"] == "UNLOCKED"


def test_simultaneous_approve_and_reject_record_one_decision(client, wa):
    import threading

    hold = unknown_visitor(client)
    approve, reject = link(wa, "approve"), link(wa, "reject")
    codes: list[int] = []
    start = threading.Barrier(6)

    def press(token, act):
        start.wait()
        codes.append(client.post(f"/api/approvals/{token}", json={"action": act}, headers=ADMIN).status_code)

    ts = [threading.Thread(target=press, args=(approve if i % 2 else reject, "approve" if i % 2 else "reject")) for i in range(6)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    assert sorted(codes) == [200, 409, 409, 409, 409, 409], codes
    assert len(decisions_for(client, hold["id"])) == 1


def test_get_never_decides(client, wa):
    hold = unknown_visitor(client)
    for act in ("approve", "reject"):
        for _ in range(3):  # WhatsApp's link preview and repeated opening of the page
            assert client.get(f"/api/approvals/{link(wa, act)}", headers=ADMIN).status_code == 200
            client.get(f"/api/approvals/{link(wa, act)}/photo", headers=ADMIN)
            client.get(f"/#/approval/{link(wa, act)}")
    assert decisions_for(client, hold["id"]) == [] and client.get("/api/door").json()["state"] == "LOCKED"
    assert client.st.db.one("SELECT hold_state FROM access_decisions WHERE id = ?", (hold["id"],))["hold_state"] == "pending"


def test_dashboard_resolve_route_requires_admin_and_valid_action(client, wa):
    hold = unknown_visitor(client)
    path = f"/api/access/holds/{hold['id']}/resolve"
    assert remote(client).post(path, json={"action": "approve"}).status_code == 401
    assert remote(client).post(path, json={"action": "approve"}, headers={"Authorization": "Bearer wrong"}).status_code == 401
    for body in ({"action": "ALLOW"}, {"action": "DENY"}, {}):
        assert client.post(path, json=body, headers=ADMIN).status_code == 422
    assert decisions_for(client, hold["id"]) == [] and client.get("/api/door").json()["state"] == "LOCKED"


def test_manual_unlock_cannot_let_a_waiting_visitor_in(client, wa):
    hold = unknown_visitor(client)
    r = client.post("/api/access/manual-unlock", json={"note": "let the visitor in"}, headers=ADMIN)
    assert r.status_code == 409 and "Access Management" in r.json()["detail"] and client.get("/api/door").json()["state"] == "LOCKED"
    client.post(f"/api/approvals/{link(wa, 'reject')}", json={"action": "reject"}, headers=ADMIN)
    assert client.post("/api/access/manual-unlock", json={"note": "the plumber"}, headers=ADMIN).status_code == 200  # nobody waits now
    assert decisions_for(client, hold["id"])[0]["outcome"] == "DENY"


def test_whatsapp_disconnected_the_visitor_waits_and_the_request_expires_closed(client, sms, wa):
    wa.state, sms.offline = "disconnected", True
    hold = unknown_visitor(client)
    client.clock.advance(60)
    assert client.get("/api/door").json()["state"] == "LOCKED" and client.st.notifier.queued() >= 1
    assert client.st.db.one("SELECT hold_state FROM access_decisions WHERE id = ?", (hold["id"],))["hold_state"] == "pending"
    client.clock.advance(61)
    client.st.engine.expire_holds()  # what housekeeping does every second
    row = client.st.db.one("SELECT outcome, kind FROM access_decisions WHERE parent_id = ?", (hold["id"],))
    assert dict(row) == {"outcome": "DENY", "kind": "TIMEOUT"} and client.get("/api/door").json()["state"] == "LOCKED"


def test_answered_first_makes_the_link_say_so(client, wa):
    hold = unknown_visitor(client)
    token = link(wa)
    assert whatsapp_answer(client, hold['id'], "DENY", headers=ADMIN).status_code == 200
    r = client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 409 and "already" in r.json()["detail"] and client.get("/api/door").json()["state"] == "LOCKED"


def test_approve_refused_by_access_engine_leaves_the_reject_link_usable(client, wa):
    unknown_visitor(client)
    assert client.patch("/api/access/settings", json={"manual_override_enabled": False}, headers=ADMIN).status_code == 200
    r = client.post(f"/api/approvals/{link(wa)}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 409 and "manual override is turned off" in r.json()["detail"]
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert client.post(f"/api/approvals/{link(wa, 'reject')}", json={"action": "reject"}, headers=ADMIN).status_code == 200


# ---------------------------------------------------------------- visitor at the door (no one-time codes)
def start_visitor(c):
    return c.post("/api/visitors", json={"name": "Priya", "phone": "+919800000002", "purpose": "parcel"}, headers=ADMIN).json()


def test_visitor_request_notifies_the_homeowner_once_and_sends_nothing_to_the_visitor(client, sms, wa):
    r = start_visitor(client)
    rid = r["request"]["id"]
    assert r["request"]["state"] == "verified" and r["request"]["expires_at"] and "code" not in r["request"]  # waiting for approval
    client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring"}, headers=ADMIN)
    client.st.notifier.drain()
    shorts = [j["short"] for j in client.st.db.query("SELECT short FROM notification_jobs WHERE channel = 'whatsapp'")]
    assert shorts.count("Visitor needs approval") == 1 and "Guest approved" in shorts and "New visitor at door" not in shorts
    assert all(m["to"] == "+919812345678" for m in wa.sent) and sms.sms == []  # WhatsApp works: no SMS; nothing to the visitor


def test_one_time_code_routes_are_gone(client):
    assert client.post("/api/visitors/1/verify", json={"code": "123456"}, headers=ADMIN).status_code in (404, 405)
    assert client.post("/api/visitors/1/resend", headers=ADMIN).status_code in (404, 405)
    assert client.put("/api/notifications/config", json={"msg91_otp_template_id": "abcdef123"}, headers=ADMIN).status_code == 422


def test_a_visitor_after_a_restart_gets_a_new_request(make_settings, clock, tmp_path, sms):
    """Found in the WhatsApp browser test: track ids started at 1 again after a restart, so a new visitor got the id of
    a visitor whose request had been answered before, and AccessEngine opened no request (no alert at all)."""
    from app.vision import tracker

    app = make(make_settings, clock, tmp_path, sms, FakeWhatsApp())
    with TestClient(app) as c:
        c.clock, c.st = clock, app.state
        c.patch("/api/profile", json=DETAILS, headers=ADMIN)
        hold = unknown_visitor(c)
        assert whatsapp_answer(c, hold['id'], "DENY", headers=ADMIN).status_code == 200
    tracker._track_ids = __import__("itertools").count(1)  # a new backend process starts counting again
    clock.advance(3600)
    app2 = make(make_settings, clock, tmp_path, sms, FakeWhatsApp())
    with TestClient(app2) as c2:
        c2.clock, c2.st = clock, app2.state
        hold2 = unknown_visitor(c2)
        assert hold2["id"] != hold["id"] and hold2["track_id"] > hold["track_id"]
