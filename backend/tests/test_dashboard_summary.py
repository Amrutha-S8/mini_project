"""Page 1 Dashboard: GET /api/dashboard/summary and the database flag in /api/health.

Real FastAPI app, database and AccessEngine; faces from the FakeAnalyzer TEST DOUBLE (conftest.py).
"""

from __future__ import annotations

import json
import struct

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, frame, photo, remote
from test_api import ADMIN, stream


@pytest.fixture
def client(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        c.clock = clock
        yield c


def summary(c, rng="today", **kw):
    r = c.get(f"/api/dashboard/summary?range={rng}", **kw)
    assert r.status_code == 200, r.text
    return r.json()


def register(c, name="Amrutha S", who="amrutha", relation="Self (Homeowner)"):
    r = c.post("/api/members/register", data={"name": name, "relation": relation}, files={"photo": ("p.jpg", photo(who), "image/jpeg")}, headers=ADMIN)
    assert r.status_code == 201
    return r.json()["member"]


def test_empty_database_gives_zeros_not_errors(client):
    s = summary(client)
    assert s["access"] == {"total": 0, "authorized": 0, "denied": 0, "suspicious": 0, "hold": 0}
    assert s["alerts"] == 0 and s["tamper"]["total"] == 0 and s["pending_holds"] == {"count": 0, "oldest_at": None}
    assert s["members"] == {"total": 0, "active": 0, "enrolled": 0}
    assert s["camera"]["connected"] is False and s["camera"]["sessions"] == 0
    assert s["recognition"]["ready"] is True and s["door"]["state"] == "LOCKED"


def test_counts_follow_real_access_decisions(client):
    me = register(client)
    register(client, "Ravi", "ravi", "Father")
    client.patch(f"/api/members/{me['id']}", json={"active": True}, headers=ADMIN)
    stream(client, [frame("amrutha_close")] * 3)          # ALLOW
    client.clock.advance(30)
    stream(client, [frame("stranger")] * 4)                # HOLD: unknown face waits for approval
    client.clock.advance(30)
    stream(client, [frame("amrutha_uncertain")] * 3)       # HOLD, pending
    s = summary(client)
    assert s["access"]["authorized"] == 1 and s["access"]["suspicious"] == 1 and s["access"]["hold"] == 1
    assert s["access"]["total"] == 3
    assert s["pending_holds"]["count"] == 2 and s["pending_holds"]["oldest_at"] is not None  # the visitor's request + the HOLD
    assert s["members"] == {"total": 2, "active": 2, "enrolled": 2}
    assert s["alerts"] >= 2  # the unknown face and the HOLD are warnings/critical
    # the same numbers as the existing endpoints
    stats = client.get("/api/access/stats?range=today").json()
    assert {k: s["access"][k] for k in ("total", "authorized", "denied", "suspicious", "hold")} == {k: stats[k] for k in ("total", "authorized", "denied", "suspicious", "hold")}


def test_ranges_and_validation(client):
    register(client)
    stream(client, [frame("amrutha_close")] * 3)
    client.clock.advance(3 * 86400)  # three days later
    assert summary(client, "today")["access"]["total"] == 0
    assert summary(client, "7d")["access"]["total"] == 1
    assert summary(client, "30d")["access"]["total"] == 1
    assert client.get("/api/dashboard/summary?range=year").status_code == 422


def test_camera_is_connected_only_while_a_camera_streams(client):
    with client.websocket_connect("/ws/camera", headers={"origin": "http://127.0.0.1:5173"}) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door", "label": "Laptop webcam"})
        ws.receive_json()
        ws.send_bytes(struct.pack(">II", 1, 0) + frame())
        ws.receive_json()
        s = summary(client)
        assert s["camera"]["connected"] is True and s["camera"]["sessions"] == 1 and s["camera"]["label"] == "Laptop webcam"
        assert s["camera"]["streaming"] is True
        client.clock.advance(10)
        assert summary(client)["camera"]["streaming"] is False  # connected, but no frame for 10 s
    assert summary(client)["camera"]["connected"] is False


def test_recognition_unavailable_is_reported_with_its_reason(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (None, "models missing (test)"), clock=clock, background=False)
    with TestClient(app) as c:
        r = summary(c)["recognition"]
        assert r["ready"] is False and r["reason"] == "models missing (test)"


def test_tamper_counts_liveness_failures_and_wrong_token_bursts(client):
    db = client.app.state.db
    with db.tx() as c:
        c.execute("INSERT INTO access_decisions (created_at, outcome, kind, reason, hold_state, actor) VALUES (?,?,?,?,?,?)",
                  (client.clock(), "HOLD", "AUTO", "Amrutha recognized, but liveness not confirmed (flat); homeowner approval needed", "expired", "access-engine"))
    other = remote(client)
    for _ in range(11):
        other.patch("/api/access/settings", json={}, headers={"Authorization": "Bearer wrong"})
    t = summary(client)["tamper"]
    assert t == {"total": 2, "liveness_failed": 1, "wrong_admin_tokens": 1, "camera": 0, "untrusted_context": 0}


def test_database_failure_is_503_not_backend_offline(client, monkeypatch):
    db = client.app.state.db

    def broken(*a, **k):
        raise RuntimeError("disk I/O error (test)")

    monkeypatch.setattr(db, "one", broken)
    r = client.get("/api/dashboard/summary")
    assert r.status_code == 503 and r.json()["detail"] == "database unavailable"
    h = client.get("/api/health").json()
    assert h["ok"] is True and h["database"] is False  # the backend answers; only the database is down


def test_health_reports_the_database(client):
    assert client.get("/api/health").json()["database"] is True


def test_summary_contains_no_secrets(settings, clock):
    from dataclasses import replace

    s = replace(settings, homeowner_phone="+919812345678", msg91_authkey="tw-secret-auth-token", smtp_password="smtp-secret-pw", llm_api_key="sk-secret-llm-key")
    app = create_app(s, analyzer_factory=lambda x: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        text = json.dumps(c.get("/api/dashboard/summary").json())
    for secret in ("test-admin-token", "+919812345678", "9812345678", "tw-secret-auth-token", "sk-secret-llm-key"):
        assert secret not in text


def test_other_devices_need_the_token(client):
    assert remote(client).get("/api/dashboard/summary").status_code == 401
    assert remote(client).get("/api/dashboard/summary", headers=ADMIN).status_code == 200
