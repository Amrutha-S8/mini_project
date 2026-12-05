"""Guest registration and returning-guest recognition, end to end through the real app.

Face models are the FakeAnalyzer TEST DOUBLE (fixed embeddings); TextBee is a fake transport that records the SMS.
Everything else is the real code: AccessEngine, the virtual door, the database, events, analytics.

First visit:  unknown face -> HOLD (door closed, waits for the homeowner) -> visitor request -> homeowner approval -> consent ->
              face scan. No one-time codes anywhere.
Second visit: same face -> recognised as the guest -> permission checked -> AccessEngine ALLOW -> door opens. No approval.
"""

from __future__ import annotations

import ast
import json
import re
import struct
from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.access import engine as engine_mod
from app.main import create_app
from conftest import FakeAnalyzer, frame, photo, scan_photo

ADMIN = {"Authorization": "Bearer test-admin-token"}
ORIGIN = {"origin": "http://127.0.0.1:5173"}
PHONE = "+919812345678"
APP = Path(__file__).resolve().parent.parent / "app"


class FakeTwilio:
    """TextBee API double (name kept for the tests below). Each SMS is recorded as {"To": "+<number>", "Body": the text};
    `refuse` makes TextBee answer an error. WhatsApp is not linked in these tests, so alerts go by SMS."""

    def __init__(self):
        self.sent: list[dict] = []
        self.refuse = False

    def __call__(self, method, url, body, headers):
        if method != "POST":
            return 200, json.dumps({"data": []})
        self.sent.append({"To": body["recipients"][0], "Body": body["message"]})
        if self.refuse:
            return 400, json.dumps({"message": "Invalid recipient phone number"})
        return 201, json.dumps({"data": {"success": True, "smsBatchId": f"6743{len(self.sent):020d}"}})


@pytest.fixture
def tw():
    return FakeTwilio()


@pytest.fixture
def client(make_settings, clock, tw):
    s = make_settings(textbee_api_key="tbk_live_9f3c2a1b7d6e5f4a3b2c1d0e", homeowner_phone="+919800000001")
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False, notifier_transport=tw)
    with TestClient(app) as c:
        c.clock, c.app_state = clock, app.state
        yield c


def pkt(seq: int, data: bytes) -> bytes:
    return struct.pack(">II", seq, 0) + data


def stream(client, frames_, dt=0.2):
    out = []
    with client.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door", "label": "Door", "width": 640, "height": 360, "fps": 30})
        assert ws.receive_json()["type"] == "ready"
        for i, f in enumerate(frames_):
            client.clock.advance(dt)
            ws.send_bytes(pkt(i, f))
            out.append(ws.receive_json())
    return out


def decisions(res):
    return [f["decision"] for r in res for f in r["faces"] if f["decision"]]


def door(client):
    return client.get("/api/door").json()["state"]


def start(client, name="Priya Visitor", phone=PHONE, purpose="Delivery"):
    r = client.post("/api/visitors", json={"name": name, "phone": phone, "purpose": purpose, "camera_id": "front-door"}, headers=ADMIN)
    return r


def msg(r) -> str:
    d = r.json()["detail"]
    return d["message"] if isinstance(d, dict) else d


def vt(token):
    return {**ADMIN, "X-Visitor-Token": token}


SCAN = {a: scan_photo("guest", a) for a in ("front", "left", "right", "up", "down")}


def face_scan(client, rid, token, who="guest", bad: str | None = None):
    files = {a: (f"{a}.jpg", scan_photo(who, a, ok=(a != bad)), "image/jpeg") for a in ("front", "left", "right", "up", "down")}
    return client.put(f"/api/visitors/{rid}/face-scan", files=files, headers=vt(token))


def register_guest(client, tw, mode="recurring", admit_now=False, consent=True, schedule=None, valid_until=None):
    """The whole first visit. Returns (request id, token, guest id)."""
    r = start(client)
    assert r.status_code == 201, r.text
    rid, token = r.json()["request"]["id"], r.json()["token"]
    assert r.json()["request"]["state"] == "verified"  # waiting for the homeowner at once
    body = {"access_mode": mode, "admit_now": admit_now}
    if schedule is not None:
        body["schedule"] = schedule
    if valid_until is not None:
        body["valid_until"] = valid_until
    a = client.post(f"/api/guests/requests/{rid}/approve", json=body, headers=ADMIN)
    assert a.status_code == 200, a.text
    gid = a.json()["guest"]["id"]
    c = client.post(f"/api/visitors/{rid}/consent", json={"consent": consent}, headers=vt(token))
    assert c.status_code == 200, c.text
    if consent:
        f = face_scan(client, rid, token)
        assert f.status_code == 200, f.text
    return rid, token, gid


# ---------------------------------------------------------------- 5. first-time unknown visitor (no one-time code)
def test_first_time_unknown_visitor_stays_locked_and_waits_for_approval(client, tw):
    res = stream(client, [frame("stranger")] * 4)
    assert res[-1]["faces"][0]["status"] == "unknown"
    assert [d["outcome"] for d in decisions(res)] == ["HOLD"] and door(client) == "LOCKED"
    r = start(client)
    assert r.status_code == 201
    body = r.json()
    assert body["request"]["kind"] == "register" and body["request"]["state"] == "verified" and body["request"]["expires_at"]
    assert body["request"]["phone_masked"].startswith("+91") and "9812345678" not in json.dumps(body)
    assert "code" not in body["request"] and "code_delivery" not in body["request"]
    client.app_state.notifier.drain()
    assert not [m for m in tw.sent if m["To"] == PHONE]  # nothing is sent to the visitor
    assert door(client) == "LOCKED"


def test_visitor_request_asks_the_homeowner_at_once(client, tw):
    r = start(client)
    rid = r.json()["request"]["id"]
    client.app_state.notifier.drain()
    to_owner = [m for m in tw.sent if m["To"] == "+919800000001"]
    assert len(to_owner) == 1 and "Approve or reject in Access Management" in to_owner[0]["Body"]  # one alert, not two
    assert "9812345678" not in to_owner[-1]["Body"]
    pending = client.get("/api/guests/requests", headers=ADMIN).json()["items"]
    assert [p["id"] for p in pending] == [rid]
    assert door(client) == "LOCKED"


def test_token_is_never_stored_and_no_code_tables_are_used(client, tw):
    r = start(client)
    token = r.json()["token"]
    db = client.app_state.db
    dump = "\n".join(str(row) for t in ("visitor_requests", "events", "notifications", "notification_jobs", "audit_log") for row in db.query(f"SELECT * FROM {t}"))
    assert token not in dump  # only its SHA-256 is stored
    assert db.one("SELECT COUNT(*) AS n FROM otp_codes")["n"] == 0


def test_request_expires_after_the_approval_timeout_and_cannot_be_approved(client, tw):
    r = start(client)
    rid = r.json()["request"]["id"]
    client.clock.advance(client.app_state.settings.visitor_approval_timeout_s + 1)
    a = client.post(f"/api/guests/requests/{rid}/approve", json={"admit_now": True}, headers=ADMIN)
    assert a.status_code == 409 and "expired" in msg(a)
    assert client.get("/api/guests/requests?state=all", headers=ADMIN).json()["items"][0]["state"] == "expired"
    assert door(client) == "LOCKED" and client.get("/api/guests", headers=ADMIN).json()["items"] == []
    r2 = start(client, phone="+919812345679")
    client.clock.advance(client.app_state.settings.visitor_approval_timeout_s + 1)
    client.app_state.visitors.tick()  # housekeeping expires it without anyone asking
    assert client.get(f"/api/visitors/{r2.json()['request']['id']}", headers=vt(r2.json()["token"])).json()["state"] == "expired"


def test_requests_per_device_are_limited(client, tw):
    for i in range(10):
        assert start(client, phone=f"+91981234{i:04d}").status_code == 201
    assert start(client, phone="+919999999999").status_code == 429  # 10 requests per device per hour
    client.clock.advance(3601)
    assert start(client, phone="+919999999999").status_code == 201


def test_wrong_visitor_token_cannot_read_or_continue_a_request(client, tw):
    r = start(client)
    rid = r.json()["request"]["id"]
    assert client.get(f"/api/visitors/{rid}", headers=vt("not-the-token")).status_code == 404
    assert client.post(f"/api/visitors/{rid}/cancel", headers=vt("not-the-token")).status_code == 404
    from conftest import remote

    assert remote(client).post("/api/visitors", json={"name": "X", "phone": PHONE}).status_code == 401  # other devices need the admin token


def test_bad_input_is_refused(client):
    assert start(client, phone="98123").status_code == 422
    assert start(client, name="").status_code == 422
    assert start(client, purpose="x" * 121).status_code == 422
    assert client.post("/api/visitors", json={"name": "A", "phone": PHONE, "admin": True}, headers=ADMIN).status_code == 422


# ---------------------------------------------------------------- 8. homeowner rejects
def test_homeowner_rejects_visitor(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    rej = client.post(f"/api/guests/requests/{rid}/reject", json={"note": "not expected"}, headers=ADMIN)
    assert rej.status_code == 200 and rej.json()["state"] == "rejected"
    assert client.get("/api/guests", headers=ADMIN).json()["items"] == []
    assert client.post(f"/api/guests/requests/{rid}/approve", json={}, headers=ADMIN).status_code == 409
    assert client.post(f"/api/visitors/{rid}/consent", json={"consent": True}, headers=vt(token)).status_code == 409
    assert door(client) == "LOCKED"


def test_cancelled_request_cannot_be_approved(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    assert client.post(f"/api/visitors/{rid}/cancel", headers=vt(token)).json()["state"] == "cancelled"
    assert client.post(f"/api/guests/requests/{rid}/approve", json={}, headers=ADMIN).status_code == 409


# ---------------------------------------------------------------- 9. homeowner approves (and lets them in now)
def test_homeowner_approves_and_admits_through_access_engine(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    a = client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring", "admit_now": True}, headers=ADMIN).json()
    assert a["guest"]["status"] == "active" and a["guest"]["permission"] == "active"
    assert a["entry"]["outcome"] == "ALLOW" and a["entry"]["kind"] == "MANUAL" and a["entry"]["evidence"] == "homeowner"
    assert a["request"]["state"] == "admitted" and door(client) == "UNLOCKED"
    row = client.app_state.db.one("SELECT * FROM access_decisions WHERE id = ?", (a["entry"]["id"],))
    assert row["guest_id"] == a["guest"]["id"] and row["actor"] == "homeowner"


def test_admit_now_refused_when_manual_override_is_off(client, tw):
    client.patch("/api/access/settings", json={"manual_override_enabled": False}, headers=ADMIN)
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    a = client.post(f"/api/guests/requests/{rid}/approve", json={"admit_now": True}, headers=ADMIN).json()
    assert a["guest"]["status"] == "active" and a["entry"] is None and "manual override is turned off" in a["entry_error"]
    assert door(client) == "LOCKED"


def test_permission_validation(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    now = client.clock()
    for bad in ({"access_mode": "forever"}, {"access_mode": "once", "valid_until": None}, {"valid_from": now, "valid_until": now - 1},
                {"schedule": {"days": [9]}}, {"schedule": {"days": [0], "start": "08:00"}}, {"valid_until": now + 400 * 86400}):
        assert client.post(f"/api/guests/requests/{rid}/approve", json=bad, headers=ADMIN).status_code == 422, bad


# ---------------------------------------------------------------- 10-12. consent and face registration
def test_guest_consents_and_face_is_registered(client, tw):
    rid, token, gid = register_guest(client, tw)
    g = client.get(f"/api/guests/{gid}", headers=ADMIN).json()
    assert g["face_consent"] == "given" and g["face_registered"] and g["face_count"] == 5
    assert client.app_state.gallery.guest_faces() == 5
    assert client.get(f"/api/visitors/{rid}", headers=vt(token)).json()["face_registration"]["reason"] == "face already registered"
    steps = [(e["data"] or {}).get("step") for e in client.get("/api/security/events?category=guests&range=24h", headers=ADMIN).json()["items"]]
    for s in ("approval_needed", "approved", "consent_given", "face_registered"):
        assert s in steps, s


def test_guest_declines_face_registration(client, tw):
    rid, token, gid = register_guest(client, tw, consent=False)
    assert client.get(f"/api/guests/{gid}", headers=ADMIN).json()["face_consent"] == "declined"
    assert face_scan(client, rid, token).status_code == 409  # no consent, no face data
    assert client.app_state.gallery.guest_faces() == 0


def test_face_scan_quality_is_checked_and_nothing_is_stored_on_failure(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring"}, headers=ADMIN)
    client.post(f"/api/visitors/{rid}/consent", json={"consent": True}, headers=vt(token))
    bad = face_scan(client, rid, token, bad="left")
    assert bad.status_code == 422 and msg(bad).startswith("left:")
    assert client.app_state.db.one("SELECT COUNT(*) AS n FROM guest_faces")["n"] == 0
    assert face_scan(client, rid, token).status_code == 200


def test_a_members_face_cannot_be_registered_as_a_guest(client, tw):
    m = client.post("/api/members", json={"name": "Amrutha S"}, headers=ADMIN).json()
    client.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo("amrutha"), "image/jpeg"))], headers=ADMIN)
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring"}, headers=ADMIN)
    client.post(f"/api/visitors/{rid}/consent", json={"consent": True}, headers=vt(token))
    assert face_scan(client, rid, token, who="amrutha").status_code == 409


def test_face_registration_needs_approval_first(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    assert client.post(f"/api/visitors/{rid}/consent", json={"consent": True}, headers=vt(token)).status_code == 409
    assert face_scan(client, rid, token).status_code == 409


def test_unknown_faces_are_never_registered_automatically(client, tw):
    stream(client, [frame("guest")] * 6)
    assert client.app_state.db.one("SELECT COUNT(*) AS n FROM guest_faces")["n"] == 0
    assert client.app_state.db.one("SELECT COUNT(*) AS n FROM face_embeddings")["n"] == 0


# ---------------------------------------------------------------- 13-14. THE DEMO: second visit by face, no code, no approval
def test_demo_first_visit_then_returning_guest_enters_by_face(client, tw):
    # FIRST VISIT: unknown (waits for approval) -> visitor request -> approval -> face registration
    first = stream(client, [frame("guest")] * 4)
    assert first[-1]["faces"][0]["status"] == "unknown" and door(client) == "LOCKED"
    rid, token, gid = register_guest(client, tw)
    sms_before, requests_before = len(tw.sent), client.app_state.db.one("SELECT COUNT(*) AS n FROM visitor_requests")["n"]
    client.clock.advance(3600)  # later that day
    # SECOND VISIT: same person, a different photo of them (similarity 0.66)
    res = stream(client, [frame("guest_close")] * 4)
    face = res[2]["faces"][0]
    assert face["status"] == "recognized" and face["guest"] == {"id": gid, "name": "Priya Visitor"} and face["member"] is None
    d = face["decision"]
    assert d["outcome"] == "ALLOW" and d["kind"] == "AUTO" and d["guest_id"] == gid and d["evidence"] == "face"
    assert d["actor"] == "access-engine" and "Priya Visitor (guest) recognized" in d["reason"]
    assert door(client) == "UNLOCKED"
    client.app_state.notifier.drain()
    new = tw.sent[sms_before:]
    assert not [m for m in new if m["To"] == PHONE]  # nothing is sent to the guest
    assert [m["Body"] for m in new if m["To"] == "+919800000001"] == [m["Body"] for m in new]  # only the homeowner's alert
    # a guest coming in is reported under "Visitors and guests" (on by default); member entries stay off by default
    assert [m["Body"] for m in new] == [m["Body"] for m in new if "GRANTED to Priya Visitor (guest)" in m["Body"]] and len(new) == 1
    assert client.app_state.db.one("SELECT COUNT(*) AS n FROM visitor_requests")["n"] == requests_before  # no new request
    assert client.get("/api/guests/requests", headers=ADMIN).json()["items"] == []  # no approval asked
    # recorded before the door opened, and the door log points at that decision
    log = client.app_state.db.one("SELECT * FROM door_state_log WHERE state = 'UNLOCKED' ORDER BY id DESC LIMIT 1")
    assert log["decision_id"] == d["id"]
    g = client.get(f"/api/guests/{gid}", headers=ADMIN).json()
    assert g["uses"] == 1 and g["visits"][0]["evidence"] == "face"
    # 21. relocks by itself
    client.clock.advance(5.1)
    assert door(client) == "LOCKED"


def test_returning_guest_without_face_is_approved_at_the_camera(client, tw):
    """No code fallback: a guest whose face is not registered is an unknown face, and the homeowner approves the HOLD."""
    register_guest(client, tw, consent=False)
    client.clock.advance(3600)
    r = start(client, name="ignored", purpose=None)
    assert r.status_code == 409 and "registered guest" in msg(r)  # no second request for the same number
    res = stream(client, [frame("guest_close")] * 4)
    hold = decisions(res)[0]
    assert hold["outcome"] == "HOLD" and door(client) == "LOCKED"
    d = client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    assert d.status_code == 200 and d.json()["outcome"] == "ALLOW" and door(client) == "UNLOCKED"


# ---------------------------------------------------------------- 15-16. expired and revoked
def test_expired_guest_is_denied(client, tw):
    until = client.clock() + 2 * 86400
    _, _, gid = register_guest(client, tw, valid_until=until)
    client.clock.advance(2 * 86400 + 1)
    client.app_state.visitors.tick()
    res = stream(client, [frame("guest_close")] * 4)
    d = decisions(res)[0]
    assert d["outcome"] == "DENY" and "permission expired" in d["reason"] and d["guest_id"] == gid
    assert door(client) == "LOCKED"
    assert any((e["data"] or {}).get("step") == "expired" for e in client.get("/api/security/events?category=guests&range=24h").json()["items"])
    assert client.get(f"/api/guests/{gid}", headers=ADMIN).json()["permission"] == "expired"


def test_revoked_guest_is_denied_immediately(client, tw):
    _, _, gid = register_guest(client, tw)
    assert client.post(f"/api/guests/{gid}/revoke", json={"reason": "lost trust"}, headers=ADMIN).json()["status"] == "revoked"
    res = stream(client, [frame("guest_close")] * 4)
    d = decisions(res)[0]
    assert d["outcome"] == "DENY" and "revoked" in d["reason"] and door(client) == "LOCKED"
    assert start(client).status_code == 403  # no new request either
    # re-enabled by the homeowner: allowed again
    client.post(f"/api/guests/{gid}/reactivate", headers=ADMIN)
    client.clock.advance(20)
    res = stream(client, [frame("guest_close")] * 4)
    assert decisions(res)[0]["outcome"] == "ALLOW"


def test_deactivated_guest_is_denied_and_faces_can_be_deleted(client, tw):
    _, _, gid = register_guest(client, tw)
    client.post(f"/api/guests/{gid}/deactivate", headers=ADMIN)
    assert decisions(stream(client, [frame("guest_close")] * 4))[0]["outcome"] == "DENY"
    g = client.delete(f"/api/guests/{gid}/faces", headers=ADMIN).json()
    assert g["face_count"] == 0 and client.app_state.gallery.guest_faces() == 0
    client.clock.advance(20)
    res = stream(client, [frame("guest_close")] * 4)
    assert res[-1]["faces"][0]["status"] == "unknown"  # face data gone: an unknown face again


def test_one_time_access_works_once(client, tw):
    _, _, gid = register_guest(client, tw, mode="once")
    assert decisions(stream(client, [frame("guest_close")] * 4))[0]["outcome"] == "ALLOW"
    client.clock.advance(60)
    d = decisions(stream(client, [frame("guest_close")] * 4))[0]
    assert d["outcome"] == "DENY" and "one-time access already used" in d["reason"]


def test_revocation_between_the_check_and_the_record_still_denies(client, tw, monkeypatch):
    """AccessEngine reads the guest again inside the write transaction: a stale 'active' copy cannot cause an ALLOW."""
    _, _, gid = register_guest(client, tw)
    stale = client.app_state.db.one("SELECT * FROM guests WHERE id = ?", (gid,))
    client.app_state.db.query("SELECT 1")
    with client.app_state.db.tx() as c:
        c.execute("UPDATE guests SET status = 'revoked' WHERE id = ?", (gid,))
    real = engine_mod.get_guest

    def stale_copy(db, guest_id):
        g = real(db, guest_id)
        return {**g, "status": "active"} if g else g

    monkeypatch.setattr(engine_mod, "get_guest", stale_copy)
    d = decisions(stream(client, [frame("guest_close")] * 4))[0]
    assert d["outcome"] == "DENY" and "revoked" in d["reason"] and door(client) == "LOCKED"
    assert stale["status"] == "active"


# ---------------------------------------------------------------- 17. uncertain match -> no unlock until the homeowner approves
def test_uncertain_guest_face_is_held_then_the_homeowner_approves(client, tw):
    register_guest(client, tw)
    client.clock.advance(3600)
    res = stream(client, [frame("guest_uncertain")] * 4)
    d = decisions(res)[0]
    assert res[-1]["faces"][0]["status"] == "uncertain" and d["outcome"] == "HOLD" and door(client) == "LOCKED"
    a = client.post(f"/api/access/holds/{d['id']}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    assert a.status_code == 200 and a.json()["outcome"] == "ALLOW" and door(client) == "UNLOCKED"


def test_approving_a_guests_hold_still_checks_the_permission(client, tw):
    _, _, gid = register_guest(client, tw)
    client.patch(f"/api/guests/{gid}", json={"valid_from": client.clock() + 86400, "valid_until": client.clock() + 2 * 86400}, headers=ADMIN)
    client.clock.advance(60)
    d = decisions(stream(client, [frame("guest_uncertain")] * 4))[0]
    assert d["outcome"] == "HOLD"
    a = client.post(f"/api/access/holds/{d['id']}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    assert a.status_code == 409 and "not started" in msg(a) and door(client) == "LOCKED"


def test_access_engine_has_no_code_entry():
    assert not hasattr(engine_mod.AccessEngine, "otp_entry")
    assert not (APP / "guests" / "otp.py").exists()


# ---------------------------------------------------------------- 18. unknown face can never unlock
def test_unknown_face_cannot_unlock(client, tw):
    register_guest(client, tw)
    client.clock.advance(60)
    res = stream(client, [frame("guest2")] * 6)
    assert {d["outcome"] for d in decisions(res)} == {"HOLD"} and door(client) == "LOCKED"  # waits for the homeowner


# ---------------------------------------------------------------- 19. schedule
def test_guest_schedule_is_enforced(client, tw):
    today = datetime.fromtimestamp(client.clock()).weekday()
    _, _, gid = register_guest(client, tw, schedule={"days": [(today + 1) % 7]})
    d = decisions(stream(client, [frame("guest_close")] * 4))[0]
    assert d["outcome"] == "DENY" and "outside their allowed days and hours" in d["reason"]
    client.patch(f"/api/guests/{gid}", json={"schedule": {"days": [today]}}, headers=ADMIN)
    client.clock.advance(20)
    assert decisions(stream(client, [frame("guest_close")] * 4))[0]["outcome"] == "ALLOW"


# ---------------------------------------------------------------- analytics, dashboard, events
def test_analytics_and_dashboard_tell_guests_from_unknown_visitors(client, tw):
    stream(client, [frame("guest2")] * 4)  # an unknown visitor who never registers
    client.clock.advance(400)
    stream(client, [frame("guest")] * 4)  # first visit of the future guest: unknown
    register_guest(client, tw)
    client.clock.advance(400)
    stream(client, [frame("guest_close")] * 4)  # returning guest
    a = client.get("/api/analytics?range=24h").json()
    assert a["guests"]["first_time_visitors"] == 1 and a["guests"]["returning_guests"] == 1
    assert a["guests"]["by_face"] == 1 and a["guests"]["allowed"] == 1
    assert a["unknown_visitors"]["attempts"] == 2  # the guest's own ALLOW is not an unknown face
    kinds = {m["kind"] for m in a["members"]}
    assert "guest" in kinds and "unknown" in kinds
    only = client.get("/api/analytics?range=24h&member=guests").json()
    assert only["totals"]["total"] == 1 and only["totals"]["authorized"] == 1
    dash = client.get("/api/dashboard/summary?range=today").json()["guests"]
    assert dash["total"] == 1 and dash["with_face"] == 1 and dash["by_face"] == 1


# ---------------------------------------------------------------- 20. AccessEngine is the only unlock authority
def test_guest_code_paths_cannot_unlock_the_door():
    for rel in ("guests/service.py", "guests/store.py", "guests/permission.py", "notify.py"):
        tree = ast.parse((APP / rel).read_text())
        assert not any(isinstance(n, ast.Attribute) and n.attr in ("unlock", "door") for n in ast.walk(tree)), rel
        assert "_issue" not in (APP / rel).read_text() and "access_decisions (" not in (APP / rel).read_text(), rel
    svc = (APP / "guests/service.py").read_text()
    assert "INSERT INTO access_decisions" not in svc and "VirtualDoor" not in svc


def test_guest_faces_are_stored_only_by_the_consented_visitor_route():
    callers = sorted(p.relative_to(APP).as_posix() for p in APP.rglob("*.py")
                     if "store_guest_faces(" in p.read_text() and "def store_guest_faces" not in p.read_text())
    assert callers == ["main.py"]
    main = (APP / "main.py").read_text()
    fns = [n for n in ast.walk(ast.parse(main)) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) and "store_guest_faces(" in ast.get_source_segment(main, n)]
    route = [f for f in fns if f.decorator_list]
    assert [f.name for f in route] == ["visitor_face_scan"]
    src = ast.get_source_segment(main, route[0])
    assert "require_admin" in ast.get_source_segment(main, route[0].decorator_list[0])
    assert src.index("face_guest_for_scan") < src.index("_check_scan") < src.index("store_guest_faces(")  # consent checked first
