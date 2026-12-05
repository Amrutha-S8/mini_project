# Testing report (28 Nov 2026, final remaining-work round)

Environment: Linux sandbox, Python 3.11, headless Chromium with a fake camera. No PyPI (no numpy, OpenCV, ONNX
Runtime), no internet, no webcam, no Twilio account, no language model. Everything marked MOCK below is a test
double that lives only under `backend/tests/` or `frontend/scripts/`.

## Automated results

| Suite | Command | Result |
|---|---|---|
| Backend unit + API + database + security | `python -m pytest -q tests` | 232 passed, 1 skipped (`test_vision_runtime.py`: module skipped, needs numpy/OpenCV/ONNX Runtime and the models). 10 consecutive full runs without a failure after the last fix |
| of which AI Security Intelligence | `tests/test_intel.py` | 23 passed |
| of which networking / search / notifications / anomaly / liveness / final audit | `test_network`, `test_security_search`, `test_notify_reliability`, `test_anomaly`, `test_liveness`, `test_final_audit` | 12 / 4 / 13 / 7 / 9 / 4 passed |
| Frontend type check | `bunx tsc --noEmit --noUnusedLocals` | clean |
| Frontend unit (incl. 3D scene state and boundary) | `bun test tests` | 82 passed |
| Dashboard / Access Management / Security Events / Analytics / Settings (browser, real backend) | `.vt` suites | 22/22, 31/31, 38/38, 77/77, 51/51 |
| Page 4 AI integration + Settings AI test button (browser, real backend, MOCK LLM server over HTTP) | `scripts/intel-test.mjs` | 26/26 |
| Security Events search, custom window, filtered CSV (browser) | `scripts/search-test.mjs` | 15/15 |
| HTTPS with a generated certificate, WSS, tokens, stream tickets (live server) | `.vt/lan_check.py` | 12/12, token in log: 0 times |
| Navigation console errors | `nav` | 0 (the `/favicon.ico` 404 was fixed) |
| Structure, navigation, offline states, Live Monitoring (fake camera, test-double recognizer) | `.vt` suites | pass |
| Layout audit, 10 window sizes | `scripts/layout-audit.mjs` | no horizontal overflow, no overlaps |

## Security cases covered by tests

| Case | Test |
|---|---|
| Forged / altered / replayed / expired ALLOW cannot unlock | `test_door_and_architecture.py`, `test_security_audit.py` |
| Unauthenticated admin requests (incl. all new AI routes) | `test_api.py`, `test_intel.py::test_api_requires_admin_for_changes` |
| Invalid / oversized uploads | `test_access_management.py`, `test_security_audit.py` |
| Prompt injection in recorded text (name / event) | `test_intel.py::test_prompt_injection_in_records_is_flagged_and_kept_as_data`, `..._only_inside_data_blocks` |
| Model asks for a forbidden tool (`unlock_door`, `save_investigation`) | `test_intel.py::test_model_tool_requests_are_restricted_and_audited` |
| Agent database writes | `test_intel.py::test_agent_tools_cannot_write_the_database` (SQLite read-only) |
| AI code cannot reach AccessEngine / door / camera | `test_intel.py::test_intel_package_has_no_access_to_decisions_or_door` |
| Model offline / timeout / HTTP 500 | `test_intel.py::test_model_failure_falls_back_and_rules_keep_working` |
| Invented event ids or sources in model output | `test_intel.py::test_model_answer_is_validated_cited_and_cannot_lower_risk` |
| API key never returned or logged | `test_intel.py`, `intel-test.mjs` (0 occurrences in the backend log) |
| Old database upgraded in place (v1 and v2 with data) | `test_access_management.py`, `test_final_audit.py` |
| Only AccessEngine calls `unlock` / writes decisions (whole backend) | `test_final_audit.py` |
| Stream without / with forged / expired / other-camera ticket | `test_network.py` |
| Other device without token, wrong token, foreign origin, bad Host | `test_network.py` |
| Search text as SQL / wildcards | `test_security_search.py` |
| Notification retry cannot duplicate; snapshot link tampering / expiry | `test_notify_reliability.py` |
| Photo / screen replay vs liveness (simulated landmarks) | `test_liveness.py` |

## Needs the Windows laptop (not verified here)

Real webcam; model loading and real recognition; threshold calibration; whether real SCRFD landmarks follow a
real head turning through the five face-scan angles (the limits in `app/vision/pose.py` were set on a simulated head); liveness against a real printed photo
and phone screen (`scripts/liveness_probe.py`); a real language model (Ollama or cloud) and neural embeddings;
WhatsApp/SMS delivery (and snapshot media through a public https address); a real phone on the home network;
the full Windows install.

## Final verification additions

* ZIP rehearsal (`.vt/zip_rehearsal.sh`): the ZIP is extracted into an empty folder and only that copy is used.
  Tests 205 passed / 1 skipped, first start creates `data/shs.db`, the admin token from the copied `.env` works,
  `/` and all four referenced files are served (200), no members or fabricated events exist on first start.
* Intermittent failure investigated: `test_search_text_is_data_not_sql_or_wildcards` failed about 1 in 8 runs
  because the notifier thread recorded an "alert not sent" event between two counts. Fixed by waiting for the
  notifier (`Notifier.wait_idle`), not by loosening the assertion.
* Status sets used for Twilio messages: delivered/read = delivered, sent = sent (not confirmed),
  failed/undelivered/canceled = failed; queued/accepted/sending = waiting. Polling `GET Messages/{sid}` is used;
  no status-callback webhook is configured (it would need a public https address).

## Final remaining-work round

| Area | Tests | Result |
|---|---|---|
| Persistent notification jobs: retry survives restart, retried after restart, delivered never resent, retry limit across restarts, 12 alerts / 2 workers without duplicates, WhatsApp→SMS once, send cut off by a restart not repeated, unconfirmed message re-checked after restart | `test_notify_persistence.py` (8 of its 12 tests) | passed (FAKE Twilio) |
| Twilio status callbacks: signature (Twilio's documented example `0/KCTR6DLpKmkAf8muzZqo1nDgQ=`), forged / unsigned / tampered rejected, no downgrade, foreign account and unknown SID ignored, repeated callback = one SMS, phone and token not logged, disabled without public address | `test_notify_persistence.py` (the other 4) | passed (FAKE Twilio); 12/12 in the file |
| Admin token: no GET route returns it, every change needs it, throttling, strict mode, tunnel/proxy requests not local | `test_admin_security.py` | 10 passed |
| Configuration check | `test_config_check.py` | 5 passed |
| Strict mode in the browser (token dialog, counts, snapshot via blob URL, members) | `scripts/strict-test.mjs` | 8/8 |
| Fresh ZIP extraction | `.vt/zip_rehearsal.sh` | 232 passed / 1 skipped, first start OK, all assets 200 |

Intermittent failure found by the 10x loop and fixed: `test_manual_unlock_is_recorded_then_relocks` read the event log
before the notifier thread had written its event. The test now waits for the notifier (same assertion).

## Release-candidate round (Dec 2026)

Separate kinds of evidence:

* **Unit and API tests (pytest, bun test):** run on every change.
  * `test_analytics_verification.py` recomputes every Analytics figure with **independent SQL** over the same
    database: ranges Today / 24 h / 7 / 30 / 90 days / all / custom, filters, rates, manual overrides, notifications,
    repeated failures, peaks (only with ≥ 20 attempts), local-midnight "today", a daylight-saving change, monthly
    buckets, empty data, a damaged timestamp (found a real crash, fixed), camera downtime, CSV = page, and the
    Security Events type / severity filters.
  * `test_recognition_pipeline.py` covers the recognition logic with synthetic embeddings at the similarities
    measured with the real models.
* **Browser tests (headless Chromium, real backend, fake camera):**
  * Dashboard: live picture from the real backend stream, door unlock through Manual Override with the MANUAL
    ALLOW recorded first, Lock now, alert-service tile.
  * Security Events: type and severity filters equal the API.
  * Analytics: Today / 90 days.
  * Every other page suite listed in README.
* **Real models on sample photos (not a camera):** `docs/recognition.md`.
* **Not run:** Windows, a real webcam, real WhatsApp linking and delivery, real TextBee SMS delivery, the Cloudflare tunnel.
* **WhatsApp and approval links:** `tests/test_whatsapp.py` (bridge process with its test double), `test_notify.py`, `test_notify_setup.py`, `test_tunnel.py`; TextBee, fallback and the offline queue: `test_notify.py`, `test_notify_setup.py` (fake TextBee API, `tests/fake_textbee.py`); browser: `frontend/scripts/whatsapp-test.mjs` (31 checks).
