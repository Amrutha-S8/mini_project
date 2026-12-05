"""REST + WebSocket API, end to end through the real app with the FakeAnalyzer test double."""

from __future__ import annotations

import struct

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from conftest import FakeAnalyzer, frame, photo, remote

ADMIN = {"Authorization": "Bearer test-admin-token"}
ORIGIN = {"origin": "http://127.0.0.1:5173"}


@pytest.fixture
def client(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        c.clock = clock
        c.notifier = app.state.notifier
        yield c


def pkt(seq: int, data: bytes) -> bytes:
    return struct.pack(">II", seq, 0) + data


def enroll(client, name="Amrutha S", who="amrutha"):
    m = client.post("/api/members", json={"name": name}, headers=ADMIN).json()
    r = client.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", photo(who), "image/jpeg"))], headers=ADMIN)
    assert r.status_code == 200 and r.json()["enrolled"] == 1, r.text
    return m


def stream(client, frames_, dt=0.2):
    out = []
    with client.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door", "label": "Test cam", "width": 640, "height": 360, "fps": 30})
        ready = ws.receive_json()
        assert ready["type"] == "ready"
        for i, f in enumerate(frames_):
            client.clock.advance(dt)
            ws.send_bytes(pkt(i, f))
            out.append(ws.receive_json())
    return ready, out


# ------------------------------------------------------------ basics & auth
def test_health_and_status_hide_secrets(client):
    assert client.get("/api/health").json()["ok"] is True
    s = client.get("/api/system/status").json()
    assert s["vision"]["ready"] is True and s["door"]["state"] == "LOCKED"
    assert s["notifications"] == {"sms": False, "email": False, "whatsapp": False}
    assert "test-admin-token" not in str(s)


def test_admin_endpoints_need_token_from_other_devices(client):
    other = remote(client)
    assert other.post("/api/members", json={"name": "X"}).status_code == 401
    assert other.post("/api/members", json={"name": "X"}, headers={"Authorization": "Bearer wrong"}).status_code == 401
    assert other.post("/api/members", json={"name": "X"}, headers=ADMIN).status_code == 201
    for method, path in (("post", "/api/members/register"), ("put", "/api/members/1/photo"), ("delete", "/api/members/1/photo"),
                         ("post", "/api/members/1/enroll"), ("patch", "/api/access/settings"), ("post", "/api/access/manual-unlock")):
        assert getattr(other, method)(path).status_code == 401, path
    # Reading the member list is allowed from this machine (like events and decisions) so the page can show it.
    assert client.get("/api/members").status_code == 200


def test_without_configured_token_only_this_laptop_can_change(make_settings, clock):
    app = create_app(make_settings(admin_token=None), analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        assert remote(c).post("/api/members", json={"name": "X"}).status_code == 503
        assert c.post("/api/members", json={"name": "X"}).status_code == 201


def test_only_unlock_route_is_the_guarded_manual_override(client):
    paths = {r.path for r in client.app.routes}
    assert [p for p in paths if "unlock" in p] == ["/api/access/manual-unlock"]
    assert client.post("/api/door/unlock", headers=ADMIN).status_code in (404, 405)
    assert remote(client).post("/api/access/manual-unlock", json={"note": "letting the plumber in"}).status_code == 401  # token required
    assert client.post("/api/access/manual-unlock", json={"note": ""}, headers=ADMIN).status_code == 422  # reason required
    assert client.get("/api/door").json()["state"] == "LOCKED"


# ------------------------------------------------------------ members & enrolment
def test_member_crud_and_validation(client):
    r = client.post("/api/members", json={"name": "Ravi", "relation": "father", "schedule": {"days": [0, 1], "start": "07:00", "end": "22:00"}}, headers=ADMIN)
    assert r.status_code == 201 and r.json()["schedule"]["start"] == "07:00"
    mid = r.json()["id"]
    assert client.post("/api/members", json={"name": ""}, headers=ADMIN).status_code == 422
    assert client.post("/api/members", json={"name": "X", "schedule": {"start": "25:00"}}, headers=ADMIN).status_code == 422
    assert client.patch(f"/api/members/{mid}", json={"active": False}, headers=ADMIN).json()["active"] is False
    assert client.delete(f"/api/members/{mid}", headers=ADMIN).status_code == 204
    assert client.get(f"/api/members/{mid}", headers=ADMIN).status_code == 404


def test_enrolment_rejects_bad_images(client):
    m = client.post("/api/members", json={"name": "A"}, headers=ADMIN).json()
    files = [
        ("files", ("none.jpg", photo(), "image/jpeg")),
        ("files", ("two.jpg", photo("amrutha", "ravi"), "image/jpeg")),
        ("files", ("blurry.jpg", photo("amrutha", ok=False), "image/jpeg")),
        ("files", ("broken.jpg", b"not an image", "image/jpeg")),
        ("files", ("good.jpg", photo("amrutha"), "image/jpeg")),
    ]
    r = client.post(f"/api/members/{m['id']}/faces", files=files, headers=ADMIN).json()
    assert [x["enrolled"] for x in r["results"]] == [False, False, False, False, True]
    assert "exactly one face" in r["results"][0]["reason"]
    assert "unsupported image format" in r["results"][3]["reason"]  # validated like profile photos


def test_enrolment_unavailable_without_models(make_settings, clock):
    app = create_app(make_settings(), analyzer_factory=lambda s: (None, "vision dependency not installed: onnxruntime"), clock=clock, background=False)
    with TestClient(app) as c:
        m = c.post("/api/members", json={"name": "A"}, headers=ADMIN).json()
        r = c.post(f"/api/members/{m['id']}/faces", files=[("files", ("a.jpg", b"x", "image/jpeg"))], headers=ADMIN)
        assert r.status_code == 503 and "onnxruntime" in r.json()["detail"]


# ------------------------------------------------------------ live camera pipeline
def test_family_member_recognized_and_allowed(client):
    m = enroll(client)
    _, res = stream(client, [frame("amrutha_close")] * 4)
    statuses = [r["faces"][0]["status"] for r in res]
    assert statuses == ["analyzing", "analyzing", "recognized", "recognized"]
    third = res[2]["faces"][0]
    assert third["member"]["name"] == "Amrutha S" and third["similarity"] == pytest.approx(0.62, abs=1e-3)
    assert third["decision"]["outcome"] == "ALLOW" and third["decision"]["member_id"] == m["id"]
    assert res[3]["faces"][0]["decision"] is None and res[3]["faces"][0]["last_decision"]["outcome"] == "ALLOW"
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    types = [e["type"] for e in client.get("/api/events?limit=50").json()["items"]]
    for t in ("camera_connected", "face_detected", "member_recognized", "access_decision", "door_state", "camera_disconnected"):
        assert t in types


def test_unknown_person_waits_alerted_and_not_enrolled(client):
    enroll(client)
    before = client.get("/api/members", headers=ADMIN).json()["items"][0]["face_count"]
    _, res = stream(client, [frame("stranger")] * 4)
    f = res[2]["faces"][0]
    assert f["status"] == "unknown" and f["member"] is None and f["decision"]["outcome"] == "HOLD"
    assert client.get("/api/door").json()["state"] == "LOCKED"
    ev = client.get("/api/events?type=unknown_person").json()["items"]
    assert len(ev) == 1 and ev[0]["has_snapshot"]
    snap = client.get(f"/api/events/{ev[0]['id']}/snapshot")
    assert snap.status_code == 200 and snap.headers["content-type"] == "image/jpeg"
    client.notifier.drain()  # the alert is sent by the notifier thread: wait for it instead of racing it
    assert client.get("/api/events?type=notification_not_configured").json()["items"]  # homeowner alert attempted
    assert client.get("/api/door").json()["state"] == "LOCKED"
    members = client.get("/api/members", headers=ADMIN).json()["items"]
    assert len(members) == 1 and members[0]["face_count"] == before  # never auto-enrolled


def test_uncertain_goes_to_hold_and_homeowner_resolves(client):
    enroll(client)
    _, res = stream(client, [frame("amrutha_uncertain")] * 3)
    f = res[2]["faces"][0]
    assert f["status"] == "uncertain" and f["member"] is None and f["decision"]["outcome"] == "HOLD"
    holds = client.get("/api/access/decisions?pending_holds=true").json()["items"]
    assert [h["id"] for h in holds] == [f["decision"]["id"]]
    assert remote(client).post(f"/api/access/holds/{holds[0]['id']}/resolve", json={"action": "ALLOW"}).status_code == 401
    r = client.post(f"/api/access/holds/{holds[0]['id']}/resolve", json={"action": "ALLOW", "note": "it's me"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["kind"] == "MANUAL" and r.json()["parent_id"] == holds[0]["id"]
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    assert client.post(f"/api/access/holds/{holds[0]['id']}/resolve", json={"action": "DENY"}, headers=ADMIN).status_code == 409


def test_nobody_enrolled_means_unknown(client):
    _, res = stream(client, [frame("amrutha")] * 3)
    assert res[2]["faces"][0]["status"] == "unknown"


def test_poor_quality_never_decides(client):
    enroll(client)
    _, res = stream(client, [frame("amrutha", ok=False)] * 5)
    assert {r["faces"][0]["status"] for r in res} == {"analyzing"}
    assert client.get("/api/access/decisions").json()["items"] == []


def test_two_faces_tracked_separately(client):
    enroll(client)
    _, res = stream(client, [frame("amrutha_close", "stranger")] * 3)
    last = {f["track_id"]: f["status"] for f in res[2]["faces"]}
    assert sorted(last.values()) == ["recognized", "unknown"]


def test_vision_unavailable_is_reported_not_faked(make_settings, clock):
    app = create_app(make_settings(), analyzer_factory=lambda s: (None, "face models could not be loaded: missing"), clock=clock, background=False)
    with TestClient(app) as c:
        with c.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
            ws.send_json({"type": "hello"})
            ready = ws.receive_json()
            assert ready["vision"] == {"ready": False, "reason": "face models could not be loaded: missing", "test_double": False}
            ws.send_bytes(pkt(1, b"\xff\xd8jpeg"))
            r = ws.receive_json()
            assert r["faces"] == [] and r["vision"]["ready"] is False


def test_bad_frames_and_protocol_errors(client):
    with client.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
        ws.send_json({"type": "hello"})
        ws.receive_json()
        ws.send_bytes(b"short")
        assert ws.receive_json()["error"] == "invalid frame size"
        ws.send_bytes(pkt(5, b"garbage"))
        r = ws.receive_json()
        assert r["type"] == "error" and r["seq"] == 5


def test_websocket_rejects_foreign_origin(client):
    from starlette.websockets import WebSocketDisconnect

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/ws/camera", headers={"origin": "https://evil.example"}) as ws:
            ws.receive_json()


def test_events_websocket_pushes_live_events(client):
    with client.websocket_connect("/ws/events", headers=ORIGIN) as ev:
        assert ev.receive_json()["type"] == "hello"
        with client.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
            ws.send_json({"type": "hello", "camera_id": "front-door"})
            ws.receive_json()
        got = ev.receive_json()
        assert got["type"] == "event" and got["event"]["type"] == "camera_connected"


def test_manual_lock(client):
    enroll(client)
    stream(client, [frame("amrutha_close")] * 3)
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
    assert client.post("/api/door/lock", json={"reason": "test"}, headers=ADMIN).json()["state"] == "LOCKED"


def test_frontend_files_are_revalidated_after_an_update(settings, clock, tmp_path):
    """Found on the laptop: after an update the browser reused an old stylesheet with the new code, so the
    unknown-person photo had no size. Frontend files now carry Cache-Control: no-cache (revalidated each load)."""
    from dataclasses import replace

    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<html></html>")
    (dist / "assets" / "app.css").write_text("body{}")
    app = create_app(replace(settings, frontend_dist=dist), analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        for path in ("/", "/assets/app.css"):
            r = c.get(path)
            assert r.status_code == 200 and r.headers["cache-control"] == "no-cache", path
        etag = c.get("/assets/app.css").headers["etag"]
        assert c.get("/assets/app.css", headers={"If-None-Match": etag}).status_code == 304  # unchanged: nothing re-downloaded
