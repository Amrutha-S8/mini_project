"""Option A: the browser on this laptop makes changes without the admin token; everything else still needs it.

"This laptop" = a loopback client (the default TestClient address counts as one) with SHS_LOOPBACK_TRUSTED=1,
that is not arriving through a tunnel/proxy, and whose browser request comes from one of the app's own origins.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import whatsapp_answer, FakeAnalyzer, frame, photo, remote
from test_api import stream

TOKEN = "test-admin-token"
ADMIN = {"Authorization": f"Bearer {TOKEN}"}
APP_ORIGIN = {"origin": "http://127.0.0.1:8000", "sec-fetch-site": "same-origin"}  # what the app's own page sends


def make(make_settings, clock, **kw):
    return create_app(make_settings(**kw), analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)


@pytest.fixture
def client(make_settings, clock):
    with TestClient(make(make_settings, clock)) as c:
        c.clock = clock  # used by test_api.stream
        yield c


def members(c):
    return [m["name"] for m in c.get("/api/members").json()["items"]]


def test_the_app_on_this_laptop_changes_things_without_a_token(client):
    r = client.post("/api/members/register", data={"name": "Amrutha S", "relation": "Self"},
                    files={"photo": ("me.jpg", photo("amrutha"), "image/jpeg")}, headers=APP_ORIGIN)
    assert r.status_code == 201 and r.json()["enrollment"]["enrolled"] is True
    assert client.patch("/api/access/settings", json={"relock_seconds": 10}, headers=APP_ORIGIN).status_code == 200
    assert client.patch("/api/settings/alerts", json={"notify_hold": False}, headers=APP_ORIGIN).status_code == 200
    assert client.get("/api/settings/admin-check").json() == {"ok": True}
    assert members(client) == ["Amrutha S"]


def test_hold_approval_needs_the_admin_token_even_here_manual_unlock_does_not(client):
    client.post("/api/members/register", data={"name": "Amrutha S"}, files={"photo": ("me.jpg", photo("amrutha"), "image/jpeg")})
    _, res = stream(client, [frame("amrutha_uncertain")] * 3)
    hold = res[2]["faces"][0]["decision"]
    assert hold["outcome"] == "HOLD"
    # a visitor decision needs the admin token also on this laptop (any local program could otherwise answer it)
    assert whatsapp_answer(client, hold['id'], "ALLOW", headers=APP_ORIGIN).status_code == 401
    assert client.post("/api/access/manual-unlock", json={"note": "letting the plumber in"}, headers=APP_ORIGIN).status_code == 409  # waits
    r = whatsapp_answer(client, hold['id'], "ALLOW", headers={**APP_ORIGIN, "Authorization": "Bearer test-admin-token"})
    assert r.status_code == 200 and r.json()["kind"] == "MANUAL"  # AccessEngine still records the ALLOW first
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    r = client.post("/api/access/manual-unlock", json={"note": "letting the plumber in"}, headers=APP_ORIGIN)
    assert r.status_code == 200 and r.json()["decision"]["kind"] == "MANUAL"


@pytest.mark.parametrize("headers", [
    {"origin": "https://evil.example"},                       # another website open in the same browser
    {"origin": "null"},                                        # a page opened from a file:// or a sandboxed frame
    {"origin": "http://127.0.0.1:9999"},                       # another program's web page on this laptop
    {"sec-fetch-site": "cross-site"},                          # a cross-site request without Origin
], ids=["other-website", "file-page", "other-local-port", "cross-site-fetch"])
def test_other_web_pages_on_this_laptop_still_cannot_change_anything(client, headers):
    # a plain HTML form post: browsers send it without a CORS preflight, so the backend itself must refuse it
    r = client.post("/api/members/register", data={"name": "Intruder"}, headers=headers)
    assert r.status_code == 401
    r = client.post("/api/access/manual-unlock", json={"note": "open up"}, headers=headers)
    assert r.status_code == 401
    assert members(client) == [] and client.get("/api/door").json()["state"] == "LOCKED"
    assert client.post("/api/members", json={"name": "X"}, headers={**headers, **ADMIN}).status_code == 201  # with the token: allowed


@pytest.mark.parametrize("headers", [{"x-forwarded-for": "203.0.113.9"}, {"forwarded": "for=203.0.113.9"}, {"cf-connecting-ip": "203.0.113.9"}])
def test_requests_through_a_tunnel_on_this_laptop_still_need_the_token(client, headers):
    assert client.post("/api/access/manual-unlock", json={"note": "open up"}, headers=headers).status_code == 401
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_requests_through_the_public_address_still_need_the_token(make_settings, clock):
    app = make(make_settings, clock, public_base_url="https://door.example.net",
               allowed_hosts=("127.0.0.1", "localhost", "testserver", "door.example.net"))
    with TestClient(app) as c:
        assert c.post("/api/access/manual-unlock", json={"note": "open up"}, headers={"host": "door.example.net"}).status_code == 401
        assert c.get("/api/door").json()["state"] == "LOCKED"


def test_other_devices_still_need_the_token(client):
    other = remote(client)
    assert other.post("/api/members", json={"name": "X"}).status_code == 401
    assert other.post("/api/access/manual-unlock", json={"note": "open up"}).status_code == 401
    assert other.get("/api/members").status_code == 401  # reads too
    assert other.post("/api/members", json={"name": "X"}, headers=ADMIN).status_code == 201
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_strict_mode_still_needs_the_token_on_this_laptop(make_settings, clock):
    with TestClient(make(make_settings, clock, loopback_trusted=False)) as c:
        assert c.post("/api/members", json={"name": "X"}, headers=APP_ORIGIN).status_code == 401
        assert c.get("/api/health").json()["token_for_changes"] is True
        assert c.post("/api/members", json={"name": "X"}, headers=ADMIN).status_code == 201


def test_without_any_token_configured_this_laptop_works_and_other_devices_are_refused(make_settings, clock):
    with TestClient(make(make_settings, clock, admin_token=None)) as c:
        assert c.post("/api/members", json={"name": "X"}, headers=APP_ORIGIN).status_code == 201
        assert remote(c).post("/api/members", json={"name": "Y"}).status_code == 503
        assert c.get("/api/settings").json()["admin"]["admin_token_set"] is False
        assert members(c) == ["X"]


def test_the_page_is_told_whether_it_needs_the_token(client):
    assert client.get("/api/health").json()["token_for_changes"] is False
    assert client.get("/api/settings").json()["admin"]["changes_need_token"] is False
    other = remote(client)
    assert other.get("/api/health").json()["token_for_changes"] is True
    assert other.get("/api/settings", headers=ADMIN).json()["admin"]["changes_need_token"] is True


def test_changes_without_a_token_are_still_in_the_audit_log(client):
    client.patch("/api/access/settings", json={"relock_seconds": 10}, headers=APP_ORIGIN)
    client.patch("/api/access/settings", json={"relock_seconds": 12}, headers=ADMIN)
    audit = client.get("/api/system/logs").json()["audit"]
    actors = [a["actor"] for a in audit if a["action"] == "PATCH /api/access/settings"]
    assert sorted(actors) == ["admin@testclient", "local@testclient"]


def test_config_check_no_longer_calls_a_missing_token_an_error(settings):
    from dataclasses import replace

    from app.config_check import check

    def admin_level(s):
        return next(i.level for i in check(s, {}) if i.name == "SHS_ADMIN_TOKEN")

    assert admin_level(replace(settings, admin_token=None)) == "INFO"  # optional: only other devices need it
    assert admin_level(replace(settings, admin_token=None, loopback_trusted=False)) == "ERROR"  # strict mode needs one
