"""Member profile photos: validation and private storage.

Photos are stored under data/photos with random file names, are never served as static files, and are
only returned through GET /api/members/{id}/photo (same read rules as the rest of the API).
The browser already re-encodes uploads to JPEG (which drops EXIF/GPS metadata); when OpenCV is installed
the backend re-encodes again so a direct API upload is cleaned the same way.
"""

from __future__ import annotations

import os
import secrets
from pathlib import Path

ALLOWED = {"jpeg": ".jpg", "png": ".png", "webp": ".webp"}
MEDIA_TYPES = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


class PhotoError(ValueError):
    pass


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
