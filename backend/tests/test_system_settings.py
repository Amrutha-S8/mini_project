"""Page 6: editable thresholds / HOLD timeout / retention, and database backup + restore (real app and SQLite)."""

from __future__ import annotations

import sqlite3

import pytest
from fastapi.testclient import TestClient

from app import system_settings
from app.main import create_app
from conftest import FakeAnalyzer, frame, photo, remote
from test_api import ADMIN, stream


def make(settings, clock):
    return create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)


@pytest.fixture
def client(settings, clock):
    with TestClient(make(settings, clock)) as c:
        c.clock = clock
        yield c


def register(c, name="Amrutha S", who="amrutha"):
    return c.post("/api/members/register", data={"name": name}, files={"photo": ("p.jpg", photo(who), "image/jpeg")}, headers=ADMIN).json()["member"]


def test_thresholds_change_what_accessengine_decides_and_survive_a_restart(settings, clock):
    with TestClient(make(settings, clock)) as c:
        c.clock = clock
        register(c)
        # 0.62 similarity is a match at the default 0.50 ...
        r = c.patch("/api/settings/system", json={"recognized_at_similarity": 0.7, "unknown_below_similarity": 0.4}, headers=ADMIN)
        assert r.status_code == 200 and r.json()["recognized_at_similarity"] == 0.7
        _, res = stream(c, [frame("amrutha_close")] * 3)
        assert res[2]["faces"][0]["decision"]["outcome"] == "HOLD"  # ... but only uncertain at 0.70
        ev = [e["data"]["key"] for e in c.get("/api/events?type=settings").json()["items"]]
        assert "system.match_threshold" in ev and "system.uncertain_threshold" in ev
    with TestClient(make(settings, clock)) as c2:  # backend restarted on the same database
        v = c2.get("/api/settings").json()["system"]
        assert v["recognized_at_similarity"] == 0.7 and v["unknown_below_similarity"] == 0.4
        assert c2.app.state.engine.policy.match_threshold == 0.7


def test_hold_timeout_and_retention_are_saved(client):
    r = client.patch("/api/settings/system", json={"hold_timeout_s": 120, "snapshot_retention_days": 7}, headers=ADMIN).json()
    assert r["hold_timeout_s"] == 120 and r["snapshot_retention_days"] == 7
    assert client.app.state.engine.policy.hold_timeout_s == 120


@pytest.mark.parametrize("body", [{"match_threshold": 0.95}, {"uncertain_threshold": 0.1}, {"hold_timeout_s": 5},
                                  {"snapshot_retention_days": 0}, {"match_threshold": 0.5, "uncertain_threshold": 0.48},
                                  {"match_threshold": "high"}, {"liveness": "off"}, {"match_threshold": True}])
def test_invalid_values_are_refused_and_nothing_changes(client, body):
    before = client.get("/api/settings").json()["system"]
    assert client.patch("/api/settings/system", json=body, headers=ADMIN).status_code == 422
    assert client.get("/api/settings").json()["system"] == before


def test_other_devices_need_the_token_for_settings_backup_and_restore(client):
    other = remote(client)
    assert other.patch("/api/settings/system", json={"hold_timeout_s": 60}).status_code == 401
    assert other.get("/api/system/backup").status_code == 401
    assert other.post("/api/system/restore", files={"backup": ("b.db", b"x", "application/octet-stream")}).status_code == 401


def test_backup_restore_round_trip_keeps_the_current_database_and_applies_at_restart(settings, clock, tmp_path):
    with TestClient(make(settings, clock)) as c:
        c.clock = clock
        register(c, "Amrutha S")
        backup = c.get("/api/system/backup", headers=ADMIN)
        assert backup.status_code == 200 and backup.content.startswith(b"SQLite format 3\x00")
        register(c, "Ravi", "ravi")  # added after the backup
        r = c.post("/api/system/restore", files={"backup": ("b.db", backup.content, "application/octet-stream")}, headers=ADMIN)
        assert r.status_code == 200 and r.json()["restart_required"] is True and r.json()["members"] == 1
        assert [m["name"] for m in c.get("/api/members").json()["items"]] == ["Amrutha S", "Ravi"]  # nothing changes now
        assert c.get("/api/settings").json()["system"]["restore_pending"] is True
    with TestClient(make(settings, clock)) as c2:  # next start: the backup is in place
        assert [m["name"] for m in c2.get("/api/members").json()["items"]] == ["Amrutha S"]
        assert any("database restored from backup" in e["message"] for e in c2.get("/api/events?type=system").json()["items"])
        kept = list((settings.db_path.parent / "backups").glob("shs-before-restore-*.db"))
        assert len(kept) == 1
        con = sqlite3.connect(kept[0])
        assert con.execute("SELECT COUNT(*) FROM members").fetchone()[0] == 2  # the replaced database is kept
        con.close()
        assert c2.get("/api/settings").json()["system"]["restore_pending"] is False


@pytest.mark.parametrize("data, message", [
    (b"", "empty"),
    (b"not a database at all, just text" * 10, "not a SQLite database"),
])
def test_bad_restore_files_are_refused(client, data, message):
    r = client.post("/api/system/restore", files={"backup": ("b.db", data, "application/octet-stream")}, headers=ADMIN)
    assert r.status_code == 422 and message in r.json()["detail"]
    assert not (client.app.state.settings.db_path.parent / system_settings.PENDING).exists()


def test_a_foreign_sqlite_database_is_refused(client, tmp_path):
    other = tmp_path / "other.db"
    con = sqlite3.connect(other)
    con.execute("CREATE TABLE notes (x TEXT)")
    con.commit()
    con.close()
    r = client.post("/api/system/restore", files={"backup": ("o.db", other.read_bytes(), "application/octet-stream")}, headers=ADMIN)
    assert r.status_code == 422 and "not a Smart Home Security backup" in r.json()["detail"]


def test_cancel_a_staged_restore(client):
    b = client.get("/api/system/backup", headers=ADMIN).content
    client.post("/api/system/restore", files={"backup": ("b.db", b, "application/octet-stream")}, headers=ADMIN)
    assert client.delete("/api/system/restore", headers=ADMIN).json() == {"staged": False}
    assert client.get("/api/settings").json()["system"]["restore_pending"] is False
