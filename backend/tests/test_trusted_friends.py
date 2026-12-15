"""End-to-end tests for WhatsApp-Based Trusted Friend Registration and Automatic Access.

Uses the real FastAPI app, SQLite Database (with migration), ApprovalLinks, AccessEngine,
VirtualDoor, Gallery, EventLog, Notifier, and TrustedFriendService. Face embeddings use
the FakeAnalyzer test double.
"""

from __future__ import annotations

import struct

import pytest
from fastapi.testclient import TestClient

from app.db import Database
from app.main import create_app
from app.trusted import CONFIRM_REGISTERED_MSG
from conftest import FakeAnalyzer, frame, scan_photo
from fake_whatsapp import FakeWhatsApp

ADMIN = {"Authorization": "Bearer test-admin-token"}
ORIGIN = {"origin": "http://127.0.0.1:5173"}


def pkt(seq: int, data: bytes) -> bytes:
    return struct.pack(">II", seq, 0) + data


def stream(client: TestClient, frames_: list[bytes], dt: float = 0.25) -> list[dict]:
    out = []
    with client.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door", "label": "Door", "width": 640, "height": 360, "fps": 30})
        assert ws.receive_json()["type"] == "ready"
        for i, f in enumerate(frames_):
            client.clock.advance(dt)
            ws.send_bytes(pkt(i, f))
            out.append(ws.receive_json())
    return out


def decisions(res: list[dict]) -> list[dict]:
    return [f["decision"] for r in res for f in r["faces"] if f["decision"]]


def approval_token(wa: FakeWhatsApp, act: str = "approve", idx: int = -1) -> str:
    text = wa.sent[idx]["text"]
    key = "APPROVE ACCESS: " if act == "approve" else "REJECT ACCESS: "
    url = [x for x in text.splitlines() if x.startswith(key)][0].split(": ", 1)[1]
    return url.split("/#/approval/")[1].split("?")[0]


def drain(st) -> None:
    st.notifier.drain()
    st.clock()


@pytest.fixture
def wa():
    return FakeWhatsApp()


@pytest.fixture
def env(make_settings, clock, wa):
    s = make_settings(public_base_url="https://door.example.net")
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False, whatsapp_bridge=wa)
    with TestClient(app) as c:
        st = app.state
        st.db.put_settings({"profile.name": "Amrutha", "profile.phone": "+919812345678"})
        c.clock, c.st, c.wa = clock, st, wa
        yield c


def trigger_unknown(c, who="guest"):
    res = stream(c, [frame(who)] * 4)
    ds = decisions(res)
    hold = [d for d in ds if d["outcome"] == "HOLD"][-1]
    c.st.notifier.drain()
    return hold


def complete_scan(c, eid: int, who="guest", name="Priya Friend"):
    return c.put(
        f"/api/trusted-friends/enrollments/{eid}/face-scan",
        files={
            "front": ("front.jpg", scan_photo(who, "front"), "image/jpeg"),
            "left": ("left.jpg", scan_photo(who, "left"), "image/jpeg"),
            "right": ("right.jpg", scan_photo(who, "right"), "image/jpeg"),
            "front_return": ("front_return.jpg", scan_photo(who, "front"), "image/jpeg"),
        },
        data={"name": name} if name else {},
        headers=ADMIN,
    )


def test_1_2_3_approve_once_grants_only_one_visit_and_requires_approval_again(env):
    c = env
    hold = trigger_unknown(c, "guest")
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert len(c.wa.sent) >= 1 and "APPROVE ACCESS:" in c.wa.sent[-1]["text"]

    tok = approval_token(c.wa, "approve")
    r = c.post(f"/api/approvals/{tok}", json={"action": "approve"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["decision"]["outcome"] == "ALLOW"
    assert c.get("/api/door").json()["state"] == "UNLOCKED"
    # Door relocks after 10 seconds (configured default).
    c.clock.advance(11)
    c.st.door.tick()
    assert c.get("/api/door").json()["state"] == "LOCKED"

    # Visitor was NOT saved as Trusted Friend.
    assert c.get("/api/trusted-friends", headers=ADMIN).json()["items"] == []

    # Same visitor returns -> must trigger HOLD again (after decision cooldown).
    c.clock.advance(30)
    hold2 = trigger_unknown(c, "guest")
    assert hold2["id"] != hold["id"] and hold2["outcome"] == "HOLD"
    assert c.get("/api/door").json()["state"] == "LOCKED"


def test_4_deny_keeps_door_locked_and_sends_confirmation(env):
    c = env
    hold = trigger_unknown(c, "guest")
    tok = approval_token(c.wa, "reject")
    r = c.post(f"/api/approvals/{tok}", json={"action": "reject"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["decision"]["outcome"] == "DENY"
    assert c.get("/api/door").json()["state"] == "LOCKED"
    c.st.notifier.drain()
    assert any("DENIED" in m["text"] and f"#{hold['id']}" in m["text"] for m in c.wa.sent)
    assert c.get("/api/trusted-friends", headers=ADMIN).json()["items"] == []


def test_5_6_8_9_12_save_trusted_friend_enroll_and_auto_unlock_next_visit(env):
    c = env
    hold = trigger_unknown(c, "guest")
    wa_count_before = len(c.wa.sent)
    tok = approval_token(c.wa, "approve")

    # Selecting SAVE AS TRUSTED FRIEND starts scanning WITHOUT trusting or unlocking.
    r = c.post(f"/api/approvals/{tok}/trust", json={"name": "Priya"}, headers=ADMIN)
    assert r.status_code == 200
    enr = r.json()["enrollment"]
    assert enr["state"] == "scanning" and enr["hold_id"] == hold["id"]
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert c.get("/api/trusted-friends", headers=ADMIN).json()["items"] == []
    c.st.notifier.drain()
    assert any("face scanning started" in m["text"].lower() for m in c.wa.sent[wa_count_before:])

    # Complete the guided multi-angle scan (front, left, right, front_return).
    wa_before_done = len(c.wa.sent)
    done = complete_scan(c, enr["id"], who="guest", name="Priya")
    assert done.status_code == 200, done.text
    tf = done.json()["trusted_friend"]
    assert tf["name"] == "Priya" and tf["is_trusted"] is True and tf["status"] == "active" and tf["face_registered"] is True
    assert c.get("/api/door").json()["state"] == "LOCKED"  # Door stays locked until next visit or separate approval.
    c.st.notifier.drain()
    assert any(CONFIRM_REGISTERED_MSG in m["text"] for m in c.wa.sent[wa_before_done:])

    # Subsequent visit: same person recognized automatically -> ALLOW -> 10s unlock -> auto relock, NO approval request!
    c.clock.advance(15)
    wa_before_return = len(c.wa.sent)
    res = stream(c, [frame("guest_close")] * 4)
    ds = decisions(res)
    allow = [d for d in ds if d["outcome"] == "ALLOW"]
    assert len(allow) == 1 and allow[0]["guest_id"] == tf["id"] and allow[0]["kind"] == "AUTO"
    assert c.get("/api/door").json()["state"] == "UNLOCKED"
    c.st.notifier.drain()
    assert not any("APPROVE ACCESS:" in m["text"] for m in c.wa.sent[wa_before_return:])

    # Relocks automatically after 10 seconds.
    c.clock.advance(11)
    c.st.door.tick()
    assert c.get("/api/door").json()["state"] == "LOCKED"

    # Also verify active status & persistence in DB.
    row = c.st.db.one("SELECT is_trusted, status, access_mode, valid_until FROM guests WHERE id = ?", (tf["id"],))
    assert dict(row) == {"is_trusted": 1, "status": "active", "access_mode": "recurring", "valid_until": None}


def test_7_failed_enrollment_does_not_trust_and_allows_retry(env):
    c = env
    trigger_unknown(c, "guest")
    tok = approval_token(c.wa, "approve")
    enr = c.post(f"/api/approvals/{tok}/trust", json={"name": "BadScan"}, headers=ADMIN).json()["enrollment"]

    # Blurry / bad angle submission fails cleanly.
    bad = c.put(
        f"/api/trusted-friends/enrollments/{enr['id']}/face-scan",
        files={
            "front": ("front.jpg", scan_photo("guest", "front", ok=False), "image/jpeg"),
            "left": ("left.jpg", scan_photo("guest", "left"), "image/jpeg"),
            "right": ("right.jpg", scan_photo("guest", "right"), "image/jpeg"),
        },
        headers=ADMIN,
    )
    assert bad.status_code == 422
    assert c.get("/api/trusted-friends", headers=ADMIN).json()["items"] == []
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert c.get("/api/trusted-friends/enrollments/active", headers=ADMIN).json()["enrollment"] is None

    c.st.notifier.drain()
    assert any("failed" in m["text"].lower() and "not saved as trusted" in m["text"].lower() for m in c.wa.sent)

    # Admin retries and completes successfully.
    re = c.post(f"/api/trusted-friends/enrollments/{enr['id']}/retry", json={"name": "GoodRetry"}, headers=ADMIN)
    assert re.status_code == 200 and re.json()["enrollment"]["state"] == "scanning"
    ok = complete_scan(c, enr["id"], who="guest", name="GoodRetry")
    assert ok.status_code == 200 and ok.json()["trusted_friend"]["name"] == "GoodRetry"


def test_10_11_uncertain_unknown_and_revoked_fail_closed_to_hold(env):
    c = env
    trigger_unknown(c, "guest")
    tok = approval_token(c.wa, "approve")
    enr = c.post(f"/api/approvals/{tok}/trust", json={"name": "Sam"}, headers=ADMIN).json()["enrollment"]
    tf = complete_scan(c, enr["id"], who="guest", name="Sam").json()["trusted_friend"]

    # Uncertain similarity fails closed to HOLD.
    c.clock.advance(20)
    ds_unc = decisions(stream(c, [frame("guest_uncertain")] * 4))
    assert ds_unc and all(d["outcome"] == "HOLD" for d in ds_unc)
    assert c.get("/api/door").json()["state"] == "LOCKED"

    # Unrecognized visitor fails closed to HOLD.
    c.clock.advance(20)
    ds_unk = decisions(stream(c, [frame("guest2")] * 4))
    assert ds_unk and all(d["outcome"] == "HOLD" for d in ds_unk)
    assert c.get("/api/door").json()["state"] == "LOCKED"

    # Revoking Trusted Friend sends revocation notification and forces HOLD on return.
    wa_before = len(c.wa.sent)
    rv = c.patch(f"/api/trusted-friends/{tf['id']}", json={"status": "revoked", "reason": "no longer allowed"}, headers=ADMIN)
    assert rv.status_code == 200 and rv.json()["status"] == "revoked"
    c.st.notifier.drain()
    assert any("revoked" in m["text"].lower() for m in c.wa.sent[wa_before:])

    c.clock.advance(20)
    ds_rev = decisions(stream(c, [frame("guest_close")] * 4))
    assert ds_rev and all(d["outcome"] != "ALLOW" for d in ds_rev)
    assert c.get("/api/door").json()["state"] == "LOCKED"


def test_13_duplicate_enrollment_prevented_and_delete_works(env):
    c = env
    trigger_unknown(c, "guest")
    tok = approval_token(c.wa, "approve")
    enr = c.post(f"/api/approvals/{tok}/trust", json={"name": "First"}, headers=ADMIN).json()["enrollment"]
    tf = complete_scan(c, enr["id"], who="guest", name="First").json()["trusted_friend"]

    # Starting another enrollment for the same hold fails (already completed).
    dup_hold = c.post(f"/api/approvals/{tok}/trust", json={"name": "Dup"}, headers=ADMIN)
    assert dup_hold.status_code == 409

    # New HOLD with the SAME face attempting enrollment hits 409 duplicate check.
    c.clock.advance(20)
    hold2 = trigger_unknown(c, "guest2")
    tok2 = approval_token(c.wa, "approve")
    enr2 = c.post(f"/api/approvals/{tok2}/trust", json={"name": "DupFace"}, headers=ADMIN).json()["enrollment"]
    dup_face = complete_scan(c, enr2["id"], who="guest", name="DupFace")
    assert dup_face.status_code == 409 and "already registered" in dup_face.json()["detail"].lower()
    assert len(c.get("/api/trusted-friends", headers=ADMIN).json()["items"]) == 1

    # Delete removes Trusted Friend and face data.
    assert c.delete(f"/api/trusted-friends/{tf['id']}", headers=ADMIN).status_code == 204
    assert c.get("/api/trusted-friends", headers=ADMIN).json()["items"] == []


def test_security_unauthorized_expired_and_denied_cannot_trust(env):
    c = env
    hold = trigger_unknown(c, "guest")
    tok = approval_token(c.wa, "approve")
    # Invalid forged token rejected.
    assert c.post("/api/approvals/bad.token.here.a.0000/trust", json={"name": "X"}, headers=ADMIN).status_code in (404, 422)

    # Deny first -> cannot subsequently turn a DENIED request into a Trusted Friend.
    deny_tok = approval_token(c.wa, "reject")
    assert c.post(f"/api/approvals/{deny_tok}", json={"action": "reject"}, headers=ADMIN).status_code == 200
    assert c.post(f"/api/approvals/{tok}/trust", json={"name": "No"}, headers=ADMIN).status_code == 409

    # Expired token rejected.
    c.clock.advance(20)
    trigger_unknown(c, "guest2")
    tok2 = approval_token(c.wa, "approve")
    c.clock.advance(125)
    assert c.post(f"/api/approvals/{tok2}/trust", json={"name": "Late"}, headers=ADMIN).status_code == 410
    assert c.get("/api/door").json()["state"] == "LOCKED"
    assert hold["id"] >= 1


def test_simplified_front_only_enrollment_requires_name_and_grants_auto_access(env):
    """Simplified flow: front-only frames (no left/right) + Enter name -> registers & auto-unlocks next visit."""
    c = env
    trigger_unknown(c, "guest")
    tok = approval_token(c.wa, "approve")
    enr = c.post(f"/api/approvals/{tok}/trust", json={}, headers=ADMIN).json()["enrollment"]
    assert enr["state"] == "scanning"

    # Missing name refuses to register and keeps door locked.
    no_name = c.put(
        f"/api/trusted-friends/enrollments/{enr['id']}/face-scan",
        files=[
            ("front", ("front.jpg", scan_photo("guest", "front"), "image/jpeg")),
            ("extra_frames", ("front-2.jpg", scan_photo("guest", "front"), "image/jpeg")),
            ("extra_frames", ("front-3.jpg", scan_photo("guest", "front"), "image/jpeg")),
        ],
        headers=ADMIN,
    )
    assert no_name.status_code == 422
    assert c.get("/api/trusted-friends", headers=ADMIN).json()["items"] == []

    # Entering name completes enrollment without left/right turns.
    ok = c.put(
        f"/api/trusted-friends/enrollments/{enr['id']}/face-scan",
        files=[
            ("front", ("front.jpg", scan_photo("guest", "front"), "image/jpeg")),
            ("extra_frames", ("front-2.jpg", scan_photo("guest", "front"), "image/jpeg")),
            ("extra_frames", ("front-3.jpg", scan_photo("guest", "front"), "image/jpeg")),
        ],
        data={"name": "Ananya"},
        headers=ADMIN,
    )
    assert ok.status_code == 200, ok.text
    tf = ok.json()["trusted_friend"]
    assert tf["name"] == "Ananya" and tf["face_count"] == 3 and tf["is_trusted"] is True

    # Returning visit -> automatic ALLOW + UNLOCKED, then 10s relock.
    c.clock.advance(20)
    ds = decisions(stream(c, [frame("guest_close")] * 4))
    assert any(d["outcome"] == "ALLOW" and d["guest_id"] == tf["id"] for d in ds)
    assert c.get("/api/door").json()["state"] == "UNLOCKED"
    c.clock.advance(11)
    c.st.door.tick()
    assert c.get("/api/door").json()["state"] == "LOCKED"


def test_legacy_guests_schema_migration_allows_nullable_phone(tmp_path):
    """Existing SQLite DB with `phone TEXT NOT NULL UNIQUE` migrates cleanly without losing rows."""
    p = tmp_path / "legacy.db"
    import sqlite3

    db0 = Database(p)
    db0.close()

    conn = sqlite3.connect(p)
    conn.execute("PRAGMA foreign_keys = OFF")
    conn.executescript("""
        DROP TABLE guests;
        CREATE TABLE guests (
          id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, purpose TEXT,
          status TEXT NOT NULL DEFAULT 'active', access_mode TEXT NOT NULL, valid_from REAL NOT NULL,
          valid_until REAL, schedule_json TEXT, uses INTEGER NOT NULL DEFAULT 0,
          face_consent TEXT NOT NULL DEFAULT 'pending', face_consent_at REAL, face_registered_at REAL,
          approved_by TEXT, approved_at REAL, revoked_at REAL, revoked_by TEXT, revoke_reason TEXT,
          expired_notified_at REAL, last_visit_at REAL, created_at REAL NOT NULL, updated_at REAL NOT NULL
        );
        INSERT INTO guests (id, name, phone, access_mode, valid_from, created_at, updated_at)
        VALUES (7, 'Legacy Guest', '+919999999999', 'recurring', 1000, 1000, 1000);
    """)
    conn.close()

    db = Database(p)
    try:
        rows = db.query("SELECT id, name, phone, is_trusted FROM guests ORDER BY id")
        assert len(rows) == 1 and rows[0]["id"] == 7 and rows[0]["name"] == "Legacy Guest" and rows[0]["is_trusted"] == 0
        with db.tx() as cur:
            cur.execute(
                "INSERT INTO guests (name, phone, access_mode, valid_from, is_trusted, created_at, updated_at) "
                "VALUES ('Trusted One', NULL, 'recurring', 2000, 1, 2000, 2000)"
            )
            cur.execute(
                "INSERT INTO guests (name, phone, access_mode, valid_from, is_trusted, created_at, updated_at) "
                "VALUES ('Trusted Two', NULL, 'recurring', 2000, 1, 2000, 2000)"
            )
        assert len(db.query("SELECT * FROM guests WHERE is_trusted = 1")) == 2
    finally:
        db.close()
