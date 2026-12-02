"""Guest registration and returning-guest recognition, end to end through the real app.

Face models are the FakeAnalyzer TEST DOUBLE (fixed embeddings); Twilio is a fake transport that records the SMS.
Everything else is the real code: AccessEngine, the virtual door, the database, events, analytics.

First visit:  unknown face -> DENY (locked) -> visitor request -> one-time code -> homeowner approval -> consent -> face scan
Second visit: same face -> recognised as the guest -> permission checked -> AccessEngine ALLOW -> door opens. No code, no approval.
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
    """MSG91 Flow API double (name kept for the tests below). Each SMS is recorded as {"To": "+<number>", "Body": the
    template variables joined}; `refuse` makes MSG91 answer an error."""

    def __init__(self):
        self.sent: list[dict] = []
        self.refuse = False

    def __call__(self, url, body, headers):
        r = body["recipients"][0]
        self.sent.append({"To": "+" + r["mobiles"], "Body": " | ".join(str(v) for k, v in r.items() if k != "mobiles")})
        if self.refuse:
            return 400, json.dumps({"type": "error", "message": "Invalid mobile number"})
        return 200, json.dumps({"type": "success", "message": f"3666{len(self.sent):020d}"})

    def codes_to(self, to: str) -> list[str]:
        return [re.search(r"\b(\d{6})\b", m["Body"]).group(1) for m in self.sent if m.get("To") == to and "Visitor code" in m["Body"]]


@pytest.fixture
def tw():
    return FakeTwilio()


@pytest.fixture
def client(make_settings, clock, tw):
    s = make_settings(msg91_authkey="385291AbCdEfGh12345678", msg91_template_id="6650f1a2d6fc05", homeowner_phone="+919800000001")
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


def verify(client, rid, token, code):
    return client.post(f"/api/visitors/{rid}/verify", json={"code": code}, headers=vt(token))


SCAN = {a: scan_photo("guest", a) for a in ("front", "left", "right", "up", "down")}


def face_scan(client, rid, token, who="guest", bad: str | None = None):
    files = {a: (f"{a}.jpg", scan_photo(who, a, ok=(a != bad)), "image/jpeg") for a in ("front", "left", "right", "up", "down")}
    return client.put(f"/api/visitors/{rid}/face-scan", files=files, headers=vt(token))


def register_guest(client, tw, mode="recurring", admit_now=False, consent=True, schedule=None, valid_until=None):
    """The whole first visit. Returns (request id, token, guest id)."""
    r = start(client)
    assert r.status_code == 201, r.text
    rid, token = r.json()["request"]["id"], r.json()["token"]
    assert verify(client, rid, token, tw.codes_to(PHONE)[-1]).json()["state"] == "verified"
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


# ---------------------------------------------------------------- 5. first-time unknown visitor
def test_first_time_unknown_visitor_stays_locked_and_gets_a_code(client, tw):
    res = stream(client, [frame("stranger")] * 4)
    assert res[-1]["faces"][0]["status"] == "unknown"
    assert [d["outcome"] for d in decisions(res)] == ["DENY"] and door(client) == "LOCKED"
    r = start(client)
    assert r.status_code == 201
    body = r.json()
    assert body["request"]["kind"] == "register" and body["request"]["state"] == "otp_sent"
    assert body["request"]["phone_masked"].startswith("+91") and "9812345678" not in json.dumps(body)
    assert len(tw.codes_to(PHONE)) == 1
    assert door(client) == "LOCKED"


# ---------------------------------------------------------------- OTP storage and exposure
def test_code_is_never_stored_logged_or_returned(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    code = tw.codes_to(PHONE)[-1]
    db = client.app_state.db
    dump = "\n".join(str(row) for t in ("otp_codes", "visitor_requests", "events", "notifications", "notification_jobs", "audit_log")
                     for row in db.query(f"SELECT * FROM {t}"))
    assert code not in dump  # hashed only; Twilio's echoed body is not kept
    assert code not in json.dumps(r.json()) and code not in client.get(f"/api/visitors/{rid}", headers=vt(token)).text
    row = db.one("SELECT code_hash, salt FROM otp_codes WHERE request_id = ?", (rid,))
    assert len(row["code_hash"]) == 64 and row["salt"]
    assert token not in dump  # only its SHA-256 is stored


# ---------------------------------------------------------------- 6. valid OTP -> homeowner asked
def test_valid_code_asks_homeowner_without_the_code(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    v = verify(client, rid, token, tw.codes_to(PHONE)[-1])
    assert v.status_code == 200 and v.json()["state"] == "verified"
    client.app_state.notifier.drain()
    to_owner = [m for m in tw.sent if m["To"] == "+919800000001"]
    assert to_owner and "Visitor needs approval" in to_owner[-1]["Body"]
    assert tw.codes_to(PHONE)[-1] not in to_owner[-1]["Body"] and "9812345678" not in to_owner[-1]["Body"]
    pending = client.get("/api/guests/requests", headers=ADMIN).json()["items"]
    assert [p["id"] for p in pending] == [rid]
    assert verify(client, rid, token, tw.codes_to(PHONE)[-1]).status_code == 409  # one-time use
    assert door(client) == "LOCKED"


# ---------------------------------------------------------------- 7. invalid / expired / locked / resend
def test_wrong_codes_are_counted_and_lock_the_code(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    good = tw.codes_to(PHONE)[-1]
    wrong = "000000" if good != "000000" else "111111"
    first = verify(client, rid, token, wrong)
    assert first.status_code == 400 and first.json()["detail"]["attempts_left"] == 4
    for _ in range(4):
        verify(client, rid, token, wrong)
    locked = verify(client, rid, token, good)  # even the right code no longer works
    assert locked.status_code == 400 and "request a new code" in msg(locked)
    assert client.get(f"/api/visitors/{rid}", headers=vt(token)).json()["state"] == "otp_sent"


def test_expired_code_is_refused(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    code = tw.codes_to(PHONE)[-1]
    client.clock.advance(301)  # five-minute default expiry
    e = verify(client, rid, token, code)
    assert e.status_code == 400 and "expired" in msg(e)


def test_resend_cooldown_new_code_replaces_old_and_limits(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    old = tw.codes_to(PHONE)[-1]
    assert client.post(f"/api/visitors/{rid}/resend", headers=vt(token)).status_code == 429  # cooldown 60 s
    client.clock.advance(61)
    assert client.post(f"/api/visitors/{rid}/resend", headers=vt(token)).status_code == 200
    new = tw.codes_to(PHONE)[-1]
    if new != old:
        assert verify(client, rid, token, old).status_code == 400  # the earlier code stopped working
    client.clock.advance(61)
    assert client.post(f"/api/visitors/{rid}/resend", headers=vt(token)).status_code == 200
    client.clock.advance(61)
    assert client.post(f"/api/visitors/{rid}/resend", headers=vt(token)).status_code == 429  # 3 codes per request
    assert verify(client, rid, token, tw.codes_to(PHONE)[-1]).json()["state"] == "verified"


def test_rate_limits_per_phone_and_per_device(client, tw):
    for i in range(5):
        assert start(client).status_code == 201
    assert start(client).status_code == 429  # 5 codes per number per hour
    for i in range(5):  # the refused one above was not recorded: 5 + 5 = 10 requests from this device
        assert start(client, phone=f"+91981234{i:04d}").status_code == 201
    assert start(client, phone="+919999999999").status_code == 429  # 10 requests per device per hour
    client.clock.advance(3601)
    assert start(client, phone="+919999999999").status_code == 201


def test_wrong_visitor_token_cannot_read_or_continue_a_request(client, tw):
    r = start(client)
    rid = r.json()["request"]["id"]
    assert client.get(f"/api/visitors/{rid}", headers=vt("not-the-token")).status_code == 404
    assert verify(client, rid, "not-the-token", tw.codes_to(PHONE)[-1]).status_code == 404
    from conftest import remote

    assert remote(client).post("/api/visitors", json={"name": "X", "phone": PHONE}).status_code == 401  # other devices need the admin token


def test_sms_failure_is_reported_and_the_code_withdrawn(client, tw):
    tw.refuse = True
    r = start(client)
    req, token = r.json()["request"], r.json()["token"]
    assert r.status_code == 201 and req["state"] == "otp_failed" and "refused" in req["code_delivery"] and req["code"] is None
    rid = req["id"]
    assert client.app_state.db.one("SELECT COUNT(*) AS n FROM otp_codes WHERE request_id = ? AND state = 'active'", (rid,))["n"] == 0
    assert verify(client, rid, token, "123456").status_code == 409  # nothing to verify
    tw.refuse = False
    client.clock.advance(61)
    assert client.post(f"/api/visitors/{rid}/resend", headers=vt(token)).json()["state"] == "otp_sent"  # safe resend after the cooldown


def test_bad_input_is_refused(client):
    assert start(client, phone="98123").status_code == 422
    assert start(client, name="").status_code == 422
    assert start(client, purpose="x" * 121).status_code == 422
    assert client.post("/api/visitors", json={"name": "A", "phone": PHONE, "admin": True}, headers=ADMIN).status_code == 422


# ---------------------------------------------------------------- 8. homeowner rejects
def test_homeowner_rejects_visitor(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    verify(client, rid, token, tw.codes_to(PHONE)[-1])
    rej = client.post(f"/api/guests/requests/{rid}/reject", json={"note": "not expected"}, headers=ADMIN)
    assert rej.status_code == 200 and rej.json()["state"] == "rejected"
    assert client.get("/api/guests", headers=ADMIN).json()["items"] == []
    assert client.post(f"/api/guests/requests/{rid}/approve", json={}, headers=ADMIN).status_code == 409
    assert client.post(f"/api/visitors/{rid}/consent", json={"consent": True}, headers=vt(token)).status_code == 409
    assert door(client) == "LOCKED"


def test_unverified_request_cannot_be_approved(client, tw):
    r = start(client)
    assert client.post(f"/api/guests/requests/{r.json()['request']['id']}/approve", json={}, headers=ADMIN).status_code == 409


# ---------------------------------------------------------------- 9. homeowner approves (and lets them in now)
def test_homeowner_approves_and_admits_through_access_engine(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    verify(client, rid, token, tw.codes_to(PHONE)[-1])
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
    verify(client, rid, token, tw.codes_to(PHONE)[-1])
    a = client.post(f"/api/guests/requests/{rid}/approve", json={"admit_now": True}, headers=ADMIN).json()
    assert a["guest"]["status"] == "active" and a["entry"] is None and "manual override is turned off" in a["entry_error"]
    assert door(client) == "LOCKED"


def test_permission_validation(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    verify(client, rid, token, tw.codes_to(PHONE)[-1])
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
    for s in ("requested", "code_sent", "approval_needed", "approved", "consent_given", "face_registered"):
        assert s in steps, s


def test_guest_declines_face_registration(client, tw):
    rid, token, gid = register_guest(client, tw, consent=False)
    assert client.get(f"/api/guests/{gid}", headers=ADMIN).json()["face_consent"] == "declined"
    assert face_scan(client, rid, token).status_code == 409  # no consent, no face data
    assert client.app_state.gallery.guest_faces() == 0


def test_face_scan_quality_is_checked_and_nothing_is_stored_on_failure(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    verify(client, rid, token, tw.codes_to(PHONE)[-1])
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
    verify(client, rid, token, tw.codes_to(PHONE)[-1])
    client.post(f"/api/guests/requests/{rid}/approve", json={"access_mode": "recurring"}, headers=ADMIN)
    client.post(f"/api/visitors/{rid}/consent", json={"consent": True}, headers=vt(token))
    assert face_scan(client, rid, token, who="amrutha").status_code == 409


def test_face_registration_needs_approval_first(client, tw):
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    verify(client, rid, token, tw.codes_to(PHONE)[-1])
    assert client.post(f"/api/visitors/{rid}/consent", json={"consent": True}, headers=vt(token)).status_code == 409
    assert face_scan(client, rid, token).status_code == 409


def test_unknown_faces_are_never_registered_automatically(client, tw):
    stream(client, [frame("guest")] * 6)
    assert client.app_state.db.one("SELECT COUNT(*) AS n FROM guest_faces")["n"] == 0
    assert client.app_state.db.one("SELECT COUNT(*) AS n FROM face_embeddings")["n"] == 0


# ---------------------------------------------------------------- 13-14. THE DEMO: second visit by face, no code, no approval
def test_demo_first_visit_then_returning_guest_enters_by_face(client, tw):
    # FIRST VISIT: unknown -> code -> approval -> face registration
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
    assert not [m for m in new if m["To"] == PHONE]  # no one-time code sent to the guest
    assert [m["Body"] for m in new if m["To"] == "+919800000001"] == [m["Body"] for m in new]  # only the homeowner's alert
    # a guest coming in is reported under "Visitors and guests" (on by default); member entries stay off by default
    assert [m["Body"] for m in new] == [m["Body"] for m in new if "Entry: Priya Visitor (guest)" in m["Body"]] and len(new) == 1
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


def test_returning_guest_without_face_enters_with_a_code_and_no_approval(client, tw):
    register_guest(client, tw, consent=False)
    client.clock.advance(3600)
    r = start(client, name="ignored", purpose=None)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    assert r.json()["request"]["kind"] == "access" and r.json()["request"]["name"] == "Priya Visitor"
    v = verify(client, rid, token, tw.codes_to(PHONE)[-1]).json()
    assert v["state"] == "admitted" and v["entry"]["outcome"] == "ALLOW" and door(client) == "UNLOCKED"
    row = client.app_state.db.one("SELECT * FROM access_decisions WHERE id = ?", (v["entry"]["id"],))
    assert row["evidence"] == "otp" and row["actor"] == "access-engine" and row["kind"] == "AUTO"
    assert client.get("/api/guests/requests", headers=ADMIN).json()["items"] == []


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
    assert start(client).status_code == 403  # no code either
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


# ---------------------------------------------------------------- 17. uncertain match -> no unlock, code fallback
def test_uncertain_guest_face_is_held_then_code_fallback(client, tw):
    register_guest(client, tw)
    client.clock.advance(3600)
    res = stream(client, [frame("guest_uncertain")] * 4)
    d = decisions(res)[0]
    assert res[-1]["faces"][0]["status"] == "uncertain" and d["outcome"] == "HOLD" and door(client) == "LOCKED"
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    assert r.json()["request"]["kind"] == "access"
    v = verify(client, rid, token, tw.codes_to(PHONE)[-1]).json()
    assert v["entry"]["outcome"] == "ALLOW" and door(client) == "UNLOCKED"


def test_code_entry_still_checks_the_permission(client, tw):
    _, _, gid = register_guest(client, tw, consent=False, valid_until=None)
    client.post(f"/api/guests/{gid}/deactivate", headers=ADMIN)
    assert start(client).status_code == 403
    client.post(f"/api/guests/{gid}/reactivate", headers=ADMIN)
    client.patch(f"/api/guests/{gid}", json={"valid_from": client.clock() + 86400, "valid_until": client.clock() + 2 * 86400}, headers=ADMIN)
    r = start(client)
    rid, token = r.json()["request"]["id"], r.json()["token"]
    v = verify(client, rid, token, tw.codes_to(PHONE)[-1]).json()
    assert v["state"] == "denied" and v["entry"]["outcome"] == "DENY" and "not started" in v["entry"]["reason"]
    assert door(client) == "LOCKED"


def test_access_engine_refuses_code_entry_without_a_verified_code(client, tw):
    register_guest(client, tw, consent=False)
    r = start(client)
    rid = r.json()["request"]["id"]
    with pytest.raises(engine_mod.GuestAccessError):
        client.app_state.engine.otp_entry(rid)  # code sent but not verified
    db = client.app_state.db
    with db.tx() as c:  # forge the request state without a used code
        c.execute("UPDATE visitor_requests SET state = 'verified', verified_at = ? WHERE id = ?", (client.clock(), rid))
    with pytest.raises(engine_mod.GuestAccessError):
        client.app_state.engine.otp_entry(rid)
    assert door(client) == "LOCKED"


# ---------------------------------------------------------------- 18. unknown face can never unlock
def test_unknown_face_cannot_unlock(client, tw):
    register_guest(client, tw)
    client.clock.advance(60)
    res = stream(client, [frame("guest2")] * 6)
    assert {d["outcome"] for d in decisions(res)} == {"DENY"} and door(client) == "LOCKED"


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
    for rel in ("guests/service.py", "guests/otp.py", "guests/store.py", "guests/permission.py", "notify.py"):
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
