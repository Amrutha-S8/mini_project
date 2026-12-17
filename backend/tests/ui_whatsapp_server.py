"""UI TEST SERVER WITH TEST DOUBLES. NOT REAL WHATSAPP, NOT REAL FACE RECOGNITION.

The real backend (AccessEngine, virtual door, approvals, notifications, the WhatsApp bridge process in Node.js,
approval links) with:
  * the face models swapped for ControlledAnalyzer (POST /__test__/who chooses the face the camera "sees"),
  * whatsapp-web.js swapped for the bridge's own fake client (BRIDGE_FAKE=1): the real bridge.js process and HTTP API,
    but nothing reaches WhatsApp. Sent messages go to <data>/whatsapp-session/fake-outbox.jsonl.
    POST /__test__/wa forwards to the bridge's test control ({"scan": true}, {"ack": [id, n]}, {"disconnect": ...}),
  * TextBee (SMS) replaced by a local fake that appends to <data>/outbox.jsonl.
The /__test__ routes exist only in this test server. Used by frontend/scripts/whatsapp-test.mjs.

    python tests/ui_whatsapp_server.py <data dir> <port> <admin token>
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

from dataclasses import replace  # noqa: E402

from app.config import AccessPolicy, Settings, parse_dotenv  # noqa: E402
from app.main import create_app  # noqa: E402
from app.vision.runtime import DetectedFace, FrameAnalysis  # noqa: E402
from app.whatsapp import WhatsAppBridge  # noqa: E402
from conftest import EMB  # noqa: E402

data = Path(sys.argv[1])
port = int(sys.argv[2])
token = sys.argv[3]
data.mkdir(parents=True, exist_ok=True)
outbox = data / "outbox.jsonl"
current = {"who": None}
PUBLIC = "https://shs-test-sample.trycloudflare.com"  # stands for the quick tunnel's address (the test opens the links locally)


class ControlledAnalyzer:
    is_test_double = True

    def analyze(self, jpeg: bytes) -> FrameAnalysis:
        who = current["who"]
        faces = [DetectedFace((250, 90, 150, 170), 0.93, EMB[who], True, None, 140.0)] if who else []
        fa = FrameAnalysis(640, 360, faces, None)
        fa.crop_jpeg = lambda box, pad=0.25: jpeg  # type: ignore[method-assign]
        return fa


def fake_textbee(method, url, body, headers):
    if method != "POST":
        if url.endswith("/gateway/devices"):
            return 200, json.dumps({"data": [{"_id": "6650f1a2d6fc05ab12cd34ef", "brand": "TEST", "model": "fake phone", "enabled": True}]})
        return 200, json.dumps({"data": [{"status": "pending"}]})
    with outbox.open("a") as f:
        f.write(json.dumps({"kind": "sms", "to": body["recipients"][0], "text": body["message"]}) + "\n")
    return 201, json.dumps({"data": {"success": True, "smsBatchId": uuid.uuid4().hex[:24]}})


settings = Settings(data_dir=data, db_path=data / "wa.db", frontend_dist=ROOT.parent / "frontend" / "dist", unlock_seconds=5.0,
                    policy=AccessPolicy(hold_timeout_s=25.0), admin_token=token, public_base_url=PUBLIC,
                    allowed_hosts=("127.0.0.1", "localhost", "::1", "*.trycloudflare.com"), env_file=data / "test.env")
if settings.env_file.is_file():  # plays the part of backend/.env: what Settings saved before a restart
    saved = parse_dotenv(settings.env_file.read_text(encoding="utf-8"))
    settings = replace(settings, **{k.lower(): saved[k] or None for k in ("TEXTBEE_API_KEY", "TEXTBEE_DEVICE_ID") if k in saved})
bridge = WhatsAppBridge(data, fake=True)
app = create_app(settings, analyzer_factory=lambda s: (ControlledAnalyzer(), None), notifier_transport=fake_textbee, whatsapp_bridge=bridge)
db = app.state.db
if not db.list_members():
    asha = db.create_member("Asha", "family", None)
    db.add_face(asha["id"], EMB["amrutha"], 0.95, "upload")
    app.state.gallery.load(db.all_embeddings())


@app.post("/__test__/who")
def set_who(body: dict):
    current["who"] = body.get("who")
    return {"who": current["who"]}


@app.post("/__test__/wa")
def wa_control(body: dict):
    r = bridge._post("/__fake", body)
    return {"ok": bool(r and r[0] == 200)}


for _ in range(2):
    app.router.routes.insert(0, app.router.routes.pop())  # before the frontend mount at "/", which would answer them otherwise


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
