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
            if p == "/api/notifications/whatsapp/cloud/webhook":
                assert c.get(p).status_code == 404, "Cloud webhook is public only while its provider is enabled"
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
        public = {"/api/notifications/whatsapp/cloud/webhook"}  # Meta verifies signed requests in this public callback
        for method, path in changes:
            if path in public:
                assert c.request(method, path).status_code == 404  # disabled provider exposes no webhook behavior
                continue
            url = path.replace("{member_id}", "1").replace("{face_id}", "1").replace("{hold_id}", "1").replace("{inv_id}", "1")
            r = c.request(method, url)
            if path == "/api/access/holds/{hold_id}/resolve":
                assert r.status_code == 401, (method, path, r.status_code)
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


def test_mobile_pairing_cookie_approves_without_token_and_enforces_security(make_settings, clock):
    """One-time pairing QR exchanges a random code for a signed HttpOnly cookie without exposing SHS_ADMIN_TOKEN."""
    from app.admin_auth import COOKIE_NAME

    app = make(make_settings, clock, public_base_url="https://door.example.net",
               allowed_hosts=("127.0.0.1", "localhost", "testserver", "door.example.net"))
    with TestClient(app) as local:
        # Pairing code creation requires admin (remote without auth is refused).
        assert remote(local).post("/api/admin/pair-code").status_code == 401
        issued = local.post("/api/admin/pair-code")
        assert issued.status_code == 200
        body = issued.json()
        assert TOKEN not in str(body)
        assert "/#/pair/" in body["url"]
        code = body["url"].split("/#/pair/", 1)[1]

        # Cross-site POST redemption is refused.
        phone = TestClient(app, base_url="https://door.example.net")
        assert phone.post(f"/api/admin/pair/{code}", headers={"origin": "https://evil.example"}).status_code == 403

        # Valid redemption sets a Secure HttpOnly SameSite=Lax cookie and never returns the token.
        paired = phone.post(f"/api/admin/pair/{code}", headers={"origin": "https://door.example.net"})
        assert paired.status_code == 200 and paired.json()["paired"] is True
        assert TOKEN not in paired.text
        set_cookie = paired.headers.get("set-cookie", "").lower()
        assert COOKIE_NAME in set_cookie and "httponly" in set_cookie and "samesite=lax" in set_cookie and "secure" in set_cookie

        # Replay of the same pairing code fails.
        assert phone.post(f"/api/admin/pair/{code}", headers={"origin": "https://door.example.net"}).status_code == 401

        # Create a real pending HOLD and approval link.
        with app.state.db.tx() as cur:
            hold_id = cur.execute(
                "INSERT INTO access_decisions (created_at, outcome, kind, reason, camera_id, track_id, hold_state, actor) "
                "VALUES (?,?,?,?,?,?,?,?)",
                (clock(), "HOLD", "AUTO", "unknown face", "front-door", 1, "pending", "access-engine"),
            ).lastrowid
        links = app.state.approvals.issue(hold_id, clock() + 300)
        approve_tok = links["approve"]

        # Unauthenticated remote phone still gets 401 on GET and POST.
        anon = TestClient(app, base_url="https://door.example.net")
        assert anon.get(f"/api/approvals/{approve_tok}").status_code == 401
        assert anon.post(f"/api/approvals/{approve_tok}", json={"action": "approve"}).status_code == 401

        # Paired phone opens GET without any Authorization header or token prompt.
        view = phone.get(f"/api/approvals/{approve_tok}")
        assert view.status_code == 200 and view.json()["hold_id"] == hold_id
        # GET never unlocks the door.
        assert app.state.door.snapshot()["state"] == "LOCKED"

        # CSRF check: cookie-authenticated POST from wrong Origin is blocked, door stays LOCKED.
        assert phone.post(f"/api/approvals/{approve_tok}", json={"action": "approve"},
                          headers={"origin": "https://evil.example"}).status_code == 401
        assert app.state.door.snapshot()["state"] == "LOCKED"

        # Valid same-origin POST approves via AccessEngine and unlocks VirtualDoor.
        ok = phone.post(f"/api/approvals/{approve_tok}", json={"action": "approve"},
                        headers={"origin": "https://door.example.net"})
        assert ok.status_code == 200 and ok.json()["result"]["outcome"] == "ALLOW"
        assert app.state.door.snapshot()["state"] == "UNLOCKED"

        # Duplicate click is refused (409).
        assert phone.post(f"/api/approvals/{approve_tok}", json={"action": "approve"},
                          headers={"origin": "https://door.example.net"}).status_code == 409


def test_mobile_pairing_code_expiry_and_admin_login_cookie(make_settings, clock):
    """Expired pairing codes fail; /api/admin/login validates token, throttles guesses, and sets HttpOnly cookie."""
    app = make(make_settings, clock, public_base_url="https://door.example.net",
               allowed_hosts=("127.0.0.1", "localhost", "testserver", "door.example.net"))
    with TestClient(app) as local:
        code = local.post("/api/admin/pair-code").json()["url"].split("/#/pair/", 1)[1]
        clock.advance(301)
        phone = TestClient(app, base_url="https://door.example.net")
        assert phone.post(f"/api/admin/pair/{code}", headers={"origin": "https://door.example.net"}).status_code == 401

        assert phone.post("/api/admin/login", json={"token": "wrong"}, headers={"origin": "https://door.example.net"}).status_code == 401
        assert phone.post("/api/admin/login", json={}, headers={"origin": "https://door.example.net"}).status_code == 401
        ok = phone.post("/api/admin/login", json={"token": TOKEN}, headers={"origin": "https://door.example.net"})
        assert ok.status_code == 200 and TOKEN not in ok.text
        assert phone.get("/api/health").json()["paired"] is True
        assert phone.get("/api/members").status_code == 200
        # Behind a proxy rewriting scheme to http, Origin: https://door.example.net must still pass CSRF.
        assert phone.patch("/api/settings/alerts", json={}, headers={
            "origin": "https://door.example.net",
            "x-forwarded-proto": "https",
        }).status_code == 200
