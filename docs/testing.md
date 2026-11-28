# Testing report (28 Nov 2026)

Environment: Linux sandbox, Python 3.11, headless Chromium with a fake camera. No PyPI (no numpy, OpenCV, ONNX
Runtime), no internet, no webcam, no Twilio account, no language model. Everything marked MOCK below is a test
double that lives only under `backend/tests/` or `frontend/scripts/`.

## Automated results

| Suite | Command | Result |
|---|---|---|
| Backend unit + API + database + security | `python -m pytest -q tests` | 153 passed, 1 skipped (`test_vision_runtime.py`: needs the real models) |
| of which AI Security Intelligence | `tests/test_intel.py` | 20 passed |
| Frontend type check | `bunx tsc --noEmit --noUnusedLocals` | clean |
| Frontend unit | `bun test tests` | 72 passed |
| Dashboard / Access Management / Security Events / Analytics / Settings (browser, real backend) | `.vt` suites | 22/22, 31/31, 38/38, 77/77, 51/51 |
| Page 4 AI integration (browser, real backend, MOCK LLM server over HTTP) | `scripts/intel-test.mjs` | 23/23 |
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
| Old database upgraded in place | `test_access_management.py::test_existing_v1_database_is_upgraded_in_place` |

## Needs the Windows laptop (not verified here)

Real webcam; model loading and real recognition; threshold calibration; a real language model (Ollama or cloud);
neural embeddings; WhatsApp/SMS delivery; phone access over the home network; the full Windows install.
Liveness detection is not implemented.
