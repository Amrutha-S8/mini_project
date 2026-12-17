"""Page 3 (Access Management) backend: registration with photo, photo replace/remove, retry enrolment,
access control settings, manual override and statistics.

Runs through the real FastAPI app and AccessEngine. Face analysis uses the FakeAnalyzer TEST DOUBLE
(conftest.py), so these tests check the enrolment *logic*, not real ArcFace accuracy.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.db import SCHEMA_VERSION
from app.main import create_app
from conftest import whatsapp_answer, FakeAnalyzer, frame, photo, remote
from test_api import ADMIN, stream


@pytest.fixture
def client(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        c.clock = clock
        c.notifier = app.state.notifier
        c.settings = settings
        yield c


def register(client, name="Amrutha S", relation="Self", data=None, status=201):
    files = {"photo": ("me.jpg", data, "image/jpeg")} if data is not None else None
    r = client.post("/api/members/register", data={"name": name, "relation": relation}, files=files, headers=ADMIN)
    assert r.status_code == status, r.text
    return r.json()


def photo_files(settings):
    d = settings.photos_dir
    return sorted(p.name for p in d.iterdir()) if d.is_dir() else []


# ------------------------------------------------------------ registration
def test_register_with_photo_enrols_and_is_recognized(client):
    r = register(client, data=photo("amrutha"))
    m = r["member"]
    assert r["enrollment"]["enrolled"] is True
    assert m["name"] == "Amrutha S" and m["relation"] == "Self" and m["has_photo"] and m["enrolled"] and m["face_count"] == 1
    assert m["enroll_error"] is None
    img = client.get(f"/api/members/{m['id']}/photo")
    assert img.status_code == 200 and img.headers["content-type"] == "image/jpeg" and img.content == photo("amrutha")
    assert len(photo_files(client.settings)) == 1 and photo_files(client.settings)[0].startswith(f"m{m['id']}-")
    # the enrolled photo is what the live pipeline now recognises
    _, res = stream(client, [frame("amrutha_close")] * 3)
    assert res[2]["faces"][0]["member"]["name"] == "Amrutha S" and res[2]["faces"][0]["decision"]["outcome"] == "ALLOW"


def test_register_without_photo_is_not_enrolled(client):
    r = register(client, name="Rohan S", relation="Brother")
    assert r["enrollment"] == {"enrolled": False, "reason": "no photo provided"}
    assert r["member"]["has_photo"] is False and r["member"]["enrolled"] is False
    assert client.get(f"/api/members/{r['member']['id']}/photo").status_code == 404


@pytest.mark.parametrize(
    "data, message",
    [
        (photo(), "expected exactly one face, found 0"),
        (photo("amrutha", "ravi"), "expected exactly one face, found 2"),
        (photo("amrutha", ok=False), "image too blurry"),
        (b"GIF89a....", "unsupported image format"),
        (b"\xff\xd8\xff" + b"0" * 5_000_001, "larger than 5 MB"),
    ],
)
def test_bad_photo_rejects_registration_and_saves_nothing(client, data, message):
    r = client.post("/api/members/register", data={"name": "X", "relation": "Other"}, files={"photo": ("x.jpg", data, "image/jpeg")}, headers=ADMIN)
    assert r.status_code == 422 and message in r.json()["detail"]
    assert client.get("/api/members").json()["items"] == []
    assert photo_files(client.settings) == []


def test_register_validates_details(client):
    assert client.post("/api/members/register", data={"name": "   "}, headers=ADMIN).status_code == 422
    assert client.post("/api/members/register", data={"name": "x" * 81}, headers=ADMIN).status_code == 422
    r = register(client, name="  Sneha   R ", relation="")
    assert r["member"]["name"] == "Sneha R" and r["member"]["relation"] == "family"


def test_without_face_models_photo_is_kept_but_not_enrolled_until_retry(make_settings, clock):
    settings = make_settings()
    app = create_app(settings, analyzer_factory=lambda s: (None, "vision dependency not installed: cv2"), clock=clock, background=False)
    with TestClient(app) as c:
        c.settings = settings
        r = register(c, data=photo("amrutha"))
        m = r["member"]
        assert r["enrollment"]["enrolled"] is False and "face recognition unavailable" in r["enrollment"]["reason"]
        assert m["has_photo"] and not m["enrolled"] and "cv2" in m["enroll_error"]
        assert c.get(f"/api/members/{m['id']}/photo").status_code == 200
        assert c.post(f"/api/members/{m['id']}/enroll", headers=ADMIN).status_code == 503
        # models become available (e.g. after pip install + restart): retry enrols the stored photo
        app.state.vision.analyzer, app.state.vision.reason = FakeAnalyzer(), None
        r2 = c.post(f"/api/members/{m['id']}/enroll", headers=ADMIN)
        assert r2.status_code == 200 and r2.json()["member"]["enrolled"] and r2.json()["member"]["enroll_error"] is None


# ------------------------------------------------------------ editing
def test_replace_photo_swaps_the_enrolled_face(client):
    m = register(client, data=photo("amrutha"))["member"]
    first = photo_files(client.settings)
    r = client.put(f"/api/members/{m['id']}/photo", files={"photo": ("new.jpg", photo("ravi"), "image/jpeg")}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["member"]["face_count"] == 1  # old profile face replaced, not added
    assert photo_files(client.settings) != first and len(photo_files(client.settings)) == 1  # old file deleted
    _, res = stream(client, [frame("amrutha")] * 3)
    assert res[2]["faces"][0]["status"] == "unknown"  # the old photo's face no longer matches


def test_bad_replacement_photo_keeps_the_old_one(client):
    m = register(client, data=photo("amrutha"))["member"]
    before = photo_files(client.settings)
    r = client.put(f"/api/members/{m['id']}/photo", files={"photo": ("new.jpg", photo(), "image/jpeg")}, headers=ADMIN)
    assert r.status_code == 422
    assert photo_files(client.settings) == before
    after = client.get("/api/members").json()["items"][0]
    assert after["enrolled"] and after["face_count"] == 1
    assert client.get(f"/api/members/{m['id']}/photo").content == photo("amrutha")


def test_remove_photo_unenrols(client):
    m = register(client, data=photo("amrutha"))["member"]
    r = client.delete(f"/api/members/{m['id']}/photo", headers=ADMIN)
    assert r.status_code == 200 and not r.json()["has_photo"] and not r.json()["enrolled"]
    assert photo_files(client.settings) == [] and client.get(f"/api/members/{m['id']}/photo").status_code == 404
    _, res = stream(client, [frame("amrutha")] * 3)
    assert res[2]["faces"][0]["status"] == "unknown"


def test_edit_details_and_remove_member(client):
    m = register(client, data=photo("amrutha"))["member"]
    r = client.patch(f"/api/members/{m['id']}", json={"name": "Amrutha Sharma", "relation": "Homeowner"}, headers=ADMIN)
    assert r.json()["name"] == "Amrutha Sharma" and r.json()["relation"] == "Homeowner" and r.json()["enrolled"]
    assert client.delete(f"/api/members/{m['id']}", headers=ADMIN).status_code == 204
    assert client.get("/api/members").json()["items"] == [] and photo_files(client.settings) == []
    _, res = stream(client, [frame("amrutha")] * 3)
    assert res[2]["faces"][0]["status"] == "unknown"


def test_photo_endpoint_never_serves_other_files(client):
    assert client.get("/api/members/999/photo").status_code == 404
    r = client.get("/api/members/1/photo/../../shs.db")
    assert r.status_code != 200 and b"SQLite" not in r.content


# ------------------------------------------------------------ access control settings
def test_settings_defaults_persist_and_need_admin(client, settings, clock):
    s = client.get("/api/access/settings").json()
    assert s["face_access_enabled"] and s["manual_override_enabled"] and s["auto_relock_enabled"] and s["relock_seconds"] == 5.0
    assert remote(client).patch("/api/access/settings", json={"relock_seconds": 10}).status_code == 401  # another device, no token
    assert client.patch("/api/access/settings", json={"relock_seconds": 1}, headers=ADMIN).status_code == 422
    assert client.patch("/api/access/settings", json={"relock_seconds": 10, "face_access_enabled": False}, headers=ADMIN).status_code == 200
    ev = [e for e in client.get("/api/events?type=settings").json()["items"]]
    assert {e["data"]["key"] for e in ev} == {"relock_seconds", "face_access_enabled"}
    # survives a restart (same database file)
    app2 = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app2) as c2:
        s2 = c2.get("/api/access/settings").json()
        assert s2["relock_seconds"] == 10.0 and s2["face_access_enabled"] is False
        assert c2.get("/api/door").json()["relock_seconds"] == 10.0


def test_face_access_off_turns_recognition_into_hold(client):
    register(client, data=photo("amrutha"))
    client.patch("/api/access/settings", json={"face_access_enabled": False}, headers=ADMIN)
    _, res = stream(client, [frame("amrutha_close")] * 3)
    f = res[2]["faces"][0]
    assert f["status"] == "recognized" and f["decision"]["outcome"] == "HOLD" and "turned off" in f["decision"]["reason"]
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_manual_override_switch(client):
    register(client, data=photo("amrutha"))
    client.patch("/api/access/settings", json={"manual_override_enabled": False}, headers=ADMIN)
    r = client.post("/api/access/manual-unlock", json={"note": "guest"}, headers=ADMIN)
    assert r.status_code == 409 and "turned off" in r.json()["detail"]
    _, res = stream(client, [frame("amrutha_uncertain")] * 3)
    hold = res[2]["faces"][0]["decision"]
    assert whatsapp_answer(client, hold['id'], "ALLOW", headers=ADMIN).status_code == 409
    assert whatsapp_answer(client, hold['id'], "DENY", headers=ADMIN).status_code == 200
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_manual_unlock_is_recorded_then_relocks(client):
    client.patch("/api/access/settings", json={"relock_seconds": 10}, headers=ADMIN)
    r = client.post("/api/access/manual-unlock", json={"note": "letting the plumber in"}, headers=ADMIN)
    assert r.status_code == 200
    d = r.json()["decision"]
    assert d["outcome"] == "ALLOW" and d["kind"] == "MANUAL" and d["actor"] == "homeowner" and "plumber" in d["reason"]
    rows = client.get("/api/access/decisions").json()["items"]
    assert rows[0]["id"] == d["id"]  # stored in the database
    assert r.json()["door"]["state"] == "UNLOCKED"
    client.notifier.drain()  # the alert is sent by the notifier thread: wait for it instead of racing it
    assert client.get("/api/events?type=notification_not_configured").json()["items"]  # homeowner alert attempted
    client.clock.advance(9.5)
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    client.clock.advance(1)
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_dashboard_approve_uses_access_engine_and_relocks_after_ten_seconds(client):
    assert client.patch("/api/access/settings", json={"auto_relock_enabled": False}, headers=ADMIN).status_code == 200
    _, results = stream(client, [frame("stranger")] * 4)
    holds = [f["decision"] for result in results for f in result["faces"] if f.get("decision")]
    hold = next(d for d in holds if d["outcome"] == "HOLD")
    assert client.app.state.db.one("SELECT 1 FROM approval_links WHERE hold_id = ?", (hold["id"],)) is None

    r = client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 200, r.text
    result = r.json()
    assert result["message"] == "Access approved by administrator."
    assert result["decision"]["outcome"] == "ALLOW" and result["decision"]["kind"] == "MANUAL"
    assert result["decision"]["actor"] == "admin (dashboard)"
    assert result["door"]["state"] == "UNLOCKED"
    assert result["door"]["unlocked_until"] == pytest.approx(client.clock() + 10)
    client.clock.advance(9.999)
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    client.clock.advance(0.001)
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert len(client.app.state.db.query("SELECT id FROM access_decisions WHERE parent_id = ?", (hold["id"],))) == 1


def test_dashboard_deny_keeps_door_locked_and_records_security_event(client):
    _, results = stream(client, [frame("stranger")] * 4)
    holds = [f["decision"] for result in results for f in result["faces"] if f.get("decision")]
    hold = next(d for d in holds if d["outcome"] == "HOLD")

    r = client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "reject"}, headers=ADMIN)
    assert r.status_code == 200, r.text
    result = r.json()
    assert result["message"] == "Your access request was rejected by the administrator."
    assert result["decision"]["outcome"] == "DENY" and result["decision"]["kind"] == "MANUAL"
    assert result["decision"]["parent_id"] == hold["id"]
    assert result["door"]["state"] == "LOCKED"
    events = client.get("/api/security/events?range=all&category=access").json()["items"]
    assert any(e["decision_id"] == result["decision"]["id"] and e["data"]["outcome"] == "DENY" for e in events)
    assert client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "approve"}, headers=ADMIN).status_code == 409
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_auto_relock_off_keeps_door_open_until_locked(client):
    client.patch("/api/access/settings", json={"auto_relock_enabled": False}, headers=ADMIN)
    client.post("/api/access/manual-unlock", json={"note": "moving furniture"}, headers=ADMIN)
    client.clock.advance(600)
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    # switching auto relock back on starts the countdown
    client.patch("/api/access/settings", json={"auto_relock_enabled": True, "relock_seconds": 5}, headers=ADMIN)
    client.clock.advance(5.1)
    assert client.get("/api/door").json()["state"] == "LOCKED"


# ------------------------------------------------------------ statistics
def test_stats_count_attempts_by_final_outcome(client):
    register(client, data=photo("amrutha"))
    stream(client, [frame("amrutha_close")] * 3)  # ALLOW
    client.clock.advance(30)
    stream(client, [frame("stranger")] * 3)  # DENY unknown -> suspicious
    client.clock.advance(30)
    _, res = stream(client, [frame("amrutha_uncertain")] * 3)  # HOLD ...
    hold = res[2]["faces"][0]["decision"]
    client.clock.advance(1)
    s = client.get("/api/access/stats?range=today").json()
    assert (s["total"], s["authorized"], s["suspicious"], s["denied"], s["hold"]) == (3, 1, 1, 0, 1)
    whatsapp_answer(client, hold['id'], "DENY", headers=ADMIN)  # ... resolved
    s = client.get("/api/access/stats?range=today").json()
    assert (s["total"], s["authorized"], s["suspicious"], s["denied"], s["hold"]) == (3, 1, 1, 1, 0)
    assert client.get("/api/access/stats?range=year").status_code == 422


def test_stats_ranges_use_local_calendar(client):
    client.post("/api/access/manual-unlock", json={"note": "first"}, headers=ADMIN)
    client.clock.advance(40 * 86400)  # 40 days later: outside today / this week / this month
    client.post("/api/access/manual-unlock", json={"note": "second"}, headers=ADMIN)
    for rng in ("today", "week", "month"):
        assert client.get(f"/api/access/stats?range={rng}").json()["total"] == 1, rng


# ------------------------------------------------------------ database upgrade
def test_existing_v1_database_is_upgraded_in_place(tmp_path):
    import sqlite3

    from app.db import Database

    path = tmp_path / "old.db"
    con = sqlite3.connect(path)
    con.executescript(
        """CREATE TABLE members (id INTEGER PRIMARY KEY, name TEXT NOT NULL, relation TEXT NOT NULL DEFAULT 'family',
           active INTEGER NOT NULL DEFAULT 1, schedule_json TEXT, created_at REAL NOT NULL, updated_at REAL NOT NULL);
           INSERT INTO members (name, relation, active, created_at, updated_at) VALUES ('Old Member', 'family', 1, 1, 1);
           PRAGMA user_version = 1;"""
    )
    con.close()
    db = Database(path)
    m = db.list_members()[0]
    assert m["name"] == "Old Member" and m["has_photo"] is False and m["enroll_error"] is None and m["enrolled"] is False
    assert db.one("PRAGMA user_version")["user_version"] == SCHEMA_VERSION
    tables = {r["name"] for r in db.query("SELECT name FROM sqlite_master WHERE type = 'table'")}
    assert {"audit_log", "kb_documents", "kb_chunks", "ai_investigations", "ai_reports"} <= tables  # v3 added, old rows kept
    db.put_settings({"access.relock_seconds": 12.0})
    assert db.get_settings() == {"access.relock_seconds": 12.0}
