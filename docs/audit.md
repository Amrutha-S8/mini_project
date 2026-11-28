# Implementation audit (statuses updated after stages 1–10, 28 Nov 2026)

Checked against the source, the API routes in `backend/app/main.py`, the SQLite schema in `backend/app/db.py`
and the test suites. "Tested" means an automated test exercises it in the sandbox. The sandbox has **no PyPI,
no internet, no webcam and no Twilio account**, so anything that needs numpy/OpenCV/ONNX Runtime, the face
models, a real camera, an LLM provider or a phone is at best UNVERIFIED here.

Status: COMPLETE (implemented and tested) · PARTIAL · MISSING · UNVERIFIED (code exists, cannot be run here)

## Frontend (six pages)

| Requirement | Status | Evidence |
|---|---|---|
| Six approved pages, navigation, offline states | COMPLETE | `frontend/src/pages/*`, `.vt` browser suites (dash 22, p3 31, p4 38, p5 77, p6 51, structure 17, nav, offline) |
| Dashboard: real status, totals, ALLOW/DENY/HOLD, recent activity | COMPLETE | `dashboard/useDashboard.ts` → `/api/analytics`, `/api/security/analysis`, `/api/security/events` |
| Dashboard: virtual door state | PARTIAL | Shown on Live Monitoring and Settings, not on the Dashboard (approved layout has no slot) |
| Live: browser webcam → `/ws/camera`, boxes, FPS, start/stop/refresh/full screen/capture | COMPLETE (fake camera) / UNVERIFIED (real webcam) | `pages/LiveMonitoring.tsx`, `live/*`, `backend/app/camera.py`; `live` suites |
| Access Management: add/edit/delete, upload/capture photo, enrol, re-enrol, never enrol unknowns | COMPLETE (test double) / UNVERIFIED (real models) | `pages/AccessManagement.tsx`, `access/*`; `tests/test_access_management.py` |
| Security Events: categories, range, member filter, detail, snapshots, reasons, findings, CSV | COMPLETE | `pages/SecurityEvents.tsx`, `security/feed.py`; `tests/test_security_events.py` |
| Security Events: free-text search, custom date range | COMPLETE | `security/feed.py`; `test_security_search.py`; browser `search` 15/15 |
| Security Events: AI investigation results | COMPLETE (mock model) | `events/intel.tsx`; browser suite `intel` 23/23 |
| Analytics: trends, distribution, members, time of day, comparisons, CSV | COMPLETE | `security/analytics.py`, `pages/Analytics.tsx`; `tests/test_analytics.py` |
| Settings: face/override/relock/camera/WhatsApp/SMS/alerts/admin token, persisted | COMPLETE | `prefs.py`, `access/settings.py`; `tests/test_settings_page.py` |
| Settings: AI model, RAG status, network, health, logs | COMPLETE | System card rows, `/api/system/health`, `/api/system/logs` |

## Backend, database, security

| Requirement | Status | Evidence |
|---|---|---|
| AccessEngine sole authority, face-recognition-off → HOLD, multi-frame confirmation | COMPLETE | `access/engine.py`; `tests/test_engine.py` |
| Door: sealed decision, DB re-check, ≤30 s old, single use, audit row before unlock, auto-relock | COMPLETE | `access/decision.py`, `access/door.py`; `tests/test_door_and_architecture.py`, `test_security_audit.py` |
| Manual override: admin token, mandatory reason, recorded through the engine | COMPLETE | `POST /api/access/manual-unlock`; `tests/test_api.py` |
| Admin auth: bearer token, constant-time compare, throttling | COMPLETE | `main.py` `require_admin`, `TokenThrottle` |
| Admin accounts and roles | MISSING | One shared admin token; no user table (decision needed, see plan) |
| Host check (DNS rebinding), CORS allow-list, body limits, upload validation, log redaction | COMPLETE | `main.py` middleware, `photos.py`; `tests/test_security_audit.py` |
| Loopback clients read without a token | By design (documented) | `docs/remaining-issues.md` |
| Dedicated audit log | COMPLETE | `audit_log`: every authorised admin change and every agent tool call |
| Schema: members, faces, decisions, events, notifications, door log, settings | COMPLETE | `db.py` |
| Schema: AI findings, knowledge base, audit log | COMPLETE | schema v3, migration test |

## Vision / ML

| Requirement | Status | Evidence |
|---|---|---|
| SCRFD detection, 5-point alignment, ArcFace 512-d embedding, cosine gallery | UNVERIFIED | `vision/runtime.py`, `vision/matcher.py`; `tests/test_vision_runtime.py` skips without models |
| Tracking + uncertain/unknown handling | COMPLETE (test double) | `vision/tracker.py`, `access/engine.py` |
| Threshold calibration | UNVERIFIED | Needs real camera (Windows guide step 15) |
| Liveness / anti-spoofing | PARTIAL / UNVERIFIED | `access/liveness.py` (off by default); simulated tests only |
| ML anomaly detection | COMPLETE (evaluated) | Isolation Forest rejected; z-score finding added; `docs/ml-evaluation.md` |

## Suspicious activity, AI, notifications, automation, networking

| Requirement | Status | Evidence |
|---|---|---|
| Rule detectors: denied bursts, night unknowns, HOLD bursts, member denied, unusual time, expired HOLDs, overrides, notification failures | COMPLETE | `security/analysis.py`; `tests/test_security_events.py` |
| Per-finding investigation status | COMPLETE | `ai_investigations.status` + `review_state` |
| LLM integration | COMPLETE (mock) / UNVERIFIED (real provider) | `intel/llm.py`; `tests/test_intel.py` |
| RAG (ingest, chunk, embed, index, retrieve, cite, evaluate) | COMPLETE (local index) | `intel/kb.py`; hit@1 0.73, hit@3 1.00, MRR 0.87 on 15 questions |
| Restricted security agent | COMPLETE | `intel/agent.py`, `intel/tools.py`; refusal, read-only DB and import tests |
| Generated daily/weekly reports | COMPLETE (mock) | `intel/agent.py` `report_text`, scheduled in `IntelService.tick` |
| WhatsApp → SMS fallback, honest accepted/sent/delivered/failed, cooldown, test message | COMPLETE (fake Twilio) / UNVERIFIED (real) | `notify.py`; `tests/test_notify.py` |
| Snapshot attached to WhatsApp | PARTIAL (opt-in) | signed 15-min link when `SHS_PUBLIC_BASE_URL` is set; `test_notify_reliability.py` |
| Automatic retry of a failed send | COMPLETE | 30 s / 2 min / 5 min, only when it cannot duplicate |
| Auto-relock, HOLD expiry, snapshot cleanup | COMPLETE | `main.py` `_housekeeping` |
| Background health check | PARTIAL | `/api/system/health` on demand; no periodic alerting |
| REST + WebSockets (`/ws/events`, `/ws/camera`) with origin check and token for remote clients | COMPLETE | `main.py` |
| HTTPS, MJPEG viewer stream, LAN phone access | COMPLETE (sandbox) / UNVERIFIED (real phone) | `scripts/make_cert.py`, `scripts/serve.py`, `streaming.py`; `test_network.py`, live HTTPS 12/12 |
| Interface for the separate 3D door scene | COMPLETE (no scene connected yet) | `frontend/src/scene3d/`; `tests/scene3d.test.ts` |

## Plan (stages, each tested and committed)

1. **AI Security Intelligence backend**: configurable LLM client (OpenAI-compatible, works with OpenAI,
   Groq or a local Ollama), local knowledge base with ingestion/chunking/vector index/retrieval/evaluation,
   one restricted Security Analysis Agent, generated reports, investigation storage, audit log. No new Python packages.
2. **Security Events integration**: investigation results inside the existing AI Security Analysis card and dialogs.
3. **Settings status**: AI/RAG/network/health/logs inside the existing System card.
4. Later stages, after your input: ML anomaly evaluation, liveness, HTTPS/MJPEG/LAN, 3D-scene interface,
   accounts and roles, docs and final ZIP.
