"""UI TEST SERVER WITH A TEST DOUBLE. NOT REAL FACE RECOGNITION.

Runs the real backend (AccessEngine, database, events, WebSockets) but swaps the ONNX face models for
`ScriptedAnalyzer`, which ignores the image content and reports a scripted face at scripted positions.
Every response carries `vision.test_double = true`, and the frontend shows a red "TEST DOUBLE" banner.

Used only to exercise the Live Monitoring UI states (recognized / unknown / uncertain) in environments
without a real face or real models. Never use it as a security system.

    python tests/ui_test_double_server.py   (serves http://127.0.0.1:8000, data in a temp dir)
"""

from __future__ import annotations

import math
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
from conftest import EMB  # noqa: E402

PHASES = [("amrutha_close", 9.0), ("stranger", 9.0), ("amrutha_uncertain", 9.0)]


class ScriptedAnalyzer:
    is_test_double = True

    def __init__(self):
        self.t0 = time.time()

    def analyze(self, jpeg: bytes) -> FrameAnalysis:
        t = (time.time() - self.t0) % sum(d for _, d in PHASES)
        for i, (who, dur) in enumerate(PHASES):
            if t < dur:
                break
            t -= dur
        if t < 1.0:  # a short gap between phases so each one is a new track
            faces = []
        else:
            x = int(250 + 40 * math.sin(t * 1.3)) + i * 5
            y = int(95 + 12 * math.cos(t * 1.1))
            faces = [DetectedFace((x, y, 150, 170), 0.93, EMB[who], True, None, 140.0)]
        fa = FrameAnalysis(640, 360, faces, None)  # frontend sends 640-wide frames of the 1280x720 fake camera
        fa.crop_jpeg = lambda box, pad=0.25: jpeg  # type: ignore[method-assign]
        return fa


def main() -> None:
    data = Path(tempfile.mkdtemp(prefix="shs-ui-test-"))
    settings = Settings(data_dir=data, db_path=data / "ui-test.db", admin_token="ui-test-token",
                        frontend_dist=ROOT.parent / "frontend" / "dist")
    app = create_app(settings, analyzer_factory=lambda s: (ScriptedAnalyzer(), None))
    db = app.state.db
    m = db.create_member("Test Member A", "family", None)
    db.add_face(m["id"], EMB["amrutha"], 0.95, "upload")
    app.state.gallery.load(db.all_embeddings())
    print(f"TEST DOUBLE server, data in {data}")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")


if __name__ == "__main__":
    main()
