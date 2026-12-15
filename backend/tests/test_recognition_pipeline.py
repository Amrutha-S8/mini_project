"""Face recognition pipeline: quality gate, alignment, matching, temporal consistency, robustness, AccessEngine safety.

These tests do NOT run the face models (they cannot be installed in the development sandbox). Embeddings are
synthetic vectors at similarities measured with the real buffalo_l models on real photos (see docs/recognition.md):
same person 0.56-0.98 on clear frames, different people at most 0.21. They prove the decision logic, not real-world
accuracy. Real-model checks are in test_vision_runtime.py (skipped without numpy / OpenCV / ONNX Runtime).
"""

from __future__ import annotations

import json
import math
import struct

import pytest
from fastapi.testclient import TestClient

from app.access.engine import FaceStatus, Observation, assess
from app.config import AccessPolicy
from app.db import pack_embedding, unpack_embedding
from app.main import create_app
from app.vision.matcher import EMBEDDING_DIM, Gallery, InvalidEmbedding
from app.vision.runtime import (
    ARCFACE_DST, DetectedFace, FrameAnalysis, InvalidImage, enrol_quality, face_quality, landmarks_inside, similarity_transform,
    valid_embedding,
)
from app.vision.tracker import IouTracker
from conftest import EMB, JPEG_HEAD, mix, posed_kps, unit

ADMIN = {"Authorization": "Bearer test-admin-token"}
ORIGIN = {"origin": "http://127.0.0.1:5173"}
P = AccessPolicy()
T = 1000.0


def obs(member, sim, second=-1.0, ok=True, ts=T):
    return Observation(ts, member, sim, second, ok, None if ok else "image too blurry")


# ------------------------------------------------------------ analyzer used by the camera tests
class SpecAnalyzer:
    """Frames are JSON: {"faces": [{"emb": "<EMB key>" | [values], "ok": bool, "reason": str, "box": [...]}]}."""

    def analyze(self, data: bytes) -> FrameAnalysis:
        if not data or data == b"empty":
            raise InvalidImage("could not decode image (expected JPEG, PNG or WebP)")
        if data[:3] == b"\xff\xd8\xff" or data[:2] == b"\xff\xd8":
            data = data[len(JPEG_HEAD):]
        spec = json.loads(data.decode())
        faces = []
        for f in spec["faces"]:
            ok = f.get("ok", True)
            emb = f.get("emb")
            emb = EMB[emb] if isinstance(emb, str) else emb
            faces.append(DetectedFace(tuple(f.get("box", [100, 80, 120, 120])), 0.9, emb if ok else None, ok,
                                      None if ok else f.get("reason", "image too blurry (0.004): hold still"), 0.12, posed_kps("front"),
                                      120.0, min(f.get("box", [100, 80, 120, 120])[2:])))
        fa = FrameAnalysis(960, 540, faces, None)
        fa.crop_jpeg = lambda box, pad=0.25: b"\xff\xd8crop\xff\xd9"  # type: ignore[method-assign]
        return fa


def spec(*faces) -> bytes:
    return json.dumps({"faces": list(faces)}).encode()


@pytest.fixture
def app(settings, clock):
    return create_app(settings, analyzer_factory=lambda s: (SpecAnalyzer(), None), clock=clock, background=False)


def member(c, app, name, emb_key):
    mid = c.post("/api/members", json={"name": name}, headers=ADMIN).json()["id"]
    app.state.db.add_face(mid, EMB[emb_key] if isinstance(emb_key, str) else emb_key, 0.9, "upload")
    app.state.reload_gallery()
    return mid


def stream(c, clock, frames, gap=0.15):
    """Send frames on one camera connection; returns every per-frame result."""
    out = []
    with c.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
        ws.send_json({"type": "hello", "camera_id": "front-door"})
        ws.receive_json()
        for i, f in enumerate(frames):
            clock.advance(gap)
            ws.send_bytes(struct.pack(">II", i, 0) + f)
            out.append(ws.receive_json())
    return out


def decisions(c):
    return c.get("/api/access/decisions", headers=ADMIN).json()["items"]


def door(c):
    return c.get("/api/door").json()["state"]


# ------------------------------------------------------------ 1-3. registered person: front, angles, lighting
@pytest.mark.parametrize("sims", [
    [0.76] * 5,                          # front-facing (median measured same-person similarity)
    [0.62, 0.60, 0.64, 0.61, 0.63],     # left / right head turns
    [0.58, 0.59, 0.57, 0.60, 0.58],     # dim indoor light (lowest clear-frame scores measured)
])
def test_registered_person_is_recognised(sims):
    h = [obs(1, s, second=0.1, ts=T + i * 0.15) for i, s in enumerate(sims)]
    a = assess(h, T + 0.6, P)
    assert a.status is FaceStatus.RECOGNIZED and a.member_id == 1


def test_registered_person_is_allowed_through_accessengine(app, clock):
    with TestClient(app) as c:
        mid = member(c, app, "Asha", "amrutha")
        stream(c, clock, [spec({"emb": "amrutha_close"})] * 4)
        d = decisions(c)
        assert [(x["outcome"], x["member_id"], x["kind"]) for x in d] == [("ALLOW", mid, "AUTO")] and door(c) == "UNLOCKED"


# ------------------------------------------------------------ 4. unknown person
def test_unknown_person_is_denied_alerted_and_never_named(app, clock):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        res = stream(c, clock, [spec({"emb": "stranger"})] * 4)
        faces = [f for r in res for f in r["faces"]]
        assert all(f["member"] is None and f["guest"] is None for f in faces)
        assert faces[-1]["status"] == "unknown"
        d = decisions(c)
        assert [(x["outcome"], x["member_id"]) for x in d] == [("HOLD", None)] and door(c) == "LOCKED"  # waits for approval
        ev = c.get("/api/events?type=unknown_person", headers=ADMIN).json()["items"]
        assert len(ev) == 1  # one event for the person, not one per frame


# ------------------------------------------------------------ 5. single primary face vs background people
def test_two_registered_people_are_not_confused(app, clock):
    with TestClient(app) as c:
        a = member(c, app, "Asha", "amrutha")
        member(c, app, "Ravi", "ravi")
        # Foreground Asha inside primary scanning region + distant Ravi in background: only primary Asha is tracked.
        res = stream(c, clock, [spec(
            {"emb": "amrutha_close", "box": [380, 160, 180, 180]},
            {"emb": "ravi", "box": [760, 80, 60, 60]},
        )] * 4)
        assert len(res[-1]["faces"]) == 1
        face = res[-1]["faces"][0]
        assert face["box"] == [380, 160, 180, 180]
        assert face["member"] is not None and face["member"]["id"] == a
        assert face["status"] == "recognized"
        assert all(x["member_id"] == a for x in decisions(c))


def test_a_face_close_to_two_members_is_never_a_match():
    h = [obs(1, 0.66, second=0.62, ts=T + i * 0.15) for i in range(5)]  # margin 0.04 < 0.08
    assert assess(h, T + 0.6, P).status is FaceStatus.UNCERTAIN


# ------------------------------------------------------------ 6. background stranger does not trigger false alerts
def test_multiple_faces_get_separate_tracks_and_decisions(app, clock):
    with TestClient(app) as c:
        a = member(c, app, "Asha", "amrutha")
        res = stream(c, clock, [spec(
            {"emb": "amrutha_close", "box": [380, 160, 180, 180]},
            {"emb": "stranger", "box": [760, 80, 65, 65]},
        )] * 4)
        tracks = {f["track_id"] for r in res for f in r["faces"]}
        assert len(tracks) == 1
        assert len(res[-1]["faces"]) == 1
        assert res[-1]["faces"][0]["status"] == "recognized"
        assert res[-1]["faces"][0]["member"]["id"] == a
        assert c.get("/api/events?type=unknown_person", headers=ADMIN).json()["items"] == []
        assert all(x["outcome"] == "ALLOW" and x["member_id"] == a for x in decisions(c))


# ------------------------------------------------------------ 7-9. blurry, dark, partly outside: never a decision
@pytest.mark.parametrize("reason", ["image too blurry (0.004): hold still", "face too dark (20/255): add light in front of the face",
                                    "face partly outside the picture: step into the middle of the camera view"])
def test_poor_quality_frames_never_decide(app, clock, reason):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        res = stream(c, clock, [spec({"emb": "amrutha_close", "ok": False, "reason": reason})] * 8)
        f = res[-1]["faces"][0]
        assert f["status"] == "analyzing" and f["quality"]["reason"] == reason and decisions(c) == [] and door(c) == "LOCKED"


def test_quality_gate_values():
    good = (0.9, 120, 0.12, 128.0, 40.0)
    assert face_quality(*good) is None
    assert face_quality(0.9, 120, 0.004, 128.0, 40.0).startswith("image too blurry")
    assert face_quality(0.9, 120, 0.12, 20.0, 40.0).startswith("face too dark")
    assert face_quality(0.9, 120, 0.12, 60.0, 40.0) is None  # dim but sharp: usable (measured genuine 0.58+)
    assert face_quality(*good, inside=False).startswith("face partly outside")
    assert face_quality(0.9, 30, 0.12, 128.0, 40.0).startswith("face too small")
    kps = posed_kps("front")
    assert landmarks_inside(kps, 640, 360, 100) and not landmarks_inside([(x - 400, y) for x, y in kps], 640, 360, 100)


# ------------------------------------------------------------ 10. no face; empty / broken frames
def test_no_face_and_broken_frames(app, clock):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        res = stream(c, clock, [spec(), b"empty", spec()])
        assert res[0]["faces"] == [] and res[1]["type"] == "error" and res[2]["faces"] == []
        assert decisions(c) == [] and door(c) == "LOCKED"


# ------------------------------------------------------------ 11. camera disconnected
def test_camera_disconnect_forgets_tracks_and_reconnect_starts_fresh(app, clock):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        stream(c, clock, [spec({"emb": "amrutha_close"})] * 2)  # not yet confirmed, then the camera goes away
        assert app.state.camera.active == {} and decisions(c) == []
        ev = c.get("/api/events?type=camera_disconnected", headers=ADMIN).json()["items"]
        assert len(ev) == 1
        res = stream(c, clock, [spec({"emb": "amrutha_close"})] * 2)  # new connection: earlier frames do not count
        assert res[-1]["faces"][0]["status"] == "analyzing" and decisions(c) == []


# ------------------------------------------------------------ 12. model unavailable
def test_model_unavailable_never_decides(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (None, "face models could not be loaded: model file missing"), clock=clock,
                     background=False)
    with TestClient(app) as c:
        res = stream(c, clock, [spec({"emb": "amrutha_close"})] * 4)
        assert all(r["vision"]["ready"] is False and r["faces"] == [] for r in res)
        assert "model file missing" in res[0]["vision"]["reason"] and decisions(c) == [] and door(c) == "LOCKED"


# ------------------------------------------------------------ 13. duplicate registration
def test_registering_the_same_face_for_a_second_member_is_refused(settings, clock):
    from conftest import FakeAnalyzer, scan_photo

    app = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        first = c.post("/api/members", json={"name": "Asha"}, headers=ADMIN).json()["id"]
        files = {a: (f"{a}.jpg", scan_photo("amrutha", a), "image/jpeg") for a in ("front", "left", "right", "up", "down")}
        assert c.put(f"/api/members/{first}/face-scan", files=files, headers=ADMIN).status_code == 200
        second = c.post("/api/members", json={"name": "Someone else"}, headers=ADMIN).json()["id"]
        r = c.put(f"/api/members/{second}/face-scan", files=files, headers=ADMIN)
        assert r.status_code == 409 and "already enrolled as Asha" in r.json()["detail"]
        assert c.get(f"/api/members/{second}", headers=ADMIN).json()["face_count"] == 0
        # re-registering the SAME member replaces their scan (administrator update)
        assert c.put(f"/api/members/{first}/face-scan", files=files, headers=ADMIN).status_code == 200
        assert c.get(f"/api/members/{first}", headers=ADMIN).json()["face_count"] == 5  # front + 4 angles, not doubled


def test_registration_rejects_faces_that_are_too_small_or_soft():
    good = DetectedFace((0, 0, 140, 140), 0.9, EMB["amrutha"], True, None, 0.12, None, 120.0, 140)
    assert enrol_quality(good) is None
    small = DetectedFace((0, 0, 60, 60), 0.9, EMB["amrutha"], True, None, 0.12, None, 120.0, 60)
    assert enrol_quality(small).startswith("face too small for registration")  # usable for recognition, not for the template
    soft = DetectedFace((0, 0, 140, 140), 0.9, EMB["amrutha"], True, None, 0.03, None, 120.0, 140)
    assert enrol_quality(soft).startswith("image not sharp enough")
    bad = DetectedFace((0, 0, 140, 140), 0.9, None, False, "face too dark (20/255)", 0.12, None, 20.0, 140)
    assert enrol_quality(bad) == "face too dark (20/255)"


# ------------------------------------------------------------ 14. consistency across consecutive frames
def test_one_in_between_frame_does_not_turn_a_member_into_a_hold():
    sims = [0.62, 0.61, 0.45, 0.63, 0.64]  # third frame: head still turning
    h, statuses = [], []
    for i, s in enumerate(sims):
        h.append(obs(1, s, second=0.1, ts=T + i * 0.15))
        statuses.append(assess(h, T + i * 0.15, P).status)
    assert FaceStatus.UNCERTAIN not in statuses and statuses[-1] is FaceStatus.RECOGNIZED


def test_one_good_frame_never_unlocks_and_uncertain_frames_hold(app, clock):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        stream(c, clock, [spec({"emb": "amrutha_close"})])
        assert decisions(c) == [] and door(c) == "LOCKED"
        stream(c, clock, [spec({"emb": "amrutha_uncertain"})] * 4)
        assert [x["outcome"] for x in decisions(c)] == ["HOLD"] and door(c) == "LOCKED"


def test_status_events_once_per_person_not_per_frame(app, clock):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        stream(c, clock, [spec({"emb": "amrutha_close"})] * 12)
        assert len(c.get("/api/events?type=member_recognized", headers=ADMIN).json()["items"]) == 1
        assert len(decisions(c)) == 1


def test_tracker_keeps_a_face_that_moved_more_than_the_overlap_rule():
    t = IouTracker()
    (a,), _ = t.update([(100, 100, 100, 100)], 0.0)
    (b,), _ = t.update([(150, 120, 100, 100)], 0.2)  # IoU 0.29: below 0.3, but the centre moved half a face
    assert a.id == b.id
    (c,), _ = t.update([(600, 100, 100, 100)], 0.4)  # far away: a different face
    assert c.id != a.id


def test_a_different_person_in_the_same_box_restarts_the_evidence(app, clock):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        res = stream(c, clock, [spec({"emb": "amrutha_close"})] * 2 + [spec({"emb": "stranger"})] * 4)
        ids = [r["faces"][0]["track_id"] for r in res]
        assert ids[0] == ids[1] and ids[2] != ids[1]  # Asha's two frames never count for the stranger
        assert [(x["outcome"], x["member_id"]) for x in decisions(c)] == [("HOLD", None)] and door(c) == "LOCKED"


# ------------------------------------------------------------ 15. incorrect embedding dimensions
def test_wrong_dimension_embeddings_are_never_compared(app, clock):
    g = Gallery()
    bad = g.load([(1, EMB["amrutha"]), (2, [0.1] * 128)])
    assert bad == [("m", 2)] and len(g) == 1
    with pytest.raises(InvalidEmbedding):
        g.match([0.1] * 128)
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        res = stream(c, clock, [spec({"emb": [0.1] * 128})] * 5)
        f = res[-1]["faces"][0]
        assert f["status"] == "analyzing" and f["quality"]["ok"] is True and decisions(c) == []  # ignored, not "unknown"


# ------------------------------------------------------------ 16. invalid or corrupted stored embeddings
def test_corrupted_stored_embeddings_are_skipped_and_reported(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (SpecAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        good = member(c, app, "Asha", "amrutha")
        broken = c.post("/api/members", json={"name": "Ravi"}, headers=ADMIN).json()["id"]
        conn = app.state.db
        conn.add_face(broken, EMB["ravi"], 0.9, "upload")
        with conn.tx() as cur:  # damage Ravi's rows: truncated blob, NaN values, all zeros
            cur.execute("UPDATE face_embeddings SET embedding = ? WHERE member_id = ?", (b"\x00\x01\x02", broken))
            cur.execute("INSERT INTO face_embeddings (member_id, embedding, dim, det_score, source, created_at) VALUES (?,?,?,?,?,?)",
                        (broken, pack_embedding([float("nan")] * EMBEDDING_DIM), EMBEDDING_DIM, 0.9, "upload2", 0))
            cur.execute("INSERT INTO face_embeddings (member_id, embedding, dim, det_score, source, created_at) VALUES (?,?,?,?,?,?)",
                        (broken, pack_embedding([0.0] * EMBEDDING_DIM), EMBEDDING_DIM, 0.9, "upload3", 0))
        app.state.reload_gallery()
        assert len(app.state.gallery) == 1  # only Asha's valid embedding
        warn = [e["message"] for e in c.get("/api/events?type=system", headers=ADMIN).json()["items"]]
        assert any(f"member #{broken}" in m and "register the face again" in m for m in warn)
        stream(c, clock, [spec({"emb": "amrutha_close"})] * 4)
        assert [(x["outcome"], x["member_id"]) for x in decisions(c)] == [("ALLOW", good)]  # the others still work
    assert unpack_embedding(b"\x00\x01\x02") == [] and not valid_embedding([]) and not valid_embedding([math.nan] * 512)


# ------------------------------------------------------------ alignment and similarity
def test_alignment_is_least_squares_and_deterministic():
    m = similarity_transform(ARCFACE_DST, ARCFACE_DST)
    assert all(abs(m[i][j] - (1.0 if i == j else 0.0)) < 1e-9 for i in range(2) for j in range(3))
    # the template rotated 20 degrees, scaled 2.5x and moved: the transform must undo it exactly
    a, s = math.radians(20), 2.5
    src = [(s * (x * math.cos(a) - y * math.sin(a)) + 300, s * (x * math.sin(a) + y * math.cos(a)) + 120) for x, y in ARCFACE_DST]
    m = similarity_transform(src, ARCFACE_DST)
    back = [(m[0][0] * x + m[0][1] * y + m[0][2], m[1][0] * x + m[1][1] * y + m[1][2]) for x, y in src]
    assert max(math.dist(p, q) for p, q in zip(back, ARCFACE_DST)) < 1e-6
    assert similarity_transform(src, ARCFACE_DST) == m
    assert similarity_transform([(5, 5)] * 5, ARCFACE_DST) is None  # all landmarks on one point: no alignment


def test_cosine_similarity_direction_and_best_sample_per_person():
    g = Gallery()
    g.load([(1, EMB["amrutha"]), (1, mix(0, 0.3, 9)), (2, EMB["ravi"])])  # Asha has two samples
    m = g.match(mix(0, 0.9, 10))
    assert m.member_id == 1 and abs(m.similarity - 0.9) < 1e-9 and abs(m.second_similarity) < 1e-9  # best sample, higher = closer
    m = g.match([2 * x for x in EMB["ravi"]])  # scale does not matter (normalised)
    assert m.member_id == 2 and abs(m.similarity - 1.0) < 1e-9
    assert g.match([-x for x in EMB["ravi"]]).similarity < 0.35  # opposite vector: never a match
    assert Gallery().match(unit(3)).member_id is None


# ------------------------------------------------------------ slow computer (found with the real models: ~1 s per frame)
def test_slow_frames_still_confirm_a_member_and_an_unknown():
    for gap in (0.9, 1.6):
        h = [obs(1, 0.8, second=0.1, ts=T + i * gap) for i in range(3)]
        assert assess(h, T + 2 * gap, P).status is FaceStatus.RECOGNIZED, gap
        u = [obs(None, -1.0, ts=T + i * gap) for i in range(3)]
        assert assess(u, T + 2 * gap, P).status is FaceStatus.UNKNOWN, gap
    # but frames far apart in time never add up: a capped window, not unlimited
    h = [obs(1, 0.8, ts=T), obs(1, 0.8, ts=T + 20), obs(1, 0.8, ts=T + 40)]
    assert assess(h, T + 40, P).status is FaceStatus.ANALYZING


def test_tracker_keeps_faces_when_frames_are_slow_but_drops_them_after_a_pause():
    t = IouTracker()
    ids = []
    for i in range(4):
        (tr,), _ = t.update([(100, 100, 120, 120)], i * 1.6)  # 1.6 s per frame: older than max_age_s (1.5)
        ids.append(tr.id)
    assert len(set(ids)) == 1
    _, gone = t.update([], 4 * 1.6 + 6.0)  # nobody for 6 s
    assert [g.id for g in gone] == ids[:1]


def test_photos_saved_while_recognition_was_down_are_enrolled_when_it_runs(settings, clock):
    from conftest import FakeAnalyzer, photo

    down = create_app(settings, analyzer_factory=lambda s: (None, "face models could not be loaded: model file missing"), clock=clock, background=False)
    with TestClient(down) as c:
        r = c.post("/api/members/register", data={"name": "Asha"}, files={"photo": ("a.jpg", photo("amrutha"), "image/jpeg")}, headers=ADMIN)
        assert r.status_code == 201 and r.json()["enrollment"]["enrolled"] is False
        bad = c.post("/api/members/register", data={"name": "Two"}, files={"photo": ("b.jpg", photo("ravi", "stranger"), "image/jpeg")}, headers=ADMIN)
        assert bad.status_code == 201  # saved: nothing can be checked without the models
    up = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(up) as c:
        ms = {m["name"]: m for m in c.get("/api/members", headers=ADMIN).json()["items"]}
        assert ms["Asha"]["enrolled"] and ms["Asha"]["face_count"] == 1 and not ms["Asha"]["enroll_error"]
        assert not ms["Two"]["enrolled"] and "exactly one face" in ms["Two"]["enroll_error"]  # never enrolled from a 2-face photo
        assert len(up.state.gallery) == 1


# ------------------------------------------------------------ single primary face region, continuity & safety
def test_background_only_faces_never_trigger_alerts_or_holds(app, clock):
    with TestClient(app) as c:
        # Distant background person (< min size) and peripheral edge passerby (outside scanning region)
        res = stream(c, clock, [spec(
            {"emb": "stranger", "box": [780, 100, 60, 60]},
            {"emb": "stranger", "box": [10, 180, 110, 110]},
        )] * 5)
        assert all(r["faces"] == [] for r in res)
        assert decisions(c) == []
        assert door(c) == "LOCKED"
        for t in ("face_detected", "unknown_person", "recognition_uncertain"):
            assert c.get(f"/api/events?type={t}", headers=ADMIN).json()["items"] == []


def test_active_primary_track_does_not_switch_to_background_person_and_stays_continuous(app, clock):
    with TestClient(app) as c:
        a = member(c, app, "Asha", "amrutha")
        frames = [
            spec({"emb": "amrutha_close", "box": [120, 90, 130, 130]}),
            spec({"emb": "amrutha_close", "box": [132, 95, 132, 132]}, {"emb": "stranger", "box": [400, 150, 180, 180]}),
            spec({"emb": "amrutha_close", "box": [145, 98, 132, 132]}, {"emb": "stranger", "box": [410, 150, 185, 185]}),
            spec({"emb": "amrutha_close", "box": [150, 100, 130, 130]}, {"emb": "stranger", "box": [415, 150, 185, 185]}),
        ]
        res = stream(c, clock, frames)
        track_ids = {f["track_id"] for r in res for f in r["faces"]}
        assert len(track_ids) == 1
        assert [r["faces"][0]["box"][0] for r in res] == [120, 132, 145, 150]
        assert res[-1]["faces"][0]["status"] == "recognized"
        assert res[-1]["faces"][0]["member"]["id"] == a
        assert len(decisions(c)) == 1
        assert decisions(c)[0]["outcome"] == "ALLOW"


def test_primary_track_resets_safely_after_disappearance(app, clock):
    with TestClient(app) as c:
        member(c, app, "Asha", "amrutha")
        frames = (
            [spec({"emb": "amrutha_close", "box": [380, 160, 180, 180]})] * 2
            + [spec()] * 3  # gap over max_age_s=1.5s across 2.0s pause below
        )
        with c.websocket_connect("/ws/camera", headers=ORIGIN) as ws:
            ws.send_json({"type": "hello", "camera_id": "front-door"})
            ws.receive_json()
            out1 = []
            for i, f in enumerate(frames):
                clock.advance(0.15 if i < 2 else 0.7)
                ws.send_bytes(struct.pack(">II", i, 0) + f)
                out1.append(ws.receive_json())
            first_tid = out1[0]["faces"][0]["track_id"]
            assert out1[-1]["faces"] == []
            clock.advance(0.2)
            ws.send_bytes(struct.pack(">II", len(frames), 0) + spec({"emb": "stranger", "box": [380, 160, 180, 180]}))
            next_res = ws.receive_json()
            assert len(next_res["faces"]) == 1
            assert next_res["faces"][0]["track_id"] != first_tid


def test_unknown_primary_face_still_holds_and_trusted_friend_with_bystander_unlocks(app, clock):
    with TestClient(app) as c:
        # 1. Unknown visitor inside primary scanning region still produces UNKNOWN -> HOLD.
        res_u = stream(c, clock, [spec({"emb": "stranger", "box": [380, 160, 180, 180]})] * 5)
        assert res_u[-1]["faces"][0]["status"] == "unknown"
        assert any(d["outcome"] == "HOLD" for d in decisions(c))
        assert door(c) == "LOCKED"

        # 2. Uncertain primary face (weak similarity below match threshold) never unlocks.
        member(c, app, "Asha", "amrutha")
        weak = mix(0, 0.42, 2)
        res_unc = stream(c, clock, [spec({"emb": weak, "box": [380, 160, 180, 180]})] * 5)
        assert res_unc[-1]["faces"][0]["status"] in ("uncertain", "unknown")
        assert door(c) == "LOCKED"

        # 3. Trusted Friend inside primary region with background bystander recognizes & unlocks cleanly.
        from app.guests.store import create_guest, store_guest_faces, update_guest
        now_t = clock()
        with app.state.db.tx() as tx:
            gid = create_guest(
                tx,
                name="Priya TF",
                phone="+919800001122",
                purpose="Trusted Friend",
                access_mode="recurring",
                valid_from=now_t - 60,
                valid_until=None,
                schedule=None,
                approved_by="admin",
                now=now_t,
            )
        update_guest(app.state.db, gid, now_t, is_trusted=1)
        store_guest_faces(app.state.db, gid, [("front", EMB["guest"], 0.92)], now_t)
        app.state.reload_gallery()

        res_tf = stream(c, clock, [spec(
            {"emb": "guest_close", "box": [380, 160, 180, 180]},
            {"emb": "stranger", "box": [770, 90, 62, 62]},
        )] * 4)
        assert len(res_tf[-1]["faces"]) == 1
        assert res_tf[-1]["faces"][0]["status"] == "recognized"
        assert res_tf[-1]["faces"][0]["guest"]["id"] == gid
        assert res_tf[-1]["faces"][0]["guest"].get("is_trusted") is True
        assert door(c) == "UNLOCKED"
