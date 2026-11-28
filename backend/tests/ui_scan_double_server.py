"""UI TEST SERVER FOR THE GUIDED FACE SCAN, WITH A TEST DOUBLE. NOT REAL FACE RECOGNITION.

Runs the real backend, but the face models are replaced by `ScriptedHead`: it ignores the picture and reports one
face whose landmarks (projected from a 3D head, as in test_liveness.py) turn front, left, right, up and down,
2.5 seconds each, like a person following the on-screen guidance. The answer for each exact JPEG is remembered,
so when registration checks the five captured frames again they get the same result as during the scan.
Every scan-check response carries test_double = true, and the page shows a red TEST DOUBLE banner.

    python tests/ui_scan_double_server.py   (serves http://127.0.0.1:8000, data in a temp dir)
"""

from __future__ import annotations

import hashlib
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tests"))

import uvicorn  # noqa: E402

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.vision.runtime import DetectedFace, FrameAnalysis  # noqa: E402
from conftest import EMB, posed_kps  # noqa: E402

PHASES = ("front", "left", "right", "up", "down")
PHASE_S = 2.5


class ScriptedHead:
    is_test_double = True

    def __init__(self):
        self.t0 = time.time()
        self.seen: dict[str, str] = {}

    def analyze(self, jpeg: bytes) -> FrameAnalysis:
        key = hashlib.sha256(jpeg).hexdigest()
        pose = self.seen.get(key)
        if pose is None:
            pose = PHASES[int((time.time() - self.t0) / PHASE_S) % len(PHASES)]
            self.seen[key] = pose
        kps = posed_kps(pose)
        face = DetectedFace((240, 60, 160, 200), 0.93, EMB["amrutha"], True, None, 140.0, kps)
        fa = FrameAnalysis(640, 360, [face], None)
        fa.crop_jpeg = lambda box, pad=0.25: jpeg  # type: ignore[method-assign]
        return fa


def main() -> None:
    data = Path(tempfile.mkdtemp(prefix="shs-ui-scan-"))
    settings = Settings(data_dir=data, db_path=data / "ui-scan.db", admin_token="ui-test-token",
                        frontend_dist=ROOT.parent / "frontend" / "dist")
    app = create_app(settings, analyzer_factory=lambda s: (ScriptedHead(), None))
    print(f"TEST DOUBLE face-scan server, data in {data}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")


if __name__ == "__main__":
    main()
