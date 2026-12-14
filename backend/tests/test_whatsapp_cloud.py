from __future__ import annotations

import hashlib
import hmac
import json
from dataclasses import replace

from fastapi.testclient import TestClient

from app.main import create_app
from app.whatsapp import CombinedWhatsApp
from app.whatsapp_cloud import CLOUD_REF, WhatsAppCloudAPI
from conftest import FakeAnalyzer
from fake_textbee import FakeTextBee
from fake_whatsapp import FakeWhatsApp
from test_notify import visitor


ADMIN_PHONE = "+91 98123 45678"
VISITOR_JPEG = b"\xff\xd8\xffvisitor-image-bytes\xff\xd9"
APP_SECRET = "test-meta-app-secret"


class FakeResponse:
    status = 200

    def __init__(self, value):
        self.value = json.dumps(value).encode()

    def read(self, _limit=-1):
        return self.value

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False


class FakeGraph:
    def __init__(self):
        self.calls = []
        self.sent_messages = 0

    def __call__(self, request, timeout):
        self.calls.append((request, timeout))
        if request.full_url.endswith("/media"):
            return FakeResponse({"id": "test-media-id"})
        self.sent_messages += 1
        return FakeResponse({"messages": [{"id": f"wamid.test-{self.sent_messages}"}]})


def cloud_settings(settings, **updates):
    values = {
        "whatsapp_cloud_enabled": True,
        "whatsapp_cloud_phone_number_id": "123456789012345",
        "whatsapp_cloud_access_token": "test-access-token",
        "whatsapp_cloud_app_secret": APP_SECRET,
        "whatsapp_cloud_verify_token": "test-verify-token",
        "whatsapp_cloud_template_name": "shs_home_access_request",
        "whatsapp_cloud_template_language": "en_US",
        "whatsapp_cloud_api_version": "v27.0",
    }
    return replace(settings, **(values | updates))


def sign(body: bytes) -> str:
    digest = hmac.new(APP_SECRET.encode(), body, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def test_cloud_sends_uploaded_photo_and_template_quick_replies(settings):
    graph = FakeGraph()
    api = WhatsAppCloudAPI(cloud_settings(settings), opener=graph)
    buttons = {
        "approve": "71.1234567890.approve-nonce.a.abc123",
        "deny": "71.1234567890.deny-nonce.r.def456",
        "template_data": {
            "subject": "Unknown person detected at your entrance.",
            "request_id": "71",
            "date_line": "Visitor date and time: 12 Dec 2026, 17:35:06",
            "status": "WAITING FOR ADMIN APPROVAL",
        },
    }

    result = api.send("+91 98123 45678", "HOME ACCESS REQUEST", VISITOR_JPEG, buttons)

    assert result.ok and result.ref == "wamid.test-1"
    assert len(graph.calls) == 2
    upload, send = graph.calls
    assert upload[0].full_url.endswith("/v27.0/123456789012345/media")
    assert b'name="messaging_product"' in upload[0].data and b"whatsapp" in upload[0].data
    assert b"filename=\"visitor.jpg\"" in upload[0].data and VISITOR_JPEG in upload[0].data
    assert upload[0].get_header("Authorization") == "Bearer test-access-token"

    payload = json.loads(send[0].data)
    assert send[0].full_url.endswith("/v27.0/123456789012345/messages")
    assert payload["to"] == "919812345678" and payload["type"] == "template"
    template = payload["template"]
    assert template["name"] == "shs_home_access_request" and template["language"]["code"] == "en_US"
    components = template["components"]
    assert components[0]["parameters"][0]["image"]["id"] == "test-media-id"
    assert [item["text"] for item in components[1]["parameters"]] == [
        "Unknown person detected at your entrance.", "71",
        "Visitor date and time: 12 Dec 2026, 17:35:06", "WAITING FOR ADMIN APPROVAL",
    ]
    assert [item["parameters"][0]["payload"] for item in components[2:]] == [
        buttons["approve"], buttons["deny"],
    ]
    assert buttons["approve"] not in json.dumps(components[1])
    assert api.acks(["wamid.test-1"]) == {}  # the accepted response alone is not a delivery confirmation
    api.record_status("wamid.test-1", "delivered")
    assert api.acks(["wamid.test-1"]) == {"wamid.test-1": "delivered"}


def test_cloud_fails_closed_when_configuration_or_native_payload_is_incomplete(settings):
    graph = FakeGraph()
    incomplete = WhatsAppCloudAPI(cloud_settings(settings, whatsapp_cloud_access_token=None), opener=graph)
    result = incomplete.send("+919812345678", "text", VISITOR_JPEG, {"approve": "a", "deny": "d"})
    assert not result.ok and "not ready" in result.error and graph.calls == []

    api = WhatsAppCloudAPI(cloud_settings(settings), opener=graph)
    result = api.send("+919812345678", "text", VISITOR_JPEG, {"approve": "a"})
    assert not result.ok and "both signed" in result.error and graph.calls == []
    result = api.send("+919812345678", "text", None, {
        "approve": "a", "deny": "d",
        "template_data": {"subject": "Visitor", "request_id": "1", "date_line": "Date: now", "status": "WAITING"},
    })
    assert not result.ok and "requires a visitor image" in result.error and graph.calls == []

    combined = CombinedWhatsApp(FakeWhatsApp(), incomplete)
    result = combined.send("+919812345678", "must not fall back", VISITOR_JPEG, {"approve": "a", "deny": "d"})
    assert not result.ok and not combined.main.sent


def test_cloud_webhook_verification_and_deny_use_signed_accessengine_path(settings, clock):
    graph = FakeGraph()
    configured = cloud_settings(settings, textbee_api_key=None, textbee_device_id=None)
    cloud = WhatsAppCloudAPI(configured, opener=graph)
    app = create_app(
        configured,
        analyzer_factory=lambda _settings: (FakeAnalyzer(), None),
        notifier_transport=FakeTextBee(),
        whatsapp_cloud=cloud,
        clock=clock,
        background=False,
    )
    with TestClient(app) as client:
        state = app.state
        state.db.put_settings({"profile.name": "Amrutha", "profile.phone": ADMIN_PHONE})

        assert client.get(
            "/api/notifications/whatsapp/cloud/webhook",
            params={"hub.mode": "subscribe", "hub.verify_token": "test-verify-token", "hub.challenge": "challenge-42"},
        ).text == "challenge-42"
        assert client.get(
            "/api/notifications/whatsapp/cloud/webhook",
            params={"hub.mode": "subscribe", "hub.verify_token": "wrong", "hub.challenge": "challenge-42"},
        ).status_code == 403

        event = visitor(state.db, state.events, clock, settings=configured, photo=VISITOR_JPEG)
        hold_id = event["decision_id"]
        state.notifier.drain()
        clock.advance(1)
        state.notifier.run_due_retries()
        job = state.db.one("SELECT sid, state FROM notification_jobs WHERE channel = 'whatsapp' ORDER BY id DESC LIMIT 1")
        assert job["sid"] == CLOUD_REF + "wamid.test-1" and job["state"] == "awaiting"

        message_request = next(request for request, _timeout in graph.calls if request.full_url.endswith("/messages"))
        message = json.loads(message_request.data)
        components = message["template"]["components"]
        approve_token = components[2]["parameters"][0]["payload"]
        deny_token = components[3]["parameters"][0]["payload"]

        def button_webhook(sender, token, message_id):
            return {
                "object": "whatsapp_business_account",
                "entry": [{
                    "changes": [{
                        "value": {
                            "messaging_product": "whatsapp",
                            "metadata": {"phone_number_id": configured.whatsapp_cloud_phone_number_id},
                            "messages": [{
                                "from": sender,
                                "id": message_id,
                                "type": "button",
                                "button": {
                                    "payload": token,
                                    "text": "APPROVE" if token == approve_token else "DENY",
                                },
                            }],
                        },
                        "field": "messages",
                    }],
                }],
            }

        path = "/api/notifications/whatsapp/cloud/webhook"
        stranger_body = json.dumps(button_webhook("917000000001", approve_token, "wamid.reply-stranger")).encode()
        stranger = client.post(path, content=stranger_body, headers={"X-Hub-Signature-256": sign(stranger_body)})
        assert stranger.status_code == 200 and state.door.snapshot()["state"] == "LOCKED"
        assert state.db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE parent_id = ?", (hold_id,))["n"] == 0

        raw = json.dumps(button_webhook("919812345678", deny_token, "wamid.reply-admin")).encode()
        bad = client.post(path, content=raw, headers={"X-Hub-Signature-256": "sha256=" + "0" * 64})
        assert bad.status_code == 403 and state.door.snapshot()["state"] == "LOCKED"
        received = client.post(path, content=raw, headers={"X-Hub-Signature-256": sign(raw)})
        assert received.status_code == 200 and received.json() == {"status": "ok"}

        decision = state.db.one("SELECT outcome, actor FROM access_decisions WHERE parent_id = ?", (hold_id,))
        assert decision["outcome"] == "DENY" and "WhatsApp button" in decision["actor"]
        assert state.door.snapshot()["state"] == "LOCKED"

        duplicate = client.post(path, content=raw, headers={"X-Hub-Signature-256": sign(raw)})
        assert duplicate.status_code == 200
        assert state.db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE parent_id = ?", (hold_id,))["n"] == 1
        assert state.door.snapshot()["state"] == "LOCKED"

        status_payload = {
            "object": "whatsapp_business_account",
            "entry": [{
                "changes": [{
                    "value": {
                        "metadata": {"phone_number_id": configured.whatsapp_cloud_phone_number_id},
                        "statuses": [{"id": "wamid.test-1", "status": "delivered"}],
                    },
                    "field": "messages",
                }],
            }],
        }
        status_raw = json.dumps(status_payload).encode()
        status_response = client.post(path, content=status_raw, headers={"X-Hub-Signature-256": sign(status_raw)})
        assert status_response.status_code == 200
        delivered = state.db.one("SELECT state, provider_state FROM notification_jobs WHERE sid = ?",
                                 (CLOUD_REF + "wamid.test-1",))
        assert delivered == {"state": "delivered", "provider_state": "delivered"}
