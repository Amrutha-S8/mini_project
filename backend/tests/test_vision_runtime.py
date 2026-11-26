"""Real-model tests for SCRFD + ArcFace. Skipped automatically when numpy / OpenCV / ONNX Runtime or the
buffalo_l models are not installed (they could not be installed in the development sandbox).

For the recognition test, put your own photos in backend/tests/faces/ (git-ignored):
    person_a_1.jpg, person_a_2.jpg   two different photos of the same person
    person_b_1.jpg                   a photo of a different person
"""

from __future__ import annotations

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
