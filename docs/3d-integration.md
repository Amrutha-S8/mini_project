# Integrating the Spline 3D entrance scene

The 3D scene is a **view** of the backend's real door. It cannot control anything.

```tsx
import { DoorScene } from "./scene3d/DoorScene";
<DoorScene render={(s) => <SplineEntrance state={s} />} />   // or: const s = useDoorScene();
```

`render` receives a `DoorSceneState` (`frontend/src/scene3d/state.ts`):

| Field | Meaning |
|---|---|
| `visual` | `CLOSED` · `OPENING` · `OPEN` · `CLOSING` · `OFFLINE` |
| `doorOpen` | true only for `OPEN` / `OPENING` |
| `backendDoor` | `LOCKED` / `UNLOCKED` from the backend, `null` when offline |
| `decision`, `decisionId` | latest AccessEngine decision (`ALLOW`/`DENY`/`HOLD`) in the last 15 s |
| `personLabel` | member name, "Unknown visitor", "Recognition uncertain" or "Homeowner (manual override)" |
| `relockInSeconds` | countdown to automatic relock while open |
| `offline` | backend unreachable |

Rules (unit-tested in `frontend/tests/scene3d.test.ts`):

* The door state comes only from `GET /api/door` and `door_state` events. A decision never opens the door by itself.
* ALLOW → the backend unlocks → `OPENING` for 1.2 s, then `OPEN`. Auto-relock → `CLOSING` for 1.2 s, then `CLOSED`.
* DENY and HOLD stay `CLOSED`. Backend offline → `OFFLINE`, drawn closed.
* `OPENING`/`CLOSING` are animation states derived from real changes; the backend has no in-between state.
* The scene gets no API client, token or callbacks. If it throws, `DoorScene` renders nothing and the app continues.
* For a live camera image inside the scene, the host page (not the scene) requests a stream ticket with the admin
  token and passes the MJPEG URL in.
