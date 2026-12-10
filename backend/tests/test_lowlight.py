"""Low-light step for recognition (app/vision/lowlight.py) and the quality gate around it.

tests/data/lowlight_faces.json holds aligned 112x112 faces from the evaluation with the REAL SCRFD/ArcFace models
(.vt/faceeval/lowlight_eval.mjs: photos darkened in software, not camera frames) and the corrected faces that harness
measured. The Python code must produce exactly those bytes, so the measured results apply to it."""

from __future__ import annotations

import base64
import json
import zlib
from pathlib import Path

import pytest

from app.vision.lowlight import ENHANCE_BELOW, LOW_LIGHT_HINT, LOW_LIGHT_MIN_BRIGHTNESS, centre_brightness, enhance_face
from app.vision.runtime import MIN_FACE_BRIGHTNESS, DetectedFace, enrol_quality, face_quality

FIX = json.loads((Path(__file__).parent / "data" / "lowlight_faces.json").read_text())
unpack = lambda s: zlib.decompress(base64.b64decode(s))  # noqa: E731


@pytest.mark.parametrize("case", FIX, ids=[c["name"] for c in FIX])
def test_same_result_as_the_evaluated_algorithm(case):
    raw = unpack(case["raw"])
    assert centre_brightness(raw, bgr=False) == pytest.approx(case["brightness"])
    assert enhance_face(raw, bgr=False) == unpack(case["enhanced"])


def test_only_dark_faces_are_changed_and_they_get_a_normal_brightness():
    for case in FIX:
        raw = unpack(case["raw"])
        out = enhance_face(raw, bgr=False)
        if case["brightness"] >= ENHANCE_BELOW:
            assert out == raw  # a normally lit face is recognised exactly as before
        else:
            assert 90 <= centre_brightness(out, bgr=False) <= 150
    flat = bytes([20]) * (112 * 112 * 3)  # a covered lens: nothing to stretch, never invented detail
    assert len(set(enhance_face(flat))) == 1
    with pytest.raises(ValueError):
        enhance_face(b"\x00" * 10)


def test_quality_gate_in_low_light():
    assert ENHANCE_BELOW == MIN_FACE_BRIGHTNESS
    assert face_quality(0.9, 120, 0.12, 28.0, 8.0) is None  # dim face: recognised after the low-light step
    r = face_quality(0.9, 120, 0.12, LOW_LIGHT_MIN_BRIGHTNESS - 1, 8.0)
    assert r.startswith("face too dark") and LOW_LIGHT_HINT in r  # too dark: no recognition at all, the reason says so
    assert face_quality(0.9, 120, 0.12, 28.0, 4.0).startswith("face area too flat")  # dark AND flat (covered)
    assert face_quality(0.9, 120, 0.12, 60.0, 9.0).startswith("face area too flat")  # normal light: unchanged floor


def test_a_dark_face_is_never_registered():
    dim = DetectedFace((0, 0, 140, 140), 0.9, [0.1] * 512, True, None, 0.12, None, 28.0, 140, low_light=True)
    assert enrol_quality(dim).startswith("too dark for registration")
