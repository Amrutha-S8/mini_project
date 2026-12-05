"""Stage 4 networking: authenticated MJPEG camera view, HTTPS certificate tooling, log redaction."""

from __future__ import annotations

import logging
import ssl
import struct
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import _RedactTokens, create_app
from conftest import FakeAnalyzer, frame, remote

ADMIN = {"Authorization": "Bearer test-admin-token"}
ORIGIN = {"origin": "http://127.0.0.1:8000"}
SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"


@pytest.fixture
def app(settings, clock):
    return create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)


def ticket(c, cam="front-door"):
    r = c.post(f"/api/camera/stream-ticket?camera_id={cam}", headers=ADMIN)
    assert r.status_code == 200
    return r.json()["ticket"]


def test_stream_needs_a_ticket_even_on_this_computer(app):
    with TestClient(app) as c:
        assert remote(c).post("/api/camera/stream-ticket").status_code == 401  # other devices need the admin token to get one
        assert c.get("/api/camera/front-door/stream.mjpg").status_code == 401  # TestClient counts as loopback
        assert c.get("/api/camera/front-door/stream.mjpg?ticket=forged").status_code == 401
        t = ticket(c)
        assert c.get(f"/api/camera/back-door/stream.mjpg?ticket={t}").status_code == 401  # ticket is for one camera
        assert c.get(f"/api/camera/front-door/stream.mjpg?ticket={t}").status_code == 409  # valid, but nobody is streaming
        assert c.get(f"/api/camera/front-door/stream.mjpg?ticket={t}").status_code == 401  # single use: refused the second time


def test_ticket_expires(app, clock):
    with TestClient(app) as c:
        t = ticket(c)
        clock.advance(61)
        assert c.get(f"/api/camera/front-door/stream.mjpg?ticket={t}").status_code == 401


def test_stream_serves_live_frames_and_is_audited(app, clock):
    with TestClient(app) as c:
        with c.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
            ws.send_json({"type": "hello", "camera_id": "front-door", "width": 640, "height": 360})
            assert ws.receive_json()["type"] == "ready"
            jpeg = frame("stranger")
            ws.send_bytes(struct.pack(">II", 1, 0) + jpeg)
            ws.receive_json()
            t = ticket(c)
            r = c.get(f"/api/camera/front-door/stream.mjpg?ticket={t}&frames=1")
            assert r.status_code == 200 and r.headers["content-type"].startswith("multipart/x-mixed-replace; boundary=shsframe")
            assert r.headers["cache-control"] == "no-store"
            assert b"--shsframe\r\nContent-Type: image/jpeg" in r.content and jpeg in r.content
            assert c.get(f"/api/camera/front-door/stream.mjpg?ticket={t}&frames=1").status_code == 401  # replayed ticket
            assert app.state.camera is not None
        # camera stopped: no stale frame is served
        assert c.get(f"/api/camera/front-door/stream.mjpg?ticket={ticket(c)}").status_code == 409
        audit = c.get("/api/system/logs", headers=ADMIN).json()["audit"]
        assert any(a["action"] == "camera_stream" for a in audit)
        # viewing never created decisions beyond what the camera itself produced
        assert c.get("/api/door").json()["state"] == "LOCKED"


def test_wrong_tickets_are_throttled(app):
    with TestClient(app) as c:
        for _ in range(10):
            c.get("/api/camera/front-door/stream.mjpg?ticket=wrong")
        assert c.get("/api/camera/front-door/stream.mjpg?ticket=wrong").status_code == 429


def test_tickets_are_redacted_from_logs():
    rec = logging.LogRecord("uvicorn.access", logging.INFO, "", 0, '"GET /api/camera/front-door/stream.mjpg?ticket=abc123SECRET HTTP/1.1" 200', (), None)
    _RedactTokens().filter(rec)
    assert "abc123SECRET" not in rec.getMessage() and "ticket=[redacted]" in rec.getMessage()


def test_certificate_tool_makes_a_valid_tls_certificate(tmp_path):
    sys.path.insert(0, str(SCRIPTS))
    import make_cert

    cert, key, names = make_cert.main(["shs.local", "192.168.1.20"], tmp_path)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(cert, key)  # Python's TLS accepts the pair
    info = ssl._ssl._test_decode_cert(str(cert))  # type: ignore[attr-defined]
    alt = dict.fromkeys(v for _, v in info["subjectAltName"])
    assert {"localhost", "127.0.0.1", "shs.local", "192.168.1.20"} <= set(alt)


def test_serve_options(monkeypatch, tmp_path):
    sys.path.insert(0, str(SCRIPTS))
    import serve

    monkeypatch.setattr(serve, "_load_dotenv", lambda p: None)
    monkeypatch.setenv("SHS_BIND_HOST", "0.0.0.0")
    monkeypatch.delenv("SHS_SSL_CERTFILE", raising=False)
    monkeypatch.delenv("SHS_SSL_KEYFILE", raising=False)
    assert serve.options() == {"host": "0.0.0.0", "port": 8000, "proxy_headers": False}
    monkeypatch.setenv("SHS_SSL_CERTFILE", str(tmp_path / "missing.pem"))
    with pytest.raises(SystemExit):
        serve.options()  # only one of the two set, or a missing file, stops with a clear message


# ------------------------------------------------------------------ another device on the home network
# The sandbox cannot open non-loopback connections, so the client address is set to a LAN address instead.
LAN = ("192.168.1.50", 50123)


@pytest.fixture
def lan_app(make_settings, clock):
    s = make_settings(allowed_hosts=("127.0.0.1", "localhost", "192.168.1.20", "testserver"),
                      allowed_origins=("https://192.168.1.20:8000",))
    return create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)


def test_other_device_needs_the_token_for_everything(lan_app):
    with TestClient(lan_app, client=LAN, base_url="https://192.168.1.20:8000") as c:
        assert c.get("/api/health").status_code == 200  # only liveness is public
        for path in ("/api/members", "/api/events", "/api/door", "/api/security/events", "/api/analytics", "/api/settings",
                     "/api/intel/status", "/api/system/health"):
            assert c.get(path).status_code == 401, path
            assert c.get(path, headers=ADMIN).status_code == 200, path
        assert c.get("/api/members", headers={"Authorization": "Bearer wrong"}).status_code == 401
        h = c.get("/api/system/health", headers=ADMIN).json()["network"]
        assert h["scheme"] == "https" and h["client_is_local"] is False and h["lan_ready"] is True
        assert c.get("/api/health", headers={"host": "evil.example"}).status_code == 400  # DNS rebinding


def test_other_device_websockets_need_token_and_allowed_origin(lan_app):
    with TestClient(lan_app, client=LAN, base_url="https://192.168.1.20:8000") as c:
        good = {"origin": "https://192.168.1.20:8000"}
        for url, headers in (("/ws/events", good), ("/ws/events?token=wrong", good), ("/ws/events?token=test-admin-token", {"origin": "https://evil.example"})):
            with pytest.raises(Exception):
                with c.websocket_connect(url, headers=headers) as ws:
                    ws.receive_json()
        with c.websocket_connect("/ws/events?token=test-admin-token", headers=good) as ws:
            pass  # accepted


def test_other_device_camera_stream_flow(lan_app):
    with TestClient(lan_app, client=LAN, base_url="https://192.168.1.20:8000") as c:
        assert c.post("/api/camera/stream-ticket").status_code == 401
        t = c.post("/api/camera/stream-ticket", headers=ADMIN).json()
        assert c.get("/api/camera/front-door/stream.mjpg").status_code == 401
        assert c.get(t["url"]).status_code == 409  # ticket accepted; laptop camera not running


def test_viewer_slots_cannot_leak():
    from app.streaming import STREAM_MAX_S, Viewers

    t = [0.0]
    v = Viewers(limit=3, clock=lambda: t[0])
    leases = [v.acquire() for _ in range(3)]
    assert all(leases) and v.acquire() is None
    v.release(leases[0])
    assert v.acquire() is not None and v.acquire() is None  # released slot is reusable, limit holds
    t[0] += STREAM_MAX_S + 31  # clients vanished before their streams ever started: leases expire
    assert v.n == 0 and v.acquire() is not None


def test_ticket_single_use_and_signature():
    from app.streaming import StreamTickets

    st = StreamTickets(clock=lambda: 1000.0)
    t, _ = st.issue("front-door")
    assert st.check(t, "front-door") and not st.check(t, "front-door")
    other = StreamTickets(clock=lambda: 1000.0)
    t2, _ = other.issue("front-door")
    assert not st.check(t2, "front-door")  # signed by another backend process
