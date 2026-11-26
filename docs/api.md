# Backend API (v1)

Base URL: `http://127.0.0.1:8000`. All bodies are JSON unless noted. Times are Unix seconds (float).

## Access control on the API itself

| Level | Who passes |
|---|---|
| public | anyone |
| reader | requests from the same machine (loopback), or `Authorization: Bearer <SHS_ADMIN_TOKEN>` |
| admin | `Authorization: Bearer <SHS_ADMIN_TOKEN>` only. Returns **503** if the token is not configured, **401** if it is wrong |

WebSockets accept loopback clients, or `?token=<SHS_ADMIN_TOKEN>`, and check `Origin` against `SHS_ALLOWED_ORIGINS`.
A rejected socket is closed with code 1008.

## REST

| Method | Path | Level | Purpose |
|---|---|---|---|
| GET | `/api/health` | public | Liveness check |
| GET | `/api/system/status` | reader | Vision readiness and reason, enrolled face count, door state, notification channels |
| GET | `/api/members` | admin | List members |
| POST | `/api/members` | admin | Create a member: `{"name", "relation"?, "schedule"?}`. Schedule: `{"days": [0-6, Mon=0], "start": "HH:MM", "end": "HH:MM"}` |
| GET | `/api/members/{id}` | admin | Member with enrolled faces |
| PATCH | `/api/members/{id}` | admin | Change `name`, `relation`, `active`, `schedule` |
| DELETE | `/api/members/{id}` | admin | Delete a member and their face embeddings |
| POST | `/api/members/{id}/faces` | admin | Enrol 1–10 photos (`multipart/form-data`, field `files`). Each photo must contain exactly one usable face. 503 if vision is unavailable |
| DELETE | `/api/members/{id}/faces/{face_id}` | admin | Remove one enrolled face |
| GET | `/api/access/decisions` | reader | `?limit&outcome=ALLOW\|DENY\|HOLD&pending_holds=true` |
| POST | `/api/access/holds/{id}/resolve` | admin | `{"action": "ALLOW"\|"DENY", "note"?}`. AccessEngine records a MANUAL decision; ALLOW unlocks the virtual door |
| GET | `/api/events` | reader | `?limit&since&type&before_id` |
| GET | `/api/events/{id}/snapshot` | reader | JPEG snapshot of an `unknown_person` event (404 if none) |
| GET | `/api/door` | reader | Virtual door state |
| POST | `/api/door/lock` | admin | Lock the virtual door now. There is **no unlock endpoint** |
| POST | `/api/notifications/test` | admin | Send a test WhatsApp/SMS message |

## WebSocket `/ws/camera`

1. Client sends JSON: `{"type": "hello", "camera_id": "front-door", "label", "width", "height", "fps"}` within 10 s.
2. Server replies: `{"type": "ready", "session", "camera_id", "vision": {"ready", "reason", "test_double"}, "enrolled_faces"}`.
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
`unknown_person`, `recognition_uncertain`, `access_decision`, `door_state`, `notification_sent`,
`notification_failed`, `notification_not_configured`, plus member and enrolment administration events.
