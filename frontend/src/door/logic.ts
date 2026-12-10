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
  /** the pending approval request (an AccessEngine HOLD), answered only from WhatsApp */
  holdId: number | null;
  /** when that request was made (unix seconds) */
  holdAt?: number | null;
}

export const DOOR_OPEN = "✓ DOOR OPEN";
export const DOOR_CLOSED = "🔒 DOOR CLOSED";
export const DOOR_OPENING = "DOOR OPENING…";
export const DOOR_CHECKING = "DOOR STATUS…";
export const DOOR_CLOSING = "DOOR CLOSING…";
/** how long the door animation takes (matches the CSS transition of the entrance scene) */
export const DOOR_TRANSITION_S = 1.1;
export const DOOR_WAITING = "🔒 DOOR CLOSED – WAITING FOR APPROVAL";
export const DOOR_DENIED = "🔒 DOOR CLOSED – ACCESS DENIED";
export const UNKNOWN_LABEL = "UNKNOWN PERSON DETECTED";
export const APPROVED_LABEL = "APPROVED BY ADMIN – ACCESS GRANTED";
export const REJECTED_LABEL = "REJECTED BY ADMIN – ACCESS DENIED";
/** approval happens only with the WhatsApp links on the administrator's phone: no local Approve / Reject */
export const WAITING_WHATSAPP = "WAITING FOR ADMIN APPROVAL VIA WHATSAPP";
/** " · via WhatsApp" when the administrator answered with the WhatsApp approval link */
const via = (d: Pick<DecisionDto, "actor"> | null | undefined) => (d && /whatsapp/i.test(d.actor ?? "") ? " · via WhatsApp" : "");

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
  /** backend clock minus this browser's clock, in seconds (from the door's server_time) */
  skew?: number;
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

export function doorView({ reachable, door, pending, last, now: clientNow, skew = 0 }: DoorInputs): DoorView {
  const now = clientNow + skew; // all door times are the backend's
  if (reachable === false || !door) {
    // backend unavailable: fail safe, closed. Not loaded yet (page just opened or refreshed): do not claim a state
    if (reachable === false) return { tone: "closed", title: DOOR_CLOSED, detail: "Backend unavailable: the door stays closed", holdId: null };
    return { tone: "closed", title: DOOR_CHECKING, detail: "Checking the door…", holdId: null };
  }
  if (door.state === "UNLOCKED" && door.unlocked_until !== null && now >= door.unlocked_until) {
    // the backend's deadline has passed: it relocks now (to about 50 ms); never shown as open past it
    return { tone: "closed", title: DOOR_CLOSING, detail: "relocking automatically", holdId: null };
  }
  if (door.state === "LOCKED" && door.last_decision_id !== null && now - door.since < DOOR_TRANSITION_S && now >= door.since - 1) {
    return { tone: "closed", title: DOOR_CLOSING, detail: "relocked", holdId: null };
  }
  if (door.state === "UNLOCKED") {
    const by = last && last.id === door.last_decision_id ? last : null;
    const who = by && by.kind === "MANUAL" && by.parent_id ? [whoOf(by), APPROVED_LABEL + via(by)].filter(Boolean).join(" · ")
      : whoOf(by) ?? (by?.kind === "MANUAL" ? "Opened by the administrator" : "");
    const left = door.unlocked_until ? Math.max(0, Math.ceil(door.unlocked_until - now)) : null;
    return { tone: "open", title: now - door.since < DOOR_TRANSITION_S ? DOOR_OPENING : DOOR_OPEN, detail: [who, left !== null ? `closes in ${left} s` : "stays open until locked"].filter(Boolean).join(" · "), holdId: null };
  }
  const hold = pending[0];
  if (hold) {
    const who = whoOf(hold);
    return { tone: "waiting", title: DOOR_WAITING, detail: who ? `${who}: recognition uncertain` : UNKNOWN_LABEL, holdId: hold.id, holdAt: hold.created_at };
  }
  if (last && last.outcome === "DENY" && now - last.created_at <= DENIED_SHOW_S) {
    const who = whoOf(last);
    const why = shortReason(last.reason);
    const kind = last.kind === "TIMEOUT" ? "Request expired" : last.kind === "MANUAL" ? REJECTED_LABEL + via(last) : null;
    return { tone: "denied", title: DOOR_DENIED, detail: [who, kind, kind ? null : why].filter(Boolean).join(" · "), holdId: null };
  }
  return { tone: "closed", title: DOOR_CLOSED, detail: "", holdId: null };
}

/** how long after an ALLOW the backend has unlocked the door (it unlocks right after recording the decision) */
const DOOR_STATUS_LAG_S = 0.5;

/** Text under a face box: the door, never ALLOW / DENY / HOLD. */
export function faceDoorChip(face: Pick<FaceDto, "last_decision">, door: DoorDto | null, pendingIds: Set<number>): { tone: DoorTone; text: string } | null {
  const d = face.last_decision;
  if (!d) return null;
  const open = door?.state === "UNLOCKED";
  if (d.outcome === "HOLD") {
    if (pendingIds.has(d.id)) return { tone: "waiting", text: DOOR_WAITING };
    return open ? { tone: "open", text: DOOR_OPEN } : { tone: "closed", text: DOOR_CLOSED };
  }
  if (d.outcome === "ALLOW") {
    if (open && door?.last_decision_id === d.id) return { tone: "open", text: DOOR_OPEN };
    // the ALLOW is newer than the door status this page holds (read before the decision existed): the door is being
    // opened by the backend right now, so do not claim CLOSED for the moment until the new status arrives
    if (door && door.last_decision_id !== d.id && typeof door.server_time === "number" && door.server_time < d.created_at + DOOR_STATUS_LAG_S) {
      return { tone: "open", text: DOOR_OPENING };
    }
    return { tone: "closed", text: DOOR_CLOSED };
  }
  return { tone: "denied", text: DOOR_DENIED };
}

/* ------------------------------------------------------------------ voice */

export const PHRASES = {
  welcome: (name: string) => `Welcome, ${name}. Your access is approved. The door is open. You can enter, please.`,
  opened: "The door is open.",
  closed: "The door is now closed. Thank you.",
  denied: "Sorry, your identity is recognized, but you are not eligible to enter. Please contact the administrator.",
  unknown: "Please wait. Your access is waiting for admin approval.",
  waiting: "Please wait while the administrator reviews your access request.",
  approved: "The admin has approved your access. The door is open. Please enter.",
  rejected: "Your access has been denied by the admin. Entry is not permitted.",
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
