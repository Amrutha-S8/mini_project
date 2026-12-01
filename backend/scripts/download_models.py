"""Download the InsightFace buffalo_l pack and install the two models the backend uses.

    python scripts\\download_models.py                      download if missing or damaged (about 280 MB)
    python scripts\\download_models.py --check              only check: exit 0 = both models correct, 1 = not
    python scripts\\download_models.py --zip C:\\path\\buffalo_l.zip   use a zip you downloaded in a browser

Models go to SHS_MODELS_DIR from backend\\.env, by default backend\\models\\buffalo_l:
    det_10g.onnx     SCRFD face detector       16,923,827 bytes
    w600k_r50.onnx   ArcFace face recognition  174,383,860 bytes

Every file is checked against the official size and SHA-256 (app/vision/models.py). A missing, truncated or
corrupted model is replaced. Files are written to a .part file first and renamed only after the check, so an
interrupted download never leaves a broken model behind.

Source: https://github.com/deepinsight/insightface/releases/tag/v0.7 (buffalo_l.zip).
Licence: InsightFace pretrained models are for non-commercial research purposes only.
"""

from __future__ import annotations

import argparse
import hashlib
import sys
import tempfile
import time
import urllib.request
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import load_settings  # noqa: E402  (reads backend/.env for SHS_MODELS_DIR)
from app.vision.models import MODEL_FILES, ZIP_SHA256, ZIP_SIZE, ZIP_URL, problems  # noqa: E402

URL = ZIP_URL
ATTEMPTS = 3


def download(url: str, dest_zip: Path, attempts: int = ATTEMPTS) -> None:
    """Download with a few retries; the archive must have the official size and SHA-256."""
    last: Exception | None = None
    for n in range(1, attempts + 1):
        try:
            print(f"downloading {url} (attempt {n} of {attempts}) ...")
            h = hashlib.sha256()
            with urllib.request.urlopen(url, timeout=60) as resp, open(dest_zip, "wb") as out:
                total = int(resp.headers.get("Content-Length") or 0)
                done = 0
                while True:
                    chunk = resp.read(1 << 20)
                    if not chunk:
                        break
                    out.write(chunk)
                    h.update(chunk)
                    done += len(chunk)
                    if total:
                        print(f"\r  {done * 100 // total}% ({done / 1e6:.0f} of {total / 1e6:.0f} MB)", end="", flush=True)
            print()
            if done != ZIP_SIZE or h.hexdigest() != ZIP_SHA256:
                raise OSError(f"downloaded archive is not the official buffalo_l.zip ({done:,} bytes, expected {ZIP_SIZE:,})")
            return
        except OSError as e:
            last = e
            print(f"\n  failed: {e}", file=sys.stderr)
            if n < attempts:
                time.sleep(min(10, 2 * n))
    raise OSError(f"download failed after {attempts} attempts: {last}")


def extract(zpath: Path, dest: Path) -> list[str]:
    """Install the two models from the archive. Returns the problems left afterwards (empty = success)."""
    with zipfile.ZipFile(zpath) as z:
        for info in z.infolist():
            name = Path(info.filename).name
            if name not in MODEL_FILES:
                continue
            _, size, digest = MODEL_FILES[name]
            part = dest / (name + ".part")
            h = hashlib.sha256()
            with z.open(info) as src, open(part, "wb") as dst:  # zipfile checks the CRC while reading
                for chunk in iter(lambda: src.read(1 << 20), b""):
                    dst.write(chunk)
                    h.update(chunk)
            if part.stat().st_size != size or h.hexdigest() != digest:
                part.unlink()
                raise zipfile.BadZipFile(f"{name} in {zpath.name} is not the official file (size or SHA-256 differs)")
            part.replace(dest / name)
            print(f"  installed {name} ({size / 1e6:.1f} MB, SHA-256 verified)")
    return problems(dest)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--zip", type=Path, help="use an already downloaded buffalo_l.zip instead of downloading")
    ap.add_argument("--check", action="store_true", help="only check the installed models (exit 0 = correct)")
    ap.add_argument("--url", default=URL, help=argparse.SUPPRESS)  # a mirror of the same official archive
    args = ap.parse_args(argv)
    dest = load_settings().models_dir
    found = problems(dest)
    if args.check:
        for p in found:
            print(f"PROBLEM  {p}")
        print(f"models OK in {dest}" if not found else "run: python scripts\\download_models.py")
        return 0 if not found else 1
    if not found and not args.zip:
        print(f"models already present and verified in {dest}")
        return 0
    for p in found:
        print(f"  {p}")
    dest.mkdir(parents=True, exist_ok=True)
    try:
        if args.zip:
            missing = extract(args.zip, dest)
        else:
            with tempfile.TemporaryDirectory() as tmp:
                zpath = Path(tmp) / "buffalo_l.zip"
                download(args.url, zpath)
                missing = extract(zpath, dest)
    except (OSError, zipfile.BadZipFile) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        print(f"If the download keeps failing, download buffalo_l.zip in a browser from\n  {URL}\nand run:\n"
              "  python scripts\\download_models.py --zip <path to buffalo_l.zip>", file=sys.stderr)
        return 1
    if missing:
        print("ERROR: " + "; ".join(missing), file=sys.stderr)
        return 1
    print(f"done: {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
