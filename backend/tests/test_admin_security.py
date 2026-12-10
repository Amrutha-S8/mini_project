"""Shared admin token review: strict mode, no token in any response, throttling, every change protected."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, remote

TOKEN = "test-admin-token"
ADMIN = {"Authorization": f"Bearer {TOKEN}"}
ORIGIN = {"origin": "http://127.0.0.1:8000"}


def make(make_settings, clock, **kw):
    return create_app(make_settings(**kw), analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)


def get_routes(app):
    return sorted({r.path for r in app.routes if "GET" in getattr(r, "methods", set()) and "{" not in r.path and r.path.startswith("/api/")})


def test_no_get_endpoint_returns_the_token(make_settings, clock):
    app = make(make_settings, clock)
    with TestClient(app) as c:
        paths = get_routes(app)
        assert len(paths) > 20
        for p in paths:
            r = c.get(p, headers=ADMIN, params={"q": "x"} if p.endswith("/search") else None)
            assert TOKEN not in r.text, p


def test_strict_mode_requires_the_token_on_this_computer_too(make_settings, clock):
    app = make(make_settings, clock, loopback_trusted=False)
    with TestClient(app) as c:
        assert c.get("/api/health").json()["token_for_reading"] is True  # the page knows to ask for it
        for p in get_routes(app):
            if p in ("/api/health",):
                continue
            assert c.get(p).status_code in (401, 422), p  # 422 only for routes with required query parameters
        assert c.get("/api/members", headers=ADMIN).status_code == 200
        with pytest.raises(Exception):
            with c.websocket_connect("/ws/events", headers=ORIGIN) as ws:
                ws.receive_json()
        with c.websocket_connect(f"/ws/events?token={TOKEN}", headers=ORIGIN):
            pass


def test_default_mode_this_laptop_needs_no_token_other_devices_need_it_for_every_change(make_settings, clock):
    app = make(make_settings, clock)
    with TestClient(app) as c:
        assert c.get("/api/members").status_code == 200
        assert c.patch("/api/settings/alerts", json={}).status_code == 200  # this laptop: no token
        c = remote(c)
        changes = [(m, r.path) for r in app.routes for m in getattr(r, "methods", set())
                   if m in ("POST", "PUT", "PATCH", "DELETE") and r.path.startswith("/api/")]
        public: set[str] = set()  # the MSG91 / Meta webhooks were removed: no public notification route
        for method, path in changes:
            if path in public:
                continue
            url = path.replace("{member_id}", "1").replace("{face_id}", "1").replace("{hold_id}", "1").replace("{inv_id}", "1")
            r = c.request(method, url)
            if path == "/api/access/holds/{hold_id}/resolve":  # closed for everyone: answering is only by WhatsApp link
                assert r.status_code == 410, (method, path, r.status_code)
                continue
            assert r.status_code == 401, (method, path, r.status_code)


def test_wrong_tokens_are_throttled_and_logged_once(make_settings, clock):
    app = make(make_settings, clock)
    with TestClient(app) as local:
        c = remote(local)
        for _ in range(10):
            assert c.patch("/api/settings/alerts", json={}, headers={"Authorization": "Bearer guess"}).status_code == 401
        assert c.patch("/api/settings/alerts", json={}, headers=ADMIN).status_code == 429  # even the right token, for 5 min
        warnings = [e for e in local.get("/api/events?limit=50").json()["items"] if "wrong admin tokens" in e["message"]]
        assert len(warnings) == 1


def test_no_admin_token_allows_changes_only_from_this_laptop(make_settings, clock):
    app = make(make_settings, clock, admin_token=None)
    with TestClient(app) as c:
        assert c.patch("/api/settings/alerts", json={}).status_code == 200
        r = remote(c).patch("/api/settings/alerts", json={}, headers=ADMIN)
        assert r.status_code == 503 and "SHS_ADMIN_TOKEN" in r.json()["detail"]


def test_requests_through_the_public_address_are_never_local(make_settings, clock):
    """A tunnel on this laptop connects from 127.0.0.1; requests arriving with the public Host must still need the token."""
    app = make(make_settings, clock, public_base_url="https://door.example.net",
               allowed_hosts=("127.0.0.1", "localhost", "testserver", "door.example.net"))
    with TestClient(app) as c:
        assert c.get("/api/members").status_code == 200  # Host: testserver, from this computer
        assert c.get("/api/members", headers={"host": "door.example.net"}).status_code == 401
        assert c.get("/api/members", headers={"host": "door.example.net", **ADMIN}).status_code == 200
        with pytest.raises(Exception):
            with c.websocket_connect("/ws/events", headers={"host": "door.example.net", **ORIGIN}) as ws:
                ws.receive_json()


@pytest.mark.parametrize("header", ["X-Forwarded-For", "Forwarded", "Cf-Connecting-Ip", "X-Real-Ip"])
def test_proxied_requests_from_this_computer_need_the_token(make_settings, clock, header):
    """A tunnel that rewrites Host to 127.0.0.1 still adds forwarding headers: such requests are remote."""
    app = make(make_settings, clock)
    with TestClient(app) as c:
        assert c.get("/api/members", headers={header: "203.0.113.9"}).status_code == 401
        assert c.get("/api/members", headers={header: "203.0.113.9", **ADMIN}).status_code == 200
