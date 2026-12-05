"""UI TEST SERVER WITH A TEST DOUBLE. NOT REAL FACE RECOGNITION.

The real backend (AccessEngine, virtual door, approvals, notifications, events, WebSockets) with the face models
swapped for `ControlledAnalyzer`: every camera frame shows the face the test chose through POST /__test__/who
(a route that exists only in this test server). MSG91 and the mail server are local fakes that append to
<data>/outbox.jsonl; nothing is sent. Used by frontend/scripts/door-test.mjs.

    python tests/ui_door_server.py <data dir> <port>
"""

from __future__ import annotations

import json
import sys
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "tests"))

import uvicorn  # noqa: E402

from app.config import AccessPolicy, Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.vision.runtime import DetectedFace, FrameAnalysis  # noqa: E402
from conftest import EMB  # noqa: E402

data = Path(sys.argv[1])
port = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
data.mkdir(parents=True, exist_ok=True)
outbox = data / "outbox.jsonl"
current = {"who": None}


class ControlledAnalyzer:
    is_test_double = True

    def analyze(self, jpeg: bytes) -> FrameAnalysis:
        who = current["who"]
        faces = [DetectedFace((250, 90, 150, 170), 0.93, EMB[who], True, None, 140.0)] if who else []
        fa = FrameAnalysis(640, 360, faces, None)
        fa.crop_jpeg = lambda box, pad=0.25: jpeg  # type: ignore[method-assign]
        return fa


def fake_msg91(url, body, headers):
    with outbox.open("a") as f:
        f.write(json.dumps({"kind": "sms", "to": body["recipients"][0]["mobiles"], "alert": body["recipients"][0].get("alert")}) + "\n")
    return 200, json.dumps({"type": "success", "message": uuid.uuid4().hex[:24]})


def fake_mailer(settings, msg):
    with outbox.open("a") as f:
        f.write(json.dumps({"kind": "email", "to": msg["To"], "subject": msg["Subject"]}) + "\n")


settings = Settings(data_dir=data, db_path=data / "door.db", frontend_dist=ROOT.parent / "frontend" / "dist", unlock_seconds=5.0,
                    policy=AccessPolicy(hold_timeout_s=20.0), msg91_authkey="421337testAuthKey0000001", msg91_template_id="65a1b2c3d4e5f6",
                    smtp_host="smtp.example.test", smtp_from="alerts@example.test", homeowner_phone="+919800000001",
                    homeowner_email="owner@example.test")
app = create_app(settings, analyzer_factory=lambda s: (ControlledAnalyzer(), None), notifier_transport=fake_msg91, mailer=fake_mailer)
db = app.state.db
asha = db.create_member("Asha", "family", None)
db.add_face(asha["id"], EMB["amrutha"], 0.95, "upload")
ravi = db.create_member("Ravi", "family", None)
db.add_face(ravi["id"], EMB["ravi"], 0.95, "upload")
db.update_member(ravi["id"], active=0)  # registered but not allowed in
app.state.gallery.load(db.all_embeddings())


@app.post("/__test__/who")
def set_who(body: dict):
    current["who"] = body.get("who")
    return {"who": current["who"]}


app.router.routes.insert(0, app.router.routes.pop())  # before the frontend mount at "/", which would answer it otherwise


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
