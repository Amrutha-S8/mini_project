"""Download the InsightFace buffalo_l pack and install the two models the backend uses.

    python scripts\\download_models.py                      download if missing or damaged (about 280 MB)
    python scripts\\download_models.py --check              only check: exit 0 = both models correct, 1 = not
    python scripts\\download_models.py --zip C:\\path\\buffalo_l.zip   use a zip you downloaded in a browser

Models go to SHS_MODELS_DIR from backend\\.env, by default backend\\models\\buffalo_l:
    det_10g.onnx     SCRFD face detector       16,923,827 bytes
    w600k_r50.onnx   ArcFace face recognition  174,383,860 bytes

Every file is checked against the official size and SHA-256 (app/vision/models.py). A model that is already correct is
kept; a missing, truncated or corrupted one is replaced. Paths come from the project folder, never from the folder the
command is started in. The archive is downloaded to <models folder>\buffalo_l.zip.part: an interrupted download
continues where it stopped on the next run (HTTP Range), and a failed check deletes it. Models are written to a .part
file and renamed only after the check, so a broken model is never left behind. Exit code 0 only when both models are
present and verified.

Source: https://github.com/deepinsight/insightface/releases/tag/v0.7 (buffalo_l.zip).
Licence: InsightFace pretrained models are for non-commercial research purposes only.
"""

from __future__ import annotations

import argparse
import hashlib
import socket
import sys
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import load_settings  # noqa: E402  (reads backend/.env for SHS_MODELS_DIR)
from app.vision.models import MODEL_FILES, ZIP_SHA256, ZIP_SIZE, ZIP_URL, problems  # noqa: E402

URL = ZIP_URL
ATTEMPTS = 5


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, dest_zip: Path, attempts: int = ATTEMPTS, timeout: float = 60) -> None:
    """Download to dest_zip, continuing an earlier partial file (HTTP Range) and retrying network errors.
    The finished archive must have the official size and SHA-256, otherwise it is deleted and an error raised."""
    last: Exception | None = None
    for n in range(1, attempts + 1):
        have = dest_zip.stat().st_size if dest_zip.exists() else 0
        if have > ZIP_SIZE:  # not our file
            dest_zip.unlink()
            have = 0
        try:
            if have < ZIP_SIZE:
                print(f"downloading {url} (attempt {n} of {attempts})" + (f", continuing at {have / 1e6:.0f} MB" if have else "") + " ...")
                req = urllib.request.Request(url, headers={"Range": f"bytes={have}-"} if have else {})
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    if have and resp.status != 206:  # the server ignored Range: start again
                        have = 0
                    with open(dest_zip, "ab" if have else "wb") as out:
                        done = have
                        while True:
                            chunk = resp.read(1 << 20)
                            if not chunk:
                                break
                            out.write(chunk)
                            done += len(chunk)
                            print(f"\r  {done * 100 // ZIP_SIZE}% ({done / 1e6:.0f} of {ZIP_SIZE / 1e6:.0f} MB)", end="", flush=True)
                print()
            size = dest_zip.stat().st_size
            if size < ZIP_SIZE:
                raise OSError(f"the download stopped early ({size:,} of {ZIP_SIZE:,} bytes)")
            if size != ZIP_SIZE or _sha256(dest_zip) != ZIP_SHA256:
                dest_zip.unlink()
                raise ValueError(f"the downloaded file is not the official buffalo_l.zip ({size:,} bytes, SHA-256 differs); deleted")
            print("  archive verified (size and SHA-256)")
            return
        except ValueError as e:  # a wrong file: retrying from zero is worthwhile once more, but report it
            last = e
            print(f"\n  failed: {e}", file=sys.stderr)
        except (OSError, urllib.error.URLError, socket.timeout) as e:  # network: keep the partial file and continue later
            last = e
            print(f"\n  failed: {e}", file=sys.stderr)
        if n < attempts:
            time.sleep(min(15, 2 * n))
    raise OSError(f"download failed after {attempts} attempts: {last}")


def extract(zpath: Path, dest: Path) -> list[str]:
    """Install the two models from the archive. Returns the problems left afterwards (empty = success)."""
    with zipfile.ZipFile(zpath) as z:
        for info in z.infolist():
            name = Path(info.filename).name
            if name not in MODEL_FILES:
                continue
            _, size, digest = MODEL_FILES[name]
            target = dest / name
            if target.is_file() and target.stat().st_size == size and _sha256(target) == digest:
                print(f"  kept {name} (already correct)")
                continue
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
    dest = Path(load_settings().models_dir).resolve()  # SHS_MODELS_DIR (relative = relative to backend\), default backend\models\buffalo_l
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
            if not args.zip.is_file():
                raise OSError(f"{args.zip} not found")
            missing = extract(args.zip, dest)
        else:
            zpath = dest / "buffalo_l.zip.part"  # kept between runs, so an interrupted download continues
            download(args.url, zpath)
            missing = extract(zpath, dest)
            zpath.unlink(missing_ok=True)
    except (OSError, zipfile.BadZipFile) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        print(f"If the download keeps failing, download buffalo_l.zip in a browser from\n  {URL}\nand run:\n"
              "  python scripts\\download_models.py --zip <path to buffalo_l.zip>", file=sys.stderr)
        return 1
    if missing:
        print("ERROR: " + "; ".join(missing), file=sys.stderr)
        return 1
    print(f"SUCCESS: both models are present and verified in {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
