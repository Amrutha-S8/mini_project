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
  /** the pending approval request (an AccessEngine HOLD) */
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
export const WAITING_ADMIN = "WAITING FOR ADMIN APPROVAL";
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
  trustedWelcome: "Welcome back. You are authorized. The door is opening.",
  opened: "The door is open.",
  closed: "The door is now locked.",
  denied: "Access denied. The door remains locked.",
  unknown: "Unknown visitor detected.",
  waiting: "Please wait. Administrator approval is required.",
  scanning: "Please wait a moment. We are automatically capturing your photo.",
  captured: "Photo captured successfully. Please enter your name.",
  trustedRegistered: "Trusted Friend registration completed successfully.",
  approved: "Access approved. The door is opening.",
  rejected: "Access denied. The door remains locked.",
  expired: "Your access request has expired. The door remains locked.",
} as const;

export interface Phrase {
  /** what is said */
  text: string;
  /** what it is about: the same subject is not repeated within the repeat window */
  subject: string;
  /** stable request / workflow id (used so one access request never repeats or replays after resolved/expired) */
  requestId?: string;
  /** announcement lifecycle role */
  kind?: "wait" | "decision" | "scan" | "door";
  /** explicit administrator decisions / enrollment steps (kept for backwards compatibility) */
  priority?: "decision";
}

/**
 * Announcements for one backend event, in speaking order.
 * Only recorded AccessEngine decisions, door state transitions, and Trusted Friend milestones are announced;
 * camera frame events never trigger speech directly.
 */
export function phrasesFor(e: EventDto, doorWasOpen: boolean): Phrase[] {
  const d = (e.data ?? {}) as Partial<DecisionDto> & {
    step?: string;
    state?: string;
    hold_id?: number;
    enrollment_id?: number;
    request_id?: number;
  };
  if (e.type === "door_state") {
    if (d.state === "LOCKED" && doorWasOpen) return [{ text: PHRASES.closed, subject: "door", kind: "door" }];
    return [];
  }
  if (e.type === "guest") {
    if (d.step === "trusted_scan_started") {
      const req = d.hold_id ? `hold:${d.hold_id}` : `enr:${d.enrollment_id ?? e.id}`;
      return [{ text: PHRASES.scanning, subject: req, requestId: req, kind: "scan", priority: "decision" }];
    }
    if (d.step === "trusted_registered") {
      const req = d.hold_id ? `hold:${d.hold_id}` : `enr:${d.enrollment_id ?? e.id}`;
      return [{ text: PHRASES.trustedRegistered, subject: req, requestId: req, kind: "decision", priority: "decision" }];
    }
    if (d.step === "rejected") {
      const req = `visitor:${d.request_id ?? ""}`;
      return [{ text: PHRASES.rejected, subject: req, requestId: req, kind: "decision", priority: "decision" }];
    }
    return [];
  }
  if (e.type === "visitor") {
    const req = `visitor:${d.request_id ?? ""}`;
    if (d.step === "approval_needed") return [{ text: PHRASES.waiting, subject: req, requestId: req, kind: "wait" }];
    if (d.step === "expired") return [{ text: PHRASES.expired, subject: req, requestId: req, kind: "decision" }];
    return [];
  }
  if (e.type !== "access_decision" || !d.outcome) return [];
  const who = whoOf(d as DecisionDto);
  const subject = who ? `person:${who}` : `unknown:${e.camera_id ?? ""}`;
  if (d.outcome === "ALLOW") {
    const req = d.parent_id ? `hold:${d.parent_id}` : undefined;
    if (d.kind === "AUTO" && d.guest_id) {
      return [{ text: PHRASES.trustedWelcome, subject: `trusted:${d.guest_id}`, kind: "decision", priority: "decision" }];
    }
    if (d.kind === "AUTO" && who) {
      return [{ text: PHRASES.welcome(d.guest_name ?? d.member_name ?? who), subject, kind: "decision", priority: "decision" }];
    }
    if (d.kind === "MANUAL" && (d.parent_id || d.evidence === "homeowner")) {
      return [{ text: PHRASES.approved, subject: `approved:${d.parent_id ?? e.decision_id ?? d.id ?? ""}`, requestId: req, kind: "decision", priority: "decision" }];
    }
    return [{ text: PHRASES.opened, subject: "door", kind: "door" }]; // manual override
  }
  if (d.outcome === "HOLD" && d.kind === "AUTO") {
    const holdId = e.decision_id ?? d.id ?? "";
    const req = `hold:${holdId}`;
    if (isUnknown(d as DecisionDto)) {
      // Unknown visitor appears: announce detection once, then approval waiting once, then stay silent while waiting.
      return [
        { text: PHRASES.unknown, subject: req, requestId: req, kind: "wait" },
        { text: PHRASES.waiting, subject: req, requestId: req, kind: "wait" },
      ];
    }
    return [{ text: PHRASES.waiting, subject: req, requestId: req, kind: "wait" }];
  }
  if (d.outcome === "DENY") {
    if (d.kind === "TIMEOUT") {
      const req = `hold:${d.parent_id}`;
      return [{ text: PHRASES.expired, subject: req, requestId: req, kind: "decision" }];
    }
    if (d.kind === "MANUAL") {
      const req = `hold:${d.parent_id ?? e.decision_id ?? d.id ?? ""}`;
      return [{ text: PHRASES.rejected, subject: req, requestId: req, kind: "decision", priority: "decision" }];
    }
    if (d.kind === "AUTO" && who) return [{ text: PHRASES.denied, subject, kind: "decision" }];
  }
  return [];
}

/** Single-phrase helper (returns the primary announcement for an event, or null). */
export function phraseFor(e: EventDto, doorWasOpen: boolean): Phrase | null {
  const list = phrasesFor(e, doorWasOpen);
  return list.length ? list[0] : null;
}
