"""Real-model tests for SCRFD + ArcFace. Skipped automatically when numpy / OpenCV / ONNX Runtime or the
buffalo_l models are not installed (they could not be installed in the development sandbox).

For the recognition test, put your own photos in backend/tests/faces/ (git-ignored):
    person_a_1.jpg, person_a_2.jpg   two different photos of the same person
    person_b_1.jpg                   a photo of a different person
"""

from __future__ import annotations

import time
from pathlib import Path

import pytest

np = pytest.importorskip("numpy")
cv2 = pytest.importorskip("cv2")
pytest.importorskip("onnxruntime")

from app.config import load_settings  # noqa: E402
from app.vision.runtime import FaceAnalyzer, InvalidImage  # noqa: E402

MODELS = load_settings().models_dir
FACES = Path(__file__).parent / "faces"

if not (MODELS / "det_10g.onnx").is_file():
    pytest.skip("buffalo_l models not downloaded (python scripts/download_models.py)", allow_module_level=True)


@pytest.fixture(scope="module")
def analyzer():
    return FaceAnalyzer(MODELS)


def _jpeg(img) -> bytes:
    return cv2.imencode(".jpg", img)[1].tobytes()


def test_blank_frame_has_no_faces(analyzer):
    assert analyzer.analyze(_jpeg(np.full((360, 640, 3), 30, np.uint8))).faces == []


def test_garbage_is_rejected(analyzer):
    with pytest.raises(InvalidImage):
        analyzer.analyze(b"not an image")


def test_installed_models_are_the_official_files_and_run():
    from app.vision.models import problems

    assert problems(MODELS) == []
    fa = FaceAnalyzer(MODELS)  # loads both sessions and runs the self-test (blank image, one ArcFace inference)
    assert len(fa.det_outputs) == 9


def test_a_truncated_model_is_refused_with_its_name(tmp_path):
    import shutil
    from dataclasses import replace

    from app.vision.runtime import load_analyzer

    shutil.copy(MODELS / "det_10g.onnx", tmp_path / "det_10g.onnx")
    (tmp_path / "w600k_r50.onnx").write_bytes((MODELS / "w600k_r50.onnx").read_bytes()[:5_000_000])
    analyzer, reason = load_analyzer(replace(load_settings(), models_dir=tmp_path))
    assert analyzer is None and "w600k_r50.onnx" in reason and "incomplete or wrong" in reason


@pytest.mark.skipif(not (FACES / "person_a_1.jpg").is_file(), reason="put sample photos in tests/faces/")
def test_real_returning_guest_is_recognised_and_allowed(tmp_path):
    """Real SCRFD + ArcFace: a guest registered from person_a_1.jpg is recognised in person_a_2.jpg and AccessEngine
    allows them; person_b_1.jpg (someone else) is not let in."""
    import struct

    from fastapi.testclient import TestClient

    from app.config import Settings
    from app.guests.store import create_guest, store_guest_faces
    from app.main import create_app

    s = Settings(data_dir=tmp_path, db_path=tmp_path / "real.db", models_dir=MODELS, frontend_dist=tmp_path / "none",
                 allowed_hosts=("127.0.0.1", "localhost", "testserver"))
    app = create_app(s, background=False)
    with TestClient(app) as c:
        st = app.state
        a1 = st.vision.analyzer.analyze((FACES / "person_a_1.jpg").read_bytes()).faces[0]
        assert a1.embedding is not None, a1.quality_reason
        now = time.time()
        with st.db.tx() as tx:
            gid = create_guest(tx, name="Real Guest", phone="+919800000002", purpose=None, access_mode="recurring", valid_from=now - 60,
                               valid_until=now + 86400, schedule=None, approved_by="test", now=now)
        store_guest_faces(st.db, gid, [("front", a1.embedding, a1.det_score)], now)
        st.visitors.reload_gallery()

        def visit(photo: str, n: int = 4):
            out = []
            with c.websocket_connect("/ws/camera", headers={"origin": "http://127.0.0.1:8000"}) as ws:
                ws.send_json({"type": "hello", "camera_id": "front-door", "width": 640, "height": 480, "fps": 5})
                ws.receive_json()
                for i in range(n):
                    ws.send_bytes(struct.pack(">II", i, 0) + (FACES / photo).read_bytes())
                    out.append(ws.receive_json())
                    time.sleep(0.25)
            return [f for r in out for f in r["faces"]]

        faces = visit("person_a_2.jpg")
        allow = [f["decision"] for f in faces if f["decision"]]
        print("returning guest:", [(f["status"], f["similarity"]) for f in faces])
        assert allow and allow[0]["outcome"] == "ALLOW" and allow[0]["guest_id"] == gid and allow[0]["evidence"] == "face"
        assert c.get("/api/door").json()["state"] == "UNLOCKED"
        other = [f["decision"] for f in visit("person_b_1.jpg") if f["decision"]]
        assert other and other[0]["outcome"] != "ALLOW"


@pytest.mark.skipif(not (FACES / "person_a_1.jpg").is_file(), reason="put sample photos in tests/faces/")
def test_same_person_scores_higher_than_different_person(analyzer):
    def emb(name):
        faces = analyzer.analyze((FACES / name).read_bytes()).faces
        assert len(faces) >= 1 and faces[0].embedding is not None, f"no usable face in {name}"
        return np.array(faces[0].embedding)

    a1, a2, b1 = emb("person_a_1.jpg"), emb("person_a_2.jpg"), emb("person_b_1.jpg")
    same, diff = float(a1 @ a2), float(a1 @ b1)
    print(f"same-person similarity {same:.3f}, different-person {diff:.3f}")
    assert same > diff
    assert same >= 0.35  # at least 'uncertain' under the default policy


# ------------------------------------------------------------------ real-model pipeline checks (need tests/faces/)
def _faces_needed():
    return pytest.mark.skipif(not (FACES / "person_a_1.jpg").is_file(), reason="put sample photos in tests/faces/")


def _img(name):
    return cv2.imdecode(np.frombuffer((FACES / name).read_bytes(), np.uint8), cv2.IMREAD_COLOR)


@_faces_needed()
def test_real_lighting_blur_edge_and_two_faces(analyzer):
    a1, a2, b1 = _img("person_a_1.jpg"), _img("person_a_2.jpg"), _img("person_b_1.jpg")
    ref = np.array(analyzer.analyze_image(a1).faces[0].embedding)
    # dim room: half the brightness must still be a usable face (the old gate called it blurry)
    dim = analyzer.analyze_image((a2 * 0.5).astype(np.uint8)).faces[0]
    assert dim.quality_ok, dim.quality_reason
    assert float(ref @ np.array(dim.embedding)) >= 0.50
    # strong blur is rejected instead of producing an unreliable embedding
    blur = analyzer.analyze_image(cv2.GaussianBlur(a2, (0, 0), 6))
    assert all(not f.quality_ok for f in blur.faces)
    # face half outside the picture is rejected
    h, w = a2.shape[:2]
    box = analyzer.analyze_image(a2).faces[0].box
    cut = a2[:, box[0] + box[2] // 2:]
    assert all(not f.quality_ok for f in analyzer.analyze_image(cut).faces)
    # two people side by side: two faces, each matching their own photo
    hh = min(a2.shape[0], b1.shape[0])
    both = np.hstack([cv2.resize(a2, (int(a2.shape[1] * hh / a2.shape[0]), hh)), cv2.resize(b1, (int(b1.shape[1] * hh / b1.shape[0]), hh))])
    fs = [f for f in analyzer.analyze_image(both).faces if f.quality_ok]
    assert len(fs) == 2
    left = min(fs, key=lambda f: f.box[0])
    assert float(ref @ np.array(left.embedding)) > max(float(ref @ np.array(f.embedding)) for f in fs if f is not left)


@_faces_needed()
def test_real_pipeline_is_deterministic(analyzer):
    data = (FACES / "person_a_1.jpg").read_bytes()
    e1, e2 = analyzer.analyze(data).faces[0].embedding, analyzer.analyze(data).faces[0].embedding
    assert e1 == e2 and len(e1) == 512 and abs(float(np.linalg.norm(e1)) - 1.0) < 1e-4
