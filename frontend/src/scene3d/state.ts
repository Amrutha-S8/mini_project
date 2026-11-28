/**
 * Interface for the separate Spline 3D entrance simulation (built by another team member).
 *
 * The scene is a VIEW of the backend's real state. It receives a DoorSceneState and draws it. It gets no API
 * client, no admin token and no callbacks that reach the backend, so it cannot lock, unlock or decide anything.
 *
 * Backend facts (from GET /api/door and /ws/events):
 *   door LOCKED | UNLOCKED (virtual door, AccessEngine's recorded ALLOW is the only way to UNLOCKED)
 *   latest access decision ALLOW | DENY | HOLD with the member name or "Unknown visitor"
 *   relock time (unlocked_until)
 * Visual states derived from those facts:
 *   CLOSED   door LOCKED
 *   OPENING  first TRANSITION_MS after the backend reported UNLOCKED (animation only; the door is already unlocked)
 *   OPEN     UNLOCKED afterwards
 *   CLOSING  first TRANSITION_MS after the backend reported LOCKED again
 *   OFFLINE  backend unreachable: always drawn closed
 * DENY and HOLD never produce OPEN or OPENING: the door state comes only from the backend, never from the decision.
 */
import type { DoorDto, EventDto } from "../api/types";

export type DoorVisualState = "OPEN" | "CLOSED" | "OPENING" | "CLOSING" | "OFFLINE";
export type SceneDecision = "ALLOW" | "DENY" | "HOLD";

export interface DoorSceneState {
  /** what to draw */
  visual: DoorVisualState;
  /** true only for OPEN / OPENING */
  doorOpen: boolean;
  /** backend door state; null when offline or not loaded */
  backendDoor: "LOCKED" | "UNLOCKED" | null;
  /** latest AccessEngine decision, if any in the last DECISION_SHOW_MS */
  decision: SceneDecision | null;
  decisionId: number | null;
  /** member name, "Unknown visitor", "Recognition uncertain", or "Homeowner (manual override)" */
  personLabel: string | null;
  /** seconds until automatic relock while open; null when not counting down */
  relockInSeconds: number | null;
  offline: boolean;
  /** unix ms of the backend fact this state is based on */
  updatedAt: number;
}

export interface SceneFacts {
  online: boolean;
  door: DoorDto | null;
  /** when the current door state was first seen by this page (unix ms) */
  doorSeenAt: number;
  /** the state before the last change, to tell CLOSING from CLOSED */
  previousDoor: "LOCKED" | "UNLOCKED" | null;
  lastDecision: { id: number; outcome: SceneDecision; label: string; at: number } | null;
}

export const TRANSITION_MS = 1200;
export const DECISION_SHOW_MS = 15000;

export function sceneState(f: SceneFacts, now: number): DoorSceneState {
  const base = {
    decision: null as SceneDecision | null, decisionId: null as number | null, personLabel: null as string | null,
  };
  if (f.lastDecision && now - f.lastDecision.at <= DECISION_SHOW_MS) {
    base.decision = f.lastDecision.outcome;
    base.decisionId = f.lastDecision.id;
    base.personLabel = f.lastDecision.label;
  }
  if (!f.online || !f.door) {
    return { visual: "OFFLINE", doorOpen: false, backendDoor: null, relockInSeconds: null, offline: true, updatedAt: f.doorSeenAt, ...base };
  }
  const fresh = now - f.doorSeenAt < TRANSITION_MS;
  const unlocked = f.door.state === "UNLOCKED";
  const visual: DoorVisualState = unlocked ? (fresh && f.previousDoor === "LOCKED" ? "OPENING" : "OPEN")
    : fresh && f.previousDoor === "UNLOCKED" ? "CLOSING" : "CLOSED";
  const relock = unlocked && f.door.unlocked_until ? Math.max(0, Math.ceil(f.door.unlocked_until - now / 1000)) : null;
  return { visual, doorOpen: visual === "OPEN" || visual === "OPENING", backendDoor: f.door.state, relockInSeconds: relock, offline: false,
    updatedAt: f.door.since * 1000, ...base };
}

/** Decision label from an access_decision event (same wording as the rest of the app). */
export function decisionFromEvent(ev: EventDto): SceneFacts["lastDecision"] {
  if (ev.type !== "access_decision" || ev.decision_id === null) return null;
  const d = ev.data ?? {};
  const outcome = d.outcome as SceneDecision;
  if (outcome !== "ALLOW" && outcome !== "DENY" && outcome !== "HOLD") return null;
  const name = (d.member_name as string | null) ?? null;
  const reason = String(d.reason ?? "");
  const label = d.kind === "MANUAL" && !d.parent_id ? "Homeowner (manual override)"
    : outcome === "HOLD" && reason.startsWith("recognition uncertain") ? "Recognition uncertain"
    : name ?? (d.member_id ? `Member #${d.member_id}` : "Unknown visitor");
  return { id: ev.decision_id, outcome, label, at: ev.created_at * 1000 };
}

/** Apply a door_state event to the facts (the event carries the new state). */
export function applyDoorEvent(f: SceneFacts, ev: EventDto, now: number): SceneFacts {
  if (ev.type !== "door_state") return f;
  const state = ev.data?.state === "UNLOCKED" ? "UNLOCKED" : "LOCKED";
  const prev = f.door?.state ?? null;
  const door: DoorDto = { ...(f.door ?? { unlocked_until: null, last_decision_id: null, virtual: true }), state, since: ev.created_at,
    last_decision_id: ev.decision_id ?? f.door?.last_decision_id ?? null,
    unlocked_until: state === "UNLOCKED" ? (f.door?.relock_seconds && f.door.auto_relock !== false ? ev.created_at + f.door.relock_seconds : null) : null };
  return { ...f, door, previousDoor: prev, doorSeenAt: prev === state ? f.doorSeenAt : now };
}
