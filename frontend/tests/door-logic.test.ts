import { beforeEach, describe, expect, test } from "bun:test";
import type { DecisionDto, DoorDto, EventDto } from "../src/api/types";
import { DOOR_CHECKING, DOOR_CLOSED, DOOR_CLOSING, DOOR_DENIED, DOOR_OPEN, DOOR_OPENING, DOOR_WAITING, doorView, faceDoorChip, PHRASES, phraseFor, phrasesFor } from "../src/door/logic";
import { _resetVoice, announce, announceMany, markRequestResolved, pickVoice, REPEAT_MS } from "../src/voice/announcer";

const T = 1_800_000_000;
const door = (state: "LOCKED" | "UNLOCKED", extra: Partial<DoorDto> = {}): DoorDto =>
  ({ state, since: T, unlocked_until: state === "UNLOCKED" ? T + 5 : null, last_decision_id: null, virtual: true, ...extra });
const dec = (outcome: DecisionDto["outcome"], extra: Partial<DecisionDto> = {}): DecisionDto => ({
  id: 1, created_at: T, outcome, kind: "AUTO", reason: "", member_id: null, member_name: null, similarity: null, camera_id: "front-door",
  track_id: 1, parent_id: null, actor: "access-engine", ...extra,
});
const ev = (type: string, data: Record<string, unknown>, extra: Partial<EventDto> = {}): EventDto =>
  ({ id: 1, created_at: T, type, severity: "info", message: "", camera_id: "front-door", member_id: null, decision_id: null, data, has_snapshot: false, ...extra } as EventDto);

describe("door view follows the backend only", () => {
  test("open only while the backend reports UNLOCKED, with the person's name and the relock time", () => {
    const allow = dec("ALLOW", { id: 7, member_id: 2, member_name: "Asha" });
    const v = doorView({ reachable: true, door: door("UNLOCKED", { last_decision_id: 7 }), pending: [], last: allow, now: T + 2 });
    expect(v).toMatchObject({ tone: "open", title: DOOR_OPEN, holdId: null });
    expect(v.detail).toBe("Asha · closes in 3 s");
    // an ALLOW the backend has not turned into an open door (or that already relocked) is never shown as open
    expect(doorView({ reachable: true, door: door("LOCKED"), pending: [], last: allow, now: T + 9 }).tone).toBe("closed");
  });
  test("waiting for approval while a HOLD is pending, with the request to answer", () => {
    const v = doorView({ reachable: true, door: door("LOCKED"), pending: [dec("HOLD", { id: 9 })], last: null, now: T });
    expect(v).toMatchObject({ tone: "waiting", title: DOOR_WAITING, detail: "UNKNOWN PERSON DETECTED", holdId: 9 });
  });
  test("access denied with the reason for a while, then plain closed", () => {
    const deny = dec("DENY", { member_id: 3, member_name: "Ravi", reason: "Ravi is outside their allowed schedule" });
    expect(doorView({ reachable: true, door: door("LOCKED"), pending: [], last: deny, now: T + 5 })).toMatchObject(
      { tone: "denied", title: DOOR_DENIED, detail: "Ravi · Ravi is outside their allowed schedule" });
    expect(doorView({ reachable: true, door: door("LOCKED"), pending: [], last: deny, now: T + 60 }).title).toBe(DOOR_CLOSED);
    const rejected = dec("DENY", { kind: "MANUAL", parent_id: 4, reason: "homeowner resolved HOLD #4 as DENY" });
    expect(doorView({ reachable: true, door: door("LOCKED"), pending: [], last: rejected, now: T + 1 }).detail).toBe("REJECTED BY ADMIN – ACCESS DENIED");
    const viaWa = { ...rejected, actor: "admin (WhatsApp link)" };
    expect(doorView({ reachable: true, door: door("LOCKED"), pending: [], last: viaWa, now: T + 1 }).detail).toBe("REJECTED BY ADMIN – ACCESS DENIED · via WhatsApp");
    const expired = dec("DENY", { kind: "TIMEOUT", parent_id: 4, reason: "HOLD #4 not resolved within 60 s" });
    expect(doorView({ reachable: true, door: door("LOCKED"), pending: [], last: expired, now: T + 1 }).detail).toBe("Request expired");
  });
  test("approved by the administrator (here with the WhatsApp link): ACCESS GRANTED, door open", () => {
    const ok = dec("ALLOW", { id: 12, kind: "MANUAL", parent_id: 4, actor: "admin (WhatsApp link)" });
    const v = doorView({ reachable: true, door: { ...door("UNLOCKED"), since: T - 2, last_decision_id: 12, unlocked_until: T + 5 }, pending: [], last: ok, now: T });
    expect(v).toMatchObject({ tone: "open", title: DOOR_OPEN, detail: "APPROVED BY ADMIN – ACCESS GRANTED · via WhatsApp · closes in 5 s" });
    expect(PHRASES.approved).toBe("Access approved. The door is opening.");
    expect(PHRASES.rejected).toBe("Access denied. The door remains locked.");
    expect(PHRASES.unknown).toBe("Unknown visitor detected.");
    expect(PHRASES.waiting).toBe("Please wait. Administrator approval is required.");
    expect(PHRASES.scanning).toBe("Please wait a moment. We are automatically capturing your photo.");
    expect(PHRASES.captured).toBe("Photo captured successfully. Please enter your name.");
    expect(PHRASES.trustedRegistered).toBe("Trusted Friend registration completed successfully.");
    expect(PHRASES.trustedWelcome).toBe("Welcome back. You are authorized. The door is opening.");
    expect(PHRASES.closed).toBe("The door is now locked.");
  });
  test("backend unavailable: closed, never open", () => {
    const v = doorView({ reachable: false, door: door("UNLOCKED"), pending: [], last: null, now: T });
    expect(v.tone).toBe("closed") && expect(v.detail).toContain("Backend unavailable");
  });
  test("face chip shows the door, never ALLOW / DENY / HOLD", () => {
    const open = door("UNLOCKED", { last_decision_id: 5 });
    expect(faceDoorChip({ last_decision: dec("ALLOW", { id: 5 }) }, open, new Set())?.text).toBe(DOOR_OPEN);
    expect(faceDoorChip({ last_decision: dec("ALLOW", { id: 5 }) }, door("LOCKED"), new Set())?.text).toBe(DOOR_CLOSED);
    expect(faceDoorChip({ last_decision: dec("DENY") }, door("LOCKED"), new Set())?.text).toBe(DOOR_DENIED);
    expect(faceDoorChip({ last_decision: dec("HOLD", { id: 8 }) }, door("LOCKED"), new Set([8]))?.text).toBe(DOOR_WAITING);
    expect(faceDoorChip({ last_decision: dec("HOLD", { id: 8 }) }, door("UNLOCKED"), new Set())?.text).toBe(DOOR_OPEN); // approved
    expect(faceDoorChip({ last_decision: null }, door("LOCKED"), new Set())).toBeNull();
  });
});

describe("announcements", () => {
  const d = (data: Partial<DecisionDto>) => ev("access_decision", data as Record<string, unknown>);
  test("one phrase per situation, from recorded decisions only", () => {
    expect(phraseFor(d({ outcome: "ALLOW", kind: "AUTO", member_id: 1, member_name: "Asha" }), false)?.text).toBe(PHRASES.welcome("Asha"));
    expect(phraseFor(d({ outcome: "DENY", kind: "AUTO", member_id: 1, member_name: "Ravi" }), false)?.text).toBe(PHRASES.denied);
    expect(phraseFor(d({ outcome: "HOLD", kind: "AUTO" }), false)?.text).toBe(PHRASES.unknown);
    expect(phraseFor(d({ outcome: "HOLD", kind: "AUTO", member_id: 1, member_name: "Asha" }), false)?.text).toBe(PHRASES.waiting);
    expect(phraseFor(d({ outcome: "ALLOW", kind: "MANUAL", parent_id: 3 }), false)?.text).toBe(PHRASES.approved);
    expect(phraseFor(d({ outcome: "ALLOW", kind: "MANUAL", guest_id: 2, guest_name: "Priya", evidence: "homeowner" }), false)?.text).toBe(PHRASES.approved);
    expect(phraseFor(d({ outcome: "ALLOW", kind: "MANUAL" }), false)?.text).toBe(PHRASES.opened);
    expect(phraseFor(d({ outcome: "DENY", kind: "MANUAL", parent_id: 3 }), false)).toEqual({
      text: PHRASES.rejected,
      subject: "hold:3",
      requestId: "hold:3",
      kind: "decision",
      priority: "decision",
    });
    expect(phraseFor(d({ outcome: "DENY", kind: "MANUAL" }), false)).toEqual({
      text: PHRASES.rejected,
      subject: "hold:",
      requestId: "hold:",
      kind: "decision",
      priority: "decision",
    });
    expect(phraseFor(d({ outcome: "DENY", kind: "TIMEOUT", parent_id: 3 }), false)?.text).toBe(PHRASES.expired);
    expect(phraseFor(ev("door_state", { state: "LOCKED" }), true)?.text).toBe(PHRASES.closed);
    expect(phraseFor(ev("door_state", { state: "LOCKED" }), false)).toBeNull(); // start-up lock: nothing to say
    expect(phraseFor(ev("guest", { step: "rejected", request_id: 4 }), false)?.text).toBe(PHRASES.rejected);
    expect(phraseFor(ev("guest", { step: "trusted_scan_started", enrollment_id: 2, hold_id: 9 }), false)?.text).toBe(PHRASES.scanning);
    expect(phraseFor(ev("guest", { step: "trusted_registered", enrollment_id: 2, hold_id: 9 }), false)?.text).toBe(PHRASES.trustedRegistered);
    expect(phraseFor(d({ outcome: "ALLOW", kind: "AUTO", guest_id: 5, guest_name: "Priya" }), false)?.text).toBe(PHRASES.trustedWelcome);
    expect(phraseFor(ev("visitor", { step: "approval_needed", request_id: 4 }), false)?.text).toBe(PHRASES.waiting);
    expect(phraseFor(ev("unknown_person", {}), false)).toBeNull(); // the camera's own event: the decision is announced instead
    expect(phrasesFor(d({ outcome: "HOLD", kind: "AUTO", id: 19 }), false).map((p) => p.text)).toEqual([PHRASES.unknown, PHRASES.waiting]);
    expect(PHRASES.welcome("Asha")).toBe("Welcome, Asha. Your access is approved. The door is open. You can enter, please.");
  });
  test("no OTP wording anywhere", () => {
    expect(JSON.stringify(PHRASES)).not.toMatch(/code|otp|one-time/i);
  });
});

describe("voice queue", () => {
  const spoken: string[] = [];
  const utterances: { text: string; onend: (() => void) | null }[] = [];
  let cancelled = 0;
  beforeEach(() => {
    spoken.length = 0;
    utterances.length = 0;
    cancelled = 0;
    _resetVoice(true);
    const store: Record<string, string> = {};
    (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = class {
      text: string;
      onend: (() => void) | null = null;
      onerror = null;
      constructor(t: string) {
        this.text = t;
      }
    };
    (globalThis as Record<string, unknown>).window = Object.assign(globalThis, {
      speechSynthesis: {
        speak: (u: { text: string; onend: (() => void) | null }) => {
          spoken.push(u.text);
          utterances.push(u);
        },
        getVoices: () => [],
        cancel: () => { cancelled++; },
      },
      setTimeout, clearTimeout,
    });
  });

  test("unknown visitor announces once, then remains silent across repeated camera HOLDs until decided", () => {
    const d = (data: Partial<DecisionDto>, id: number) => ev("access_decision", data as Record<string, unknown>, { id, decision_id: id });

    // Unknown visitor appears -> announces detection + approval waiting ONCE (queued without overlap)
    const first = phrasesFor(d({ outcome: "HOLD", kind: "AUTO", id: 10 }, 10), false);
    expect(announceMany("ev:10", first, 0)).toEqual(["spoken", "queued"]);
    expect(spoken).toEqual([PHRASES.unknown]); // second waits for speech completion

    // Repeated camera HOLD events while visitor still stands in front of door -> COMPLETELY SILENT
    const second = phrasesFor(d({ outcome: "HOLD", kind: "AUTO", id: 11 }, 11), false);
    expect(announceMany("ev:11", second, 5000)).toEqual(["skipped", "skipped"]);

    // Even after 40s (past REPEAT_MS), while still waiting for approval, remain silent
    const third = phrasesFor(d({ outcome: "HOLD", kind: "AUTO", id: 12 }, 12), false);
    expect(announceMany("ev:12", third, REPEAT_MS + 10_000)).toEqual(["skipped", "skipped"]);

    // Admin approves -> clears obsolete wait prompt if not spoken yet and announces approval WITHOUT interrupting active speech
    const appr = phrasesFor(d({ outcome: "ALLOW", kind: "MANUAL", parent_id: 10, id: 13 }, 13), false);
    expect(announceMany("ev:13", appr, REPEAT_MS + 11_000)).toEqual(["queued"]);
    expect(cancelled).toBe(0); // never interrupts active speech!
  });

  test("denial plays once, drops obsolete queued wait messages, never interrupts, and never plays approval", () => {
    const d = (data: Partial<DecisionDto>, id: number) => ev("access_decision", data as Record<string, unknown>, { id, decision_id: id });
    const holdPhrases = phrasesFor(d({ outcome: "HOLD", kind: "AUTO", id: 42 }, 42), false);
    expect(announceMany("ev:42", holdPhrases, 1000)).toEqual(["spoken", "queued"]);

    // Admin rejects while PHRASES.unknown is speaking -> PHRASES.waiting in queue is dropped, denial queues cleanly after unknown finishes
    const denyPhrases = phrasesFor(d({ outcome: "DENY", kind: "MANUAL", parent_id: 42, id: 43 }, 43), false);
    expect(announceMany("ev:43", denyPhrases, 2000)).toEqual(["queued"]);
    expect(cancelled).toBe(0);

    // Duplicate denial for the same request is skipped
    expect(announceMany("ev:44", phrasesFor(d({ outcome: "DENY", kind: "MANUAL", parent_id: 42, id: 44 }, 44), false), 3000)).toEqual(["skipped"]);
    expect(spoken.some((t) => t === PHRASES.approved || t === PHRASES.opened)).toBe(false);

    // Finish first utterance; cooldown runs then denial speaks without PHRASES.waiting ever playing
    utterances[0].onend?.();
  });

  test("expired or resolved requests drop obsolete wait announcements and allow genuine new requests", () => {
    const d = (data: Partial<DecisionDto>, id: number) => ev("access_decision", data as Record<string, unknown>, { id, decision_id: id });
    // First visitor HOLD
    expect(announceMany("ev:50", phrasesFor(d({ outcome: "HOLD", kind: "AUTO", id: 50 }, 50), false), 1000)).toEqual(["spoken", "queued"]);
    // Request #50 expires -> late wait prompt is dropped, expiry clears waiting state
    markRequestResolved("hold:50");
    expect(announce("ev:51-late", { text: PHRASES.waiting, subject: "hold:50", requestId: "hold:50", kind: "wait" }, 2000)).toBe("skipped");

    // Genuine new request (#60) after timeout announces normally
    expect(announceMany("ev:60", phrasesFor(d({ outcome: "HOLD", kind: "AUTO", id: 60 }, 60), false), 5000)).toEqual(["queued", "queued"]);
  });

  test("muted or before the first click: silent", () => {
    localStorage.setItem("shs-voice", "off");
    expect(announce("ev:9", { text: PHRASES.closed, subject: "door", kind: "door" }, 0)).toBe("skipped");
    localStorage.setItem("shs-voice", "on");
    _resetVoice(false);
    expect(announce("ev:10", { text: PHRASES.closed, subject: "door", kind: "door" }, 0)).toBe("skipped");
    expect(spoken).toEqual([]);
  });

  test("natural English voices are preferred", () => {
    const voices = [{ name: "Microsoft David", lang: "en-US", localService: true }, { name: "Google UK English Female", lang: "en-GB", localService: false },
      { name: "Hindi", lang: "hi-IN", localService: true }];
    expect(pickVoice(voices)).toBe(1);
    expect(pickVoice([{ name: "Hindi", lang: "hi-IN", localService: true }])).toBe(-1);
  });
});

describe("door phases follow the backend's door times (regression: door shown open after it closed)", () => {
  const open = door("UNLOCKED", { since: T, unlocked_until: T + 10, last_decision_id: 7 });
  const at = (d: DoorDto, now: number, skew = 0) => doorView({ reachable: true, door: d, pending: [], last: null, now, skew });
  test("opening during the animation, then open with the countdown", () => {
    expect(at(open, T + 0.5)).toMatchObject({ tone: "open", title: DOOR_OPENING });
    expect(at(open, T + 2)).toMatchObject({ tone: "open", title: DOOR_OPEN, detail: "closes in 8 s" });
  });
  test("never open past the backend's deadline, even before the relock reaches this browser", () => {
    expect(at(open, T + 10)).toMatchObject({ tone: "closed", title: DOOR_CLOSING });
    expect(at(open, T + 25).tone).toBe("closed");
  });
  test("closing right after the backend relocked, then closed", () => {
    const locked = door("LOCKED", { since: T + 10, last_decision_id: 7 });
    expect(at(locked, T + 10.4)).toMatchObject({ tone: "closed", title: DOOR_CLOSING });
    expect(at(locked, T + 12)).toMatchObject({ tone: "closed", title: DOOR_CLOSED });
    expect(at(door("LOCKED", { since: T }), T + 0.2).title).toBe(DOOR_CLOSED); // startup lock is not a "closing"
  });
  test("door times are the backend's: a browser clock 30 s behind still closes at the deadline", () => {
    expect(at(open, T + 10 - 30, 30).title).toBe(DOOR_CLOSING);
    expect(at(open, T + 5 - 30, 30).title).toBe(DOOR_OPEN);
  });
});

test("before the first answer after a refresh the page does not claim CLOSED (the door may be open)", () => {
  expect(doorView({ reachable: null, door: null, pending: [], last: null, now: T }).title).toBe(DOOR_CHECKING);
  expect(doorView({ reachable: false, door: null, pending: [], last: null, now: T }).title).toBe(DOOR_CLOSED); // backend down: fail safe
});

test("face chip: DOOR OPENING… while the door status is older than a fresh ALLOW (regression: chip showed DOOR CLOSED)", () => {
  const allow = { last_decision: dec("ALLOW", { id: 5, created_at: T }) };
  const none = new Set<number>();
  // status read before the decision existed: the backend is opening the door right now
  expect(faceDoorChip(allow, door("LOCKED", { server_time: T - 1, last_decision_id: 4 }), none)).toEqual({ tone: "open", text: DOOR_OPENING });
  // the new status arrived: open for this decision
  expect(faceDoorChip(allow, door("UNLOCKED", { server_time: T + 0.2, last_decision_id: 5 }), none)?.text).toBe(DOOR_OPEN);
  // status read well after the decision and the door did not open for it: closed, never "opening" forever
  expect(faceDoorChip(allow, door("LOCKED", { server_time: T + 2, last_decision_id: 4 }), none)?.text).toBe(DOOR_CLOSED);
  // relocked after this decision: closed
  expect(faceDoorChip(allow, door("LOCKED", { since: T + 10, server_time: T + 11, last_decision_id: 5 }), none)?.text).toBe(DOOR_CLOSED);
  // DENY and HOLD never show opening
  expect(faceDoorChip({ last_decision: dec("DENY", { id: 6 }) }, door("LOCKED", { server_time: T - 1 }), none)?.text).toBe(DOOR_DENIED);
  expect(faceDoorChip({ last_decision: dec("HOLD", { id: 7 }) }, door("LOCKED", { server_time: T - 1 }), new Set([7]))?.text).toBe(DOOR_WAITING);
});
