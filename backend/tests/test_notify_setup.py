"""Notification set-up, per-channel tests, delivery tracking, diagnosis, event coverage and the visitor code SMS.

Twilio is FakeTwilioApi below: it answers the same URLs, status codes and JSON fields as the real Twilio REST API
(Messages.json, Messages/{sid}.json, Accounts/{sid}.json, IncomingPhoneNumbers, OutgoingCallerIds). No real message is
sent by these tests; real delivery can only be checked with real credentials (Settings > WhatsApp / SMS > Configure).
"""

from __future__ import annotations

import json
import re
import struct
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, frame

ADMIN = {"Authorization": "Bearer test-admin-token"}
SID = "AC" + "a1" * 16
TOKEN = "f0" * 16
HOME = "+919800000001"


class FakeTwilioApi:
    def __init__(self):
        self.sent: list[dict] = []
        self.gets: list[str] = []
        self.status: dict[str, list[str]] = {}  # message sid -> statuses returned by successive polls
        self.post_reply: list[tuple[int, dict]] = []  # queued answers for POST Messages.json
        self.account = {"status": "active", "type": "Full"}
        self.numbers: dict[str, dict] = {}
        self.verified: set[str] = set()
        self.errors: dict[str, int] = {}  # sid -> error_code reported with a failed status
        self.n = 0

    def __call__(self, url, form, auth):
        if form is not None:
            self.sent.append(dict(form))
            if self.post_reply:
                st, body = self.post_reply.pop(0)
                return st, json.dumps(body)
            self.n += 1
            sid = "SM" + f"{self.n:032x}"
            self.status.setdefault(sid, ["queued"])
            return 201, json.dumps({"sid": sid, "status": "queued", "body": form.get("Body")})
        self.gets.append(url)
        if auth != (SID, TOKEN):
            return 401, json.dumps({"code": 20003, "message": "Authenticate"})
        m = re.search(r"/Messages/(SM[0-9a-f]{32})\.json$", url)
        if m:
            seq = self.status.get(m.group(1), ["queued"])
            st = seq.pop(0) if len(seq) > 1 else seq[0]
            return 200, json.dumps({"sid": m.group(1), "status": st, "error_code": self.errors.get(m.group(1)) if st in ("failed", "undelivered") else None,
                                    "body": "secret body"})
        if url.endswith(f"/Accounts/{SID}.json"):
            return 200, json.dumps(self.account)
        if "/IncomingPhoneNumbers.json" in url:
            num = re.search(r"PhoneNumber=%2B(\d+)", url).group(1)
            n = self.numbers.get("+" + num)
            return 200, json.dumps({"incoming_phone_numbers": [n] if n else []})
        if "/OutgoingCallerIds.json" in url:
            num = "+" + re.search(r"PhoneNumber=%2B(\d+)", url).group(1)
            return 200, json.dumps({"outgoing_caller_ids": [{"phone_number": num}] if num in self.verified else []})
        if "/Messages.json?" in url:
            return 200, json.dumps({"messages": []})
        return 404, "{}"


@pytest.fixture
def tw():
    return FakeTwilioApi()


def make(make_settings, clock, tw, tmp_path, **kw):
    env = tmp_path / "backend.env"
    s = make_settings(env_file=env, **kw)
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False, notifier_transport=tw)
    app.state.notifier.background_confirm = False
    app.state.notifier.sleep = lambda s: clock.advance(s)
    app.state.notifier.confirm_timeout = 20
    return app, env


CONFIG = {"account_sid": SID, "auth_token": TOKEN, "sms_from": "+15005550006", "whatsapp_from": "whatsapp:+14155238886", "homeowner_phone": HOME}


@pytest.fixture
def client(make_settings, clock, tw, tmp_path):
    app, env = make(make_settings, clock, tw, tmp_path)
    with TestClient(app) as c:
        c.env, c.st, c.clock = env, app.state, clock
        assert c.put("/api/notifications/config", json=CONFIG, headers=ADMIN).status_code == 200
        yield c


# ---------------------------------------------------------------- configuration from Settings
def test_config_is_saved_applied_and_the_token_never_comes_back(client, tw):
    v = client.get("/api/notifications/config", headers=ADMIN).json()
    assert v["auth_token_set"] and v["account_sid"] == "AC…a1a1" and v["whatsapp_from"] == "+14155238886"  # 'whatsapp:' prefix removed
    assert v["channels"] == {"whatsapp": True, "sms": True} and v["homeowner_phone"].endswith("0001")
    env = client.env.read_text()
    assert f"TWILIO_AUTH_TOKEN={TOKEN}" in env and "TWILIO_WHATSAPP_FROM=+14155238886" in env
    db = client.st.db
    everywhere = json.dumps(v) + client.get("/api/settings").text + json.dumps(db.query("SELECT * FROM events")) + json.dumps(db.query("SELECT * FROM audit_log"))
    assert TOKEN not in everywhere and "9800000001" not in json.dumps(v)


def test_config_validation(client):
    for bad in ({"account_sid": "SK" + "0" * 32}, {"auth_token": "short"}, {"homeowner_phone": "09812345678"}, {"sms_from": "+1 555\n"},
                {"whatsapp_content_sid": "HXnope"}, {"channel": "pigeon"}, {"password": "x"}):
        assert client.put("/api/notifications/config", json=bad, headers=ADMIN).status_code == 422, bad


def test_only_the_laptop_or_the_admin_token_can_configure(client):
    from conftest import remote

    assert remote(client).get("/api/notifications/config").status_code == 401
    assert remote(client).put("/api/notifications/config", json={"channel": "sms"}).status_code == 401


# ---------------------------------------------------------------- Test SMS / Test WhatsApp, delivery tracking
def test_test_sms_and_test_whatsapp_each_use_exactly_their_channel(client, tw):
    tw.status = {}
    r = client.post("/api/notifications/test/sms", headers=ADMIN).json()
    assert [m["To"] for m in tw.sent] == [HOME] and r["channel"] == "sms"
    r2 = client.post("/api/notifications/test/whatsapp", headers=ADMIN).json()
    assert tw.sent[-1]["To"] == f"whatsapp:{HOME}" and tw.sent[-1]["From"] == "whatsapp:+14155238886" and r2["channel"] == "whatsapp"
    assert len(tw.sent) == 2


def test_accepted_is_not_reported_as_delivered(client, tw):
    r = client.post("/api/notifications/test/sms", headers=ADMIN).json()  # Twilio keeps answering "queued"
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]
    assert r["status"] == "accepted" and h["status"] == "queued" and "not confirmed" in h["label"]
    assert h["event_type"] == "test"


def test_delivered_only_when_twilio_says_so(client, tw):
    tw.status["SM" + f"{1:032x}"] = ["queued", "sent", "delivered"]
    client.post("/api/notifications/test/sms", headers=ADMIN)
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]
    assert h["status"] == "delivered" and h["label"].startswith("Delivered (confirmed")


def test_failed_whatsapp_test_is_explained_and_does_not_fall_back_to_sms(client, tw):
    sid = "SM" + f"{1:032x}"
    tw.status[sid] = ["queued", "undelivered"]
    tw.errors[sid] = 63015
    client.post("/api/notifications/test/whatsapp", headers=ADMIN)
    h = client.get("/api/notifications/history", headers=ADMIN).json()
    assert h["items"][0]["status"] == "failed" and len(tw.sent) == 1  # no SMS sent for a WhatsApp test
    assert "joined the sandbox" in h["latest_error"]["detail"]


def test_refused_send_is_explained(client, tw):
    tw.post_reply = [(400, {"code": 21608, "message": "The number is unverified"})]
    r = client.post("/api/notifications/test/sms", headers=ADMIN).json()
    assert r["status"] == "failed" and "trial account" in r["errors"][0]
    assert "Verified Caller IDs" in client.get("/api/notifications/history", headers=ADMIN).json()["latest_error"]["detail"]


def test_retrying_and_pending_states(client, tw):
    tw.post_reply = [(503, {"code": 20503, "message": "Service unavailable"})] * 2  # WhatsApp and SMS both not processed
    n = client.st.notifier
    e = client.st.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 9})
    n.drain()
    n.wait_idle()
    h = client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]
    assert h["status"] == "retrying" and h["next_at"] and h["event_id"] == e["id"]
    client.clock.advance(31)
    n.run_due_retries()
    assert client.get("/api/notifications/history", headers=ADMIN).json()["items"][0]["status"] in ("queued", "sent", "delivered")
    assert len([m for m in tw.sent if m["To"] == f"whatsapp:{HOME}"]) == 2  # first try + one retry, no duplicates


def test_channel_mode_sms_only_and_whatsapp_only(client, tw):
    n = client.st.notifier
    client.put("/api/notifications/config", json={"channel": "sms"}, headers=ADMIN)
    assert [a[0] for a in n._attempts()] == ["sms"]
    client.put("/api/notifications/config", json={"channel": "whatsapp"}, headers=ADMIN)
    assert [a[0] for a in n._attempts()] == ["whatsapp"]
    assert "SHS_NOTIFY_CHANNEL=whatsapp" in client.env.read_text()


def test_not_configured_test_names_what_is_missing(make_settings, clock, tw, tmp_path):
    app, _ = make(make_settings, clock, tw, tmp_path)
    with TestClient(app) as c:
        r = c.post("/api/notifications/test/whatsapp", headers=ADMIN).json()
        assert r["status"] == "not_configured" and "TWILIO_ACCOUNT_SID" in r["missing"] and tw.sent == []


# ---------------------------------------------------------------- diagnosis (real Twilio API shape)
def levels(c):
    return {x["name"]: x["level"] for x in c.post("/api/notifications/diagnose", headers=ADMIN).json()["checks"]}


def test_diagnose_finds_the_common_reasons(client, tw):
    tw.account = {"status": "active", "type": "Trial"}
    lv = levels(client)
    assert lv["Trial account"] == "PROBLEM"  # homeowner number not verified on a trial account
    assert lv["SMS sender"] == "PROBLEM"  # +15005550006 is not a number in this account
    assert lv["WhatsApp sender"] == "WARN" and lv["WhatsApp template"] == "WARN"  # sandbox + no template
    tw.verified.add(HOME)
    tw.numbers["+15005550006"] = {"capabilities": {"sms": True}}
    lv = levels(client)
    assert lv["Trial account"] == "OK" and lv["SMS sender"] == "OK" and lv["Twilio account"] == "OK"


def test_diagnose_reports_wrong_credentials_and_missing_values(client, tw, make_settings, clock, tmp_path):
    client.put("/api/notifications/config", json={"auth_token": "0" * 32}, headers=ADMIN)
    d = client.post("/api/notifications/diagnose", headers=ADMIN).json()
    assert any(x["name"] == "Twilio account" and x["level"] == "PROBLEM" and "20003" in x["text"] for x in d["checks"])
    app, _ = make(make_settings, clock, tw, tmp_path / "x")
    with TestClient(app) as c:
        d = c.post("/api/notifications/diagnose", headers=ADMIN).json()
        assert d["online"] is False and any("not set" in x["text"] for x in d["checks"])


# ---------------------------------------------------------------- which events send a message
def pkt(seq, data):
    return struct.pack(">II", seq, 0) + data


def homeowner_texts(c, tw):
    c.st.notifier.drain()
    return [m["Body"] for m in tw.sent if m.get("To") in (HOME, f"whatsapp:{HOME}")]


def test_events_that_reach_the_homeowner(client, tw):
    ev = client.st.events
    ev.emit("security_alert", "warning", "Camera front-door looks covered", camera_id="front-door",
            data={"source": "security-monitor", "kind": "tamper_covered"})
    ev.emit("system", "warning", "Face recognition unavailable: model file missing")
    ev.emit("system", "info", "Database backup downloaded")  # not an important failure: no message
    texts = homeowner_texts(client, tw)
    assert any("TAMPER ALERT" in t for t in texts) and any("system problem: Face recognition unavailable" in t for t in texts)
    assert not any("backup" in t for t in texts)


def test_access_granted_and_denied_reach_the_homeowner(client, tw):
    m = client.post("/api/members", json={"name": "Amrutha S"}, headers=ADMIN).json()
    from conftest import photo

    client.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
    with client.websocket_connect("/ws/camera", headers={"origin": "http://127.0.0.1:5173"}) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door", "width": 640, "height": 360, "fps": 5})
        ws.receive_json()
        for i in range(4):
            client.clock.advance(0.2)
            ws.send_bytes(pkt(i, frame("amrutha_close")))
            ws.receive_json()
    client.patch(f"/api/members/{m['id']}", json={"active": False}, headers=ADMIN)
    client.clock.advance(30)
    with client.websocket_connect("/ws/camera", headers={"origin": "http://127.0.0.1:5173"}) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door", "width": 640, "height": 360, "fps": 5})
        ws.receive_json()
        for i in range(4):
            client.clock.advance(0.2)
            ws.send_bytes(pkt(i, frame("amrutha_close")))
            ws.receive_json()
    texts = homeowner_texts(client, tw)
    assert any("access GRANTED to Amrutha S by face" in t for t in texts)
    assert any("access DENIED to Amrutha S: Amrutha S is deactivated" in t for t in texts)


# ---------------------------------------------------------------- visitor code SMS through the same system
def code_of(tw, to="+919812345678"):
    return [re.search(r"\b(\d{6})\b", m["Body"]).group(1) for m in tw.sent if m.get("To") == to and "visitor code" in m["Body"]][-1]


def start(c):
    r = c.post("/api/visitors", json={"name": "Priya", "phone": "+919812345678", "purpose": "parcel"}, headers=ADMIN)
    return r


def test_guest_steps_reach_the_homeowner_without_the_code(client, tw):
    r = start(client).json()
    rid, token = r["request"]["id"], r["token"]
    code = code_of(tw)
    client.post(f"/api/visitors/{rid}/verify", json={"code": code}, headers={**ADMIN, "X-Visitor-Token": token})
    client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring"}, headers=ADMIN)
    texts = homeowner_texts(client, tw)
    assert any("new visitor at the door" in t for t in texts)
    assert any("verified their phone and asks to enter" in t and "Approve or reject" in t for t in texts)
    assert any("Guest approved: Priya" in t for t in texts)
    assert not any(code in t for t in texts)
    assert code not in json.dumps(client.st.db.query("SELECT * FROM notifications")) + json.dumps(client.st.db.query("SELECT * FROM notification_jobs"))


def test_code_sms_that_twilio_cannot_deliver_is_withdrawn_and_can_be_resent(client, tw):
    r = start(client).json()
    rid, token = r["request"]["id"], r["token"]
    hdr = {**ADMIN, "X-Visitor-Token": token}
    sid = client.st.db.one("SELECT otp_sid FROM visitor_requests WHERE id = ?", (rid,))["otp_sid"]
    code = code_of(tw)
    assert client.get(f"/api/visitors/{rid}", headers=hdr).json()["code_delivery"] == "queued"
    tw.status[sid] = ["undelivered"]
    tw.errors[sid] = 30003
    client.clock.advance(6)
    client.st.visitors.tick()  # polls Twilio for the code SMS
    v = client.get(f"/api/visitors/{rid}", headers=hdr).json()
    assert v["state"] == "otp_failed" and v["code_delivery"].startswith("failed: Twilio error 30003")
    assert client.post(f"/api/visitors/{rid}/verify", json={"code": code}, headers=hdr).status_code == 409  # never verified
    assert client.get("/api/guests", headers=ADMIN).json()["items"] == [] and client.get("/api/door").json()["state"] == "LOCKED"
    assert client.post(f"/api/visitors/{rid}/resend", headers=hdr).status_code == 429  # cooldown first
    client.clock.advance(61)
    v = client.post(f"/api/visitors/{rid}/resend", headers=hdr).json()
    assert v["state"] == "otp_sent"
    new = code_of(tw)
    assert client.post(f"/api/visitors/{rid}/verify", json={"code": new}, headers=hdr).json()["state"] == "verified"


def test_code_never_reaches_logs(client, tw, caplog):
    import logging

    caplog.set_level(logging.DEBUG)
    start(client)
    code = code_of(tw)
    assert code not in caplog.text


# ---------------------------------------------------------------- saving, restart, status, independence
TW_KEYS = ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_SMS_FROM", "TWILIO_WHATSAPP_FROM", "HOMEOWNER_PHONE", "TWILIO_WHATSAPP_CONTENT_SID",
           "SHS_NOTIFY_CHANNEL")


def test_saved_values_survive_a_restart(client, monkeypatch):
    """What Settings saved is what the next start loads (the real load_settings / .env parser)."""
    import os

    from app import config

    monkeypatch.setattr(os, "environ", dict(os.environ))  # loading .env must not leak into other tests
    for k in TW_KEYS:
        os.environ.pop(k, None)
    monkeypatch.setenv("SHS_DATA_DIR", str(client.env.parent))
    config._load_dotenv(client.env)
    s = config.load_settings()
    assert (s.twilio_account_sid, s.twilio_auth_token, s.twilio_sms_from, s.twilio_whatsapp_from, s.homeowner_phone) == (
        SID, TOKEN, "+15005550006", "+14155238886", HOME)
    from app.notify import Notifier

    n = Notifier(s, client.st.db, None)
    assert n.channels() == {"whatsapp": True, "sms": True}


def test_dotenv_written_by_windows_editors_is_read_correctly(tmp_path, monkeypatch):
    import os

    from app import config

    monkeypatch.setattr(os, "environ", dict(os.environ))
    p = tmp_path / ".env"
    p.write_bytes("\ufeffTWILIO_ACCOUNT_SID=AC" .encode() + b"a1" * 16 + b"\r\nHOMEOWNER_PHONE=+919800000001   # my phone\r\n"
                  b"TWILIO_SMS_FROM=\"+15005550006\"\r\nexport TWILIO_WHATSAPP_FROM=+14155238886\r\n")
    got = config.parse_dotenv(p.read_text(encoding="utf-8"))
    assert got == {"TWILIO_ACCOUNT_SID": SID, "HOMEOWNER_PHONE": HOME, "TWILIO_SMS_FROM": "+15005550006", "TWILIO_WHATSAPP_FROM": "+14155238886"}
    os.environ["HOMEOWNER_PHONE"] = ""  # an empty variable set in Windows must not hide the saved value
    config._load_dotenv(p)

    assert os.environ["HOMEOWNER_PHONE"] == HOME


def test_status_is_per_part_and_channels_are_independent(make_settings, clock, tw, tmp_path):
    app, _ = make(make_settings, clock, tw, tmp_path)
    with TestClient(app) as c:
        st = lambda: c.get("/api/notifications/config", headers=ADMIN).json()["status"]  # noqa: E731
        assert st() == {"account": False, "whatsapp": False, "sms": False, "homeowner": False, "whatsapp_sender": False, "sms_sender": False}
        c.put("/api/notifications/config", json={"account_sid": SID, "auth_token": TOKEN, "homeowner_phone": HOME, "sms_from": "+15005550006"}, headers=ADMIN)
        assert st() == {"account": True, "whatsapp": False, "sms": True, "homeowner": True, "whatsapp_sender": False, "sms_sender": True}
        assert c.get("/api/settings").json()["notifications"]["status"]["sms"] is True  # the Settings card gets the same
        r = c.post("/api/notifications/test/whatsapp", headers=ADMIN).json()
        assert r["status"] == "not_configured" and r["missing"] == ["TWILIO_WHATSAPP_FROM"] and tw.sent == []
        assert c.post("/api/notifications/test/sms", headers=ADMIN).json()["channel"] == "sms" and len(tw.sent) == 1  # SMS works alone
        c.put("/api/notifications/config", json={"sms_from": "", "whatsapp_from": "+14155238886"}, headers=ADMIN)
        assert st()["sms"] is False and st()["whatsapp"] is True  # and WhatsApp alone


def test_a_save_that_cannot_be_written_changes_nothing(client, monkeypatch):
    from app import main as main_mod

    monkeypatch.setattr(main_mod, "update_env_file", lambda path, values: (_ for _ in ()).throw(PermissionError("read-only")))
    r = client.put("/api/notifications/config", json={"homeowner_phone": "+919800000002"}, headers=ADMIN)
    assert r.status_code == 500 and "nothing was changed" in r.json()["detail"]
    assert client.get("/api/notifications/config", headers=ADMIN).json()["homeowner_phone"].endswith("0001")


def test_env_injection_is_refused(client):
    for bad in ({"homeowner_phone": "+919800000001\nSHS_ADMIN_TOKEN=x"}, {"account_sid": SID + "\r\nX=1"}, {"sms_from": "+1555=1"},
                {"whatsapp_content_sid": "HX" + "0" * 32 + " #"}):
        assert client.put("/api/notifications/config", json=bad, headers=ADMIN).status_code == 422, bad
    env = client.env.read_text()
    assert "SHS_ADMIN_TOKEN=x" not in env and "\nX=1" not in env and env.count("HOMEOWNER_PHONE=") == 1


def test_wrong_token_from_another_device_is_refused_and_changes_nothing(client):
    from conftest import remote

    r = remote(client).put("/api/notifications/config", json={"homeowner_phone": "+919800000009"}, headers={"Authorization": "Bearer wrong"})
    assert r.status_code == 401 and "9800000009" not in client.env.read_text()
    assert remote(client).post("/api/notifications/test/sms").status_code == 401


def test_test_credentials_and_permission_errors_are_explained(client, tw):
    tw.post_reply = [(400, {"code": 20008, "message": "Resource not accessible with Test Account Credentials"}),
                     (403, {"code": 20403, "message": "Permission denied"})]
    a = client.post("/api/notifications/test/sms", headers=ADMIN).json()
    b = client.post("/api/notifications/test/whatsapp", headers=ADMIN).json()
    assert "TEST credentials" in a["errors"][0] and "no permission" in b["errors"][0]


def test_whatsapp_fallback_to_sms_is_visible_and_only_in_that_mode(client, tw):
    sid = "SM" + f"{1:032x}"
    tw.status[sid] = ["queued", "undelivered"]
    tw.errors[sid] = 63016
    n = client.st.notifier
    client.st.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 4})
    n.drain()
    n.wait_idle()
    assert [m["To"] for m in tw.sent][:2] == [f"whatsapp:{HOME}", HOME]
    note = [e for e in client.st.events.list(limit=50) if e["type"] == "notification_failed" and (e["data"] or {}).get("fallback") == "sms"]
    assert note and "24 h" in note[0]["message"] and "as chosen in Settings" in note[0]["message"]
    # WhatsApp only: a confirmed WhatsApp failure is reported, never switched to SMS
    client.put("/api/notifications/config", json={"channel": "whatsapp"}, headers=ADMIN)
    before = len(tw.sent)
    sid2 = "SM" + f"{tw.n + 1:032x}"
    tw.status[sid2] = ["queued", "undelivered"]
    client.st.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 5})
    n.drain()
    n.wait_idle()
    assert [m["To"] for m in tw.sent[before:]] == [f"whatsapp:{HOME}"]


def test_door_and_access_engine_work_without_twilio(make_settings, clock, tw, tmp_path):
    app, _ = make(make_settings, clock, tw, tmp_path)
    with TestClient(app) as c:
        m = c.post("/api/members", json={"name": "Amrutha S"}, headers=ADMIN).json()
        from conftest import photo

        c.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
        with c.websocket_connect("/ws/camera", headers={"origin": "http://127.0.0.1:5173"}) as ws:
            ws.send_json({"type": "hello", "camera_id": "front-door", "width": 640, "height": 360, "fps": 5})
            ws.receive_json()
            outs = []
            for i in range(4):
                clock.advance(0.2)
                ws.send_bytes(pkt(i, frame("amrutha_close")))
                outs.append(ws.receive_json())
        assert any((f.get("decision") or {}).get("outcome") == "ALLOW" for o in outs for f in o["faces"])
        assert c.get("/api/door").json()["state"] == "UNLOCKED" and tw.sent == []
        app.state.notifier.drain()
        assert c.get("/api/notifications/history", headers=ADMIN).json()["latest_error"]["status"] == "not_configured"
