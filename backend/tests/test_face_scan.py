"""Guided multi-angle face scan (front, left, right, up, down).

Head directions come from SIMULATED landmarks (conftest.posed_kps: a projected 3D head), and faces from the
FakeAnalyzer TEST DOUBLE. These tests check the logic; how well real SCRFD landmarks follow a real head is
measured on the Windows laptop.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.vision import pose
from conftest import HEAD, JPEG_HEAD, FakeAnalyzer, frame, photo, posed_kps, project, remote, scan_photo
from test_api import ADMIN, stream

ANGLES = ("front", "left", "right", "up", "down")


@pytest.fixture
def client(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        c.clock = clock
        yield c


def scan_files(who="amrutha", **override):
    """Multipart files for /register: photo = front, scan_<angle> for the other four."""
    shots = {a: scan_photo(override.get(f"{a}_who", who), override.get(a, a)) for a in ANGLES}
    files = [("photo", ("front.jpg", shots["front"], "image/jpeg"))]
    files += [(f"scan_{a}", (f"{a}.jpg", shots[a], "image/jpeg")) for a in ANGLES[1:] if not override.get(f"skip_{a}")]
    return files


def register_scan(client, name="Amrutha S", **override):
    return client.post("/api/members/register", data={"name": name, "relation": "Self"}, files=scan_files(**override), headers=ADMIN)


def faces_of(client, member_id):
    return sorted(f["source"] for f in client.get(f"/api/members/{member_id}", headers=ADMIN).json()["faces"])


def nothing_saved(client):
    return client.get("/api/members").json()["items"] == [] and not (client.app.state.settings.photos_dir.exists()
                                                                       and any(client.app.state.settings.photos_dir.iterdir()))


# ------------------------------------------------------------------ head direction from landmarks

def test_each_direction_is_recognised_from_the_landmarks():
    front = pose.estimate(posed_kps("front"))
    for a in ANGLES:
        assert pose.classify(pose.estimate(posed_kps(a)), front.pitch) == a, a


def test_head_roll_does_not_change_the_direction():
    front = pose.estimate(posed_kps("front"))
    for a in ANGLES:
        assert pose.classify(pose.estimate(posed_kps(a, roll_deg=25)), front.pitch) == a, a


def test_in_between_and_too_far_are_not_accepted():
    front = pose.estimate(posed_kps("front"))
    for name in ("slight-left", "far-left", "left-and-up"):
        assert pose.classify(pose.estimate(posed_kps(name)), front.pitch) is None, name


def test_a_flat_photo_can_never_pass_the_left_or_right_step():
    flat = [(x, y, 0.0) for x, y, _ in HEAD]  # the same face printed on paper or shown on a phone
    front = pose.estimate(project(flat))
    for yaw in range(-60, 61, 5):
        for pitch in (-25, 0, 25):
            for roll in (-25, 0, 25):
                got = pose.classify(pose.estimate(project(flat, yaw, pitch, roll)), front.pitch)
                assert got not in ("left", "right"), (yaw, pitch, roll, got)


def test_turning_accepts_a_natural_chin_movement_and_small_turns():
    """Found on the laptop: people lift or drop the chin while turning, so 'Keep your chin level' kept the scan stuck."""
    front = pose.estimate(project(HEAD))
    for yaw in (-15, -25, 15, 25):
        for pitch in (-12, 0, 12):
            assert pose.classify(pose.estimate(project(HEAD, yaw, pitch)), front.pitch) == ("left" if yaw < 0 else "right"), (yaw, pitch)
    for pitch in (-10, 10):  # up / down with the head turned a little
        for yaw in (-8, 8):
            assert pose.classify(pose.estimate(project(HEAD, yaw, pitch)), front.pitch) == ("up" if pitch < 0 else "down"), (yaw, pitch)
    p = pose.estimate(project(HEAD, -20, -22))  # turned and tilted far up: one clear instruction
    assert pose.classify(p, front.pitch) is None and pose.hint(p, "left", front.pitch) == "Lower your chin a little while you turn"


def test_a_tilted_head_is_not_taken_as_the_front_view():
    """Found by the browser test: with no front value yet, a head tilted down was accepted as 'front', and the
    wrong baseline then made the other angles impossible."""
    for name, hint in (("down", "Raise your chin"), ("up", "Lower your chin")):
        p = pose.estimate(posed_kps(name))
        assert pose.classify(p, None) is None, name
        assert pose.hint(p, "front", None).startswith(hint), name
    assert pose.classify(pose.estimate(posed_kps("front")), None) == "front"


def test_a_scan_whose_front_view_is_tilted_is_refused(client):
    r = register_scan(client, front="down")
    assert r.status_code == 422 and "front: the face is not looking straight at the camera" in r.json()["detail"]
    assert nothing_saved(client)


def test_up_and_down_are_only_judged_after_the_front_photo():
    assert pose.classify(pose.estimate(posed_kps("up")), None) != "up"
    assert pose.hint(pose.estimate(posed_kps("front")), "up", None) == "Look straight at the camera first"


def test_hints_point_the_right_way():
    front = pose.estimate(posed_kps("front"))
    assert pose.hint(front, "left", front.pitch) == "Turn your head slowly to your left"
    assert pose.hint(front, "right", front.pitch) == "Turn your head slowly to your right"
    assert pose.hint(front, "up", front.pitch) == "Tilt your head up slowly"
    assert pose.hint(front, "down", front.pitch) == "Tilt your head down slowly"
    assert pose.hint(pose.estimate(posed_kps("left")), "left", front.pitch) == "Hold still…"
    assert pose.hint(pose.estimate(posed_kps("far-left")), "left", front.pitch).startswith("Too far")
    assert pose.hint(pose.estimate(posed_kps("left")), "front", front.pitch) == "Turn back to face the camera"


def test_missing_or_broken_landmarks_give_no_pose():
    assert pose.estimate(None) is None
    assert pose.estimate([(1, 1)] * 3) is None
    assert pose.estimate([(10, 10), (10, 10), (10, 20), (5, 30), (15, 30)]) is None  # eyes on top of each other
    assert pose.estimate([(0, 50), (40, 50), (20, 40), (5, 10), (35, 10)]) is None  # mouth above the eyes


# ------------------------------------------------------------------ live guidance (one frame at a time)

def check(client, data, target, front_pitch=None, headers=ADMIN):
    form = {"target": target, **({"front_pitch": str(front_pitch)} if front_pitch is not None else {})}
    return client.post("/api/enroll/scan-check", data=form, files={"frame": ("f.jpg", data, "image/jpeg")}, headers=headers)


def test_scan_check_guides_towards_each_angle(client):
    r = check(client, scan_photo("amrutha", "front"), "front").json()
    assert r["ok"] is True and r["pose"] == "front" and r["faces"] == 1 and r["test_double"] is False
    fp = r["pitch"]
    r = check(client, scan_photo("amrutha", "front"), "left", fp).json()
    assert r["ok"] is False and r["hint"] == "Turn your head slowly to your left"
    for a in ANGLES[1:]:
        r = check(client, scan_photo("amrutha", a), a, fp).json()
        assert r["ok"] is True and r["pose"] == a, (a, r)


def test_scan_check_explains_what_is_wrong(client):
    assert check(client, JPEG_HEAD + frame(), "front").json()["hint"].startswith("No face found")
    assert check(client, photo("amrutha", "ravi"), "front").json()["hint"] == "Only one person in front of the camera"
    blurry = check(client, scan_photo("amrutha", "front", ok=False), "front").json()
    assert blurry["ok"] is False and "too blurry" in blurry["hint"]
    assert check(client, photo("amrutha"), "front").json()["hint"].startswith("Face not clear")  # no landmarks
    assert check(client, scan_photo("amrutha", "front"), "sideways").status_code == 422
    assert check(client, scan_photo("amrutha", "front"), "up", front_pitch=float("nan")).status_code == 422
    assert check(client, b"GIF89a....", "front").status_code == 422


def test_scan_check_stores_nothing_and_never_reaches_the_access_engine(client):
    for a in ANGLES:
        check(client, scan_photo("amrutha", a), a, 0.61)
    assert client.get("/api/members").json()["items"] == []
    assert client.get("/api/access/decisions").json()["items"] == []
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_scan_needs_face_recognition_running(settings, clock):
    app = create_app(settings, analyzer_factory=lambda s: (None, "models missing (test)"), clock=clock, background=False)
    with TestClient(app) as c:
        r = check(c, scan_photo("amrutha", "front"), "front")
        assert r.status_code == 503 and "models missing" in r.json()["detail"]
        r = register_scan(c)
        assert r.status_code == 503 and c.get("/api/members").json()["items"] == []


def test_other_devices_need_the_token_for_the_scan(client):
    assert check(remote(client), scan_photo("amrutha", "front"), "front", headers={}).status_code == 401
    assert check(remote(client), scan_photo("amrutha", "front"), "front").status_code == 200


# ------------------------------------------------------------------ enrolment from the five angles

def test_register_with_a_full_scan_enrols_all_five_angles(client):
    r = register_scan(client)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["enrollment"]["enrolled"] is True and body["enrollment"]["angles"] == list(ANGLES)
    m = body["member"]
    assert m["has_photo"] is True and m["face_count"] == 5
    assert faces_of(client, m["id"]) == ["profile", "scan-down", "scan-left", "scan-right", "scan-up"]
    msgs = [e["message"] for e in client.get("/api/events?type=enrollment").json()["items"]]
    assert any("Face scan enrolled for Amrutha S: front, left, right, up, down" in x for x in msgs)
    # the enrolled member is recognised by the camera afterwards
    _, res = stream(client, [frame("amrutha_close")] * 3)
    assert res[2]["faces"][0]["status"] == "recognized" and res[2]["faces"][0]["member"]["id"] == m["id"]


@pytest.mark.parametrize("override, message", [
    ({"left": "right"}, "left: the head is not turned left (looks right)"),
    ({"up": "front"}, "up: the head is not turned up (looks front)"),
    ({"down": "far-left"}, "down: the head is not turned down (between angles)"),
    ({"front": "left"}, "front: the face is not looking straight at the camera"),
    ({"up_who": "ravi"}, "up: this does not look like the same person as the front photo"),
    ({"skip_left": True}, "face scan incomplete: missing left"),
    ({"skip_right": True, "skip_up": True, "skip_down": True}, "face scan incomplete: missing right"),
    ({"skip_up": True, "down": "left"}, "down: the head is not turned down (looks left)"),
], ids=["left-is-right", "up-is-front", "down-too-far", "front-is-turned", "different-person", "missing-left", "missing-right",
        "optional-angle-still-checked"])
def test_a_bad_scan_is_refused_and_nothing_is_saved(client, override, message):
    r = register_scan(client, **override)
    assert r.status_code == 422 and message in r.json()["detail"], r.text
    assert nothing_saved(client)


def test_up_and_down_are_optional_front_left_right_is_enough(client):
    """The quick scan: finished after front, left and right. Each given angle is still checked; nothing is invented."""
    r = register_scan(client, skip_up=True, skip_down=True)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["enrollment"]["angles"] == ["front", "left", "right"]
    m = body["member"]
    assert m["face_count"] == 3 and faces_of(client, m["id"]) == ["profile", "scan-left", "scan-right"]
    msgs = [e["message"] for e in client.get("/api/events?type=enrollment").json()["items"]]
    assert any("Face scan enrolled for Amrutha S: front, left, right" in x and "up" not in x.split(":")[-1] for x in msgs)
    _, res = stream(client, [frame("amrutha_close")] * 3)
    assert res[2]["faces"][0]["status"] == "recognized" and res[2]["faces"][0]["member"]["id"] == m["id"]


def test_a_scan_with_two_faces_in_one_angle_is_refused(client):
    files = scan_files()
    files[2] = ("scan_right", ("right.jpg", photo("amrutha", "ravi"), "image/jpeg"))
    r = client.post("/api/members/register", data={"name": "A"}, files=files, headers=ADMIN)
    assert r.status_code == 422 and "right: expected exactly one face, found 2" in r.json()["detail"]
    assert nothing_saved(client)


def test_a_face_already_enrolled_as_someone_else_is_refused(client):
    assert register_scan(client, name="Amrutha S").status_code == 201
    r = register_scan(client, name="Someone Else")
    assert r.status_code == 409 and "already enrolled as Amrutha S" in r.json()["detail"]
    assert [m["name"] for m in client.get("/api/members").json()["items"]] == ["Amrutha S"]


def test_rescanning_a_member_replaces_the_old_scan(client):
    m = register_scan(client).json()["member"]
    files = {a: (f"{a}.jpg", scan_photo("amrutha", a), "image/jpeg") for a in ANGLES}
    r = client.put(f"/api/members/{m['id']}/face-scan", files=files, headers=ADMIN)
    assert r.status_code == 200 and r.json()["enrollment"]["angles"] == list(ANGLES)
    assert faces_of(client, m["id"]) == ["profile", "scan-down", "scan-left", "scan-right", "scan-up"]  # no duplicates


def test_scanning_an_existing_member_with_a_single_photo(client):
    r = client.post("/api/members/register", data={"name": "Ravi"}, files={"photo": ("p.jpg", photo("ravi"), "image/jpeg")}, headers=ADMIN)
    mid = r.json()["member"]["id"]
    files = {a: (f"{a}.jpg", scan_photo("ravi", a), "image/jpeg") for a in ANGLES}
    assert client.put(f"/api/members/{mid}/face-scan", files=files, headers=ADMIN).status_code == 200
    assert len(faces_of(client, mid)) == 5
    bad = {**files, "left": ("left.jpg", scan_photo("ravi", "front"), "image/jpeg")}
    r = client.put(f"/api/members/{mid}/face-scan", files=bad, headers=ADMIN)
    assert r.status_code == 422 and len(faces_of(client, mid)) == 5  # the good scan is kept


def test_removing_the_photo_also_removes_the_scan(client):
    m = register_scan(client).json()["member"]
    r = client.delete(f"/api/members/{m['id']}/photo", headers=ADMIN)
    assert r.status_code == 200 and r.json()["enrolled"] is False and r.json()["face_count"] == 0
    _, res = stream(client, [frame("amrutha_close")] * 3)
    assert res[2]["faces"][0]["status"] != "recognized"


def test_face_scan_on_a_missing_member_is_404(client):
    files = {a: (f"{a}.jpg", scan_photo("amrutha", a), "image/jpeg") for a in ANGLES}
    assert client.put("/api/members/999/face-scan", files=files, headers=ADMIN).status_code == 404


def test_single_photo_registration_still_works(client):
    r = client.post("/api/members/register", data={"name": "Ravi"}, files={"photo": ("p.jpg", photo("ravi"), "image/jpeg")}, headers=ADMIN)
    assert r.status_code == 201 and r.json()["member"]["face_count"] == 1 and "angles" not in r.json()["enrollment"]
