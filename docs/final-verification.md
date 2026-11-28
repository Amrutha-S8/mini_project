# Final verification status (28 Nov 2026, after the remaining-work round)

Labels: **VERIFIED** (passed real tests here; never used for mocks or simulations) · **IMPLEMENTED — REAL TEST PENDING**
(code and mock/simulated tests pass; needs the real device or service) · **CONFIGURATION REQUIRED** (needs your
credentials or files before it can run at all) · **NOT IMPLEMENTED** · **BLOCKED** (waiting for something not supplied).

Environment: Linux sandbox with the pinned Python packages and headless Chromium. Not available: numpy/OpenCV/ONNX
Runtime, the face models, a webcam, a phone, Twilio, internet, any AI provider, the Spline scene, Windows.

| Requirement | Status | Evidence |
|---|---|---|
| AccessEngine is the only decision-maker and the only path to unlock | VERIFIED | `test_final_audit.py` (AST scan), `test_engine.py`, `test_door_and_architecture.py` |
| Decision recorded before unlock; replayed/expired/forged decisions refused; DENY/HOLD keep it locked; auto-relock | VERIFIED | `test_door_and_architecture.py`, `test_security_audit.py`, `test_access_management.py` |
| Face Recognition OFF → HOLD; unknowns never enrolled; manual override needs token + reason | VERIFIED | `test_engine.py`, `test_api.py` |
| Database migration v1/v2/v3 → v4 with data | VERIFIED | `test_access_management.py`, `test_final_audit.py` |
| Admin token: validation, throttling, never returned or logged, every change protected, strict mode, tunnel requests not local | VERIFIED | `test_admin_security.py`, `strict-test.mjs` 8/8 |
| Admin accounts and roles | NOT IMPLEMENTED | single shared token, review in `docs/architecture.md` |
| Configuration check without printing secrets | VERIFIED | `test_config_check.py`, run on the extracted ZIP |
| Persistent notification jobs (restart-safe queue, retries, no duplicates) | IMPLEMENTED — REAL TEST PENDING | `test_notify_persistence.py` (FAKE Twilio); Windows guide M4 |
| WhatsApp delivery and delivery status | CONFIGURATION REQUIRED | Twilio account, sender, your phone; guide K, L |
| SMS fallback | CONFIGURATION REQUIRED | Twilio SMS number; guide M |
| Twilio status callbacks (signed) | CONFIGURATION REQUIRED | needs `SHS_PUBLIC_BASE_URL` (tunnel) + Twilio; signature algorithm verified against Twilio's documented example |
| WhatsApp snapshot links (signed, 15 min) | CONFIGURATION REQUIRED | `SHS_PUBLIC_BASE_URL`; logic tested in `test_notify_reliability.py` |
| Real webcam, model loading, recognition, thresholds | CONFIGURATION REQUIRED | face models + laptop; guide C, G–I |
| Liveness (off by default; ALLOW → HOLD only) | IMPLEMENTED — REAL TEST PENDING | simulated landmarks only; guide P |
| AI provider, Settings Test button | CONFIGURATION REQUIRED | Ollama or API key; mock-tested; guide N, O |
| RAG retrieval (word-based local index) | VERIFIED | hit@1 0.733, hit@3 1.000, MRR 0.867 on 15 labelled questions |
| Neural embeddings | CONFIGURATION REQUIRED | `SHS_EMBED_MODEL` |
| Agent restrictions, injection handling, cannot unlock, cannot lower severity | VERIFIED | `test_intel.py` |
| Suspicious-activity rules, alerts, duplicates | VERIFIED | `test_security_events.py` |
| Z-score advisory finding | IMPLEMENTED — REAL TEST PENDING | scripted scenarios only (`docs/ml-evaluation.md`); real-home accuracy unknown |
| HTTPS with generated certificate, WSS, stream tickets, viewer limit, redaction | VERIFIED (on 127.0.0.1) | live check 12/12, `test_network.py` |
| Phone on the same Wi-Fi | IMPLEMENTED — REAL TEST PENDING | sandbox blocks non-loopback connections; guide Q |
| Six pages, offline states, search, custom dates, CSV, 10 window sizes | VERIFIED | browser suites, layout audit 0 overflow / 0 overlaps |
| Virtual door states for the 3D scene | VERIFIED (interface) | `tests/scene3d.test.ts` |
| Spline scene connected | BLOCKED | scene not supplied; `docs/3d-integration.md` |
| Fresh ZIP extraction → tests → first start → frontend served | VERIFIED (Linux) | `.vt/zip_rehearsal.sh` |
| Windows installation | IMPLEMENTED — REAL TEST PENDING | guide A–F |

## Ready for real-world use?

**No.** Every automated check passes, but the acceptance conditions that need real services and devices are still
open: webcam recognition, WhatsApp/SMS received on your phone, a real AI provider, a phone on the Wi-Fi and the
Windows installation. Do not connect a physical lock: liveness is off and does not stop video replays.
