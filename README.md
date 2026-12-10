# Smart Home Security

A face-recognition front-door system with a web dashboard.

```
smart-home-security/
├── backend/    Python + FastAPI + SQLite + OpenCV + InsightFace (ArcFace) via ONNX Runtime
└── frontend/   Preact + three.js, built with Bun
```

All six pages are built and approved. Every value on every page comes from the backend; with no records a page
says so, and with the backend down it says "Backend offline". Nothing shows invented numbers.

| Page | What it does |
|---|---|
| 1. Dashboard | Security status, backend / database / camera / recognition / door / alert-service status, today's counts, recent activity (time and age), access overview (today / 7 / 30 days), live camera picture (or a clear "not streaming" state), door control (Lock now, Unlock through Manual Override), quick actions |
| 2. Live Monitoring | Webcam stream to the backend, face boxes (name only when confirmed, Unknown, Uncertain, or why a face is not analysed yet: move closer, too dark, hold still…), similarity, door state, live activity and alerts; reconnects the camera by itself after a disconnect |
| 3. Access Management | Family members: register, guided five-angle face scan, photo upload or webcam capture, edit, access schedule, deactivate, remove (with confirmation); guests: requests, approval, permissions and validity, revoke / deactivate / delete face data (with confirmation), visit history; HOLD approvals |
| 4. Security Events | Event history with tabs, member, event type (granted, denied, unknown, guest, manual override, door, camera, system, notification failures) and severity filters, Today / 24 h / 7 / 30 / 90 days / all / custom range, search, pages, details with the decision chain, CSV export, HOLD resolution, advisory analysis. The header bell shows real alerts on every page |
| 5. Analytics | Success / denial rate (defined denominator), attempts, unknown faces (visits), guest entries, alerts and repeated failures, manual overrides, notification results, camera connected / not connected time; trend per hour / day / week / month, decision distribution, time of day, busiest hour and weekday (only with enough data), per-person statistics; Today / 24 h / 7 / 30 / 90 days / all / custom; filters; CSV and PDF that match the page |
| 6. Settings | Six sections: Access Control (face recognition, manual override, automatic relock 5/10/30/60 s), Camera (choice, connected status), Notifications (WhatsApp with the visitor photo and approval links, SMS backup by TextBee: your phone, two switches, Send Test Message), Alert Preferences, Admin & Security (profile, admin access), System (theme, status). Advanced Settings (collapsed): thresholds, HOLD timeout, snapshot retention, backup/restore, WhatsApp QR link, TextBee connection and device check, more alert types, AI model |

Documents: [`docs/windows-setup.md`](docs/windows-setup.md) (install and test on Windows),
[`docs/architecture.md`](docs/architecture.md), [`docs/api.md`](docs/api.md), `backend/.env.example`.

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
  Stage 7 added one statistical (z-score) finding, kept at low severity; Isolation Forest was evaluated and rejected
  ([`docs/ml-evaluation.md`](docs/ml-evaluation.md)).
* **AI Security Intelligence** (`backend/app/intel/`), inside Security Events: one restricted agent investigates each
  finding with a local knowledge base (RAG) and an optional language model (Ollama on the laptop, or a cloud
  provider), and writes daily/weekly reports. It is advisory only; without a model it writes rule-based summaries.
* **Liveness** (optional, off by default): head-movement parallax check inside AccessEngine; unproven liveness turns
  ALLOW into HOLD. Must be measured on your camera first (Windows guide).
* **Networking:** HTTPS with `scripts/make_cert.py` + `scripts/serve.py`, phone access on the home network with the
  token, a ticket-protected MJPEG camera view, and a read-only state interface for the 3D entrance scene
  ([`docs/3d-integration.md`](docs/3d-integration.md)).

## Requirements and running it

* Python **3.11**, 64-bit; the exact packages are in `backend/requirements.txt`. Windows also needs the
  Microsoft Visual C++ Redistributable (x64) for ONNX Runtime.
* The InsightFace models `det_10g.onnx` and `w600k_r50.onnx` in `backend/models/buffalo_l/`
  (`python scripts/download_models.py`).
* A webcam and Chrome or Edge. The built frontend (`frontend/dist`) is included and served by the backend;
  [Bun](https://bun.sh) is only needed to rebuild it.

**Start on Windows:** double-click **`start-windows.bat`** in the project folder. It finds Python 3.11,
creates `backend\.venv` once, installs the packages only when they are missing, creates `backend\.env` once,
checks and (if needed) downloads the face models, checks the configuration, starts the backend and opens the app in
the browser only when the backend answers. If the app is already running it just opens it (no second copy); if
another program holds the port it says so. **Stop:** `stop-windows.bat` (stops only this app's server), Ctrl+C in
the backend window, or close that window. If something is missing the window says what and how to fix it.

Step-by-step Windows instructions, including how to test the webcam and recognition:
**[`docs/windows-setup.md`](docs/windows-setup.md)**. In short, from `backend/` in Command Prompt:

```bat
py -3.11 -m venv .venv
.venv\Scripts\activate
pip install --no-cache-dir -r requirements.txt
python scripts\download_models.py
copy .env.example .env
rem SHS_ADMIN_TOKEN is optional (only phones/other computers need it), then:
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000**. Use `127.0.0.1` or `localhost`: browsers only allow the webcam on secure
origins, and the backend only answers to the host names in `SHS_ALLOWED_HOSTS`. The database
(`backend/data/shs.db`) is created on the first start.

## Enrol a family member

Open **http://127.0.0.1:8000/#/access-management**, click **Add Member**, enter the name and relationship,
then **Scan Face (5 angles)** (recommended), **Upload Photo** or **Capture Photo** (webcam), and **Register Member**.

**Scan Face** works like setting up face unlock on a phone. The camera opens with an oval; on-screen text and an
arrow ask the person to look straight ahead, then turn left, turn right, tilt up and tilt down. The backend reads
the head direction from the face's landmarks about three times a second. Each angle is captured automatically once it
has been held for a moment, and the step turns green. When all five are captured, **Register Member** checks them
again (one clear face each, turned the right way, the same person in all five, not already enrolled as someone else)
and enrols all five; the front view becomes the profile photo. The scan needs face recognition running; without it the
dialog says so and Upload/Capture still work. A rescan from the card's **Update photo** replaces the earlier scan. On this laptop no admin token is
needed; a phone or another computer is asked for `SHS_ADMIN_TOKEN` from `backend\.env`. The card shows **Enrolled** only after the backend found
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

HOLD decisions are approved or rejected only with the APPROVE / REJECT links in the WhatsApp alert (there are no local Approve / Reject buttons; approving needs Manual Override on).

The full API is in [`docs/api.md`](docs/api.md). How recognition works, what was fixed and how it was measured: [`docs/recognition.md`](docs/recognition.md).

## Notifications

Alerts go out by **WhatsApp from your own WhatsApp account** (linked to the laptop like WhatsApp Web, by scanning a QR
code in Settings; no Facebook / Meta account). When WhatsApp cannot send an alert (switched off, not linked, not
connected right now, or it failed), it goes as an **SMS through TextBee**: an Android phone with the TextBee app sends
it from its own SIM. One message per alert: if both are queued, the first one that gets out wins. There is no email.
For an unknown visitor the WhatsApp message carries the camera's photo and two links, **APPROVE ACCESS** and **REJECT
ACCESS** (the SMS carries one link). A link only opens a phone-sized approval page: it asks for the admin token, shows
the photo, and asks to confirm; AccessEngine then decides. This is the only way to answer a request. Links are signed, work
once, and expire with the request (2 minutes). To use them away from home, `SHS_TUNNEL=quick` starts a Cloudflare quick
tunnel. The WhatsApp link is **unofficial** (whatsapp-web.js): WhatsApp may unlink it or restrict an automated number,
so a second WhatsApp number is the safer sender.

**Offline first:** recognition, AccessEngine, the door and voice work without internet; an unknown visitor then waits with the door closed (requests are answered only by WhatsApp link) until the request expires. Alerts
wait in a SQLite queue (kept across restarts) and are retried with backoff (30 s up to every 15 min, for 24 hours). An
alert sent after its request expired says what happened and carries no approval link; nothing is ever approved
automatically. Statuses never claim more than the provider confirmed: *Submitted*, *Sent*, *Delivered* (WhatsApp's
ticks, or TextBee's status), *Failed* (with the reason) or *Pending*. The TextBee API key and device ID are saved only
in `backend/.env`; the WhatsApp login only in `backend/data/whatsapp-session`. Step-by-step:
[`docs/windows-setup.md`](docs/windows-setup.md) sections K–M. Check your settings with `python scripts/check_config.py`.

## Tests

```bash
cd backend && python -m pytest -q tests        # AccessEngine, door, API, WebSockets, security, notifications, analytics, settings, vision
cd frontend && bun test tests                  # page logic (routing, live, access, security events, analytics, settings)
```

Browser tests (headless Chromium against the real backend) are in `frontend/scripts/*-test.mjs`.
`tests/test_vision_runtime.py` runs the real InsightFace models; it is skipped when numpy, OpenCV,
ONNX Runtime or the models are missing.

### What has been verified, and what has not

| Verified in the development sandbox (Linux, no camera, no PyPI) | Needs your Windows laptop |
|---|---|
| Backend: 495 passed, 1 skipped (the skip is the real-model test, which needs numpy / OpenCV / ONNX Runtime) | Installing numpy, OpenCV and ONNX Runtime; `test_vision_runtime.py` |
| Frontend: type check, 104 unit tests, production build | Real face detection, registration and recognition with your webcam |
| Browser (headless Chromium, real backend): Dashboard 59/59, Live Monitoring, Access Management 31/31, face scan 20/20, Security Events 42/42, Analytics 97/97, Settings 88/88, persistence and restart 37/37 + 7/7, connectivity 50/50, guests 28/28, notifications 16/16 + 12/12, integration 22/22, features 29/29, AI 26/26, LAN 12/12, strict 8/8, audit 11/11, search 15/15, structure 17/17 | Similarity thresholds and the liveness threshold on your camera |
| The real SCRFD + ArcFace model files run with ONNX Runtime (Node) on sample photos: see [`docs/recognition.md`](docs/recognition.md) | Recognition accuracy with real people, light and distance |
| Layout at 1920×1080, 1366×768, 1280×720 and 390 px, dark and light | A real phone on your Wi-Fi |
| WhatsApp bridge process with its test double (QR, send with photo, ticks, logout), approval links (approve, reject, expired, reused, forged, token through the tunnel), TextBee against a local fake and the real code without internet, the offline queue and the WhatsApp → SMS fallback | Linking your real WhatsApp, real WhatsApp and SMS delivery, the Cloudflare tunnel |

## Known limits

* **Liveness is off by default and untested on a real camera.** Until it is measured and switched on, a printed photo
  or a phone screen showing a member's face could be recognized. Even when on, it does not stop a video replay.
  Do not connect this to a real lock.
* The door is **virtual**. Nothing physical is controlled.
* The InsightFace `buffalo_l` models are licensed for **non-commercial research use only**.
* The thresholds (0.50 / 0.35) are starting values. Tune them with `SHS_MATCH_THRESHOLD` and `SHS_UNCERTAIN_THRESHOLD`.
* The header status checks `GET /api/health` every 5 s: "System Online" only when the backend answers,
  otherwise "Backend Offline". It does not say whether face recognition itself is running; Settings → Camera shows that.
* Programs running on the laptop itself can read the API and use the camera socket without the token (loopback).
* The sidebar user card ("Amrutha S, Admin") is fixed text from the approved design; there are no user accounts
  (one shared admin token; the audit log records the device, not a person).
* Remaining issues and what still needs the laptop: [`docs/remaining-issues.md`](docs/remaining-issues.md).
