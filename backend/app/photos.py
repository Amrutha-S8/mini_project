"""Member profile photos: validation and private storage.

Photos are stored under data/photos with random file names, are never served as static files, and are
only returned through GET /api/members/{id}/photo (same read rules as the rest of the API).
The browser already re-encodes uploads to JPEG (which drops EXIF/GPS metadata); when OpenCV is installed
the backend re-encodes again so a direct API upload is cleaned the same way.
"""

from __future__ import annotations

import os
import secrets
import struct
from pathlib import Path

ALLOWED = {"jpeg": ".jpg", "png": ".png", "webp": ".webp"}
MEDIA_TYPES = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}

# Size limits checked from the file header, before any decoder allocates memory. A small, highly compressed
# file can declare a huge image (a "decompression bomb"): 40 MP decodes to about 120 MB of BGR pixels.
# The browser already resizes photos to at most 1280 px and sends 640 px camera frames, so real use stays far below.
MAX_IMAGE_SIDE = 8192
MAX_IMAGE_PIXELS = 40_000_000

# JPEG start-of-frame markers (they carry the image size). C4, C8 and CC are other segment types.
_JPEG_SOF = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}


class PhotoError(ValueError):
    pass


def _jpeg_size(data: bytes) -> tuple[int, int] | None:
    i, n = 2, len(data)
    while i + 4 <= n:
        if data[i] != 0xFF:
            return None
        while i < n and data[i] == 0xFF:  # fill bytes before a marker
            i += 1
        if i >= n:
            return None
        marker = data[i]
        i += 1
        if marker == 0x01 or 0xD0 <= marker <= 0xD8:  # markers without a length field
            continue
        if marker in (0xD9, 0xDA):  # end of image or start of scan before any frame header: not a usable JPEG
            return None
        if i + 2 > n:
            return None
        (length,) = struct.unpack(">H", data[i:i + 2])
        if length < 2:
            return None
        if marker in _JPEG_SOF:
            if length < 7 or i + 7 > n:
                return None
            h, w = struct.unpack(">HH", data[i + 3:i + 7])
            return w, h
        i += length
    return None


def _png_size(data: bytes) -> tuple[int, int] | None:
    if len(data) < 24 or data[12:16] != b"IHDR":
        return None
    return struct.unpack(">II", data[16:24])


def _webp_size(data: bytes) -> tuple[int, int] | None:
    chunk = data[12:16]
    if chunk == b"VP8 " and len(data) >= 30 and data[23:26] == b"\x9d\x01\x2a":
        w, h = struct.unpack("<HH", data[26:30])
        return w & 0x3FFF, h & 0x3FFF
    if chunk == b"VP8L" and len(data) >= 25 and data[20] == 0x2F:
        (bits,) = struct.unpack("<I", data[21:25])
        return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    if chunk == b"VP8X" and len(data) >= 30:
        return int.from_bytes(data[24:27], "little") + 1, int.from_bytes(data[27:30], "little") + 1
    return None


def image_size(data: bytes, kind: str) -> tuple[int, int] | None:
    """(width, height) read from the file header without decoding it, or None when the header is missing or broken."""
    return {"jpeg": _jpeg_size, "png": _png_size, "webp": _webp_size}[kind](data)


def check_dimensions(data: bytes, kind: str) -> tuple[int, int]:
    """Refuse images whose header is unreadable or that would decode to more pixels than the limits allow."""
    size = image_size(data, kind)
    if size is None or size[0] <= 0 or size[1] <= 0:
        raise PhotoError("the image is damaged: its size could not be read")
    w, h = size
    if w > MAX_IMAGE_SIDE or h > MAX_IMAGE_SIDE:
        raise PhotoError(f"the image is {w}x{h} pixels; the maximum is {MAX_IMAGE_SIDE} pixels per side")
    if w * h > MAX_IMAGE_PIXELS:
        raise PhotoError(f"the image is {w}x{h} pixels ({w * h / 1e6:.0f} MP); the maximum is {MAX_IMAGE_PIXELS // 1_000_000} MP")
    return w, h


def sniff(data: bytes) -> str | None:
    """Image type from the file's first bytes (the Content-Type header and file name are not trusted)."""
    if data[:3] == b"\xff\xd8\xff":
        return "jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def validate(data: bytes, max_bytes: int) -> str:
    if not data:
        raise PhotoError("the photo is empty")
    if len(data) > max_bytes:
        raise PhotoError(f"the photo is larger than {max_bytes // 1_000_000} MB")
    kind = sniff(data)
    if kind is None:
        raise PhotoError("unsupported image format: use JPEG, PNG or WebP")
    check_dimensions(data, kind)  # before OpenCV or the face models decode anything
    return kind


def clean(data: bytes, kind: str) -> tuple[bytes, str]:
    """Re-encode to JPEG without metadata when OpenCV is available; otherwise keep the validated bytes."""
    try:
        import cv2  # noqa: PLC0415
        import numpy as np  # noqa: PLC0415
    except ImportError:
        return data, ALLOWED[kind]
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise PhotoError("the file could not be decoded as an image")
    ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    if not ok:
        raise PhotoError("the photo could not be re-encoded")
    return buf.tobytes(), ".jpg"


def store(photos_dir: Path, member_id: int, data: bytes, ext: str) -> str:
    photos_dir.mkdir(parents=True, exist_ok=True)
    name = f"m{member_id}-{secrets.token_hex(8)}{ext}"
    path = photos_dir / name
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_bytes(data)
    try:
        os.chmod(tmp, 0o600)  # owner-only where the OS supports it (no effect on Windows ACLs)
    except OSError:
        pass
    tmp.replace(path)
    return name


def resolve(photos_dir: Path, name: str | None) -> Path | None:
    if not name:
        return None
    path = (photos_dir / name).resolve()
    if path.parent != photos_dir.resolve() or not path.is_file():
        return None
    return path


def remove(photos_dir: Path, name: str | None) -> None:
    path = resolve(photos_dir, name)
    if path is not None:
        path.unlink(missing_ok=True)
