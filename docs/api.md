# Backend API (v1)

Base URL: `http://127.0.0.1:8000`. All bodies are JSON unless noted. Times are Unix seconds (float).

## Access control on the API itself

| Level | Who passes |
|---|---|
| public | anyone |
| reader | requests from the same machine (loopback), or `Authorization: Bearer <SHS_ADMIN_TOKEN>` |
| admin | `Authorization: Bearer <SHS_ADMIN_TOKEN>` only. Returns **503** if the token is not configured, **401** if it is wrong, **429** after 10 wrong tokens from one client within 5 minutes (for 5 minutes; logged as a `system` warning event) |

WebSockets accept loopback clients, or `?token=<SHS_ADMIN_TOKEN>` (also throttled; the value is redacted from the
server log), and check `Origin` against `SHS_ALLOWED_ORIGINS`. A rejected socket is closed with code 1008.

Every request must use an allowed Host name (`SHS_ALLOWED_HOSTS`, default `127.0.0.1`, `localhost`, `::1`), otherwise
**400 Invalid host header** (DNS-rebinding protection). Request bodies over 6 MB (60 MB for `/api/members/{id}/faces`)
are refused with **413** before they are read. `/docs`, `/redoc` and `/openapi.json` are disabled; this file is the
API description.

## REST

| Method | Path | Level | Purpose |
|---|---|---|---|
| GET | `/api/health` | public | Liveness check |
| GET | `/api/system/status` | reader | Vision readiness and reason, enrolled face count, door state, notification channels |
| GET | `/api/members` | reader | List members with `has_photo`, `enrolled` (has a face embedding), `face_count`, `enroll_error` |
| POST | `/api/members` | admin | Create a member: `{"name", "relation"?, "schedule"?}`. Schedule: `{"days": [0-6, Mon=0], "start": "HH:MM", "end": "HH:MM"}` |
| POST | `/api/members/register` | admin | Add Member form (`multipart/form-data`: `name`, `relation`, optional `photo`; for a face scan also `scan_left`, `scan_right`, `scan_up`, `scan_down`, with `photo` as the front view, checked like `PUT /face-scan` before the member is created). With face recognition running, a photo without exactly one usable face is rejected (422) and nothing is saved. Without it, the photo is saved and the member is not enrolled (`enroll_error` says why) |
| PUT | `/api/members/{id}/photo` | admin | Replace the profile photo (field `photo`, JPEG/PNG/WebP, max 5 MB). Enrolled photo is swapped atomically; a rejected photo keeps the old one |
| DELETE | `/api/members/{id}/photo` | admin | Remove the profile photo and its face embeddings, including a face scan (default avatar is shown) |
| POST | `/api/enroll/scan-check` | admin | Guided face scan, one frame (`multipart/form-data`: `frame`, `target` = front\|left\|right\|up\|down, `front_pitch` after the front step). Returns `{faces, ok, pose, yaw, pitch, hint, test_double}`. Stores nothing; 503 without face recognition |
| PUT | `/api/members/{id}/face-scan` | admin | Replace photo and face data with a five-angle scan (fields `front`, `left`, `right`, `up`, `down`). All five are checked first; 422 names the failing angle, 409 if the face is already enrolled as another member, and nothing changes |
| POST | `/api/members/{id}/enroll` | admin | Enrol the stored photo again (e.g. after face recognition became available). 503 if still unavailable |
| GET | `/api/members/{id}/photo` | reader | The stored photo. Photos live in `data/photos` with random names and are not served statically |
| GET | `/api/members/{id}` | admin | Member with enrolled faces |
| PATCH | `/api/members/{id}` | admin | Change `name`, `relation`, `active`, `schedule` |
| DELETE | `/api/members/{id}` | admin | Delete a member and their face embeddings |
| POST | `/api/members/{id}/faces` | admin | Enrol 1–10 photos (`multipart/form-data`, field `files`). Each photo must contain exactly one usable face. 503 if vision is unavailable |
| DELETE | `/api/members/{id}/faces/{face_id}` | admin | Remove one enrolled face |
| GET | `/api/access/decisions` | reader | `?limit&outcome=ALLOW\|DENY\|HOLD&pending_holds=true&before_id&since` |
| GET | `/api/access/stats` | reader | `?range=today\|week\|month` (laptop's local calendar). `{total, authorized, denied, suspicious, hold}`. One attempt = a decision that does not resolve an earlier HOLD; a resolved HOLD counts once under its final outcome. Suspicious = unknown person denied |
| POST | `/api/access/holds/{id}/resolve` | admin | `{"action": "ALLOW"\|"DENY", "note"?}`. AccessEngine records a MANUAL decision; ALLOW unlocks the virtual door. ALLOW is refused (409) while Manual Override is off |
| POST | `/api/access/manual-unlock` | admin | Manual override: `{"note": "reason (3-200 chars)"}`. AccessEngine records a MANUAL ALLOW, then unlocks; the homeowner is notified. 409 while Manual Override is off, and 409 while a visitor request waits for WhatsApp approval (it cannot be used to let a waiting visitor in). This is the only route that can lead to an unlock without camera evidence |
| GET | `/api/access/settings` | reader | `{face_access_enabled, manual_override_enabled, auto_relock_enabled, relock_seconds}` |
| PATCH | `/api/access/settings` | admin | Change any of the above (`relock_seconds` 3–300). Saved in SQLite, logged as `settings` events. Face access off: a recognised member gets HOLD instead of ALLOW. Auto relock off: the door stays unlocked until `POST /api/door/lock` |
| GET | `/api/events` | reader | `?limit&since&type&before_id` |
| GET | `/api/events/{id}/snapshot` | reader | JPEG snapshot of an `unknown_person` event (404 if none) |
| GET | `/api/door` | reader | Virtual door state, including `auto_relock` and `relock_seconds` |
| POST | `/api/door/lock` | admin | Lock the virtual door now. There is no direct door-unlock endpoint; see manual override above |
| POST | `/api/notifications/test` | admin | `?channel=whatsapp\|sms` (default: every channel that is on). Sends one test message per channel now, no retry. `results[]` with `status`: `not_configured` (with `missing`), `failed` (with redacted `errors`) or `submitted`. Later `sent` / `delivered` only from WhatsApp's acks or TextBee's message status |
| GET | `/api/notifications/config` | admin | `whatsapp` (link state, QR code while waiting, linked number masked), `textbee` (`enabled`, `api_key_set`, `device_id_set`, `device_id_tail`, last `check`, `queued`), `public` (approval-link address: `off` / `quick` tunnel / `fixed`), `hold_timeout_s`, `status`, `missing`, `latest_error`. Never returns the API key or device ID |
| GET | `/api/notifications/whatsapp` | admin | WhatsApp link: `state` (`off`, `unavailable`, `starting`, `qr`, `authenticating`, `ready`, `disconnected`, `failed`), `qr` (data URL), `linked_number`, `error`, `session` |
| POST | `/api/notifications/whatsapp/connect` \| `/reconnect` \| `/disconnect` | admin | Start WhatsApp Web (QR code when not linked), restart it with the saved session, or unlink and delete the session |
| GET | `/api/approvals/{token}` | admin | Read-only (opening a link or a WhatsApp preview decides nothing). The approval page for a signed link from the WhatsApp alert: visitor, time, camera, `state`, `remaining_s`, `result`, `used`. 404 invalid / forged, 410 expired |
| GET | `/api/approvals/{token}/photo` | admin | The visitor's photo (JPEG) |
| POST | `/api/approvals/{token}` | admin token, always | The ONLY way to answer a waiting request. `{action: approve\|reject}` must equal the action signed into the link (an Approve link cannot reject: 403). The admin token is required also on this laptop. Token `<hold>.<expiry>.<nonce>.<a\|r>.<HMAC-SHA256>`: forged, modified or replaced → 404, expired (2 min) → 410, already used → 409 (the first decision uses up both links of the request; atomic). Then AccessEngine `resolve_hold` (actor `admin (WhatsApp link)`) |
| POST | `/api/access/holds/{hold_id}/resolve` | closed | Always 410: requests are answered only with the WhatsApp link |
| PUT | `/api/notifications/config` | admin | Partial `{textbee_api_key, textbee_device_id, textbee_enabled: bool}`. Validated (422 with a plain reason), written to `backend/.env` (`TEXTBEE_API_KEY`, `TEXTBEE_DEVICE_ID`, `TEXTBEE_ENABLED`), read back to confirm, applied without a restart. Logged as a `settings` event with field **names** only |
| POST | `/api/notifications/textbee/check` | admin | Asks TextBee (`GET /gateway/devices`) whether the key works and the Android phone is registered and enabled: `{ok, detail, device, enabled, last_seen}`. Sends nothing |
| GET | `/api/notifications/history` | admin | Recent notification jobs `{items: [{channel, status: pending\|retrying\|sending\|submitted\|delivered\|failed\|interrupted, text, error, ...}], latest_error}` |
| GET | `/api/security/events` | reader | Security Events feed. `?range=today\|24h\|7d\|30d\|90d\|all\|custom(&from_ts&to_ts)&category=all\|access\|suspicious\|alerts\|notifications\|guests&member=<id>\|unknown&kind=granted\|denied\|unknown\|hold\|guest\|manual\|door\|camera\|system\|notify_failed&severity=info\|warning\|critical&q&page&page_size(≤100)&after_id`. The same filters apply to `/api/security/export.csv`. Returns `{items, total, page, page_size}`; decision events carry their current `hold_state`, notification events the `for_message` they were sent for. `alerts` also feeds the header bell |
| GET | `/api/security/events/{id}` | reader | One event with its AccessEngine decision, the HOLD chain (HOLD → resolution/expiry), door changes, notifications, linked camera snapshot, `findings` that include it, and a backend-written `similarity_note` |
| GET | `/api/security/summary` | reader | `?range=`. Attempt counts `{total, authorized, denied, suspicious, hold, pending_holds}` (same rules as `/api/access/stats`) |
| GET | `/api/security/analysis` | reader | `?range=`. Advisory analysis: `{threat_level, findings[], summary, method, advisory_only: true}`. Each finding has `severity`, `title`, `explanation` (why it was flagged), `recommendation`, `points`, evidence `decision_ids`/`event_ids`/`evidence_events` |
| GET | `/api/security/export.csv` | reader | Same filters as the feed, as CSV (max 10 000 rows). Cells starting with `= + - @` are prefixed with `'` so spreadsheets don't run them |

| GET | `/api/analytics` | reader | Page 5. `?range=today\|24h\|7d\|30d\|90d\|all\|custom` (default `7d`; custom needs `from_ts`, optional `to_ts`, at most 400 days) and filters `member=<id>\|g<guest id>\|guests\|unknown\|manual`, `outcome=allowed\|denied\|suspicious\|hold`, `q`. One report, from SQL over the recorded decisions and events: `totals`; `rates` (`success_pct` = allowed / all attempts × 100, `denial_pct`, `hold_pct`, `denominator`, `definition`; null without attempts); `trend[]` per hour (≤ 2 days, real 3600 s steps, so DST days have 23 / 25 buckets), day (≤ 62 days), week (≤ a year) or month, each with attempts, `alerts`/`alerts_high`, `guests`, `manual`; `by_hour[24]`, `by_weekday[7]`; `peak` (busiest hour / weekday, only with at least 20 attempts, else `sufficient: false`); `members[]` with `last_at`; `manual_overrides`; `repeated_failures`; `notifications` (submitted, delivered, failed, not_configured, retrying); `unknown_visitors` (attempts and visits: retries < 5 min apart = one visit); `guests`; `hold_outcomes`; `alerts`; `camera` (sessions, disconnects, frames, `online_s` / `offline_s` from session events, `unclosed_sessions`); `recognition`; `previous` (same filters, the period of the same length before; null for "all"). Attempts are AccessEngine decisions that do not resolve an earlier HOLD; camera, door and system events are never attempts. Every series adds up to `totals` (tested against independent SQL) |
| GET | `/api/analytics/export.csv` | reader | Same parameters. The same report as CSV: summary, previous period, trend, time of day, day of week, members, HOLD outcomes, and `figure` rows (rates, manual overrides, unknown faces, repeated failures, alerts, guests, notifications, camera time, filters). Values equal `/api/analytics` for the same request. Cells are escaped against spreadsheet formulas. `/api/analytics/report.pdf`: the same figures as a PDF |
| GET | `/api/dashboard/summary` | reader | `?range=today\|7d\|30d`. Dashboard counts, members, guests, camera, recognition, door, pending HOLDs, tampering and `notifications` (service connected per channel, chosen method, last result; no numbers or keys) |

| GET | `/api/settings` | reader | Page 6. Everything the Settings page shows: `access` (same as `/api/access/settings`), `door`, `alerts` (alert preferences), `camera` (`frame_rate`, live `status`, `vision`), `notifications` (`channels` whatsapp/sms connected yes/no, `recipient` masked to the last 4 digits, `last_delivery`, `status`), `admin` (`admin_token_set`, `allowed_origins`) and `system` values. It never contains a token, TextBee API key or full phone number (tested) |
| PATCH | `/api/settings/alerts` | admin | Partial `{alerts_enabled (main switch), method: "sms"\|"none" (SMS backup on / off; old "email" = off, "both" = on), whatsapp: bool, notify_unknown_person, notify_access_denied, notify_repeated_failures, notify_tampering (camera disconnected / covered), notify_system, notify_hold, notify_manual_override, notify_guests, notify_access_granted: bool, security_alert_level: "off"\|"high"\|"medium", cooldown_seconds: 30..3600}`. Decides which recorded events also send a WhatsApp / SMS. Events are always recorded. Each change is logged as a `settings` event |
| PATCH | `/api/settings/camera` | admin | `{frame_rate: 1..10}` frames per second Live Monitoring sends; sent to the browser in the `/ws/camera` `ready` message. Logged as a `settings` event |
| GET | `/api/settings/admin-check` | admin | `{ok: true}` when the token is accepted. Changes nothing; lets the Settings page verify the token in the tab |

All `/api/security/*` and `/api/analytics*` routes are read-only (GET), enforced by tests. Every `/api/settings/*` change needs the admin token,
and none of them can unlock the door or record an access decision (tested).

Settings stay in two places on purpose:
* `backend/.env` (read at startup, never returned by the API): admin token, TextBee API key and device ID, tunnel, recognition thresholds, HOLD timeout. The TextBee values can also be written from Settings (`PUT /api/notifications/config`). The WhatsApp login is in `data/whatsapp-session`, the approval-link key in `data/approval.key`.
* `settings` table (changed from the Settings page): `access.*` (face recognition, manual override, relock), `alerts.*` and `camera.*`.
Provider error text is stored with the TextBee API key, device ID and the homeowner's number replaced by `[redacted]` / masked. Analytics never decides access and never touches the door.

### Security analysis (`app/security/analysis.py`)

Deterministic pattern detection over recorded decisions and events. No model or network call is made. It flags
and explains; it never decides access, never writes `access_decisions`, and does not import AccessEngine or the
door. After each new decision, unknown person or failed notification it re-checks the last hour and logs new
medium/high findings once as `security_alert` events; `high` ones are also sent to the homeowner by WhatsApp / SMS.

| Finding | Severity | Rule |
|---|---|---|
| Repeated failed access attempts | high | ≥ 3 unknown faces denied within 10 min |
| Unknown visitor at night | medium | unknown face denied between 23:00 and 05:00 (not already in a burst) |
| Repeated uncertain recognition | medium | ≥ 3 HOLD decisions within 15 min |
| Registered member denied | medium (≥ 2) / low | recognised member denied (deactivated, outside schedule) within 30 min |
| Unusual access time | medium | member allowed at an hour that held ≤ 5 % of their visits in the previous 30 days (needs ≥ 10 visits) |
| Alerts could not be delivered | medium | `notification_failed` events |
| HOLD requests not answered | low | HOLDs that expired |
| Door unlocked by manual override | low | every manual override |
| WhatsApp / SMS not set up | low | alerts recorded as not sent |

## Camera view (MJPEG) and network

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/api/camera/stream-ticket?camera_id=front-door` | admin | `{ticket, expires_at, url, live}`; ticket = HMAC, 60 s to start, one camera |
| GET | `/api/camera/{id}/stream.mjpg?ticket=` | ticket (always, also on the laptop) | `multipart/x-mixed-replace`; newest frames from Live Monitoring at the configured fps; max 3 viewers, 10 min; 409 when the camera is not streaming; wrong tickets count toward the token throttle; `ticket=` is redacted from logs |

HTTPS: `python scripts/serve.py` with `SHS_SSL_CERTFILE`/`SHS_SSL_KEYFILE` (see `scripts/make_cert.py`).

## AI Security Intelligence (advisory only)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/intel/status` | reader | model/provider (never the key), knowledge-base size, last retrieval score, counts |
| GET | `/api/intel/investigations?limit&fingerprint&event_id` | reader | newest first |
| GET | `/api/intel/investigations/{id}` | reader | summary, explanation, recommendation, risk, rule severity, evidence ids, sources, tool trace, flags, model, status |
| POST | `/api/intel/investigations` `{fingerprint}` or `{event_id}` | admin | 202, runs in the background (`status: running`) |
| PATCH | `/api/intel/investigations/{id}` `{review_state: open\|reviewed\|dismissed}` | admin | dismissed ones leave the knowledge base |
| GET / POST | `/api/intel/reports` `{period: daily\|weekly}` | reader / admin | generated report text with sources |
| GET | `/api/intel/kb` · `/api/intel/kb/search?q=` · `/api/intel/kb/eval` | reader | documents, retrieval, hit@1 / hit@3 / MRR |
| POST | `/api/intel/kb/reindex` | admin | re-reads `backend/knowledge` |
| POST | `/api/intel/test` | admin | one fixed test sentence (+ one embedding if configured); 409 when no provider is configured; audited |
| GET | `/api/system/health` | reader | database, face recognition, notification channels, network facts |
| GET | `/api/system/logs` | admin | `audit_log` (admin changes, agent tool calls incl. refused ones) and system warnings |

Investigation `status`: `completed` (model answer, validated), `fallback` (rule-based summary; `error` says why),
`failed`, `running`.

## WebSocket `/ws/camera`

1. Client sends JSON: `{"type": "hello", "camera_id": "front-door", "label", "width", "height", "fps"}` within 10 s.
2. Server replies: `{"type": "ready", "session", "camera_id", "vision": {"ready", "reason", "test_double"}, "enrolled_faces", "frame_rate"}`. `frame_rate` is the saved Settings value; the browser sends frames at that rate.
3. Client sends binary frames: 8-byte big-endian header `uint32 seq, uint32 client_ms`, then JPEG bytes (max 2 MB).
   The frontend sends 640-px-wide frames, one in flight at a time.
4. Server replies to each frame:

```json
{
  "type": "detections", "seq": 12, "latency_ms": 41.3, "enrolled_faces": 5,
  "vision": {"ready": true, "reason": null, "test_double": false},
  "frame": {"w": 640, "h": 360},
  "faces": [{
    "track_id": 3, "box": [x, y, w, h],
    "status": "recognized | unknown | uncertain | analyzing",
    "reason": "...", "member": {"id": 1, "name": "...", "relation": "..."} ,
    "similarity": 0.62, "det_score": 0.91, "quality": {"ok": true, "reason": null},
    "decision": {"id": 7, "outcome": "ALLOW", "kind": "AUTO", ...} ,
    "last_decision": { ... }
  }]
}
```

`decision` is set only on the frame where AccessEngine made a new decision. When vision is unavailable the
reply is `{"type": "detections", "vision": {"ready": false, "reason": "..."}, "faces": []}`. Invalid frames
get `{"type": "error", "seq", "error"}`.

## WebSocket `/ws/events`

Server sends `{"type": "hello", "version"}`, then `{"type": "event", "event": {...}}` for every new event.

Event types: `camera_connected`, `camera_disconnected`, `face_detected`, `member_recognized`,
`unknown_person`, `recognition_uncertain`, `access_decision`, `door_state`, `security_alert`, `settings`, `system`,
`enrollment`, and the notification events `notification_accepted` (WhatsApp Web or TextBee accepted it), `notification_fallback` (sent by SMS because WhatsApp could not), `notification_sent`
(`data.delivery` = `delivered` when WhatsApp or TextBee reported it delivered),
`notification_unconfirmed` (no confirmation in time), `notification_failed`, `notification_not_configured`.
