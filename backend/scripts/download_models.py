"""Download the InsightFace buffalo_l pack and extract the two models the backend uses.

    python scripts\\download_models.py                      (download, about 280 MB)
    python scripts\\download_models.py --zip C:\\path\\buffalo_l.zip   (use a zip you downloaded in a browser)

Models go to SHS_MODELS_DIR from backend\\.env, by default backend\\models\\buffalo_l:
    det_10g.onnx     SCRFD face detector  (about 17 MB)
    w600k_r50.onnx   ArcFace recognition  (about 174 MB)

Each file is checked against the zip's CRC and size, written to a .part file first and only then renamed,
so an interrupted download never leaves a broken model behind.

Source: https://github.com/deepinsight/insightface/releases/tag/v0.7 (buffalo_l.zip).
Licence: InsightFace pretrained models are for non-commercial research purposes only.
"""

from __future__ import annotations

import argparse
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import load_settings  # noqa: E402  (reads backend/.env for SHS_MODELS_DIR)

URL = "https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip"
NEEDED = {"det_10g.onnx": 10_000_000, "w600k_r50.onnx": 150_000_000}  # minimum plausible sizes in bytes


def ok(path: Path) -> bool:
    return path.is_file() and path.stat().st_size >= NEEDED[path.name]


def download(dest_zip: Path) -> None:
    print(f"downloading {URL} ...")
    with urllib.request.urlopen(URL, timeout=60) as resp, open(dest_zip, "wb") as out:
        total = int(resp.headers.get("Content-Length") or 0)
        done = 0
        while True:
            chunk = resp.read(1 << 20)
            if not chunk:
                break
            out.write(chunk)
            done += len(chunk)
            if total:
                print(f"\r  {done * 100 // total}% ({done / 1e6:.0f} of {total / 1e6:.0f} MB)", end="", flush=True)
    print()


def extract(zpath: Path, dest: Path) -> list[str]:
    with zipfile.ZipFile(zpath) as z:
        for info in z.infolist():
            name = Path(info.filename).name
            if name not in NEEDED:
                continue
            part = dest / (name + ".part")
            with z.open(info) as src, open(part, "wb") as dst:  # zipfile checks the CRC while reading
                shutil.copyfileobj(src, dst)
            if part.stat().st_size != info.file_size:
                part.unlink()
                raise SystemExit(f"ERROR: {name} was not extracted completely")
            part.replace(dest / name)
            print(f"  extracted {name} ({info.file_size / 1e6:.1f} MB)")
    return [n for n in NEEDED if not ok(dest / n)]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--zip", type=Path, help="use an already downloaded buffalo_l.zip instead of downloading")
    args = ap.parse_args()
    dest = load_settings().models_dir
    if all(ok(dest / n) for n in NEEDED) and not args.zip:
        print(f"models already present in {dest}")
        return 0
    dest.mkdir(parents=True, exist_ok=True)
    try:
        if args.zip:
            missing = extract(args.zip, dest)
        else:
            with tempfile.TemporaryDirectory() as tmp:
                zpath = Path(tmp) / "buffalo_l.zip"
                download(zpath)
                missing = extract(zpath, dest)
    except (OSError, zipfile.BadZipFile) as e:
        print(f"ERROR: {e}", file=sys.stderr)
        print("If the download keeps failing, download buffalo_l.zip in a browser from the URL above and run:\n"
              "  python scripts\\download_models.py --zip <path to buffalo_l.zip>", file=sys.stderr)
        return 1
    if missing:
        print(f"ERROR: not found in archive or too small: {missing}", file=sys.stderr)
        return 1
    print(f"done: {dest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
