"""Page 6 (Settings) backend: the combined settings view, alert and camera preferences, the admin check,
and what the view must never contain (credentials, tokens, full phone numbers).

Alert preferences only decide which recorded events also send WhatsApp/SMS. They never change access.
"""

from __future__ import annotations

import json
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, remote
from test_api import ADMIN, stream

CREDS = dict(twilio_account_sid="ACsecretsid123", twilio_auth_token="tw-secret-auth-token", twilio_whatsapp_from="+15550001",
             twilio_sms_from="+15550002", homeowner_phone="+919812345678")


class Transport:
    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, url, form, auth):
        self.calls.append(form)
        return self.responses.pop(0) if self.responses else (201, "{}")


def make_client(settings, clock, transport=None):
    app = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False,
                     **({"notifier_transport": transport} if transport else {}))
    c = TestClient(app)
    c.__enter__()
    # stop the background sender so tests process queued alerts deterministically with drain()
    app.state.notifier.stop()
    app.state.notifier._thread.join(2)
    app.state.notifier.background_confirm, app.state.notifier.sleep = False, (lambda s: None)
    c.clock, c.settings, c.app_ = clock, settings, app
    return c


@pytest.fixture
def client(settings, clock):
    c = make_client(settings, clock)
    yield c
    c.__exit__(None, None, None)


def sent_for(client, etype):
    """Notification rows recorded for events of this type (sent / failed / not_configured)."""
    db = client.app_.state.db
    client.app_.state.notifier.drain()
    return db.query("SELECT n.status FROM notifications n JOIN events e ON e.id = n.event_id WHERE e.type = ?", (etype,))


# ------------------------------------------------------------ view
def test_settings_view_shows_saved_values_and_honest_notification_state(client):
    v = client.get("/api/settings").json()
    assert v["access"] == {"face_access_enabled": True, "manual_override_enabled": True, "auto_relock_enabled": True,
                           "relock_seconds": 5.0, "relock_seconds_range": [3, 300]}
    assert v["alerts"]["notify_unknown_person"] and v["alerts"]["notify_hold"] and v["alerts"]["notify_manual_override"]
    assert v["alerts"]["security_alert_level"] == "high" and v["alerts"]["cooldown_seconds"] == 120.0
    assert v["camera"]["frame_rate"] == 7 and v["camera"]["frame_rate_range"] == [1, 10]
    assert v["camera"]["vision"]["ready"] is True and v["camera"]["status"] == {"active_sessions": []}
    # nothing configured: said so, with the missing variable names
    n = v["notifications"]
    assert n["channels"] == {"whatsapp": False, "sms": False} and n["recipient"] is None and n["last_delivery"] is None
    assert n["missing"]["whatsapp"] == ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "HOMEOWNER_PHONE", "TWILIO_WHATSAPP_FROM"]
    assert n["missing"]["sms"][-1] == "TWILIO_SMS_FROM"
    assert v["admin"]["admin_token_set"] is True and "test-admin-token" not in json.dumps(v)
    assert v["system"]["decision_authority"] == "AccessEngine" and v["system"]["hold_timeout_s"] == 60.0


def test_settings_view_never_contains_credentials_or_full_phone(settings, clock):
    c = make_client(replace(settings, **CREDS), clock)
    try:
        text = c.get("/api/settings").text
        n = json.loads(text)["notifications"]
        assert n["channels"] == {"whatsapp": True, "sms": True} and n["missing"] == {"whatsapp": [], "sms": []}
        assert n["recipient"] == "•••• 5678"
        for secret in ("ACsecretsid123", "tw-secret-auth-token", "+919812345678", "9812345678", "test-admin-token"):
            assert secret not in text
    finally:
        c.__exit__(None, None, None)


def test_provider_errors_are_stored_without_credentials(settings, clock):
    t = Transport((401, '{"message": "bad auth for ACsecretsid123 / tw-secret-auth-token"}'), (500, "tw-secret-auth-token"))
    c = make_client(replace(settings, **CREDS), clock, t)
    try:
        r = c.post("/api/notifications/test", headers=ADMIN).json()
        assert r["status"] == "failed"
        stored = json.dumps(c.app_.state.db.query("SELECT detail FROM notifications")) + json.dumps(r) + c.get("/api/settings").text
        assert "ACsecretsid123" not in stored and "tw-secret-auth-token" not in stored and "[redacted]" in stored
        assert c.get("/api/settings").json()["notifications"]["last_delivery"]["status"] == "failed"
    finally:
        c.__exit__(None, None, None)


# ------------------------------------------------------------ alert preferences
def test_alert_prefs_need_admin_validate_persist_and_are_logged(settings, clock, client):
    assert remote(client).patch("/api/settings/alerts", json={"notify_hold": False}).status_code == 401
    for bad in ({"security_alert_level": "low"}, {"cooldown_seconds": 5}, {"cooldown_seconds": 4000}, {"nope": 1}):
        r = client.patch("/api/settings/alerts", json=bad, headers=ADMIN)
        assert r.status_code == 422 or (bad == {"nope": 1} and r.json()["notify_hold"] is True), (bad, r.text)
    r = client.patch("/api/settings/alerts", json={"notify_hold": False, "security_alert_level": "medium", "cooldown_seconds": 300}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["notify_hold"] is False and r.json()["security_alert_level"] == "medium"
    logged = [e["data"]["key"] for e in client.get("/api/events?type=settings").json()["items"]]
    assert sorted(logged) == ["alert.cooldown_seconds", "alert.notify_hold", "alert.security_alert_level"]
    # saved: a restarted backend loads the same values
    client.__exit__(None, None, None)
    c2 = make_client(settings, clock)
    try:
        a = c2.get("/api/settings").json()["alerts"]
        assert a["notify_hold"] is False and a["security_alert_level"] == "medium" and a["cooldown_seconds"] == 300.0
    finally:
        c2.__exit__(None, None, None)


def test_alert_prefs_decide_which_events_send_messages(client):
    ev = client.app_.state.events
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 1})
    assert [r["status"] for r in sent_for(client, "unknown_person")] == ["not_configured"]  # default: notified (and honest)
    client.patch("/api/settings/alerts", json={"notify_unknown_person": False}, headers=ADMIN)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 2})
    assert len(sent_for(client, "unknown_person")) == 1  # recorded as an event, but no message
    assert len(client.get("/api/events?type=unknown_person").json()["items"]) == 2

    ev.emit("security_alert", "warning", "Unknown visitor at night", data={"fingerprint": "m1"})
    assert sent_for(client, "security_alert") == []  # default level "high": medium findings are not sent
    client.patch("/api/settings/alerts", json={"security_alert_level": "medium"}, headers=ADMIN)
    ev.emit("security_alert", "warning", "Unknown visitor at night", data={"fingerprint": "m2"})
    assert len(sent_for(client, "security_alert")) == 1
    client.patch("/api/settings/alerts", json={"security_alert_level": "off"}, headers=ADMIN)
    ev.emit("security_alert", "critical", "Repeated failed attempts", data={"fingerprint": "h1"})
    assert len(sent_for(client, "security_alert")) == 1


def test_cooldown_preference_is_used(client):
    ev = client.app_.state.events
    client.patch("/api/settings/alerts", json={"cooldown_seconds": 60}, headers=ADMIN)
    for _ in range(2):
        ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 9})
    assert len(sent_for(client, "unknown_person")) == 1
    client.clock.advance(61)
    ev.emit("unknown_person", "critical", "Unknown person detected", camera_id="front-door", data={"track_id": 9})
    assert len(sent_for(client, "unknown_person")) == 2


# ------------------------------------------------------------ camera
def test_camera_frame_rate_validated_saved_and_sent_to_the_camera(client):
    for bad in (0, 11, 7.5, True, "5"):
        assert client.patch("/api/settings/camera", json={"frame_rate": bad}, headers=ADMIN).status_code == 422, bad
    assert remote(client).patch("/api/settings/camera", json={"frame_rate": 3}).status_code == 401
    assert client.patch("/api/settings/camera", json={"frame_rate": 3}, headers=ADMIN).json() == {"frame_rate": 3, "frame_rate_range": [1, 10]}
    ready, _ = stream(client, [])
    assert ready["frame_rate"] == 3
    assert client.get("/api/settings").json()["camera"]["frame_rate"] == 3


# ------------------------------------------------------------ admin
def test_admin_check(settings, clock, client):
    assert remote(client).get("/api/settings/admin-check").status_code == 401
    assert remote(client).get("/api/settings/admin-check", headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert client.get("/api/settings/admin-check").json() == {"ok": True}  # this laptop: no token needed
    assert client.get("/api/settings/admin-check", headers=ADMIN).json() == {"ok": True}
    c = make_client(replace(settings, admin_token=None, db_path=settings.data_dir / "other.db"), clock)
    try:
        assert remote(c).get("/api/settings/admin-check", headers=ADMIN).status_code == 503
        assert c.get("/api/settings").json()["admin"]["admin_token_set"] is False
    finally:
        c.__exit__(None, None, None)


def test_settings_changes_are_admin_only_and_cannot_unlock(client):
    for route in client.app_.routes:
        path, methods = getattr(route, "path", ""), getattr(route, "methods", set()) or set()
        if path.startswith("/api/settings") and methods - {"GET", "HEAD"}:
            assert remote(client).request(sorted(methods - {"GET", "HEAD"})[0], path, json={}).status_code == 401, path
    for body in ({"notify_hold": False}, {"security_alert_level": "off"}):
        client.patch("/api/settings/alerts", json=body, headers=ADMIN)
    client.patch("/api/settings/camera", json={"frame_rate": 1}, headers=ADMIN)
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert client.app_.state.db.query("SELECT COUNT(*) AS n FROM access_decisions")[0]["n"] == 0
