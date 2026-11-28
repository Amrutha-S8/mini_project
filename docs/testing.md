# Testing report (28 Nov 2026, after Stage 10)

Environment: Linux sandbox, Python 3.11, headless Chromium with a fake camera. No PyPI (no numpy, OpenCV, ONNX
Runtime), no internet, no webcam, no Twilio account, no language model. Everything marked MOCK below is a test
double that lives only under `backend/tests/` or `frontend/scripts/`.

## Automated results

| Suite | Command | Result |
|---|---|---|
| Backend unit + API + database + security | `python -m pytest -q tests` | 200 passed, 1 skipped (`test_vision_runtime.py`: needs the real models) |
| of which AI Security Intelligence | `tests/test_intel.py` | 23 passed |
| of which networking / search / notifications / anomaly / liveness / final audit | `test_network`, `test_security_search`, `test_notify_reliability`, `test_anomaly`, `test_liveness`, `test_final_audit` | 10 / 4 / 11 / 7 / 8 / 4 passed |
| Frontend type check | `bunx tsc --noEmit --noUnusedLocals` | clean |
| Frontend unit (incl. 3D scene state) | `bun test tests` | 79 passed |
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

Real webcam; model loading and real recognition; threshold calibration; liveness against a real printed photo
and phone screen (`scripts/liveness_probe.py`); a real language model (Ollama or cloud) and neural embeddings;
WhatsApp/SMS delivery (and snapshot media through a public https address); a real phone on the home network;
the full Windows install.
