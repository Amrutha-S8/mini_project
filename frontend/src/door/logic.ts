/**
 * What the virtual door shows, and what the voice says. Pure functions (unit-tested in tests/door-logic.test.ts).
 *
 * The backend is the only authority: "DOOR OPEN" is shown only while the backend reports the door UNLOCKED, which
 * happens only after AccessEngine recorded an ALLOW. ALLOW / DENY / HOLD stay internal (AccessEngine, records); the
 * screen shows the door. A backend that does not answer is shown as closed.
 */
import type { DecisionDto, DoorDto, EventDto, FaceDto } from "../api/types";

export type DoorTone = "open" | "closed" | "waiting" | "denied";

export interface DoorView {
  tone: DoorTone;
  /** e.g. "✓ DOOR OPEN", "🔒 DOOR CLOSED – WAITING FOR APPROVAL" */
  title: string;
  /** who / why, or "" */
  detail: string;
  /** the pending approval request (an AccessEngine HOLD) the homeowner can answer, if any */
  holdId: number | null;
}

export const DOOR_OPEN = "✓ DOOR OPEN";
export const DOOR_CLOSED = "🔒 DOOR CLOSED";
export const DOOR_WAITING = "🔒 DOOR CLOSED – WAITING FOR APPROVAL";
export const DOOR_DENIED = "🔒 DOOR CLOSED – ACCESS DENIED";
export const UNKNOWN_LABEL = "UNKNOWN PERSON DETECTED";

/** how long a refusal stays on screen as "ACCESS DENIED" before the plain "DOOR CLOSED" */
export const DENIED_SHOW_S = 20;

export interface DoorInputs {
  reachable: boolean | null;
  door: DoorDto | null;
  /** pending HOLDs from the backend, newest first */
  pending: DecisionDto[];
  /** the most recent recorded decision (any kind) */
  last: DecisionDto | null;
  /** unix seconds */
  now: number;
}

export function whoOf(d: Pick<DecisionDto, "member_name" | "guest_name"> | null | undefined): string | null {
  if (!d) return null;
  return d.member_name || (d.guest_name ? `${d.guest_name} (guest)` : null);
}

export const isUnknown = (d: Pick<DecisionDto, "member_id" | "member_name" | "guest_id" | "guest_name">) =>
  d.member_id == null && !d.member_name && d.guest_id == null && !d.guest_name;

/** The backend's AccessEngine reason without its technical prefix. */
export function shortReason(reason: string | null | undefined): string {
  const r = (reason ?? "").trim();
  return r.replace(/^(homeowner resolved HOLD #\d+ as DENY:?\s*)/i, "").replace(/^HOLD #\d+ not resolved within (\d+) s$/i, "no answer within $1 s");
}

export function doorView({ reachable, door, pending, last, now }: DoorInputs): DoorView {
  if (reachable === false || !door) {
    return { tone: "closed", title: DOOR_CLOSED, detail: reachable === false ? "Backend unavailable: the door stays closed" : "Checking the door…", holdId: null };
  }
  if (door.state === "UNLOCKED") {
    const by = last && last.id === door.last_decision_id ? last : null;
    const who = whoOf(by) ?? (by && by.kind === "MANUAL" && by.parent_id ? "Visitor approved by the administrator" : by?.kind === "MANUAL" ? "Opened by the administrator" : "");
    const left = door.unlocked_until ? Math.max(0, Math.ceil(door.unlocked_until - now)) : null;
    return { tone: "open", title: DOOR_OPEN, detail: [who, left !== null ? `closes in ${left} s` : "stays open until locked"].filter(Boolean).join(" · "), holdId: null };
  }
  const hold = pending[0];
  if (hold) {
    const who = whoOf(hold);
    return { tone: "waiting", title: DOOR_WAITING, detail: who ? `${who}: recognition uncertain` : UNKNOWN_LABEL, holdId: hold.id };
  }
  if (last && last.outcome === "DENY" && now - last.created_at <= DENIED_SHOW_S) {
    const who = whoOf(last);
    const why = shortReason(last.reason);
    const kind = last.kind === "TIMEOUT" ? "Request expired" : last.kind === "MANUAL" ? "Rejected by the administrator" : null;
    return { tone: "denied", title: DOOR_DENIED, detail: [who, kind, kind ? null : why].filter(Boolean).join(" · "), holdId: null };
  }
  return { tone: "closed", title: DOOR_CLOSED, detail: "", holdId: null };
}

/** Text under a face box: the door, never ALLOW / DENY / HOLD. */
export function faceDoorChip(face: Pick<FaceDto, "last_decision">, door: DoorDto | null, pendingIds: Set<number>): { tone: DoorTone; text: string } | null {
  const d = face.last_decision;
  if (!d) return null;
  const open = door?.state === "UNLOCKED";
  if (d.outcome === "HOLD") {
    if (pendingIds.has(d.id)) return { tone: "waiting", text: DOOR_WAITING };
    return open ? { tone: "open", text: DOOR_OPEN } : { tone: "closed", text: DOOR_CLOSED };
  }
  if (d.outcome === "ALLOW") return open && door?.last_decision_id === d.id ? { tone: "open", text: DOOR_OPEN } : { tone: "closed", text: DOOR_CLOSED };
  return { tone: "denied", text: DOOR_DENIED };
}

/* ------------------------------------------------------------------ voice */

export const PHRASES = {
  welcome: (name: string) => `Welcome, ${name}. Your access is approved. The door is open. You can enter, please.`,
  opened: "The door is open.",
  closed: "The door is now closed. Thank you.",
  denied: "Sorry, your identity is recognized, but you are not eligible to enter. Please contact the administrator.",
  unknown: "You are not registered in this system. Please wait while the administrator reviews your access request.",
  waiting: "Please wait while the administrator reviews your access request.",
  approved: "Your access has been approved. The door is open. You can enter, please.",
  rejected: "Sorry, your access request has been denied. You are not eligible to enter. Please contact the administrator.",
  expired: "Your access request has expired. The door will remain closed. Please contact the administrator.",
} as const;

export interface Phrase {
  /** what is said */
  text: string;
  /** what it is about: the same subject is not repeated within the repeat window */
  subject: string;
}

/**
 * The announcement for one backend event, or null. Only recorded AccessEngine decisions and real door changes are
 * announced, never a guess from the camera. `doorWasOpen`: the door state before this event (for "now closed").
 */
export function phraseFor(e: EventDto, doorWasOpen: boolean): Phrase | null {
  const d = (e.data ?? {}) as Partial<DecisionDto> & { step?: string; state?: string };
  if (e.type === "door_state") {
    if (d.state === "LOCKED" && doorWasOpen) return { text: PHRASES.closed, subject: "door" };
    return null;
  }
  if (e.type === "guest") {
    // the visitor's request at the door: rejected by the homeowner (approval with entry is an access_decision below)
    if (d.step === "rejected") return { text: PHRASES.rejected, subject: `visitor:${(d as { request_id?: number }).request_id ?? ""}` };
    return null;
  }
  if (e.type === "visitor") {
    if (d.step === "approval_needed") return { text: PHRASES.waiting, subject: `visitor:${(d as { request_id?: number }).request_id ?? ""}` };
    if (d.step === "expired") return { text: PHRASES.expired, subject: `visitor:${(d as { request_id?: number }).request_id ?? ""}` };
    return null;
  }
  if (e.type !== "access_decision" || !d.outcome) return null;
  const who = whoOf(d as DecisionDto);
  const subject = who ? `person:${who}` : `unknown:${e.camera_id ?? ""}`;
  if (d.outcome === "ALLOW") {
    if (d.kind === "AUTO" && who) return { text: PHRASES.welcome(d.guest_name ?? d.member_name ?? who), subject };
    if (d.kind === "MANUAL" && (d.parent_id || d.evidence === "homeowner")) return { text: PHRASES.approved, subject: `approved:${d.parent_id ?? e.decision_id}` };
    return { text: PHRASES.opened, subject: "door" }; // manual override
  }
  if (d.outcome === "HOLD" && d.kind === "AUTO") {
    // AccessEngine opens one approval request per visitor, so each request is announced once
    return { text: isUnknown(d as DecisionDto) ? PHRASES.unknown : PHRASES.waiting, subject: `hold:${e.decision_id ?? d.id}` };
  }
  if (d.outcome === "DENY") {
    if (d.kind === "TIMEOUT") return { text: PHRASES.expired, subject: `hold:${d.parent_id}` };
    if (d.kind === "MANUAL" && d.parent_id) return { text: PHRASES.rejected, subject: `hold:${d.parent_id}` };
    if (d.kind === "AUTO" && who) return { text: PHRASES.denied, subject };
  }
  return null;
}
