"""Regression tests for the two security fixes that remained after the code-quality audit.

1. Uploaded images: width, height and total pixels are checked from the file header before anything decodes it.
2. HOLD approval: the family member must still exist and be active at the moment of approval.

Face analysis uses the FakeAnalyzer TEST DOUBLE (conftest.py).
"""

from __future__ import annotations

import struct
import zlib
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app import photos
from app.main import create_app
from app.vision.runtime import FaceAnalyzer, InvalidImage
from conftest import FakeAnalyzer, frame, jpeg_header, photo
from test_api import ADMIN, stream


class CountingAnalyzer(FakeAnalyzer):
    """FakeAnalyzer that records how many images reached it (it stands in for the expensive face models)."""

    def __init__(self):
        self.calls = 0

    def analyze(self, data: bytes):
        self.calls += 1
        return super().analyze(data)


@pytest.fixture
def counting():
    return CountingAnalyzer()


@pytest.fixture
def client(settings, clock, counting):
    app = create_app(settings, analyzer_factory=lambda s: (counting, None), clock=clock, background=False)
    with TestClient(app) as c:
        c.clock = clock
        c.settings = settings
        yield c


def png(width: int, height: int) -> bytes:
    """A complete, valid grey PNG (only for small sizes)."""
    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))
    raw = b"".join(b"\x00" + b"\x80" * width for _ in range(height))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


def png_header(width: int, height: int) -> bytes:
    """Only the signature and IHDR of a PNG declaring width x height: what a decompression bomb looks like."""
    body = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + body + struct.pack(">I", zlib.crc32(b"IHDR" + body))


def webp_vp8x(width: int, height: int) -> bytes:
    body = b"\x00\x00\x00\x00" + (width - 1).to_bytes(3, "little") + (height - 1).to_bytes(3, "little")
    return b"RIFF" + struct.pack("<I", 4 + 8 + len(body)) + b"WEBP" + b"VP8X" + struct.pack("<I", len(body)) + body


def webp_vp8l(width: int, height: int) -> bytes:
    bits = (width - 1) | ((height - 1) << 14)
    body = b"\x2f" + struct.pack("<I", bits)
    return b"RIFF" + struct.pack("<I", 4 + 8 + len(body)) + b"WEBP" + b"VP8L" + struct.pack("<I", len(body)) + body


def webp_vp8(width: int, height: int) -> bytes:
    body = b"\x00\x00\x00" + b"\x9d\x01\x2a" + struct.pack("<HH", width, height)
    return b"RIFF" + struct.pack("<I", 4 + 8 + len(body)) + b"WEBP" + b"VP8 " + struct.pack("<I", len(body)) + body


def register(client, data: bytes):
    return client.post("/api/members/register", data={"name": "Amrutha S", "relation": "Self"},
                       files={"photo": ("me.jpg", data, "image/jpeg")}, headers=ADMIN)


def photo_files(settings):
    d = settings.photos_dir
    return sorted(p.name for p in d.iterdir()) if d.is_dir() else []


# ------------------------------------------------------------------ 1. image size limits

def test_image_size_is_read_from_jpeg_png_and_webp_headers():
    assert photos.image_size(jpeg_header(1280, 720) + b"rest", "jpeg") == (1280, 720)
    # an APP0 segment and fill bytes before the frame header (as real cameras write it)
    app0 = b"\xff\xe0" + struct.pack(">H", 16) + b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    assert photos.image_size(b"\xff\xd8" + app0 + b"\xff" + jpeg_header(800, 600)[2:], "jpeg") == (800, 600)
    assert photos.image_size(png(7, 5), "png") == (7, 5)
    assert photos.image_size(webp_vp8x(5000, 3000), "webp") == (5000, 3000)
    assert photos.image_size(webp_vp8l(640, 360), "webp") == (640, 360)
    assert photos.image_size(webp_vp8(320, 240), "webp") == (320, 240)


@pytest.mark.parametrize("data", [
    jpeg_header(8193, 100),          # too wide
    jpeg_header(100, 9000),          # too tall
    jpeg_header(7000, 7000),         # each side allowed, 49 MP in total
    jpeg_header(65535, 65535),       # the largest size a JPEG header can declare (4.3 gigapixels)
    png_header(100_000, 100_000),
    webp_vp8x(16_000, 16_000),
], ids=["jpeg-too-wide", "jpeg-too-tall", "jpeg-49MP", "jpeg-65535x65535", "png-100000x100000", "webp-16000x16000"])
def test_oversized_images_are_rejected(data):
    with pytest.raises(photos.PhotoError, match="maximum is"):
        photos.validate(data, 5_000_000)


@pytest.mark.parametrize("data", [
    b"\xff\xd8\xff\xe0\x00\x10JFIF",                 # JPEG cut off before its frame header
    b"\xff\xd8\xff\xda\x00\x08" + b"\x00" * 20,     # scan data before any frame header
    b"\xff\xd8\xff\xc0\x00\x01",                     # segment length below 2
    jpeg_header(0, 480),                              # zero width
    b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIHDR\x00\x00",  # PNG cut off inside IHDR
    b"\x89PNG\r\n\x1a\n" + b"\x00\x00\x00\x0dIEND" + b"\x00" * 13,  # first chunk is not IHDR
    b"RIFF\x00\x00\x00\x00WEBPJUNK" + b"\x00" * 20,   # unknown WebP chunk
], ids=["jpeg-truncated", "jpeg-scan-before-frame", "jpeg-bad-length", "jpeg-zero-width", "png-truncated-ihdr", "png-no-ihdr", "webp-unknown-chunk"])
def test_malformed_image_headers_are_rejected(data):
    with pytest.raises(photos.PhotoError, match="damaged"):
        photos.validate(data, 5_000_000)


def test_images_at_the_limit_are_accepted():
    assert photos.validate(jpeg_header(8192, 4882), 5_000_000) == "jpeg"   # 39.99 MP
    assert photos.validate(png(64, 48), 5_000_000) == "png"
    assert photos.validate(webp_vp8x(4000, 3000), 5_000_000) == "webp"


def test_registration_rejects_an_oversized_photo_before_face_analysis(client, counting):
    bomb = jpeg_header(30_000, 30_000) + frame("amrutha")  # 900 MP declared, a few hundred bytes on the wire
    r = register(client, bomb)
    assert r.status_code == 422 and "maximum is 8192 pixels per side" in r.json()["detail"]
    assert counting.calls == 0                                  # the face models never saw it
    assert client.get("/api/members").json()["items"] == []     # no member created
    assert photo_files(client.settings) == []                   # nothing written to disk


def test_registration_rejects_a_malformed_photo(client, counting):
    r = register(client, b"\xff\xd8\xff\xe0\x00\x10JFIF\x00" + frame("amrutha"))
    assert r.status_code == 422 and "damaged" in r.json()["detail"]
    assert counting.calls == 0 and client.get("/api/members").json()["items"] == []


def test_photo_replacement_rejects_an_oversized_photo_and_keeps_the_old_one(client, counting):
    m = register(client, photo("amrutha")).json()["member"]
    before = photo_files(client.settings)
    calls = counting.calls
    r = client.put(f"/api/members/{m['id']}/photo", files={"photo": ("p.png", png_header(50_000, 50_000), "image/png")}, headers=ADMIN)
    assert r.status_code == 422 and "maximum is" in r.json()["detail"]
    assert counting.calls == calls and photo_files(client.settings) == before


def test_enrolment_uploads_skip_oversized_files_before_face_analysis(client, counting):
    m = register(client, photo("amrutha")).json()["member"]
    calls = counting.calls
    r = client.post(f"/api/members/{m['id']}/faces", headers=ADMIN, files=[
        ("files", ("big.webp", webp_vp8x(20_000, 20_000), "image/webp")),
        ("files", ("ok.jpg", photo("amrutha"), "image/jpeg")),
    ])
    assert r.status_code == 200
    big, ok = r.json()["results"]
    assert big["enrolled"] is False and "maximum is" in big["reason"]
    assert ok["enrolled"] is True
    assert counting.calls == calls + 1  # only the normal photo was analysed


def test_camera_frames_are_size_checked_before_opencv_decodes_them():
    decoded = []
    stub = SimpleNamespace(np=SimpleNamespace(frombuffer=lambda b, dtype=None: b, uint8="u8"),
                           cv2=SimpleNamespace(IMREAD_COLOR=1, imdecode=lambda arr, flag: decoded.append(len(arr)) or "img"))
    with pytest.raises(InvalidImage, match="maximum is"):
        FaceAnalyzer.decode(stub, jpeg_header(40_000, 40_000) + b"\x00" * 100)
    with pytest.raises(InvalidImage, match="damaged"):
        FaceAnalyzer.decode(stub, b"\xff\xd8\xff\xe0\x00\x10JFIF")
    with pytest.raises(InvalidImage, match="expected JPEG"):
        FaceAnalyzer.decode(stub, b"GIF89a....")
    assert decoded == []  # OpenCV was never called for the refused images
    assert FaceAnalyzer.decode(stub, jpeg_header(640, 360) + b"\x00" * 100) == "img"
    assert len(decoded) == 1


# ------------------------------------------------------------------ 2. HOLD approval re-checks the member

def _hold_for_amrutha(client):
    """Register Amrutha and let the camera produce an uncertain match: a pending HOLD for her."""
    m = register(client, photo("amrutha")).json()["member"]
    _, res = stream(client, [frame("amrutha_uncertain")] * 3)
    hold = res[2]["faces"][0]["decision"]
    assert hold["outcome"] == "HOLD" and hold["member_id"] == m["id"]
    return m, hold


def _pending(client):
    return client.get("/api/access/decisions?pending_holds=true").json()["items"]


def test_approving_a_hold_is_refused_after_the_member_is_deactivated(client):
    m, hold = _hold_for_amrutha(client)
    assert client.patch(f"/api/members/{m['id']}", json={"active": False}, headers=ADMIN).status_code == 200
    r = client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    assert r.status_code == 409 and "deactivated" in r.json()["detail"]
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert [d["outcome"] for d in client.get("/api/access/decisions").json()["items"]] == ["HOLD"]  # no ALLOW recorded
    assert [h["id"] for h in _pending(client)] == [hold["id"]]   # the HOLD is still open, so it can be denied
    assert client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "DENY"}, headers=ADMIN).status_code == 200
    assert client.get("/api/door").json()["state"] == "LOCKED"


def test_approving_a_hold_is_refused_after_the_member_is_deleted(client):
    m, hold = _hold_for_amrutha(client)
    assert client.delete(f"/api/members/{m['id']}", headers=ADMIN).status_code == 204
    r = client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    assert r.status_code == 409 and "removed" in r.json()["detail"]
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert [d["outcome"] for d in client.get("/api/access/decisions").json()["items"]] == ["HOLD"]
    assert client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "DENY"}, headers=ADMIN).status_code == 200


def test_deactivation_racing_the_approval_cannot_unlock(client, monkeypatch):
    """The member is deactivated after resolve_hold has read the HOLD but before the ALLOW is written:
    the check inside the write transaction still refuses it."""
    m, hold = _hold_for_amrutha(client)
    engine = client.app.state.engine
    real_get = engine.db.get_member

    def get_member_then_deactivate(member_id):
        row = real_get(member_id)  # resolve_hold reads the member while it is still active ...
        with engine.db.tx() as c:  # ... and another request deactivates it immediately afterwards
            c.execute("UPDATE members SET active = 0 WHERE id = ?", (member_id,))
        return row

    monkeypatch.setattr(engine.db, "get_member", get_member_then_deactivate)
    r = client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    monkeypatch.undo()
    assert r.status_code == 409 and "deactivated" in r.json()["detail"]
    assert client.get("/api/door").json()["state"] == "LOCKED"
    assert [h["id"] for h in _pending(client)] == [hold["id"]]


def test_approving_a_hold_for_an_active_member_still_unlocks(client):
    _, hold = _hold_for_amrutha(client)
    r = client.post(f"/api/access/holds/{hold['id']}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["outcome"] == "ALLOW"
    assert client.get("/api/door").json()["state"] == "UNLOCKED"
