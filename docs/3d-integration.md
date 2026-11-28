# Integrating the Spline 3D entrance scene

**Status: PENDING.** The Spline scene has not been supplied, so nothing is connected yet. The interface below is
implemented and unit-tested (`frontend/tests/scene3d.test.ts`); the app works without any scene.

## The contract

The scene is a **view** of the backend's real door. It receives one read-only object and draws it.

```tsx
import { DoorScene } from "./scene3d/DoorScene";
<DoorScene render={(s) => <SplineEntrance state={s} />} />      // or: const s = useDoorScene();
```

`DoorSceneState` (`frontend/src/scene3d/state.ts`):

| Field | Meaning |
|---|---|
| `visual` | `CLOSED` · `OPENING` · `OPEN` · `CLOSING` · `OFFLINE` |
| `doorOpen` | true only for `OPEN` / `OPENING` |
| `backendDoor` | `LOCKED` / `UNLOCKED` as reported by the backend, `null` when offline |
| `decision`, `decisionId` | latest AccessEngine decision (`ALLOW` / `DENY` / `HOLD`) in the last 15 s |
| `personLabel` | member name, "Unknown visitor", "Recognition uncertain" or "Homeowner (manual override)" |
| `relockInSeconds` | countdown to automatic relock while open |
| `offline` | backend unreachable |

## Where the state comes from

| Backend fact | Source | Visual |
|---|---|---|
| door LOCKED | `GET /api/door`, `door_state` events on `/ws/events` | `CLOSED` |
| door changed LOCKED → UNLOCKED (only after a recorded ALLOW) | `door_state` event | `OPENING` for 1.2 s, then `OPEN` |
| door changed UNLOCKED → LOCKED (auto-relock or Lock now) | `door_state` event | `CLOSING` for 1.2 s, then `CLOSED` |
| DENY or HOLD | `access_decision` event | stays `CLOSED` (a decision never moves the door) |
| backend unreachable | header health check / fetch failure | `OFFLINE`, drawn closed |

`OPENING`/`CLOSING` are animation states derived from real changes; the backend has no in-between state.

## Rules the scene must keep (checked by tests)

* It gets **no API client, no admin token and no callbacks**. `DoorScene.tsx` contains no admin/unlock/lock calls and
  calls `render(state)` with the state only; `state.ts` contains no network code.
* The door state comes only from the backend. Nothing the scene does can change it.
* If the scene throws, `DoorScene` renders nothing and the page keeps working.
* For a live camera picture inside the scene, the **host page** (not the scene) requests
  `POST /api/camera/stream-ticket` with the admin token and passes the one-time MJPEG URL in as a plain string.

## Steps when the scene arrives

1. Export the Spline scene (`.splinecode`) or the React component from Spline; put the file in `frontend/public/`.
2. Add `@splinetool/react-spline` (or the runtime) to `frontend/package.json` (the scene author's choice; nothing is
   installed now), `bun install`.
3. Write `SplineEntrance({ state })`: map `state.visual` to the scene's door animation (open/close/idle/offline),
   `state.personLabel` and `state.decision` to its text, `state.relockInSeconds` to a countdown. Use Spline variables
   or events; never pass anything else in.
4. Mount it where the 3D stage should appear (Dashboard centre stage, replacing `HologramStage`, only with your
   approval because it changes the approved Dashboard), wrapped in `<DoorScene render=... />`.
5. Test with the real backend: ALLOW → opens, then closes after the relock time; DENY and HOLD → stays closed;
   stop the backend → OFFLINE and closed. Run `bun test tests` and the Dashboard browser test.
