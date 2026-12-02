"""UI TEST SERVER FOR GUEST REGISTRATION, WITH TEST DOUBLES. NOT REAL FACE RECOGNITION, NOT REAL SMS.

The real backend (AccessEngine, door, database, visitor service, events) with two stand-ins:
* `ScriptedPerson` replaces the face models. It reports one face whose identity is read from <data>/who.txt
  (stranger | guest | guest_close | guest_uncertain), so a browser test can change who stands at the door. Its head
  turns front, left, right, up, down (2.5 s each) like a person following the face-scan guidance; the answer for each
  exact JPEG is remembered so registration re-checks the captured frames consistently. Responses carry test_double.
* `OutboxMsg91` replaces MSG91: every SMS is appended to <data>/outbox.jsonl (the test reads the code from there,
  as the visitor would from their phone).

    python tests/ui_guest_double_server.py <data dir>   (serves http://127.0.0.1:8000)
"""

from __future__ import annotations

import hashlib
import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tests"))

import uvicorn  # noqa: E402

from app.config import AccessPolicy, Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.vision.runtime import DetectedFace, FrameAnalysis  # noqa: E402
from conftest import EMB, posed_kps  # noqa: E402

PHASES = ("front", "left", "right", "up", "down")
PHASE_S = 2.5


class ScriptedPerson:
    is_test_double = True

    def __init__(self, data: Path):
        self.who_file = data / "who.txt"
        self.t0 = time.time()
        self.seen: dict[str, tuple[str, str]] = {}

    def analyze(self, jpeg: bytes) -> FrameAnalysis:
        key = hashlib.sha256(jpeg).hexdigest()
        got = self.seen.get(key)
        if got is None:
            who = (self.who_file.read_text().strip() if self.who_file.is_file() else "") or "nobody"
            pose = PHASES[int((time.time() - self.t0) / PHASE_S) % len(PHASES)]
            got = self.seen[key] = (who, pose)
            if len(self.seen) > 5000:
                self.seen.clear()
        who, pose = got
        faces = [] if who == "nobody" else [DetectedFace((240, 60, 160, 200), 0.93, EMB[who], True, None, 140.0, posed_kps(pose))]
        fa = FrameAnalysis(640, 360, faces, None)
        fa.crop_jpeg = lambda box, pad=0.25: jpeg  # type: ignore[method-assign]
        return fa


class OutboxMsg91:
    """Answers like MSG91's Flow API ({"type": "success", "message": <request id>}) and keeps the SMS in a file."""

    def __init__(self, data: Path):
        self.path = data / "outbox.jsonl"
        self.n = 0

    def __call__(self, url, body, headers):
        self.n += 1
        r = (body.get("recipients") or [{}])[0]
        text = r.get("otp") and f"Your visitor code is {r['otp']}" or " ".join(str(r.get(k, "")) for k in ("name", "alert", "time"))
        with open(self.path, "a") as f:
            f.write(json.dumps({"to": "+" + str(r.get("mobiles", "")), "body": text, "at": time.time()}) + "\n")
        return 200, json.dumps({"type": "success", "message": f"req{self.n:08d}"})


def main() -> None:
    data = Path(sys.argv[1])
    data.mkdir(parents=True, exist_ok=True)
    settings = Settings(data_dir=data, db_path=data / "ui-guest.db", frontend_dist=ROOT.parent / "frontend" / "dist",
                        msg91_authkey="421337testAuthKey0000001", msg91_template_id="65a1b2c3d4e5f60718293a4b", msg91_otp_template_id="65a1b2c3d4e5f60718293a4c",
                        homeowner_phone="+919800000001", policy=AccessPolicy(hold_timeout_s=600), unlock_seconds=5.0)
    app = create_app(settings, analyzer_factory=lambda s: (ScriptedPerson(data), None), notifier_transport=OutboxMsg91(data))
    print(f"TEST DOUBLE guest server, data in {data}", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning")


if __name__ == "__main__":
    main()
