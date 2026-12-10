# Remaining issues (after the final audit)

Status as of the final audit, before testing on the Windows laptop.

## Not yet verified (needs the Windows laptop)

| Item | Why not verified | How it is tested |
|---|---|---|
| numpy / OpenCV / ONNX Runtime install on Python 3.11 | The sandbox has no PyPI access | Windows guide steps 4–5 |
| Real model loading (`det_10g.onnx`, `w600k_r50.onnx`) | No models or packages in the sandbox | Steps 6 and 8 (`test_vision_runtime.py`) |
| Real detection and recognition with the webcam | No camera; only Chromium's fake camera and a scripted test server | Steps 11–14 |
| Thresholds 0.50 / 0.35 / margin 0.08, blur gate 40 | Never measured on a real camera | Step 13 numbers and step 15 |
| Real WhatsApp linking and delivery, Cloudflare tunnel, TextBee SMS and its delivery status | No WhatsApp, npm registry, Cloudflare, TextBee account, Android phone or internet here; tested with the bridge's own test double (real Node process), approval links end to end in Chrome, TextBee against a local fake (from its documented API) and the real code without internet | Windows guide K, L, M |
| A real language model (Ollama or cloud) | No internet or model in the sandbox; tested with a MOCK OpenAI-compatible server | "Later: AI explanations" in the guide |
| Neural embeddings for the knowledge base | Same; tested with a mock embedder | Set `SHS_EMBED_MODEL`, then `GET /api/intel/kb/eval` |

## Known limits (by design, not fixed)

| Issue | Impact | Note |
|---|---|---|
| Programs on the laptop itself can read the API and stream to `/ws/camera` without the token (loopback rule) | A malicious local program could feed a member's photo | Set `SHS_LOOPBACK_TRUSTED=0`: every request then needs the token (the page asks once per tab; no design change) |
| Recognition quality checks and thresholds calibrated on sample photos (real models), not on your camera | Real dim-light noise and motion blur unmeasured | `python scripts/evaluate_recognition.py <folder>`, see `docs/recognition.md` |
| One CPU model session shared by all camera tabs | Lower fps with several tabs or faces | One Live Monitoring tab is the intended use |
| Photos and snapshots rely on Windows user-folder permissions (`chmod 600` has no effect on Windows) | Other Windows users with access to D: could open `backend\\data` | Keep `D:\\smart-home-security\\backend\\data` private |
| The standalone HTML file cannot connect to the backend when opened from disk | It is an offline preview only | Use http://127.0.0.1:8000 |
| Sidebar user card is fixed text ("Amrutha S, Admin") | Cosmetic; there are no user accounts | Part of the approved design |
| InsightFace models: non-commercial research licence | Not for commercial use | |
| Knowledge-base retrieval is lexical by default (hashed TF-IDF) | Paraphrases with no shared words can be missed (local index: hit@1 73 %, hit@3 100 % on 15 labelled questions) | Set `SHS_EMBED_MODEL` for hybrid semantic search |
| One admin token, no user accounts or roles | Everyone with the token is "admin"; the audit log records the device, not a person | Needs a decision (see report) |
| Liveness: implemented, off by default, simulation-tested only | A photo or screen can still pass until it is switched on; a video replay can pass even then | `scripts/liveness_probe.py` on the laptop |
| ML: Isolation Forest rejected; z-score finding evaluated on scripted scenarios only | Real-home precision unknown | `scripts/evaluate_anomaly.py --db data/shs.db` after a few weeks |
| SMS needs internet on the laptop and on the Android phone | Without it the SMS waits in the queue (laptop) or at TextBee as pending (phone) | Keep the phone online, allow TextBee to run in the background |
| TextBee's answer format was taken from its documentation, not from a real account | Field names in the answers (smsBatchId, status, device fields) are read defensively; a change on TextBee's side could hide the delivery status (the SMS is still sent) | Check with a real account (guide K4) |
| WhatsApp through a linked device is unofficial | WhatsApp may unlink it or restrict an automated number; WhatsApp Web changes can break whatsapp-web.js until it is updated | Use a second number; update with `npm update` in backend/whatsapp_bridge |
| The quick tunnel's address changes on every start | Approval links sent before a restart stop working | Named Cloudflare tunnel on your own domain + `SHS_PUBLIC_BASE_URL` |

## Fixed in the final audit

See the audit report in the conversation and the commit "Final audit". In short: decision seal and door re-check,
door audit row before unlock, Host-header check (DNS rebinding), upload size limit before reading, admin-token
throttling, `?token=` redacted from logs, `/docs` disabled, photo validation on `/faces`, hourly snapshot cleanup,
honest provider statuses with a one-time fallback to the other channel, phone numbers redacted, queue overflow recorded,
Dashboard connected to real data, Access Management no longer fails on data it does not show, pinned vision
packages, safer model download, database indexes, stale files and docs removed or updated.

## Updated in the final remaining-work round

| Item | Status |
|---|---|
| Notification retries lost on restart | Fixed: `notification_jobs` table (schema v4); queued sends, retries and delivery checks survive restarts |
| Twilio | Removed: replaced by SMS through MSG91 and email through SMTP (Settings redesign round) |
| WhatsApp | Through your own WhatsApp account as a linked device (whatsapp-web.js bridge). The Meta Cloud API version and email (SMTP) were removed |
| MSG91 | Removed: replaced by TextBee (Android phone as the SMS gateway); the delivery-report webhook route is gone |
| Real WhatsApp and SMS delivery | REAL TEST PENDING (Windows guide K, L, M) |
| Spline scene | PENDING (not supplied) — `docs/3d-integration.md` |
| Admin accounts / roles | NOT IMPLEMENTED (single shared token; review in `docs/architecture.md`) |

## Release-candidate audit (Dec 2026)

| Item | Status |
|---|---|
| Real webcam, real face registration and recognition on Windows | NOT VERIFIED here (no camera, no OpenCV / ONNX Runtime for Python in the sandbox). Models verified on sample photos with ONNX Runtime for Node (`docs/recognition.md`) |
| Real WhatsApp / TextBee SMS / delivery status | EXTERNALLY BLOCKED: needs your WhatsApp, Node.js packages, cloudflared, your TextBee account, an Android phone with a SIM and internet |
| `start-windows.bat` / `stop-windows.bat` on Windows | NOT RUN on Windows; `scripts/local_app.py` (address, already-running, other program on the port) tested on Linux |
| Dashboard live picture | Shows the frames the backend receives while Live Monitoring runs (in another tab or window); the Dashboard does not open the camera itself |
| Signed public snapshot links (`/api/media/snapshot`) | Removed: nothing creates them since WhatsApp was removed |
| Programs on the laptop are trusted (loopback) | By design; `SHS_LOOPBACK_TRUSTED=0` requires the token everywhere |
| Engine reads the member / guest row on every frame of a matched face | Small SQLite reads (< 1 ms); left as is |

## Entrance workflow (virtual door, approvals, voice)

| Item | Status |
|---|---|
| One-time codes (OTP) for visitors | Removed: no code is generated, sent, typed or verified. Old `otp_codes` rows and `visitor_requests.otp_*` columns stay in existing databases (unused) |
| Unknown face at the camera | AccessEngine records a HOLD (door closed) = the approval request; the homeowner approves (MANUAL ALLOW, door opens) or rejects; no answer within the HOLD timeout (Settings, default 1 min) = TIMEOUT DENY |
| Voice announcements | Browser speech (Web Speech API); tested with a recorded fake in headless Chromium. Real voices need Chrome on Windows |

