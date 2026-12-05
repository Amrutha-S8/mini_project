"""Settings > Notifications through the real app: homeowner details, the WhatsApp link (QR, status, disconnect,
reconnect), the SMS backup (MSG91), Send test, history, delivery-report webhook, security, restart persistence, the
visitor request and AccessEngine safety. MSG91 is FakeMsg91 (test_notify.py) and WhatsApp is FakeWhatsApp
(fake_whatsapp.py): no real message is sent.
"""

from __future__ import annotations

import json
import re
import struct

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, frame, photo, remote
from fake_whatsapp import FakeWhatsApp
from test_notify import KEY, FakeMsg91

ADMIN = {"Authorization": "Bearer test-admin-token"}
CONNECT = {"msg91_authkey": KEY, "msg91_template_id": "6650f1a2d6fc05"}
DETAILS = {"name": "Amrutha", "phone": "+91 98123 45678"}


def make(make_settings, clock, tmp_path, sms=None, wa=None, **kw):
    s = make_settings(env_file=tmp_path / "backend.env", public_base_url="https://door.example.net", **kw)
    return create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False,
                      notifier_transport=sms or FakeMsg91(), whatsapp_bridge=wa or FakeWhatsApp())


@pytest.fixture
def sms():
    return FakeMsg91()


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
    assert v["msg91"]["authkey_set"] and v["status"]["sms_service"] and "smtp" not in v and "token_set" not in v["whatsapp"]
    env = client.env.read_text()
    assert f"MSG91_AUTHKEY={KEY}" in env and re.search(r"MSG91_WEBHOOK_TOKEN=\S{20,}", env) and "SMTP" not in env
    everywhere = (json.dumps(v) + client.get("/api/settings").text + json.dumps(client.st.db.query("SELECT * FROM events"))
                  + json.dumps(client.st.db.query("SELECT * FROM audit_log")))
    assert KEY not in everywhere
    assert v["webhook"]["url"].startswith("https://door.example.net/api/notifications/msg91-dlr/")
    assert v["public"] == {"mode": "fixed", "url": "https://door.example.net", "problem": None, "running": True}
    assert v["hold_timeout_s"] == 120


def test_saved_values_survive_a_restart(client, monkeypatch):
    import os

    from app import config

    monkeypatch.setattr(os, "environ", dict(os.environ))
    for k in [k for k in os.environ if k.startswith("MSG91_")]:
        os.environ.pop(k)
    os.environ["SHS_DATA_DIR"] = str(client.env.parent)
    config._load_dotenv(client.env)
    s = config.load_settings()
    assert (s.msg91_authkey, s.msg91_template_id) == (KEY, "6650f1a2d6fc05")
    assert s.policy.hold_timeout_s == 120  # an approval request waits 2 minutes


def test_setup_validation_and_env_injection(client):
    for bad in ({"msg91_authkey": "x"}, {"msg91_template_id": "has space"}, {"msg91_authkey": KEY + "\r\nX=1"},
                {"msg91_template_id": "abc123\nSHS_ADMIN_TOKEN=x"}, {"msg91_webhook_token": "mine"}, {"smtp_host": "smtp.gmail.com"},
                {"whatsapp_token": "EAAG" + "x" * 40}, {"twilio_account_sid": "AC1"}):
        assert client.put("/api/notifications/config", json=bad, headers=ADMIN).status_code == 422, bad
    env = client.env.read_text()
    assert "SHS_ADMIN_TOKEN=x" not in env and "\nX=1" not in env


def test_unauthorised_devices_cannot_configure_or_send(client):
    other = remote(client)
    assert other.get("/api/notifications/config").status_code == 401
    assert other.put("/api/notifications/config", json={"msg91_sender": "EVILXX"}, headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert other.post("/api/notifications/test").status_code == 401
    assert other.patch("/api/profile", json={"phone": "+919800000009"}).status_code == 401
    assert "EVILXX" not in client.env.read_text()


def test_a_save_that_cannot_be_written_changes_nothing(client, monkeypatch):
    from app import main as main_mod

    monkeypatch.setattr(main_mod, "update_env_file", lambda path, values: (_ for _ in ()).throw(PermissionError("read-only")))
    r = client.put("/api/notifications/config", json={"msg91_template_id": "other12345"}, headers=ADMIN)
    assert r.status_code == 500 and "nothing was changed" in r.json()["detail"]
    assert client.get("/api/notifications/config", headers=ADMIN).json()["msg91"]["template_id"] == "6650f1a2d6fc05"


def test_missing_service_is_reported_plainly(make_settings, clock, tmp_path, sms):
    app = make(make_settings, clock, tmp_path / "x", sms, FakeWhatsApp(state="off"))
    with TestClient(app) as c:
        st = status(c)
        assert st["sms_service"] is False and st["sms_state"] == "not_connected" and st["whatsapp_state"] == "not_connected"
        assert st["ready"] is False
        r = {x["channel"]: x for x in c.post("/api/notifications/test", headers=ADMIN).json()["results"]}
        assert r["sms"]["status"] == "not_configured" and "MSG91 auth key" in r["sms"]["missing"] and sms.calls == []
        assert r["whatsapp"]["status"] == "not_configured" and "WhatsApp linked (scan the QR code)" in r["whatsapp"]["missing"]


def test_email_and_meta_routes_are_gone(client):
    assert client.post("/api/notifications/check-email", headers=ADMIN).status_code in (404, 405)
    assert client.get("/api/notifications/whatsapp-webhook/abc?hub.mode=subscribe").status_code in (404, 405)
    assert client.post("/api/notifications/whatsapp-webhook/abc", content=b"{}").status_code in (404, 405)
    assert client.post("/api/notifications/test?channel=email", headers=ADMIN).status_code == 422


# ---------------------------------------------------------------- Send test
def test_send_test_per_channel(client, sms, wa):
    r = client.post("/api/notifications/test", headers=ADMIN).json()
    assert [x["channel"] for x in r["results"]] == ["whatsapp", "sms"] and {x["status"] for x in r["results"]} == {"submitted"}
    assert sms.calls[-1][1]["recipients"][0]["alert"] == "Test message" and "Hi Amrutha" in wa.sent[-1]["text"]
    r = client.post("/api/notifications/test?channel=whatsapp", headers=ADMIN).json()
    assert [x["channel"] for x in r["results"]] == ["whatsapp"] and len(sms.calls) == 1
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"]
    assert {x["status"] for x in h} == {"submitted"} and all(x["event_type"] == "test" for x in h)
    assert status(client)["sms_state"] == "ok" and status(client)["whatsapp_state"] == "ok"


def test_refused_test_is_explained_and_not_retried(client, sms):
    sms.replies = [(200, {"type": "error", "message": "Authentication failure"})]
    r = client.post("/api/notifications/test?channel=sms", headers=ADMIN).json()["results"][0]
    assert r["status"] == "failed" and "rejected the auth key" in r["errors"][0] and len(sms.calls) == 1
    assert status(client)["sms_state"] == "error"
    assert "auth key" in client.get("/api/notifications/history", headers=ADMIN).json()["latest_error"]["detail"]


# ---------------------------------------------------------------- delivery-report webhook
def dlr(c, token, ref, code="1", desc="DELIVERED", form=True):
    data = json.dumps([{"senderId": "SHSALR", "requestId": ref, "report": [{"number": "919812345678", "status": code, "desc": desc}]}])
    if form:
        return c.post(f"/api/notifications/msg91-dlr/{token}", data={"data": data})
    return c.post(f"/api/notifications/msg91-dlr/{token}", content=data, headers={"content-type": "application/json"})


def test_webhook_marks_delivered_and_rejects_wrong_tokens(client):
    client.post("/api/notifications/test?channel=sms", headers=ADMIN)
    ref = client.st.db.one("SELECT sid FROM notification_jobs ORDER BY id DESC LIMIT 1")["sid"]
    token = client.st.settings.msg91_webhook_token
    assert dlr(client, "wrong-token", ref).status_code == 404
    assert client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]["status"] == "submitted"
    assert dlr(client, token, ref, form=False).status_code == 200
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


def test_entry_denied_alert_follows_the_real_deny_decision(client, sms):
    m = client.post("/api/members", json={"name": "Ravi"}, headers=ADMIN).json()
    client.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
    client.patch(f"/api/members/{m['id']}", json={"active": False}, headers=ADMIN)
    out = stream(client, "amrutha_close")
    decisions = [f["decision"] for o in out for f in o["faces"] if f["decision"]]
    assert decisions[0]["outcome"] == "DENY" and client.get("/api/door").json()["state"] == "LOCKED"
    client.st.notifier.drain()
    alerts = [c[1]["recipients"][0]["alert"] for c in sms.calls]
    assert "Entry denied: Ravi" in alerts
    job = client.st.db.one("SELECT * FROM notification_jobs WHERE short = 'Entry denied: Ravi' AND channel = 'sms'")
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


def test_unknown_face_sends_one_whatsapp_with_photo_and_one_sms(client, sms, wa):
    """The whole path: camera socket -> AccessEngine HOLD (approval request, door closed) -> one WhatsApp (photo, links) and
    one SMS -> Submitted; Delivered only when the provider reports it. A second look by the same visitor sends nothing more."""
    unknown_visitor(client)
    assert [(c[1]["recipients"][0]["mobiles"], c[1]["recipients"][0]["alert"]) for c in sms.calls] == [("919812345678", "Unknown visitor detected")]
    assert sms.calls[0][2] == {"authkey": KEY}  # the key travels in the header, never in the body
    assert len(wa.sent) == 1 and wa.sent[0]["image"] == b"\xff\xd8fake-jpeg-crop\xff\xd9"  # the camera's photo of the face
    assert "APPROVE ACCESS: https://door.example.net/#/approval/" in wa.sent[0]["text"]
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"]
    assert len(h) == 2 and {x["status"] for x in h} == {"submitted"} and {x["event_type"] for x in h} == {"access_decision"}
    types = [e["type"] for e in client.get("/api/events?limit=50").json()["items"]]
    assert "unknown_person" in types and "notification_accepted" in types and "notification_sent" not in types  # not "delivered"
    stream(client, "stranger")  # the same visitor again while the request waits
    client.st.notifier.drain()
    assert len(sms.calls) == 1 and len(wa.sent) == 1


def test_unknown_face_refused_by_msg91_does_not_stop_whatsapp(client, sms, wa):
    sms.replies = [(401, {"type": "error", "message": "Authentication failure"})]
    unknown_visitor(client)
    h = client.get("/api/notifications/history", headers=ADMIN).json()
    by = {i["channel"]: i for i in h["items"]}
    assert by["sms"]["status"] == "failed" and "auth key" in by["sms"]["error"]
    assert by["whatsapp"]["status"] == "submitted" and len(h["items"]) == 2 and len(wa.sent) == 1
    assert "auth key" in h["latest_error"]["detail"] and KEY not in str(h)
    failed = [e for e in client.get("/api/events?limit=50").json()["items"] if e["type"] == "notification_failed"]
    assert failed and "auth key" in failed[0]["message"] and "instead" not in failed[0]["message"]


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
def link(wa, n=-1):
    text = wa.sent[n]["text"]
    url = [x for x in text.splitlines() if x.startswith("APPROVE ACCESS: ")][0].split(": ", 1)[1]
    return url.split("/#/approval/")[1].split("?")[0]


def test_approval_link_approve_opens_the_door_through_access_engine(client, wa):
    hold = unknown_visitor(client)
    token = link(wa)
    v = client.get(f"/api/approvals/{token}", headers=ADMIN).json()
    assert v["hold_id"] == hold["id"] and v["state"] == "pending" and v["visitor"] == "Unknown" and v["has_photo"] and 0 < v["remaining_s"] <= 120
    p = client.get(f"/api/approvals/{token}/photo", headers=ADMIN)
    assert p.status_code == 200 and p.headers["content-type"] == "image/jpeg" and p.content.startswith(b"\xff\xd8")
    r = client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["decision"]["outcome"] == "ALLOW" and r.json()["decision"]["parent_id"] == hold["id"]
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    d = client.st.db.one("SELECT * FROM access_decisions WHERE parent_id = ?", (hold["id"],))
    assert d["kind"] == "MANUAL" and d["actor"] == "admin (WhatsApp link)"
    # used: a second press (or the Reject link of the same message) does nothing
    again = client.post(f"/api/approvals/{token}", json={"action": "reject"}, headers=ADMIN)
    assert again.status_code == 409 and "already used" in again.json()["detail"]
    v = client.get(f"/api/approvals/{token}", headers=ADMIN).json()
    assert v["used"] is True and v["state"] == "resolved" and v["result"]["outcome"] == "ALLOW"


def test_approval_link_reject_keeps_the_door_closed(client, wa):
    hold = unknown_visitor(client)
    r = client.post(f"/api/approvals/{link(wa)}", json={"action": "reject"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["decision"]["outcome"] == "DENY"
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert client.st.db.one("SELECT hold_state FROM access_decisions WHERE id = ?", (hold["id"],))["hold_state"] == "resolved"


def test_expired_forged_and_replaced_links_are_refused(client, wa):
    unknown_visitor(client)
    token = link(wa)
    hid, exp, nonce, sig = token.split(".")
    forged = f"{hid}.{int(exp) + 3600}.{nonce}.{sig}"
    assert client.get(f"/api/approvals/{forged}", headers=ADMIN).status_code == 404
    assert client.post(f"/api/approvals/{hid}.{exp}.{nonce}.{'0' * 40}", json={"action": "approve"}, headers=ADMIN).status_code == 404
    assert client.get("/api/approvals/not-a-token", headers=ADMIN).status_code == 404
    client.clock.advance(121)  # the request (and its links) last 2 minutes
    r = client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 410 and "expired" in r.json()["detail"] and client.get("/api/door").json()["state"] == "LOCKED"
    assert client.post(f"/api/approvals/{token}", json={"action": "open"}, headers=ADMIN).status_code == 422


def test_approval_needs_the_admin_token_from_other_devices_and_through_the_tunnel(client, wa):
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
    assert client.get("/api/door").json()["state"] == "LOCKED"
    r = other.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 200 and client.get("/api/door").json()["state"] == "UNLOCKED"


def test_approve_refused_by_access_engine_leaves_the_link_usable_for_reject(client, wa):
    unknown_visitor(client)
    token = link(wa)
    assert client.patch("/api/access/settings", json={"manual_override_enabled": False}, headers=ADMIN).status_code == 200
    r = client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 409 and "manual override is turned off" in r.json()["detail"]
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert client.post(f"/api/approvals/{token}", json={"action": "reject"}, headers=ADMIN).status_code == 200


def test_answered_in_the_app_first_makes_the_link_say_so(client, wa):
    hold = unknown_visitor(client)
    token = link(wa)
    assert client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "DENY"}, headers=ADMIN).status_code == 200
    r = client.post(f"/api/approvals/{token}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 409 and "already" in r.json()["detail"] and client.get("/api/door").json()["state"] == "LOCKED"


# ---------------------------------------------------------------- visitor at the door (no one-time codes)
def start_visitor(c):
    return c.post("/api/visitors", json={"name": "Priya", "phone": "+919800000002", "purpose": "parcel"}, headers=ADMIN).json()


def test_visitor_request_notifies_the_homeowner_once_and_sends_nothing_to_the_visitor(client, sms, wa):
    r = start_visitor(client)
    rid = r["request"]["id"]
    assert r["request"]["state"] == "verified" and r["request"]["expires_at"] and "code" not in r["request"]  # waiting for approval
    client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring"}, headers=ADMIN)
    client.st.notifier.drain()
    to_owner = [c[1]["recipients"][0]["alert"] for c in sms.calls if c[1]["recipients"][0]["mobiles"] == "919812345678"]
    assert to_owner.count("Visitor needs approval") == 1 and "Guest approved" in to_owner and "New visitor at door" not in to_owner
    assert not [c for c in sms.calls if c[1]["recipients"][0]["mobiles"] == "919800000002"]  # no code, nothing to the visitor
    assert all(m["to"] == "+919812345678" for m in wa.sent)


def test_one_time_code_routes_are_gone(client):
    assert client.post("/api/visitors/1/verify", json={"code": "123456"}, headers=ADMIN).status_code in (404, 405)
    assert client.post("/api/visitors/1/resend", headers=ADMIN).status_code in (404, 405)
    v = client.get("/api/notifications/config", headers=ADMIN).json()
    assert "otp_template_id" not in v["msg91"]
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
        assert c.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "DENY"}, headers=ADMIN).status_code == 200
    tracker._track_ids = __import__("itertools").count(1)  # a new backend process starts counting again
    clock.advance(3600)
    app2 = make(make_settings, clock, tmp_path, sms, FakeWhatsApp())
    with TestClient(app2) as c2:
        c2.clock, c2.st = clock, app2.state
        hold2 = unknown_visitor(c2)
        assert hold2["id"] != hold["id"] and hold2["track_id"] > hold["track_id"]
