"""Settings > Notifications through the real app: homeowner details, method, Connect Service (MSG91 / SMTP), Send Test
Message, history, delivery-report webhook, security, restart persistence, the visitor code SMS and AccessEngine safety.
MSG91 and SMTP are the FakeMsg91 / FakeMailer test doubles from test_notify.py: no real message is sent.
"""

from __future__ import annotations

import json
import re
import struct

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, frame, photo, remote
from test_notify import KEY, FakeMailer, FakeMsg91

ADMIN = {"Authorization": "Bearer test-admin-token"}
CONNECT = {"msg91_authkey": KEY, "msg91_template_id": "6650f1a2d6fc05", "smtp_host": "smtp.example.com", "smtp_port": 587,
           "smtp_user": "alerts@example.com", "smtp_password": "app-pass-123", "smtp_from": "alerts@example.com"}
KEY_FROM_CONNECT = KEY
DETAILS = {"name": "Amrutha", "phone": "+91 98123 45678", "email": "amrutha@example.com"}


def make(make_settings, clock, tmp_path, sms=None, mail=None, **kw):
    s = make_settings(env_file=tmp_path / "backend.env", public_base_url="https://door.example.net", **kw)
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False,
                     notifier_transport=sms or FakeMsg91(), mailer=mail or FakeMailer())
    return app


@pytest.fixture
def sms():
    return FakeMsg91()


@pytest.fixture
def mail():
    return FakeMailer()


@pytest.fixture
def client(make_settings, clock, tmp_path, sms, mail):
    app = make(make_settings, clock, tmp_path, sms, mail)
    with TestClient(app) as c:
        c.env, c.st, c.clock = tmp_path / "backend.env", app.state, clock
        assert c.put("/api/notifications/config", json=CONNECT, headers=ADMIN).status_code == 200
        assert c.patch("/api/profile", json=DETAILS, headers=ADMIN).status_code == 200
        yield c


def status(c):
    return c.get("/api/notifications/config", headers=ADMIN).json()["status"]


# ---------------------------------------------------------------- your details and method
def test_details_are_validated_saved_and_used(client):
    for bad, msg in (({"phone": "98123"}, "country code"), ({"email": "nope"}, "valid email"), ({"phone": "+91 98\n123"}, "")):
        r = client.patch("/api/profile", json=bad, headers=ADMIN)
        assert r.status_code == 422 and msg in r.text
    p = client.get("/api/profile").json()
    assert p["phone"] == "+919812345678" and p["email"] == "amrutha@example.com" and p["name"] == "Amrutha"
    st = status(client)
    assert st["sms"] and st["email_ready"] and st["method"] == "sms" and st["ready"]


def test_method_is_saved_and_survives_a_restart(client, make_settings, clock, tmp_path, sms, mail):
    assert client.patch("/api/settings/alerts", json={"method": "both"}, headers=ADMIN).json()["method"] == "both"
    assert client.patch("/api/settings/alerts", json={"method": "pigeon"}, headers=ADMIN).status_code == 422
    app2 = create_app(make_settings(env_file=tmp_path / "backend.env"), analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock,
                      background=False, notifier_transport=sms, mailer=mail)
    with TestClient(app2) as c2:
        assert c2.get("/api/settings").json()["alerts"]["method"] == "both"
        assert c2.get("/api/profile").json()["phone"] == "+919812345678"


# ---------------------------------------------------------------- Connect Service (administrator)
def test_connect_service_saves_to_env_and_never_returns_secrets(client):
    v = client.get("/api/notifications/config", headers=ADMIN).json()
    assert v["msg91"]["authkey_set"] and v["smtp"]["password_set"] and v["status"]["sms_service"] and v["status"]["email_service"]
    env = client.env.read_text()
    assert f"MSG91_AUTHKEY={KEY}" in env and "SMTP_PASSWORD=app-pass-123" in env and re.search(r"MSG91_WEBHOOK_TOKEN=\S{20,}", env)
    everywhere = (json.dumps(v) + client.get("/api/settings").text + json.dumps(client.st.db.query("SELECT * FROM events"))
                  + json.dumps(client.st.db.query("SELECT * FROM audit_log")))
    assert KEY not in everywhere and "app-pass-123" not in everywhere
    assert v["webhook"]["url"].startswith("https://door.example.net/api/notifications/msg91-dlr/")


def test_saved_values_survive_a_restart(client, monkeypatch):
    import os

    from app import config

    monkeypatch.setattr(os, "environ", dict(os.environ))
    for k in [k for k in os.environ if k.startswith(("MSG91_", "SMTP_"))]:
        os.environ.pop(k)
    os.environ["SHS_DATA_DIR"] = str(client.env.parent)
    config._load_dotenv(client.env)
    s = config.load_settings()
    assert (s.msg91_authkey, s.msg91_template_id, s.smtp_host, s.smtp_port, s.smtp_password, s.smtp_from) == (
        KEY, "6650f1a2d6fc05", "smtp.example.com", 587, "app-pass-123", "alerts@example.com")


def test_connect_validation_and_env_injection(client):
    for bad in ({"msg91_authkey": "x"}, {"msg91_template_id": "has space"}, {"smtp_from": "nope"}, {"smtp_port": 70000},
                {"smtp_host": "smtp.x.com\nSHS_ADMIN_TOKEN=x"}, {"msg91_authkey": KEY + "\r\nX=1"}, {"smtp_password": "abc #def"},
                {"msg91_webhook_token": "mine"}, {"twilio_account_sid": "AC1"}):
        assert client.put("/api/notifications/config", json=bad, headers=ADMIN).status_code == 422, bad
    env = client.env.read_text()
    assert "SHS_ADMIN_TOKEN=x" not in env and "\nX=1" not in env


def test_unauthorised_devices_cannot_configure_or_send(client):
    other = remote(client)
    assert other.get("/api/notifications/config").status_code == 401
    assert other.put("/api/notifications/config", json={"smtp_host": "evil.example.com"}, headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert other.post("/api/notifications/test").status_code == 401
    assert other.patch("/api/profile", json={"phone": "+919800000009"}).status_code == 401
    assert "evil.example.com" not in client.env.read_text()


def test_a_save_that_cannot_be_written_changes_nothing(client, monkeypatch):
    from app import main as main_mod

    monkeypatch.setattr(main_mod, "update_env_file", lambda path, values: (_ for _ in ()).throw(PermissionError("read-only")))
    r = client.put("/api/notifications/config", json={"smtp_host": "other.example.com"}, headers=ADMIN)
    assert r.status_code == 500 and "nothing was changed" in r.json()["detail"]
    assert client.get("/api/notifications/config", headers=ADMIN).json()["smtp"]["host"] == "smtp.example.com"


def test_missing_service_is_reported_plainly(make_settings, clock, tmp_path, sms):
    app = make(make_settings, clock, tmp_path / "x", sms)
    with TestClient(app) as c:
        st = status(c)
        assert st["sms_service"] is False and st["sms_state"] == "not_connected" and st["ready"] is False
        r = c.post("/api/notifications/test", headers=ADMIN).json()["results"][0]
        assert r["status"] == "not_configured" and "MSG91 auth key" in r["missing"] and sms.calls == []


def test_email_connection_check(client):
    import smtplib

    client.st.smtp_check = lambda s: None
    assert client.post("/api/notifications/check-email", headers=ADMIN).json()["ok"] is True
    client.st.smtp_check = lambda s: (_ for _ in ()).throw(smtplib.SMTPAuthenticationError(535, b"x"))
    assert "user name or password" in client.post("/api/notifications/check-email", headers=ADMIN).json()["detail"]


# ---------------------------------------------------------------- Send Test Message
def test_send_test_message_per_method(client, sms, mail):
    r = client.post("/api/notifications/test", headers=ADMIN).json()
    assert [x["channel"] for x in r["results"]] == ["sms"] and r["results"][0]["status"] == "submitted"
    assert sms.calls[-1][1]["recipients"][0]["alert"] == "Test message" and mail.sent == []
    client.patch("/api/settings/alerts", json={"method": "both"}, headers=ADMIN)
    r = client.post("/api/notifications/test", headers=ADMIN).json()
    assert [x["channel"] for x in r["results"]] == ["sms", "email"] and "Hi Amrutha" in mail.sent[-1].get_content()
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"]
    assert {x["status"] for x in h} == {"submitted"} and all(x["event_type"] == "test" for x in h)
    assert status(client)["sms_state"] == "ok"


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
    client.post("/api/notifications/test", headers=ADMIN)
    ref = client.st.db.one("SELECT sid FROM notification_jobs ORDER BY id DESC LIMIT 1")["sid"]
    token = client.st.settings.msg91_webhook_token
    assert dlr(client, "wrong-token", ref).status_code == 404
    assert client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]["status"] == "submitted"
    assert dlr(client, token, ref, form=False).status_code == 200
    assert client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]["status"] == "delivered"


# ---------------------------------------------------------------- real entry-denied alerts from AccessEngine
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
    job = client.st.db.one("SELECT * FROM notification_jobs WHERE short = 'Entry denied: Ravi'")
    ev = client.st.db.one("SELECT decision_id FROM events WHERE id = ?", (job["event_id"],))
    assert ev["decision_id"] == decisions[0]["id"]  # tied to the recorded AccessEngine decision


def test_unknown_face_at_the_camera_sends_one_sms_and_reports_it_honestly(client, sms):
    """The whole path: camera socket -> AccessEngine DENY -> one SMS job -> MSG91 -> Submitted, then Delivered only by
    the delivery report. A second look by the same visitor sends nothing more."""
    out = stream(client, "stranger")
    deny = [f["decision"] for o in out for f in o["faces"] if f.get("decision")]
    assert deny and deny[0]["outcome"] == "DENY" and deny[0]["member_id"] is None
    client.st.notifier.drain()
    assert [(c[1]["recipients"][0]["mobiles"], c[1]["recipients"][0]["alert"]) for c in sms.calls] == [("919812345678", "Unknown face denied")]
    assert sms.calls[0][2] == {"authkey": KEY_FROM_CONNECT}  # the key travels in the header, never in the body
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"]
    assert len(h) == 1 and h[0]["status"] == "submitted" and h[0]["event_type"] == "access_decision"
    types = [e["type"] for e in client.get("/api/events?limit=50").json()["items"]]
    assert "unknown_person" in types and "notification_accepted" in types and "notification_sent" not in types  # not "delivered"
    stream(client, "stranger")  # the same visitor again (a new track) within the repeat limit
    client.st.notifier.drain()
    assert len(sms.calls) == 1


def test_unknown_face_refused_by_msg91_is_failed_with_the_reason(client, sms):
    sms.refuse["919812345678"] = (401, {"type": "error", "message": "Authentication failure"})
    stream(client, "stranger")
    client.st.notifier.drain()
    h = client.get("/api/notifications/history", headers=ADMIN).json()
    by = {i["channel"]: i for i in h["items"]}
    assert by["sms"]["status"] == "failed" and "auth key" in by["sms"]["error"]
    # SMS only was chosen and Email is set up: the alert goes once by Email instead, and says so
    assert by["email"]["status"] == "submitted" and len(h["items"]) == 2
    assert "auth key" in h["latest_error"]["detail"] and KEY_FROM_CONNECT not in str(h)
    failed = [e for e in client.get("/api/events?limit=50").json()["items"] if e["type"] == "notification_failed"]
    assert failed and "auth key" in failed[0]["message"] and "sending it by Email instead" in failed[0]["message"]


def test_door_and_access_engine_work_without_any_provider(make_settings, clock, tmp_path, sms):
    app = make(make_settings, clock, tmp_path / "np", sms)
    with TestClient(app) as c:
        c.clock = clock
        m = c.post("/api/members", json={"name": "Amrutha"}, headers=ADMIN).json()
        c.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
        out = stream(c, "amrutha_close")
        assert any((f.get("decision") or {}).get("outcome") == "ALLOW" for o in out for f in o["faces"])
        assert c.get("/api/door").json()["state"] == "UNLOCKED" and sms.calls == []
        out = stream(c, "stranger")
        app.state.notifier.drain()
        assert sms.calls == [] and c.get("/api/notifications/history", headers=ADMIN).json()["latest_error"]["status"] == "not_configured"


# ---------------------------------------------------------------- visitor codes through the same MSG91 account
def start_visitor(c):
    return c.post("/api/visitors", json={"name": "Priya", "phone": "+919800000002", "purpose": "parcel"}, headers=ADMIN).json()


def code_of(sms):
    return [re.search(r"(\d{6})", c[1]["recipients"][0]["alert"]).group(1) for c in sms.calls if c[1]["recipients"][0]["mobiles"] == "919800000002"][-1]


def test_visitor_code_by_msg91_and_homeowner_steps_without_the_code(client, sms):
    r = start_visitor(client)
    rid, token = r["request"]["id"], r["token"]
    code = code_of(sms)
    client.post(f"/api/visitors/{rid}/verify", json={"code": code}, headers={**ADMIN, "X-Visitor-Token": token})
    client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring"}, headers=ADMIN)
    client.st.notifier.drain()
    to_owner = [c[1]["recipients"][0]["alert"] for c in sms.calls if c[1]["recipients"][0]["mobiles"] == "919812345678"]
    assert "New visitor at door" in to_owner and "Visitor needs approval" in to_owner and "Guest approved" in to_owner
    db = client.st.db
    assert code not in json.dumps(db.query("SELECT * FROM notifications")) + json.dumps(db.query("SELECT * FROM notification_jobs"))


def test_visitor_code_not_delivered_is_withdrawn_and_resend_works(client, sms):
    r = start_visitor(client)
    rid, token = r["request"]["id"], r["token"]
    hdr = {**ADMIN, "X-Visitor-Token": token}
    code = code_of(sms)
    ref = client.st.db.one("SELECT otp_sid FROM visitor_requests WHERE id = ?", (rid,))["otp_sid"]
    assert dlr(client, client.st.settings.msg91_webhook_token, ref, "2", "FAILED").status_code == 200
    v = client.get(f"/api/visitors/{rid}", headers=hdr).json()
    assert v["state"] == "otp_failed" and "FAILED" in v["code_delivery"]
    assert client.post(f"/api/visitors/{rid}/verify", json={"code": code}, headers=hdr).status_code == 409
    client.clock.advance(61)
    assert client.post(f"/api/visitors/{rid}/resend", headers=hdr).json()["state"] == "otp_sent"
    assert client.post(f"/api/visitors/{rid}/verify", json={"code": code_of(sms)}, headers=hdr).json()["state"] == "verified"


def test_visitor_code_refused_by_msg91_is_reported_honestly(client, sms):
    # refuse only the visitor's number: the homeowner's "new visitor request" alert is sent by the worker thread at the same time
    sms.refuse["919800000002"] = (200, {"type": "error", "message": "Invalid mobile number"})
    r = start_visitor(client)
    assert r["request"]["state"] == "otp_failed" and "phone number was refused" in r["request"]["code_delivery"]
    assert client.get("/api/guests", headers=ADMIN).json()["items"] == []


def test_code_never_reaches_logs(client, sms, caplog):
    import logging

    caplog.set_level(logging.DEBUG)
    start_visitor(client)
    assert code_of(sms) not in caplog.text
