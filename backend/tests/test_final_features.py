"""Homeowner profile, unknown-visitor analytics, analytics filters, in-app AI settings, and a locked database.

Real FastAPI app, SQLite and AccessEngine; faces from the FakeAnalyzer TEST DOUBLE; the AI provider is the FakeLLM
test transport from test_intel.py (no real model is contacted).
"""

from __future__ import annotations

import json
import sqlite3
import threading
import time
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, frame, photo, remote
from test_api import ADMIN, stream


def make(settings, clock, **kw):
    return create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False, **kw)


@pytest.fixture
def client(settings, clock):
    with TestClient(make(settings, clock)) as c:
        c.clock = clock
        yield c


def reg(c, name, who):
    return c.post("/api/members/register", data={"name": name}, files={"photo": ("p.jpg", photo(who), "image/jpeg")}, headers=ADMIN).json()["member"]


# ------------------------------------------------------------------ profile

def test_profile_is_saved_validated_logged_and_kept_after_restart(settings, clock):
    with TestClient(make(settings, clock)) as c:
        assert c.get("/api/profile").json() == {"name": "", "home": "", "email": "", "phone": "", "note": ""}
        r = c.patch("/api/profile", json={"name": "  Amrutha   S ", "home": "Green Villa", "email": "amrutha@example.com"}, headers=ADMIN)
        assert r.status_code == 200 and r.json()["name"] == "Amrutha S" and r.json()["home"] == "Green Villa"
        ev = [e for e in c.get("/api/events?type=settings").json()["items"] if e["data"].get("key") == "profile"]
        assert ev and ev[0]["data"]["fields"] == ["email", "home", "name"] and "amrutha@example.com" not in json.dumps(ev)
        assert c.patch("/api/profile", json={"email": "not-an-email"}, headers=ADMIN).status_code == 422
        assert c.patch("/api/profile", json={"role": "admin"}, headers=ADMIN).status_code == 422
        assert c.patch("/api/profile", json={"name": "x" * 81}, headers=ADMIN).status_code == 422
        assert c.patch("/api/profile", json={"name": 5}, headers=ADMIN).status_code == 422
        assert remote(c).patch("/api/profile", json={"name": "Intruder"}).status_code == 401
    with TestClient(make(settings, clock)) as c2:
        assert c2.get("/api/profile").json()["name"] == "Amrutha S"


# ------------------------------------------------------------------ unknown visitors and filters

def test_unknown_visitors_group_retries_into_visits(client):
    reg(client, "Amrutha S", "amrutha")
    stream(client, [frame("stranger")] * 4)       # attempt 1
    client.clock.advance(60)
    stream(client, [frame("stranger")] * 4)       # 1 minute later: same visit
    client.clock.advance(3600)
    stream(client, [frame("stranger")] * 4)       # an hour later: a new visit
    client.clock.advance(60)
    stream(client, [frame("amrutha_close")] * 3)  # a member: not an unknown visitor
    u = client.get("/api/analytics?range=7d").json()["unknown_visitors"]
    assert u["attempts"] == 3 and u["visits"] == 2 and u["largest_visit_attempts"] == 2
    assert sum(b["visits"] for b in u["by_bucket"]) == 2
    assert client.get("/api/analytics?range=24h").json()["unknown_visitors"]["visits"] == 2
    assert client.get("/api/analytics?range=30d").json()["unknown_visitors"]["attempts"] == 3


def test_filters_by_member_outcome_and_text_match_the_database(client):
    a = reg(client, "Amrutha S", "amrutha")
    reg(client, "Ravi", "ravi")
    stream(client, [frame("amrutha_close")] * 3)
    client.clock.advance(60)
    stream(client, [frame("ravi")] * 3)
    client.clock.advance(60)
    stream(client, [frame("stranger")] * 4)
    get = lambda q: client.get(f"/api/analytics?range=7d&{q}").json()  # noqa: E731
    assert get("")["totals"]["total"] == 3
    only_a = get(f"member={a['id']}")
    assert only_a["totals"] == {"total": 1, "authorized": 1, "denied": 0, "suspicious": 0, "hold": 0} and only_a["filters"]["member"] == str(a["id"])
    assert get("member=unknown")["totals"]["suspicious"] == 1 and get("member=unknown")["totals"]["total"] == 1
    assert get("outcome=allowed")["totals"]["total"] == 2
    assert get("outcome=suspicious")["unknown_visitors"]["visits"] == 1
    assert get("q=ravi")["totals"]["total"] == 1 and get("q=nobody-like-this")["totals"]["total"] == 0
    assert client.get("/api/analytics?range=7d&member=1%20OR%201").status_code == 422
    assert client.get("/api/analytics?range=7d&outcome=ALLOW").status_code == 422
    csv = client.get(f"/api/analytics/export.csv?range=7d&member={a['id']}").text
    assert "summary,range 7d" in csv and ",1,1,0,0,0," in csv
    assert client.get("/api/analytics/report.pdf?range=7d&outcome=allowed").content.startswith(b"%PDF")


# ------------------------------------------------------------------ in-app AI settings

def test_ai_settings_are_applied_saved_to_env_and_the_key_is_never_returned(settings, clock, tmp_path):
    from test_intel import FakeLLM

    env = tmp_path / ".env"
    s = replace(settings, env_file=env)
    fake = FakeLLM((200, {"choices": [{"message": {"content": "OK"}}]}))
    from app.intel import llm as intel_llm

    app = make(s, clock, llm_factory=lambda st: intel_llm.from_settings(st, transport=fake))
    with TestClient(app) as c:
        assert c.get("/api/intel/config", headers=ADMIN).json()["status"]["configured"] is False
        r = c.put("/api/intel/config", json={"base_url": "https://api.example.com/v1/", "model": "gpt-x", "api_key": "sk-secret-123456"}, headers=ADMIN)
        assert r.status_code == 200, r.text
        v = r.json()
        assert v["base_url"] == "https://api.example.com/v1" and v["model"] == "gpt-x" and v["api_key_set"] is True and v["status"]["configured"] is True
        assert "sk-secret-123456" not in r.text and "sk-secret-123456" not in c.get("/api/intel/config", headers=ADMIN).text
        assert "sk-secret-123456" not in json.dumps(c.get("/api/events?limit=50").json())
        text = env.read_text()
        assert "SHS_LLM_API_KEY=sk-secret-123456" in text and "SHS_LLM_MODEL=gpt-x" in text
        t = c.post("/api/intel/test", headers=ADMIN).json()  # the connection test goes to the new client
        assert t["chat"]["ok"] is True
        # keep the key when only the model changes; remove everything with an empty address
        c.put("/api/intel/config", json={"model": "gpt-y"}, headers=ADMIN)
        assert "SHS_LLM_API_KEY=sk-secret-123456" in env.read_text() and "SHS_LLM_MODEL=gpt-y" in env.read_text()
        off = c.put("/api/intel/config", json={"base_url": ""}, headers=ADMIN).json()
        assert off["status"]["configured"] is False and off["api_key_set"] is False and "SHS_LLM_API_KEY=\n" in env.read_text()
        # AI off: access control still works
        c.post("/api/members/register", data={"name": "A"}, files={"photo": ("p.jpg", photo("amrutha"), "image/jpeg")}, headers=ADMIN)
        c.clock = clock
        _, res = stream(c, [frame("amrutha_close")] * 3)
        assert res[2]["faces"][0]["decision"]["outcome"] == "ALLOW"


@pytest.mark.parametrize("body, msg", [
    ({"base_url": "ftp://x", "model": "m"}, "http"),
    ({"base_url": "https://x.example/v1"}, "model name"),
    ({"base_url": "https://x.example/v1", "model": "m\nSHS_ADMIN_TOKEN=evil"}, "one line"),
    ({"base_url": "https://x.example/v1", "model": "m", "api_key": 5}, "text"),
    ({"token": "x"}, "unknown"),
])
def test_bad_ai_settings_are_refused(settings, clock, tmp_path, body, msg):
    env = tmp_path / ".env"
    with TestClient(make(replace(settings, env_file=env), clock)) as c:
        r = c.put("/api/intel/config", json=body, headers=ADMIN)
        assert r.status_code == 422 and msg in r.json()["detail"], r.text
        assert not env.exists()


def test_ai_settings_need_the_token_from_other_devices(client):
    assert remote(client).get("/api/intel/config").status_code == 401
    assert remote(client).put("/api/intel/config", json={"base_url": ""}).status_code == 401


# ------------------------------------------------------------------ database locked by another program

def test_a_database_locked_by_another_program_answers_503_and_recovers(settings, clock):
    with TestClient(make(settings, clock)) as c:
        other = sqlite3.connect(settings.db_path, timeout=1, isolation_level=None)
        other.execute("BEGIN EXCLUSIVE")  # another program holds the database
        t0 = time.monotonic()
        r = c.patch("/api/access/settings", json={"relock_seconds": 10}, headers=ADMIN)
        waited = time.monotonic() - t0
        assert r.status_code == 503 and r.json()["detail"] == "database unavailable"
        assert waited < 30  # SQLite's busy timeout, then a clear answer (no hang)
        assert c.get("/api/health").json()["ok"] is True  # the backend itself still answers
        other.execute("ROLLBACK")
        other.close()
        r = c.patch("/api/access/settings", json={"relock_seconds": 10}, headers=ADMIN)
        assert r.status_code == 200 and r.json()["relock_seconds"] == 10
