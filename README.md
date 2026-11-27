# Smart Home Security

A face-recognition front-door system with a web dashboard.

```
smart-home-security/
├── backend/    Python + FastAPI + SQLite + OpenCV + InsightFace (ArcFace) via ONNX Runtime
└── frontend/   Preact + three.js, built with Bun
```

| Page | Status |
|---|---|
| 1. Dashboard | Done (approved design, preview data, labelled `PREVIEW`) |
| 2. Live Monitoring | Done. Connected to the backend |
| 3. Access Management | Done, approved. Family members only: registration, photo upload, webcam capture, face enrollment, edit, remove |
| 4. Security Events | Done, approved. Event history with tabs, member and time filters, CSV export, HOLD resolution, advisory security analysis with explanations, notification history. The header bell shows real backend alerts on every page |
| 5. Analytics | Done, approved. Read-only charts from recorded decisions: activity trend, ALLOW/DENY/HOLD distribution with HOLD outcomes, suspicious activity, attempts by time of day, per-member statistics, 24 h / 7 d / 30 d / all-time filters, CSV export. Empty and backend-offline states |
| 6. Settings | Done, waiting for approval. Face Recognition and Manual Override switches, automatic relock and duration, Lock now, camera status, frame rate and device, WhatsApp/SMS status (configured or which .env names are missing) with a test message, alert preferences, admin token status and check, read-only system values, theme. Everything loads from and saves to the backend with the admin token |

The app has exactly these six pages. There is no separate AI Assistant, notification centre or access-history
page: AI security analysis and notifications belong to Security Events, and member access records are filtered there.
AI may analyse and flag events; it can never authorize access or unlock the door.

## How access decisions work

* The browser streams webcam frames to the backend over `/ws/camera`.
* The backend detects faces (SCRFD), computes ArcFace embeddings and matches them against enrolled members.
* **`AccessEngine` (`backend/app/access/engine.py`) is the only code that decides ALLOW, DENY or HOLD**, and
  the only code that can unlock the virtual door. The only unlock route is the admin-only
  `POST /api/access/manual-unlock`, which needs the Manual Override setting, a reason, and is recorded by AccessEngine
  as a MANUAL ALLOW. The face detector, the frontend and AI analysis cannot unlock the door. Architecture tests enforce this.
* Every decision is written to the database before the door is unlocked. If the write fails, the door stays locked.

| Face result | Box on Page 2 | AccessEngine |
|---|---|---|
| Recognized (similarity ≥ 0.50, clear margin, 3 of the last 5 frames) | Green, member name | ALLOW (if the member is active and inside their schedule) |
| Unknown (similarity < 0.35 for 3 frames) | Red, "Unknown Person" | DENY, `unknown_person` event, snapshot, homeowner notification |
| Uncertain (between the two) | Yellow, "Recognition Uncertain" | HOLD until the homeowner resolves it; DENY after 60 s |

Unknown faces are **never enrolled automatically**. Members are enrolled only through the admin API.

## Analytics and AI

* **Analytics (Page 5)** are calculated from the database with SQL and plain Python (`backend/app/security/analytics.py`),
  using the same attempt rules as Page 4. No LLM, LangChain or LangGraph is involved in any number.
* **Security analysis (Page 4)** is rule-based and deterministic (`backend/app/security/analysis.py`). It is the baseline
  and stays in place.
* **Planned, optional:** after all six pages are done, LangChain may add AI explanations of security events and
  LangGraph may coordinate the analysis workflow. That layer will be advisory only: it cannot approve access or unlock
  the door, and the rule-based analysis keeps working without it.

## Requirements

* Python **3.11 or 3.12**, 64-bit (3.10 works with an older ONNX Runtime; 3.13 and 3.14 are untested), about 1 GB of
  free disk space for packages and models. Windows also needs the Microsoft Visual C++ Redistributable (x64).
  Step-by-step Windows instructions: [`docs/windows-setup.md`](docs/windows-setup.md).
* [Bun](https://bun.sh) 1.1+ to build the frontend.
* A webcam and a Chromium-based browser, Firefox or Safari.

## Run it

```bash
# 1. Backend packages and models
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate    macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python scripts/download_models.py          # InsightFace buffalo_l (~280 MB) into backend/models/buffalo_l

# 2. Settings
cp .env.example .env                       # Windows: copy .env.example .env
# Put a long random value in SHS_ADMIN_TOKEN:
python -c "import secrets; print(secrets.token_urlsafe(32))"

# 3. Frontend build (served by the backend). The zip already contains frontend/dist,
#    so you can skip this step unless you change the frontend.
cd ../frontend
bun install
bun run build

# 4. Start
cd ../backend
python -m uvicorn app.main:app --reload
```

Open **http://127.0.0.1:8000/#/live-monitoring** and press **Start**. The browser asks for camera permission.
Use `127.0.0.1` or `localhost`: browsers only allow webcam access on secure origins.

## Enrol a family member

Open **http://127.0.0.1:8000/#/access-management**, click **Add Member**, enter the name and relationship,
then **Upload Photo** or **Capture Photo** (webcam), and **Register Member**. The first change asks for the
admin token (`SHS_ADMIN_TOKEN` from `backend\.env`). The card shows **Enrolled** only after the backend found
exactly one usable face in the photo and stored its ArcFace embedding. The illustrated default avatars are
placeholders and are never used for recognition.

More photos per member can be added through the API. Use 3–10 clear, well-lit, front-facing photos with one face each.

```bash
TOKEN=<your SHS_ADMIN_TOKEN>
curl -X POST http://127.0.0.1:8000/api/members -H "Authorization: Bearer $TOKEN" \
     -H "Content-Type: application/json" -d '{"name": "Amrutha S", "relation": "family"}'
# -> {"id": 1, ...}
curl -X POST http://127.0.0.1:8000/api/members/1/faces -H "Authorization: Bearer $TOKEN" \
     -F files=@me1.jpg -F files=@me2.jpg -F files=@me3.jpg
```

Resolve a HOLD (until the Access Management page exists):

```bash
curl "http://127.0.0.1:8000/api/access/decisions?pending_holds=true"
curl -X POST http://127.0.0.1:8000/api/access/holds/<id>/resolve -H "Authorization: Bearer $TOKEN" \
     -H "Content-Type: application/json" -d '{"action": "DENY", "note": "not expected"}'
```

The full API is in [`docs/api.md`](docs/api.md).

## Notifications

Set the `TWILIO_*` variables and `HOMEOWNER_PHONE` in `backend/.env`. WhatsApp is tried first, then SMS.
Without them, alerts are logged as "Alert not sent: notifications not configured" and nothing is sent.
Send a test with `POST /api/notifications/test` (admin token).

## Tests

```bash
cd backend && python -m pytest -q tests        # AccessEngine, door, API, WebSockets, notifications, vision
cd frontend && bun test tests                  # Page 2 display logic
```

`tests/test_vision_runtime.py` runs the real InsightFace models. It is skipped when numpy, OpenCV,
ONNX Runtime or the models are missing.

### What has been verified, and what has not

| Verified in the development sandbox | Not verified yet |
|---|---|
| Backend unit, API and WebSocket tests (57 passed, 1 skipped) | Real face detection and recognition (OpenCV and ONNX Runtime could not be installed there) |
| Page 2 in Chromium with a synthetic camera, against the real backend (shows "Face recognition unavailable") | Your laptop webcam |
| Page 2 face-box states against a scripted test server, shown with a red "TEST DOUBLE" banner | Twilio WhatsApp/SMS delivery |
| Camera-permission-denied handling | Similarity thresholds for your camera and lighting |

Please run `python -m pytest -q tests/test_vision_runtime.py` on your machine and check that it passes, not skips.

## Known limits

* **No liveness detection.** A printed photo or a phone screen showing a member's face could be recognized.
  Do not connect this to a real lock until anti-spoofing is added.
* The door is **virtual**. Nothing physical is controlled.
* The InsightFace `buffalo_l` models are licensed for **non-commercial research use only**.
* The thresholds (0.50 / 0.35) are starting values. Tune them with `SHS_MATCH_THRESHOLD` and `SHS_UNCERTAIN_THRESHOLD`.
* The header status checks `GET /api/health` every 5 s: "System Online" only when the backend answers,
  otherwise "Backend Offline". It does not say whether face recognition itself is running; the Settings page
  Camera card shows that.
