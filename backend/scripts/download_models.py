"""Download the InsightFace buffalo_l pack and extract the two models the backend uses.

    python scripts/download_models.py

Source: https://github.com/deepinsight/insightface/releases/tag/v0.7 (buffalo_l.zip, about 280 MB).
Licence: InsightFace pretrained models are for non-commercial research purposes only.
"""

from __future__ import annotations

import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

URL = "https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip"
NEEDED = ("det_10g.onnx", "w600k_r50.onnx")
DEST = Path(__file__).resolve().parent.parent / "models" / "buffalo_l"


def main() -> int:
    if all((DEST / n).is_file() for n in NEEDED):
        print(f"models already present in {DEST}")
        return 0
    DEST.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        zpath = Path(tmp) / "buffalo_l.zip"
        print(f"downloading {URL} ...")

        def progress(blocks, bs, total):
            if total > 0:
                print(f"\r  {min(100, blocks * bs * 100 // total)}%", end="", flush=True)

        urllib.request.urlretrieve(URL, zpath, reporthook=progress)
        print()
        with zipfile.ZipFile(zpath) as z:
            for info in z.infolist():
                name = Path(info.filename).name
                if name in NEEDED:
                    with z.open(info) as src, open(DEST / name, "wb") as dst:
                        shutil.copyfileobj(src, dst)
                    print(f"  extracted {name} ({info.file_size / 1e6:.1f} MB)")
    missing = [n for n in NEEDED if not (DEST / n).is_file()]
    if missing:
        print(f"ERROR: not found in archive: {missing}", file=sys.stderr)
        return 1
    print(f"done: {DEST}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
