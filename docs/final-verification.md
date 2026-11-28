# Final verification status (28 Nov 2026)

Environment used: Linux sandbox with the pinned Python packages (Python 3.11.15, FastAPI 0.115.12, pydantic
1.10.21, starlette 0.46.2, uvicorn 0.34.2, httpx 0.28.1, websockets 15.0.1) and headless Chromium.
**Not available here:** numpy / OpenCV / ONNX Runtime, the face model files, a webcam, a phone, a Twilio account,
internet access, Ollama or any cloud model, the Spline scene. Nothing in this file claims those were tested.

## Status per requirement

| Area | Status | Evidence |
|---|---|---|
| AccessEngine only authority; only it unlocks; only it writes decisions | Verified (code + tests) | `test_final_audit.py` (AST scan of the whole backend), `test_engine.py`, `test_door_and_architecture.py` |
| Decision recorded before unlock; reused/expired/forged decisions refused; DENY/HOLD keep door locked; auto-relock | Verified (tests) | `test_door_and_architecture.py`, `test_security_audit.py` |
| Face Recognition OFF → HOLD; unknowns never enrolled; manual override needs token + reason | Verified (tests) | `test_engine.py`, `test_api.py`, `test_access_management.py` |
| Migration v1→v3 and v2→v3 with data | Verified (tests) | `test_access_management.py`, `test_final_audit.py` |
| Token check, throttling, upload limits, CORS, Host check, log redaction | Verified (tests) | `test_security_audit.py`, `test_network.py` |
| Real webcam, SCRFD/ArcFace model loading, real recognition, thresholds | **NOT VERIFIED** (no models/camera) | Windows guide steps 6–15 |
| Liveness (off by default) | Logic verified on simulated landmarks; **NOT VERIFIED** on a real camera, printed photo or phone screen | `test_liveness.py`; `scripts/liveness_probe.py` on the laptop |
| WhatsApp / SMS sending, fallback, statuses, retry, no duplicates | Logic verified against a FAKE Twilio; **NOT VERIFIED** with a real account or phone | `test_notify.py`, `test_notify_reliability.py` |
| WhatsApp snapshot links (signed, 15 min, off by default) | Verified (tests); **NOT VERIFIED** with Twilio fetching it over a public https address | `test_notify_reliability.py` |
| LLM provider, Settings Test button, timeouts, bad keys | Verified against MOCK Ollama/OpenAI-shaped servers; **NOT VERIFIED** with a real provider | `test_intel.py`, browser `intel` 26/26 |
| RAG: loading, chunking, retrieval, evaluation | Verified (local word-based index): hit@1 0.733, hit@3 1.000, MRR 0.867 on 15 labelled questions | `GET /api/intel/kb/eval`; neural embeddings NOT VERIFIED |
| Agent: evidence, tool limits, read-only tools, injection handling, cannot unlock, cannot lower rule severity | Verified (tests) | `test_intel.py` |
| Reports: daily/weekly, saved, fallback, schedule | Verified (tests, mock model) | `test_intel.py` |
| Suspicious-activity rules, alerts, duplicates, notification of qualifying findings | Verified (tests) | `test_security_events.py`, `test_notify.py` |
| Z-score advisory finding (low severity, never notifies) | Verified on scripted scenarios only; real-home accuracy unknown | `test_anomaly.py`, `docs/ml-evaluation.md` |
| HTTPS (generated cert), WSS, stream tickets (60 s, single use), viewer limit, audit, redaction | Verified on this machine (127.0.0.1) | `lan_check.py` 12/12, `test_network.py` |
| Another phone/tablet on the same Wi-Fi | **NOT VERIFIED** (only simulated client addresses) | Windows guide "phone or tablet" |
| Six pages with real backend data, offline states, search, custom dates, CSV, 10 window sizes | Verified (browser tests) | `.vt` suites, layout audit: 0 overflow, 0 overlaps |
| Virtual door states for the 3D scene | Interface verified (unit tests); **Spline scene PENDING** (not supplied) | `tests/scene3d.test.ts`, `docs/3d-integration.md` |
| Admin accounts and roles | **MISSING** (one shared admin token, by current design) | `docs/remaining-issues.md` |
| ZIP → extract → tests → first start → frontend served | Verified on Linux (205 passed, 1 skipped; DB created; all assets 200) | `.vt/zip_rehearsal.sh`; Windows install itself NOT VERIFIED |

## Ready for real-world use?

**No, not yet.** The code and automated tests are complete, but the acceptance conditions that need real services and
devices have not been met: real webcam recognition, WhatsApp/SMS received on a phone, a real AI provider, a phone
on the Wi-Fi, and the Windows installation itself. Liveness must stay off until the probe shows separation, and even
then it does not stop video replays: do not connect a physical lock.
