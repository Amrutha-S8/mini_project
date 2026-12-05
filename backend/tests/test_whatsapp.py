"""WhatsApp alerts through Meta's WhatsApp Cloud API.

FakeMeta answers like the Cloud API ({"messages": [{"id": "wamid..."}]} / {"error": {"code": ..., "message": ...}}). No real
message is sent. Statuses are posted in the documented webhook shape (entry[].changes[].value.statuses[]).
"""

from __future__ import annotations

import hashlib
import hmac
import json
import re

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.providers import parse_whatsapp_statuses
from conftest import FakeAnalyzer
from test_notify import FakeMailer, FakeMsg91
from test_notify_setup import ADMIN, CONNECT, DETAILS, stream

TOKEN = "EAAGtestToken0123456789abcdefGHIJ"
PHONE_ID = "106540352242922"
APP_SECRET = "0123456789abcdef0123456789abcdef"
WA = {"whatsapp_token": TOKEN, "whatsapp_phone_number_id": PHONE_ID}


class FakeMeta:
    def __init__(self):
        self.calls: list[tuple[str, dict, dict]] = []
        self.reply: tuple[int, dict] | None = None
        self.n = 0

    def __call__(self, url, body, headers):
        self.calls.append((url, body, headers))
        if self.reply:
            return self.reply[0], json.dumps(self.reply[1])
        self.n += 1
        return 200, json.dumps({"messaging_product": "whatsapp", "contacts": [{"wa_id": body["to"]}],
                                "messages": [{"id": f"wamid.HBgM{self.n:020d}", "message_status": "accepted"}]})


@pytest.fixture
def meta():
    return FakeMeta()


@pytest.fixture
def wa(make_settings, clock, tmp_path, meta):
    s = make_settings(env_file=tmp_path / "backend.env", public_base_url="https://door.example.net")
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False,
                     notifier_transport=FakeMsg91(), mailer=FakeMailer(), whatsapp_transport=meta)
    with TestClient(app) as c:
        c.env, c.st, c.clock = tmp_path / "backend.env", app.state, clock
        assert c.put("/api/notifications/config", json={**CONNECT, **WA}, headers=ADMIN).status_code == 200
        assert c.patch("/api/profile", json=DETAILS, headers=ADMIN).status_code == 200
        assert c.patch("/api/settings/alerts", json={"method": "email", "whatsapp": True}, headers=ADMIN).status_code == 200
        yield c


def cfg(c):
    return c.get("/api/notifications/config", headers=ADMIN).json()


def statuses(*items):
    return {"object": "whatsapp_business_account", "entry": [{"id": "WABA", "changes": [{"field": "messages", "value": {
        "messaging_product": "whatsapp", "statuses": [dict(it) for it in items]}}]}]}


def post_status(c, body, token=None, sig=None):
    token = token or c.st.settings.whatsapp_webhook_token
    raw = json.dumps(body).encode()
    headers = {"content-type": "application/json", **({"x-hub-signature-256": sig} if sig else {})}
    return c.post(f"/api/notifications/whatsapp-webhook/{token}", content=raw, headers=headers)


# ---------------------------------------------------------------- set-up
def test_connect_saves_to_env_never_returns_the_token_and_makes_a_webhook(wa):
    v = cfg(wa)
    w = v["whatsapp"]
    assert w["token_set"] and w["phone_number_id"] == PHONE_ID and w["template"] == "hello_world" and w["language"] == "en_US"
    assert v["status"]["whatsapp_service"] and v["status"]["whatsapp_ready"] and v["status"]["whatsapp_on"] and v["status"]["ready"]
    env = wa.env.read_text()
    assert f"WHATSAPP_TOKEN={TOKEN}" in env and f"WHATSAPP_PHONE_NUMBER_ID={PHONE_ID}" in env and re.search(r"WHATSAPP_WEBHOOK_TOKEN=\S{20,}", env)
    assert w["webhook_url"].startswith("https://door.example.net/api/notifications/whatsapp-webhook/") and w["verify_token"]
    everywhere = json.dumps(v) + wa.get("/api/settings").text + json.dumps(wa.st.db.query("SELECT * FROM events")) + \
        json.dumps(wa.st.db.query("SELECT * FROM audit_log"))
    assert TOKEN not in everywhere


def test_connect_validation(wa):
    for bad in ({"whatsapp_token": "short"}, {"whatsapp_token": "has space in it 0123456789"}, {"whatsapp_phone_number_id": "+91 98123"},
                {"whatsapp_template": "Hello World"}, {"whatsapp_language": "english"}, {"whatsapp_app_secret": "not-hex"},
                {"whatsapp_webhook_token": "mine"}, {"whatsapp_phone_number_id": "1065403\nX=1"}):
        assert wa.put("/api/notifications/config", json=bad, headers=ADMIN).status_code == 422, bad
    # clearing the template goes back to Meta's sample template
    assert wa.put("/api/notifications/config", json={"whatsapp_template": "security_alert"}, headers=ADMIN).json()["whatsapp"]["template"] == "security_alert"
    assert wa.put("/api/notifications/config", json={"whatsapp_template": ""}, headers=ADMIN).json()["whatsapp"]["template"] == "hello_world"


# ---------------------------------------------------------------- sending
def test_test_message_uses_the_cloud_api_template_and_bearer_token(wa, meta):
    r = wa.post("/api/notifications/test?channel=whatsapp", headers=ADMIN).json()
    assert r["results"][0]["status"] == "submitted" and r["results"][0]["channel"] == "whatsapp"
    url, body, headers = meta.calls[0]
    assert url == f"https://graph.facebook.com/v26.0/{PHONE_ID}/messages" and headers == {"Authorization": f"Bearer {TOKEN}"}
    assert body["messaging_product"] == "whatsapp" and body["to"] == "919812345678" and body["type"] == "template"
    assert body["template"] == {"name": "hello_world", "language": {"code": "en_US"}}  # the sample template has no variables
    h = wa.get("/api/notifications/history", headers=ADMIN).json()["items"][0]
    assert h["status"] == "submitted" and h["channel"] == "whatsapp"  # accepted by Meta, NOT delivered


def test_a_custom_template_gets_name_alert_and_time(wa, meta):
    wa.put("/api/notifications/config", json={"whatsapp_template": "security_alert", "whatsapp_language": "en"}, headers=ADMIN)
    stream(wa, "stranger")
    wa.st.notifier.drain()
    body = [c[1] for c in meta.calls][-1]
    t = body["template"]
    assert t["name"] == "security_alert" and t["language"] == {"code": "en"}
    params = [p["text"] for p in t["components"][0]["parameters"]]
    assert params[0] == "Amrutha" and params[1] == "Unknown visitor: approve?" and re.match(r"\d\d \w{3} \d\d:\d\d", params[2])


def test_unknown_face_goes_by_email_and_whatsapp_once(wa, meta):
    stream(wa, "stranger")
    stream(wa, "stranger")  # same visitor again within the repeat limit
    wa.st.notifier.drain()
    jobs = wa.st.db.query("SELECT channel, state FROM notification_jobs ORDER BY id")
    assert [(j["channel"], j["state"]) for j in jobs] == [("email", "sent"), ("whatsapp", "awaiting")]
    assert len(meta.calls) == 1


def test_whatsapp_only_with_method_none(wa, meta):
    assert wa.patch("/api/settings/alerts", json={"method": "none"}, headers=ADMIN).json()["method"] == "none"
    assert cfg(wa)["status"]["ready"] is True
    stream(wa, "stranger")
    wa.st.notifier.drain()
    assert [j["channel"] for j in wa.st.db.query("SELECT channel FROM notification_jobs")] == ["whatsapp"]


@pytest.mark.parametrize("reply, words", [
    ((401, {"error": {"message": "Error validating access token: Session has expired", "type": "OAuthException", "code": 190}}), "expired"),
    ((400, {"error": {"message": "(#131030) Recipient phone number not in allowed list", "code": 131030}}), "recipient list"),
    ((404, {"error": {"message": "(#132001) Template name does not exist in the translation", "code": 132001}}), "template does not exist"),
    ((400, {"error": {"message": "Number of parameters does not match", "code": 132000}}), "{{1}} name"),
])
def test_meta_refusals_are_failed_with_a_plain_reason(wa, meta, reply, words):
    meta.reply = reply
    r = wa.post("/api/notifications/test?channel=whatsapp", headers=ADMIN).json()["results"][0]
    assert r["status"] == "failed" and words in r["errors"][0], r
    h = wa.get("/api/notifications/history", headers=ADMIN).json()
    assert h["items"][0]["status"] == "failed" and words in h["latest_error"]["detail"] and TOKEN not in json.dumps(h)


def test_rate_limit_is_retried_and_a_whatsapp_failure_never_falls_back(wa, meta):
    meta.reply = (429, {"error": {"message": "Rate limit hit", "code": 130429}})
    stream(wa, "stranger")
    wa.st.notifier.drain()
    wa_job = wa.st.db.one("SELECT * FROM notification_jobs WHERE channel = 'whatsapp'")
    assert wa_job["state"] == "pending" and wa_job["attempt"] == 1  # refused by Meta, so a retry cannot duplicate it
    meta.reply = (400, {"error": {"message": "Recipient phone number not in allowed list", "code": 131030}})
    wa.clock.advance(31)
    wa.st.notifier.run_due_retries()
    assert wa.st.db.one("SELECT state FROM notification_jobs WHERE channel = 'whatsapp'")["state"] == "failed"
    # Email already carried this alert: no second copy by another channel
    assert [j["channel"] for j in wa.st.db.query("SELECT channel FROM notification_jobs ORDER BY id")] == ["email", "whatsapp"]


# ---------------------------------------------------------------- webhook: verification and statuses
def test_meta_webhook_verification(wa):
    tok = wa.st.settings.whatsapp_webhook_token
    q = {"hub.mode": "subscribe", "hub.verify_token": tok, "hub.challenge": "1158201444"}
    r = wa.get(f"/api/notifications/whatsapp-webhook/{tok}", params=q)
    assert r.status_code == 200 and r.text == "1158201444"
    assert wa.get(f"/api/notifications/whatsapp-webhook/{tok}", params={**q, "hub.verify_token": "wrong"}).status_code == 404
    assert wa.get("/api/notifications/whatsapp-webhook/not-the-token", params=q).status_code == 404


def test_delivered_and_read_only_from_meta_statuses(wa, meta):
    stream(wa, "stranger")
    wa.st.notifier.drain()
    wamid = wa.st.db.one("SELECT sid FROM notification_jobs WHERE channel = 'whatsapp'")["sid"]
    assert post_status(wa, statuses({"id": wamid, "status": "sent", "recipient_id": "919812345678"})).status_code == 200
    assert wa.st.db.one("SELECT state FROM notification_jobs WHERE channel = 'whatsapp'")["state"] == "awaiting"  # sent is not delivered
    post_status(wa, statuses({"id": wamid, "status": "delivered"}))
    post_status(wa, statuses({"id": wamid, "status": "read"}))
    h = [i for i in wa.get("/api/notifications/history", headers=ADMIN).json()["items"] if i["channel"] == "whatsapp"][0]
    assert h["status"] == "delivered" and h["label"] == "Delivered (confirmed by WhatsApp)"
    sent = [e for e in wa.get("/api/events?limit=80").json()["items"] if e["type"] == "notification_sent"]
    assert len(sent) == 1 and sent[0]["data"]["channel"] == "whatsapp"
    assert post_status(wa, statuses({"id": wamid, "status": "delivered"}), token="wrong-token-0123456789").status_code == 404


def test_failed_status_is_shown_with_meta_reason(wa, meta):
    stream(wa, "stranger")
    wa.st.notifier.drain()
    wamid = wa.st.db.one("SELECT sid FROM notification_jobs WHERE channel = 'whatsapp'")["sid"]
    post_status(wa, statuses({"id": wamid, "status": "failed", "errors": [{"code": 131026, "title": "Message undeliverable"}]}))
    job = wa.st.db.one("SELECT state, last_error FROM notification_jobs WHERE channel = 'whatsapp'")
    assert job["state"] == "failed" and "could not deliver" in job["last_error"]


def test_with_the_app_secret_the_signature_is_required(wa, meta):
    wa.put("/api/notifications/config", json={"whatsapp_app_secret": APP_SECRET}, headers=ADMIN)
    body = statuses({"id": "wamid.none", "status": "delivered"})
    assert post_status(wa, body).status_code == 403
    assert post_status(wa, body, sig="sha256=" + "0" * 64).status_code == 403
    good = "sha256=" + hmac.new(APP_SECRET.encode(), json.dumps(body).encode(), hashlib.sha256).hexdigest()
    assert post_status(wa, body, sig=good).status_code == 200
    assert APP_SECRET not in json.dumps(cfg(wa))


def test_parse_ignores_messages_and_junk():
    assert parse_whatsapp_statuses(b"not json") == [] and parse_whatsapp_statuses({"entry": "x"}) == []
    incoming = {"entry": [{"changes": [{"value": {"messages": [{"from": "919812345678", "text": {"body": "hi"}}]}}]}]}
    assert parse_whatsapp_statuses(incoming) == []
