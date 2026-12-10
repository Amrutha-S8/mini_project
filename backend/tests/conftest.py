"""Shared fixtures.

`FakeAnalyzer` is a TEST DOUBLE for the ONNX face models: it reads a JSON description of the faces in a
"frame" and returns fixed embeddings. It exists only under tests/ and is never used by the running app.
"""

from __future__ import annotations

import json
import math
import os
import struct
import sys
from dataclasses import replace
from pathlib import Path

import pytest

os.environ["SHS_NO_AUTOAPP"] = "1"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import AccessPolicy, Settings  # noqa: E402
from app.vision.runtime import DetectedFace, FrameAnalysis, InvalidImage  # noqa: E402

DIM = 512


def unit(i: int) -> list[float]:
    v = [0.0] * DIM
    v[i] = 1.0
    return v


def mix(i: int, sim: float, other: int) -> list[float]:
    """Unit vector with cosine similarity `sim` to unit(i)."""
    v = [0.0] * DIM
    v[i] = sim
    v[other] = math.sqrt(1 - sim * sim)
    return v


EMB = {
    "amrutha": unit(0),
    "ravi": unit(1),
    "stranger": unit(2),
    "amrutha_uncertain": mix(0, 0.42, 3),  # between uncertain (0.35) and match (0.50)
    "amrutha_close": mix(0, 0.62, 4),  # a clear match at a realistic similarity
    "guest": unit(5),  # a visitor who becomes a registered guest
    "guest_close": mix(5, 0.66, 8),  # the same guest on a later visit (realistic similarity)
    "guest_uncertain": mix(5, 0.42, 6),  # the guest, but only an uncertain match
    "guest2": unit(7),  # another visitor
}


class Clock:
    def __init__(self, t: float = 1_750_000_000.0):
        self.t = t

    def __call__(self) -> float:
        return self.t

    def advance(self, s: float) -> None:
        self.t += s


class FakeAnalyzer:
    def analyze(self, data: bytes) -> FrameAnalysis:
        if data[:3] == JPEG_MAGIC:  # photo uploads must look like real JPEGs (signature + frame header) to pass validation
            data = data[len(JPEG_HEAD):]
        try:
            spec = json.loads(data.decode())
        except Exception:
            raise InvalidImage("could not decode image (expected JPEG or PNG)")
        faces = []
        for f in spec.get("faces", []):
            ok = f.get("ok", True)
            kps = f.get("kps") or (posed_kps(f["pose"]) if f.get("pose") else None)
            faces.append(DetectedFace(tuple(f.get("box", [100, 80, 120, 120])), f.get("score", 0.9),
                                      EMB[f["who"]] if ok else None, ok, None if ok else "image too blurry (12)", 120.0, kps))
        fa = FrameAnalysis(640, 360, faces, None)
        fa.crop_jpeg = lambda box, pad=0.25: b"\xff\xd8fake-jpeg-crop\xff\xd9"  # type: ignore[method-assign]
        return fa


JPEG_MAGIC = b"\xff\xd8\xff"


def jpeg_header(width: int, height: int) -> bytes:
    """JPEG start-of-image + a baseline frame header (SOF0) declaring width x height, 3 components."""
    sof = b"\xff\xc0" + struct.pack(">HBHHB", 17, 8, height, width, 3) + b"\x01\x22\x00\x02\x11\x01\x03\x11\x01"
    return b"\xff\xd8" + sof


JPEG_HEAD = jpeg_header(640, 360)


def photo(*who: str, ok: bool = True) -> bytes:
    """A 'photo' for the FakeAnalyzer: a JPEG header (640x360) + the JSON face description."""
    return JPEG_HEAD + frame(*who, ok=ok)


# 3D head (eye distance 1.0): right eye, left eye, nose tip in front of the face, mouth corners. Same model as test_liveness.py.
HEAD = [(-0.5, 0.0, 0.0), (0.5, 0.0, 0.0), (0.0, 0.55, -0.55), (-0.35, 0.95, -0.1), (0.35, 0.95, -0.1)]
# head directions for the guided scan, in degrees (yaw, pitch); negative yaw = turned to the person's left
POSE_DEG = {"front": (0, 0), "left": (-22, 0), "right": (22, 0), "up": (0, -18), "down": (0, 18),
            "slight-left": (-8, 0), "far-left": (-60, 0), "left-and-up": (-22, -18)}


def project(points, yaw_deg=0.0, pitch_deg=0.0, roll_deg=0.0, dist=8.0, f=600.0, at=(320.0, 150.0)):
    """Pinhole projection of 3D head points to image pixels (a SIMULATION of SCRFD landmarks, not camera data)."""
    ya, pa, ra = (math.radians(a) for a in (yaw_deg, pitch_deg, roll_deg))
    out = []
    for x, y, z in points:
        x, z = x * math.cos(ya) + z * math.sin(ya), -x * math.sin(ya) + z * math.cos(ya)
        y, z = y * math.cos(pa) - z * math.sin(pa), y * math.sin(pa) + z * math.cos(pa)
        x, y = x * math.cos(ra) - y * math.sin(ra), x * math.sin(ra) + y * math.cos(ra)
        out.append((at[0] + f * x / (z + dist), at[1] + f * y / (z + dist)))
    return out


def posed_kps(name: str, roll_deg: float = 0.0) -> list[tuple[float, float]]:
    yaw, pitch = POSE_DEG[name]
    return project(HEAD, yaw, pitch, roll_deg)


def scan_photo(who: str, pose: str, ok: bool = True) -> bytes:
    """A 'photo' of `who` with the head turned `pose` (landmarks simulated)."""
    return JPEG_HEAD + json.dumps({"faces": [{"who": who, "ok": ok, "pose": pose}]}).encode()


def frame(*who: str, ok: bool = True, boxes=None) -> bytes:
    faces = []
    for i, w in enumerate(who):
        faces.append({"who": w, "ok": ok, "box": (boxes[i] if boxes else [100 + 200 * i, 80, 120, 120])})
    return json.dumps({"faces": faces}).encode()


REMOTE = ("192.168.1.50", 50000)  # another device on the home network (the default TestClient address counts as this laptop)


def remote(c):
    """A client for the same running app that connects from another device. Changes from it need the admin token."""
    from fastapi.testclient import TestClient

    return TestClient(c.app, client=REMOTE)


@pytest.fixture
def clock():
    return Clock()


@pytest.fixture
def settings(tmp_path):
    return Settings(
        data_dir=tmp_path, db_path=tmp_path / "test.db", models_dir=tmp_path / "models", frontend_dist=tmp_path / "no-frontend",
        admin_token="test-admin-token", policy=AccessPolicy(), unlock_seconds=5.0,
        allowed_hosts=("127.0.0.1", "localhost", "::1", "testserver"),  # TestClient sends Host: testserver
    )


@pytest.fixture
def make_settings(settings):
    return lambda **kw: replace(settings, **kw)


@pytest.fixture(autouse=True)
def _fake_photos_skip_reencoding(monkeypatch):
    """Test 'photos' are JPEG magic + JSON for the FakeAnalyzer. With OpenCV installed (Windows target machine)
    photos.clean would try to decode them; pass them through unchanged and re-encode only real images."""
    from app import photos

    real = photos.clean

    def clean(data: bytes, kind: str):
        if data[len(JPEG_HEAD):len(JPEG_HEAD) + 9] == b'{"faces":':
            return data, photos.ALLOWED[kind]
        return real(data, kind)

    monkeypatch.setattr(photos, "clean", clean)


class _Answer:
    """A response whose .json() is the AccessEngine decision (as the closed /resolve route used to return)."""

    def __init__(self, r):
        self.r, self.status_code = r, r.status_code

    def json(self):
        body = self.r.json()
        return body.get("decision", body) if self.status_code == 200 else body

    @property
    def text(self):
        return self.r.text


def whatsapp_answer(c, hold_id: int, action: str, headers: dict | None = None, note: str | None = None):
    """Answer a HOLD exactly as the administrator does from WhatsApp: the signed link the alert carries (issued here as
    the notifier would issue it), then the explicit POST with the admin token. action: "ALLOW" / "DENY"."""
    st = c.app.state
    hold = st.db.one("SELECT created_at FROM access_decisions WHERE id = ?", (hold_id,))
    links = st.approvals.issue(hold_id, (hold["created_at"] if hold else 0) + st.settings.policy.hold_timeout_s)
    act = "approve" if action == "ALLOW" else "reject"
    return _Answer(c.post(f"/api/approvals/{links[act]}", json={"action": act}, headers=headers or {}))
