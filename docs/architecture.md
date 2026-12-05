# Architecture

Smart Home Security and Automated Access Management System: a face-recognition front door with a web app.
One Python process (FastAPI) holds the API, the face pipeline, the access decisions, the virtual door, the
notifier and the SQLite database. It also serves the built frontend. Everything runs on one laptop.

```
 Browser (Chrome/Edge) at http://127.0.0.1:8000
 ┌───────────────────────────────────────────────────────────────────────────────────────────┐
 │ Preact app (frontend/dist): Dashboard · Live Monitoring · Access Management ·              │
 │ Security Events · Analytics · Settings                                                    │
 │  webcam (getUserMedia) ──JPEG frames──► WS /ws/camera      REST /api/*      WS /ws/events  │
 └──────────────────────────────┬────────────────────────────┬──────────────────▲──────────────┘
                                │                            │                  │ live events
 Backend (backend/app, uvicorn) ▼                            ▼                  │
 ┌──────────────────────────────────────────────────────────────────────────────┴─────────────┐
 │ main.py  routes, auth (admin token / loopback reads), Host check, body limit, token throttle  │
 │                                                                                             │
 │ camera.py ── vision/runtime.py ─────── vision/matcher.py         access/engine.py           │
 │ CameraSession  FaceAnalyzer            Gallery (embeddings)       AccessEngine  ◄── only     │
 │  tracker        SCRFD det_10g.onnx      cosine match               decides ALLOW/DENY/HOLD   │
 │  per face       ArcFace w600k_r50.onnx  best + 2nd best            records, then unlocks     │
 │       └────────── Observation ──────────────────────────────────►      │                     │
 │                                                                         ▼                     │
 │                                                          access/door.py VirtualDoor           │
 │                                                          unlock() only for a recorded ALLOW   │
 │                                                                                             │
 │ events.py EventLog ──listeners──► notify.py Notifier (WhatsApp bridge, SMS by TextBee, prefs)│
 │                    ──listeners──► security/analysis.py SecurityAnalyzer (rule-based, advisory) │
 │ security/feed.py (Security Events) · security/analytics.py (Analytics) · prefs.py (Settings) │
 │ db.py  SQLite (WAL): members, face_embeddings, access_decisions, events, notifications,       │
 │        door_state_log, settings                                                              │
 └─────────────────────────────────────────────────────────────────────────────────────────────┘
 backend/.env (startup settings, secrets)     backend/models/buffalo_l (ONNX models)
 backend/data/ (shs.db, photos/, snapshots/)
```

## Access decisions (the safety core)

1. **Camera frames.** The browser draws the live webcam picture to a 640-px JPEG and sends it over `/ws/camera`
   at the saved frame rate (Settings, default 7 fps), one frame in flight. No image file or test picture is used.
2. **Face analysis** (`vision/runtime.py`). ONNX Runtime (CPU) runs SCRFD (`det_10g.onnx`) for boxes and 5
   landmarks, then aligns each face to 112×112 and runs ArcFace (`w600k_r50.onnx`) for a 512-value embedding.
   Faces that are too small, blurry or low-confidence get no embedding ("poor quality").
3. **Matching** (`vision/matcher.py`). Cosine similarity against enrolled embeddings; best member and the best
   other member.
4. **Assessment** (`access/engine.py`), per tracked face over the last 5 frames / 2 s:

   | Status | Rule (defaults, `.env`) | Outcome |
   |---|---|---|
   | Recognized | 3 frames ≥ 0.50, beating any other member by 0.08 | ALLOW if the member is active and inside their schedule, otherwise DENY |
   | Unknown | 3 frames below 0.35 and no match | DENY, snapshot, `unknown_person` event |
   | Uncertain | in between, or frames disagree | HOLD until the homeowner decides; DENY after 60 s |
   | Face Recognition switch off | a recognized member | HOLD instead of ALLOW |

5. **Recording, then unlocking.** `AccessEngine._record()` writes the decision row in one transaction, issues a
   sealed `Decision`, emits the `access_decision` event, and only then, for ALLOW, calls `VirtualDoor.unlock()`.
   If the row cannot be written, nothing unlocks.
6. **The door** (`access/door.py`) accepts only a sealed decision **and** re-reads it from `access_decisions`: it must
   be a recorded ALLOW, less than 30 s old, and not used before. It writes its `door_state_log` row before changing
   state, so an unlock without an audit row cannot happen. It relocks after the relock time (Settings).
7. **Manual paths**, all through AccessEngine and all needing the admin token: approve/deny a HOLD
   (`POST /api/access/holds/{id}/resolve`), manual override unlock with a written reason
   (`POST /api/access/manual-unlock`, only when Manual Override is on). There is no other unlock route.

Enforced by tests (`tests/test_door_and_architecture.py`, `tests/test_security_audit.py`): only `access/engine.py`
writes `access_decisions` or calls `unlock(`; the seal cannot be passed or copied; analysis, analytics, feed,
notifier and preferences import neither the engine nor the door and write no decisions; no AI/LLM library is used.

## Liveness (Stage 8, off by default)

`access/liveness.py`, applied inside AccessEngine. Planar parallax from SCRFD's 5 landmarks: a photo or screen is
flat, so one homography fitted on the eyes and mouth corners predicts the nose; a real head that turns moves the
nose off that prediction. Score = 75th percentile over frame pairs in 3 s, needs 6 frames with eyes ≥ 25 px apart.
`SHS_LIVENESS=hold`: failed or unproven liveness turns an automatic ALLOW into HOLD; it can never create an ALLOW,
and DENY/HOLD are unchanged. Tested on simulated landmark tracks only (`tests/test_liveness.py`); the threshold is
measured on the real camera with `scripts/liveness_probe.py`. Does not stop video replays, masks or curved prints.

## Enrolment

Members are enrolled **only** by an admin action with an explicit member: the Add/Edit Member photo (upload,
webcam capture or guided face scan), "Retry enrollment", or `POST /api/members/{id}/faces`.

**Guided face scan** (`app/vision/pose.py`). Head direction comes from SCRFD's five landmarks, after rotating the eyes
level: yaw = nose offset from the face's centre line / eye distance; pitch = nose height between the eye line and the
mouth line, judged against the same person's front value. Limits: front |yaw| ≤ 0.07; left/right 0.15–0.50
(about 15–45°); up/down 0.09–0.32 change in pitch (about 9–30°). On the simulated 3D head a flat photo never exceeds
|yaw| 0.06, so it cannot pass the left/right steps. During the scan the browser posts frames to
`POST /api/enroll/scan-check`, which stores nothing and never reaches AccessEngine (the Live Monitoring camera socket
is not used). Registration re-checks the five kept frames and stores them as `profile` (front) and `scan-left`,
`scan-right`, `scan-up`, `scan-down`. Matching is unchanged: the best similarity over a member's embeddings counts. The photo must contain exactly one clear face.
Camera frames are never enrolled, so an unknown visitor can never become a member by being seen. Illustrated
default avatars are never used for recognition. Embeddings are stored as float32 BLOBs and never returned by the API.

## Security analysis, analytics and AI

- **Security Events analysis** (`security/analysis.py`) is deterministic and rule-based: repeated failed attempts,
  night visitors, repeated uncertain recognition, denied members, unusual times, failed or missing notifications,
  expired HOLDs, manual overrides. It explains and recommends; medium/high findings become `security_alert` events.
  It cannot decide access or touch the door.
- **Analytics** (`security/analytics.py`) are SQL plus plain Python over recorded decisions, with the same counting
  rules as Security Events, so every chart adds up to the totals. No LLM, LangChain or LangGraph.
- **AI Security Intelligence** (`backend/app/intel/`), advisory only. It explains rule findings; it never decides.

```
 security_alert event ─► IntelService queue ─► SecurityAgent (one workflow, explicit tool allow-list)
                                                 │ read tools ──► ReadOnlyDatabase (SQLite mode=ro)
                                                 │ search_knowledge ──► KnowledgeBase (kb_documents / kb_chunks)
                                                 │ ChatLLM (OpenAI-compatible: OpenAI, Groq, local Ollama) or rule-based fallback
                                                 │ validate answer (cited ids must exist, risk ≥ rule severity)
                                                 └ save_investigation ─► ai_investigations · request_notification ─► Notifier
```

  | Part | File | What it does |
  |---|---|---|
  | LLM client | `intel/llm.py` | `/chat/completions` and `/embeddings` over httpx; key from `.env` only; HTTPS required unless the provider is on this computer; timeout; errors → fallback |
  | RAG | `intel/kb.py` | ingests `backend/knowledge/*.md` + finished investigations; Markdown → sections → ~700-char chunks; local hashed TF-IDF vectors (2,048-d, unigrams + bigrams) stored in SQLite; optional provider embeddings blended in (hybrid); cosine top-k with source diversity; `evaluate()` on `knowledge/eval.json` |
  | Agent | `intel/agent.py` | fixed plan (finding → events → 7-day history → pattern comparison → safe config → knowledge search), then up to 2 model rounds that may request ≤ 3 more READ tools each; 16 tool calls / 90 s cap |
  | Tools | `intel/tools.py` | read tools on a read-only connection; restricted tools `save_investigation`, `request_notification`; anything else refused and audited |
  | Service | `intel/service.py` | background worker, automatic investigation of each new alert, admin re-runs, review state, daily/weekly reports (daily after `SHS_AI_DAILY_REPORT_HOUR`, weekly on Sundays), resume after restart |

  Prompt-injection controls: every record and retrieved chunk is passed inside `<data>` blocks with a rule never to
  follow instructions in them; instruction-like text is detected and shown; the model's suggested risk can never be
  below the rule severity; invented event ids and source numbers are removed. Privacy: no photos, snapshots,
  embeddings, phone numbers or tokens are sent; member names become `Member-1…` for a provider that is not local.

  Not used: LangChain, LangGraph, ChromaDB. They are not installable in the development environment and the
  workflow above (one agent, seven tools, a few dozen chunks) does not need them; SQLite keeps the index in the
  same backed-up file as the events.

## Notifications

`notify.py` listens to events and, according to the Alert Preferences, sends the homeowner a **WhatsApp** message
(main) and, only when WhatsApp cannot carry an alert, an **SMS through TextBee** (backup: an Android phone sends it from its SIM). Entry alerts come only from AccessEngine's recorded decisions: an
unknown visitor's approval request (HOLD), entry denied, HOLD for a member, manual override; plus repeated failed
attempts and other analysis findings, camera covered / disconnected, and system warnings. Every event is recorded either way.

- **WhatsApp** (`whatsapp.py` + `backend/whatsapp_bridge/bridge.js`): the backend starts a Node.js process running
  whatsapp-web.js (WhatsApp Web in headless Chrome) logged in to the homeowner's own account as a linked device
  (QR code in Settings). UNOFFICIAL: not a WhatsApp product, may be unlinked, and an automated number may be
  restricted. The bridge listens on 127.0.0.1 on a random port and answers only requests with a per-start random
  secret header. Its login session is in `data/whatsapp-session`. Acks are polled every 5 s: 1 = `sent`, 2+ = `delivered`.
- **The unknown-visitor alert**: when it is sent, the job looks up the camera's photo of that face (it waits up to
  8 s for the camera to save it), skips the message if the request was already answered or expired, and adds two
  links `<public address>/#/approval/<token>?a=approve|reject`. `approvals.py` signs the token
  (`hold.exp.nonce.HMAC-SHA256`, key in `data/approval.key`, only a hash of the nonce stored, one link per HOLD).
  The link only opens the approval page; every API call needs the admin token, the first decision uses the link up,
  and AccessEngine decides (`resolve_hold`). The public address is `SHS_PUBLIC_BASE_URL`, or the Cloudflare quick
  tunnel (`tunnel.py`, `SHS_TUNNEL=quick`). Tunnel requests carry Cloudflare's forwarding headers and are never
  trusted as this laptop.
- **SMS** (`providers.py`): TextBee, `POST https://api.textbee.dev/api/v1/gateway/send-sms` with the `x-api-key`
  header and `{recipients, message, deviceId?}`; the `smsBatchId` it returns is polled (at most every 30 s per message)
  with `GET /gateway/messages?smsBatchId=` for `dispatched` / `sent` / `delivered` / `failed`.
- **Fallback, one message per alert.** WhatsApp connected: only WhatsApp. WhatsApp off, not linked or disconnected:
  the SMS is queued too. WhatsApp refused it or reported a failure: the SMS is created then. Whichever channel's copy
  is accepted first cancels the other's queued copy.
- **Offline.** Sends that certainly never reached the provider are retried after 30 s, 1, 2, 5, 10, then every
  15 min, for 24 h. An alert sent after its HOLD ended carries what happened and no approval link.

Reliability:
- **One job per channel, independent.** Each alert becomes a `notification_jobs` row per channel with a dedupe key,
  so a restart resumes it and never sends it twice. A channel failing never stops or delays the other; there is no fallback copy.
- **Retry only when it cannot duplicate.** A send that never reached the provider (connection refused, WhatsApp not
  connected yet, HTTP 429/502/503/504) is retried after 30 s, 2 min and 5 min. A timeout, a bridge that took the
  request without answering, or a refusal is not resent automatically.
- **Statuses never claim more than confirmed.** `submitted` = accepted; `sent` = WhatsApp's server has it;
  `delivered` only from WhatsApp's acks or TextBee's message status; `failed` carries the reason in plain words.
- **Secrets.** The TextBee API key and device ID live only in `backend/.env`; the API never returns them, and they and the homeowner's
  number are removed from stored provider text. Approval tokens are never stored or logged.

## Security model

| Area | Rule |
|---|---|
| Admin changes | `Authorization: Bearer <SHS_ADMIN_TOKEN>`, constant-time compare; 503 if no token is configured; 10 wrong tokens in 5 min from one client → refused for 5 min and logged |
| Reads | from the same machine (loopback), or with the token from another device |
| Host check | only `SHS_ALLOWED_HOSTS` (default `127.0.0.1`, `localhost`, `::1`): blocks DNS-rebinding websites |
| CORS / WebSockets | only `SHS_ALLOWED_ORIGINS`; no cookies |
| Uploads | JPEG/PNG/WebP sniffed from the bytes, 5 MB per photo; bodies over the limit are refused before they are read |
| Files | photos and snapshots only through authenticated routes, server-generated names, path checks |
| Secrets | only in `backend/.env`; the API returns "set / not set" and missing variable **names**, the phone masked to the last 4 digits; `?token=` is redacted from uvicorn logs; the browser keeps the admin token in sessionStorage only |
| API docs | `/docs`, `/redoc`, `/openapi.json` are disabled; the API is described in `docs/api.md` |

## Data

SQLite in WAL mode, one connection guarded by a lock, `BEGIN IMMEDIATE` transactions with rollback.

| Table | Holds |
|---|---|
| members | name, relationship, active, schedule, photo file name, enrolment error |
| face_embeddings | 512-value ArcFace embeddings per member (deleted with the member) |
| access_decisions | every ALLOW/DENY/HOLD with reason, similarity, kind (AUTO/MANUAL/TIMEOUT), HOLD chain |
| events | everything shown in Security Events and the bell |
| notifications, notification_jobs, approval_links | every WhatsApp / SMS attempt, the one-time approval link per HOLD, its job state (retries, dedupe) and its confirmed status |
| door_state_log | every lock/unlock with the decision that caused it |
| settings | Settings page values (`access.*`, `alerts.*`, `camera.*`) |

Created automatically on first start; new tables, columns and indexes are added on start without losing data.

## Frontend

Preact + TypeScript, Tailwind CSS, three.js (Dashboard hologram), custom SVG charts, built with Bun into
`frontend/dist`. One page per route; all data through `src/api/client.ts`. The header status line polls
`/api/health` every 5 s ("System Online" / "Backend Offline"). Every page shows an empty state with no records and
a backend-offline state without the backend; no page shows invented numbers.

## Known limits

- No liveness detection: a photo or phone screen of a member could be recognized. Do not connect a real lock.
- The door is virtual. The models are licensed for non-commercial research only.
- Thresholds are starting values until calibrated on the real camera.
- Any program running on the laptop itself can use the API reads and the camera socket without a token (loopback).

## Administrator security (single homeowner)

There are **no user accounts or roles**: one shared admin token (`SHS_ADMIN_TOKEN`) authorises every change.
Reviewed for a single-homeowner home system:

| Check | Result |
|---|---|
| Generation | Guide uses `secrets.token_urlsafe(32)` (43 characters, 256 bits); `check_config.py` warns below 24 characters or for common words |
| Storage | Only in `backend/.env` (git-ignored, not in the ZIP). Never returned by an API (test crawls every GET route), never logged |
| Browser | Kept in `sessionStorage` (cleared when the tab closes); sent as `Authorization: Bearer`; WebSockets carry it as `?token=` because browsers cannot set headers there; `token=`, `ticket=`, `sig=` are removed from the server log |
| Validation | Constant-time compare; missing token → 401, no token configured → 503 for every change |
| Rate limit | 10 wrong tokens per device in 5 minutes → that device is refused for 5 minutes, one warning event |
| Every change | All POST/PUT/PATCH/DELETE routes need the token (test enumerates them) (there is no public notification webhook) |
| CSRF / other sites | No cookies, so other web pages cannot use the token; CORS and Host allow-lists; WebSocket Origin check |
| Reads | From this laptop without the token by default; from anything else, including requests arriving through a tunnel or proxy, only with it. `SHS_LOOPBACK_TRUSTED=0` requires it everywhere |

Limitations: anyone with the token is "the admin"; the audit log records the device, not a person; there is no
token expiry (change it in `.env` and restart to revoke); a malicious program running on the laptop can read data
in the default mode. Recommended configuration: a generated token, `SHS_LOOPBACK_TRUSTED=0` if other people use the
laptop, HTTPS for any phone access, and do not share the token. Accounts and roles would only be needed for several
people with different rights; not implemented.
