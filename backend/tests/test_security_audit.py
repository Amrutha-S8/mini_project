"""Final security audit: fixes made before Windows testing.

* A decision cannot be forged or copied into an unlock: the seal is not an init field, and the door re-reads
  the decision row (recorded ALLOW, recent, not used before).
* Only AccessEngine writes access_decisions; no AI/LLM libraries; the door unlock call cannot be hidden.
* The API only answers to the expected Host names (DNS rebinding), refuses oversized bodies before reading them,
  throttles wrong admin tokens, hides /docs, and never logs a WebSocket ?token=.
"""

from __future__ import annotations

import dataclasses
import logging
import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.access.decision import Decision, Kind, Outcome, _SEAL, _issue
from app.access.door import DoorRefused, VirtualDoor
from app.access.engine import AccessEngine, Observation
from app.config import AccessPolicy
from app.db import Database
from app.main import _RedactTokens, create_app
from conftest import FakeAnalyzer, remote

APP = Path(__file__).resolve().parent.parent / "app"
ADMIN = {"Authorization": "Bearer test-admin-token"}


@pytest.fixture
def client(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        c.app_ = app
        yield c


def engine(clock):
    db = Database(":memory:")
    door = VirtualDoor(db, 5.0, clock=clock)
    return db, door, AccessEngine(db, door, AccessPolicy(), clock=clock)


def deny_decision(db, eng, clock):
    """A real, recorded DENY from AccessEngine (an unknown visitor's request, rejected by the homeowner)."""
    h = [Observation(clock() + i * 0.1, None, 0.1, -1, True) for i in range(3)]
    clock.advance(0.3)
    _, hold = eng.decide("cam", 7, h)
    assert hold is not None and hold.outcome is Outcome.HOLD
    d = eng.resolve_hold(hold.id, Outcome.DENY, "homeowner")
    assert d.outcome is Outcome.DENY
    return d


# ------------------------------------------------------------ decision seal and door
def test_seal_cannot_be_passed_or_copied(clock):
    with pytest.raises(TypeError):
        Decision(1, 0.0, Outcome.ALLOW, Kind.AUTO, "x", None, None, None, None, None, None, "a", _seal=_SEAL)  # type: ignore[call-arg]
    db, door, eng = engine(clock)
    d = deny_decision(db, eng, clock)
    flipped = dataclasses.replace(d, outcome=Outcome.ALLOW)  # copying drops the seal
    with pytest.raises(DoorRefused, match="recorded AccessEngine decision"):
        door.unlock(flipped)
    assert door.snapshot()["state"] == "LOCKED"


def test_door_rechecks_the_database_row(clock):
    db, door, eng = engine(clock)
    d = deny_decision(db, eng, clock)
    # even a sealed object is refused when the recorded row is not an ALLOW
    fake = _issue(**{**{f.name: getattr(d, f.name) for f in dataclasses.fields(d) if f.init}, "outcome": Outcome.ALLOW})
    with pytest.raises(DoorRefused, match="not a recorded ALLOW"):
        door.unlock(fake)
    ghost = _issue(**{**{f.name: getattr(d, f.name) for f in dataclasses.fields(d) if f.init}, "id": 999, "outcome": Outcome.ALLOW})
    with pytest.raises(DoorRefused, match="not a recorded ALLOW"):
        door.unlock(ghost)
    assert door.snapshot()["state"] == "LOCKED"


def test_a_recorded_allow_unlocks_once_and_only_while_fresh(clock):
    db, door, eng = engine(clock)
    eng.settings = lambda: __import__("app.access.settings", fromlist=["AccessSettings"]).AccessSettings()
    d = eng.manual_unlock("homeowner", "audit test")
    assert door.snapshot()["state"] == "UNLOCKED"
    door.lock("test")
    with pytest.raises(DoorRefused, match="already been used"):
        door.unlock(d)  # replaying the same decision
    d2 = eng.manual_unlock("homeowner", "second")
    door.lock("test")
    db.query("SELECT 1")
    with db.tx() as c:  # pretend the ALLOW was recorded long ago and never used
        c.execute("DELETE FROM door_state_log WHERE decision_id = ?", (d2.id,))
        c.execute("UPDATE access_decisions SET created_at = created_at - 120 WHERE id = ?", (d2.id,))
    with pytest.raises(DoorRefused, match="too old"):
        door.unlock(d2)
    assert door.snapshot()["state"] == "LOCKED"


def test_door_stays_locked_if_its_audit_row_cannot_be_written(clock):
    db, door, eng = engine(clock)
    with db.tx() as c:
        c.execute("CREATE TRIGGER no_log BEFORE INSERT ON door_state_log WHEN NEW.state = 'UNLOCKED' BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    with pytest.raises(Exception):
        eng.manual_unlock("homeowner", "audit test")
    assert door.state == "LOCKED"


# ------------------------------------------------------------ static rules
def _sources():
    return {p.relative_to(APP).as_posix(): p.read_text() for p in APP.rglob("*.py")}


def test_only_access_engine_writes_access_decisions():
    write = re.compile(r"\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+access_decisions\b", re.IGNORECASE)
    assert sorted(p for p, s in _sources().items() if write.search(s)) == ["access/engine.py"]


def test_unlock_cannot_be_called_indirectly():
    """No getattr(door, "unlock") style call that the AST check in test_door_and_architecture would miss."""
    for path, src in _sources().items():
        assert not re.search(r"getattr\([^)]*['\"]unlock['\"]", src), path
        assert not re.search(r"__dict__\[['\"]unlock", src), path


def test_no_ai_or_llm_library_in_the_backend():
    banned = re.compile(r"^\s*(import|from)\s+(langchain|langgraph|openai|anthropic|transformers|llama)", re.MULTILINE)
    assert [p for p, s in _sources().items() if banned.search(s)] == []
    req = (APP.parent / "requirements.txt").read_text().lower()
    assert not any(x in req for x in ("langchain", "langgraph", "openai", "anthropic"))


def test_security_analysis_cannot_decide_or_unlock():
    """The advisory analysis imports neither AccessEngine nor the door, and writes no SQL at all."""
    import ast

    for name in ("security/analysis.py", "security/analytics.py", "security/feed.py", "notify.py", "prefs.py"):
        tree = ast.parse((APP / name).read_text())
        mods = [n.module or "" for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)] + [a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names]
        assert not any(m.endswith(("engine", "door", "decision")) for m in mods), (name, mods)
        sql = " ".join(n.value for n in ast.walk(tree) if isinstance(n, ast.Constant) and isinstance(n.value, str))
        writes = re.findall(r"\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(\w+)", sql, re.IGNORECASE)  # group 2 = the table
        allowed = {"notify.py": {"notifications", "notification_jobs"}}.get(name, set())
        assert {t for _, t in writes} <= allowed, (name, writes)


# ------------------------------------------------------------ HTTP hardening
def test_unexpected_host_is_refused(client):
    """DNS rebinding: a website that points its name at 127.0.0.1 must not be able to read the API."""
    assert client.get("/api/members", headers={"Host": "evil.example:8000"}).status_code == 400
    assert client.get("/api/members", headers={"Host": "127.0.0.1:8000"}).status_code == 200
    assert client.get("/api/members", headers={"Host": "localhost:8000"}).status_code == 200


def test_oversized_bodies_are_refused_before_reading(client):
    big = b"\xff\xd8\xff" + b"0" * 6_500_000
    r = client.post("/api/members/register", data={"name": "X"}, files={"photo": ("x.jpg", big, "image/jpeg")})  # no token at all
    assert r.status_code == 413
    assert client.get("/api/members").json()["items"] == []


def test_wrong_admin_tokens_are_throttled(client):
    local, client = client, remote(client)  # tokens are only checked for other devices
    bad = {"Authorization": "Bearer wrong"}
    for _ in range(10):
        assert client.patch("/api/access/settings", json={"face_access_enabled": False}, headers=bad).status_code == 401
    assert client.patch("/api/access/settings", json={"face_access_enabled": False}, headers=bad).status_code == 429
    assert client.patch("/api/access/settings", json={"face_access_enabled": False}, headers=ADMIN).status_code == 429  # same client blocked
    assert any("Too many wrong admin tokens" in e["message"] for e in client.get("/api/events?type=system", headers=ADMIN).json()["items"])
    assert local.get("/api/access/settings").json()["face_access_enabled"] is True
    local.app_.state.throttle.clock = lambda: 10_000_000_000  # window passed
    assert client.patch("/api/access/settings", json={"face_access_enabled": True}, headers=ADMIN).status_code == 200


def test_missing_token_is_not_counted_as_an_attack(client):
    client = remote(client)
    for _ in range(15):
        assert client.patch("/api/access/settings", json={}).status_code == 401
    assert client.patch("/api/access/settings", json={}, headers=ADMIN).status_code == 200


def test_api_docs_are_not_published(client):
    for path in ("/docs", "/redoc", "/openapi.json"):
        assert client.get(path).status_code == 404, path


def test_websocket_token_is_redacted_from_logs():
    rec = logging.LogRecord("uvicorn.error", logging.INFO, __file__, 1, '%s - "WebSocket %s" [accepted]',
                            ("1.2.3.4:5", "/ws/events?token=SuperSecret123&x=1"), None)
    _RedactTokens().filter(rec)
    assert "SuperSecret123" not in rec.getMessage() and "token=[redacted]" in rec.getMessage()


def test_member_responses_never_contain_embeddings_or_file_names(client):
    m = client.post("/api/members", json={"name": "A"}, headers=ADMIN).json()
    for body in (client.get("/api/members").text, client.get(f"/api/members/{m['id']}", headers=ADMIN).text, client.get("/api/settings").text):
        assert "embedding" not in body and "photos" not in body
