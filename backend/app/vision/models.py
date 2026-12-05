"""The two buffalo_l model files the backend uses, and an integrity check for them (standard library only).

Sizes and SHA-256 hashes are those of the files inside the official InsightFace release
https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip
(zip: 288,621,354 bytes, SHA-256 80ffe37d8a5940d59a7384c201a2a38d4741f2f3c51eef46ebb28218a7b0ca2f).
A missing, truncated, corrupted or different file is reported by name before ONNX Runtime opens it.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

ZIP_URL = "https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip"
ZIP_SIZE = 288_621_354
ZIP_SHA256 = "80ffe37d8a5940d59a7384c201a2a38d4741f2f3c51eef46ebb28218a7b0ca2f"

# name: (purpose, exact size in bytes, SHA-256)
MODEL_FILES: dict[str, tuple[str, int, str]] = {
    "det_10g.onnx": ("SCRFD face detector", 16_923_827, "5838f7fe053675b1c7a08b633df49e7af5495cee0493c7dcf6697200b85b5b91"),
    "w600k_r50.onnx": ("ArcFace face recognition", 174_383_860, "4c06341c33c2ca1f86781dab0e829f88ad5b64be9fba56e56bc9ebdefc619e43"),
}


class ModelFileError(Exception):
    """A model file is missing or is not the expected file. The message says which one and what to run."""


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def problems(models_dir: Path, verify_hash: bool = True) -> list[str]:
    """Empty when both files are present and correct; otherwise one message per bad file."""
    out = []
    for name, (purpose, size, digest) in MODEL_FILES.items():
        p = Path(models_dir) / name
        if not p.is_file():
            out.append(f"model file missing: {p} ({purpose})")
        elif p.stat().st_size != size:
            out.append(f"model file incomplete or wrong: {p} is {p.stat().st_size:,} bytes, expected {size:,} ({purpose})")
        elif verify_hash and sha256_of(p) != digest:
            out.append(f"model file corrupted: {p} does not match the official buffalo_l {name} ({purpose})")
    return out


def check(models_dir: Path, verify_hash: bool = True) -> None:
    found = problems(models_dir, verify_hash)
    if found:
        raise ModelFileError("; ".join(found) + " (run: python scripts/download_models.py)")
