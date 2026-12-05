"""Settings page "Backend offline": the backend's own page must connect on any port; other origins still may not.

Root causes reproduced in the browser (.vt/repro_all.mjs):
* served on a port other than 8000 (the Windows guide says to use --port 8001 when 8000 is busy): the page called
  127.0.0.1:8000 (frontend) and its own Origin was not in SHS_ALLOWED_ORIGINS (backend: WebSocket 403, changes 401);
* uvicorn without a WebSocket package: every WebSocket got 404 and every page said "Backend offline".
"""

from __future__ import annotations

from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app import main as app_main
from app.config_check import check
from app.main import create_app
from conftest import FakeAnalyzer

OWN_8001 = {"origin": "http://127.0.0.1:8001", "sec-fetch-site": "same-origin"}


def make(settings, clock, **kw):
    return create_app(replace(settings, **kw), analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)


@pytest.fixture
def on_8001(settings, clock):
    """The backend serving its page at http://127.0.0.1:8001 (default SHS_ALLOWED_ORIGINS only list :8000 and :5173)."""
    with TestClient(make(settings, clock, allowed_hosts=("127.0.0.1", "localhost")), base_url="http://127.0.0.1:8001") as c:
        yield c


def test_the_page_served_on_another_port_gets_live_updates(on_8001):
    # the test client sends Host: testserver for WebSockets; a browser sends the page's host, as here
    with on_8001.websocket_connect("/ws/events", headers={"origin": "http://127.0.0.1:8001", "host": "127.0.0.1:8001"}) as ws:
        ws.send_text("ping")  # accepted: the socket is open
    assert "http://127.0.0.1:8001" not in on_8001.app.state.settings.allowed_origins


def test_the_page_served_on_another_port_can_save_settings_without_a_token(on_8001):
    r = on_8001.patch("/api/access/settings", json={"relock_seconds": 10}, headers=OWN_8001)
    assert r.status_code == 200 and r.json()["relock_seconds"] == 10
    assert on_8001.get("/api/access/settings").json()["relock_seconds"] == 10


@pytest.mark.parametrize("origin", ["https://evil.example", "http://127.0.0.1:8002", "https://127.0.0.1:8001", "null"])
def test_other_origins_are_still_refused(on_8001, origin):
    with pytest.raises(Exception):
        with on_8001.websocket_connect("/ws/events", headers={"origin": origin, "host": "127.0.0.1:8001"}) as ws:
            ws.receive_json()
    assert on_8001.patch("/api/access/settings", json={"relock_seconds": 10}, headers={"origin": origin}).status_code == 401
    assert on_8001.get("/api/access/settings").json()["relock_seconds"] == 5.0


def test_a_forged_host_cannot_make_an_origin_its_own(on_8001):
    # Host must pass TrustedHostMiddleware first, so an attacker's name in Host is refused before the origin check
    r = on_8001.patch("/api/access/settings", json={"relock_seconds": 10}, headers={"host": "evil.example", "origin": "http://evil.example"})
    assert r.status_code == 400


def test_other_devices_still_need_the_token_on_any_port(on_8001):
    other = TestClient(on_8001.app, base_url="http://127.0.0.1:8001", client=("192.168.1.50", 50000))
    assert other.patch("/api/access/settings", json={"relock_seconds": 10}, headers=OWN_8001).status_code == 401


def test_health_says_what_the_page_needs(on_8001):
    h = on_8001.get("/api/health").json()
    assert h["ok"] is True and isinstance(h["version"], str) and h["token_for_changes"] is False


def test_missing_websocket_package_is_reported(settings, monkeypatch):
    import importlib.util

    real = importlib.util.find_spec
    monkeypatch.setattr(importlib.util, "find_spec", lambda n, *a: None if n in ("websockets", "wsproto") else real(n, *a))
    assert app_main.websocket_library() is None
    item = next(i for i in check(settings, {}) if i.name == "websockets")
    assert item.level == "ERROR" and "pip install -r requirements.txt" in item.message


def test_websocket_package_is_found_when_installed(settings):
    assert app_main.websocket_library() in ("websockets", "wsproto")
    assert next(i for i in check(settings, {}) if i.name == "websockets").level == "OK"


def test_editing_member_details_is_recorded_and_pushed_to_open_pages(settings, clock):
    with TestClient(make(settings, clock)) as c:
        mid = c.post("/api/members", json={"name": "Ravi"}).json()["id"]
        with c.websocket_connect("/ws/events", headers={"origin": "http://127.0.0.1:8000"}) as ws:
            assert ws.receive_json()["type"] == "hello"
            assert c.patch(f"/api/members/{mid}", json={"name": "Ravi K"}).status_code == 200
            msg = ws.receive_json()
        assert msg["type"] == "event" and msg["event"]["type"] == "enrollment" and "Ravi K" in msg["event"]["message"]
        assert msg["event"]["data"]["changed"] == ["name"]
        assert c.patch(f"/api/members/{mid}", json={}).status_code == 200  # nothing changed: no event
        assert sum("details updated" in e["message"] for e in c.get("/api/events?type=enrollment").json()["items"]) == 1


# ------------------------------------------------------------------ Stage 1: central health states

def test_health_tells_apart_database_token_and_recognition(settings, clock):
    with TestClient(make(settings, clock)) as c:
        h = c.get("/api/health").json()
        assert h["ok"] is True and h["database"] is True and h["read_ok"] is True and h["recognition"] == {"ready": True, "reason": None}
        other = TestClient(c.app, client=("192.168.1.50", 50000))
        assert other.get("/api/health").json()["read_ok"] is False                                   # another device, no token
        assert other.get("/api/health", headers={"Authorization": "Bearer wrong"}).json()["read_ok"] is False
        assert other.get("/api/health", headers={"Authorization": "Bearer test-admin-token"}).json()["read_ok"] is True
    app = create_app(replace(settings, db_path=settings.data_dir / "b.db"), analyzer_factory=lambda s: (None, "models missing (test)"), clock=clock, background=False)
    with TestClient(app) as c:
        h = c.get("/api/health").json()
        assert h["ok"] is True and h["recognition"] == {"ready": False, "reason": "models missing (test)"}
        assert "models_dir" not in str(h) and "test-admin-token" not in str(h)


def test_a_damaged_database_file_is_503_database_unavailable_and_recovers(settings, clock):
    """Found while reproducing a database failure: SELECT 1 never reads the file, and endpoints answered a bare 500."""
    with TestClient(make(settings, clock)) as c:
        db = settings.db_path
        files = [p for p in (db, db.with_name(db.name + "-wal"), db.with_name(db.name + "-shm")) if p.exists()]
        saved = {p: p.read_bytes() for p in files}
        for p, b in saved.items():  # same files, garbage contents
            with open(p, "r+b") as h:
                h.write(b"\0" * len(b))
        try:
            assert c.get("/api/health").json()["database"] is False
            for path in ("/api/members", "/api/dashboard/summary", "/api/security/events", "/api/analytics", "/api/settings"):
                r = c.get(path)
                assert r.status_code == 503 and r.json()["detail"] == "database unavailable", (path, r.status_code)
        finally:
            for p, b in saved.items():
                with open(p, "r+b") as h:
                    h.write(b)
        assert c.get("/api/health").json()["database"] is True and c.get("/api/members").status_code == 200


def test_serve_refuses_a_busy_port_with_a_clear_message():
    import socket
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
    import serve

    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    s.listen(1)
    port = s.getsockname()[1]
    try:
        assert serve.port_in_use("127.0.0.1", port) is True
    finally:
        s.close()
    assert serve.port_in_use("127.0.0.1", port) is False
