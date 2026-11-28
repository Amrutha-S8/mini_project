import { describe, expect, test } from "bun:test";
import { applyDoorEvent, decisionFromEvent, sceneState, TRANSITION_MS, type SceneFacts } from "../src/scene3d/state";
import type { EventDto } from "../src/api/types";

const T = 1_800_000_000_000;
const door = (state: "LOCKED" | "UNLOCKED", since = T / 1000, until: number | null = null) =>
  ({ state, since, unlocked_until: until, last_decision_id: 7, virtual: true, auto_relock: true, relock_seconds: 5 });
const facts = (over: Partial<SceneFacts> = {}): SceneFacts => ({ online: true, door: door("LOCKED"), doorSeenAt: T, previousDoor: null, lastDecision: null, ...over });
const ev = (type: EventDto["type"], data: Record<string, unknown>, decision_id: number | null = 7, at = T / 1000): EventDto =>
  ({ id: 1, created_at: at, type, severity: "info", message: "", camera_id: null, member_id: null, decision_id, data, has_snapshot: false });

describe("3D door scene state", () => {
  test("offline is always drawn closed", () => {
    const s = sceneState(facts({ online: false, door: door("UNLOCKED") }), T);
    expect(s.visual).toBe("OFFLINE");
    expect(s.doorOpen).toBe(false);
  });
  test("locked door is CLOSED", () => expect(sceneState(facts(), T + 5000).visual).toBe("CLOSED"));
  test("ALLOW then UNLOCKED: OPENING, then OPEN with relock countdown, then CLOSING, CLOSED", () => {
    let f = facts();
    f = { ...f, lastDecision: decisionFromEvent(ev("access_decision", { outcome: "ALLOW", member_name: "Amrutha S", kind: "AUTO" }))! };
    f = applyDoorEvent(f, ev("door_state", { state: "UNLOCKED" }), T);
    expect(sceneState(f, T + 100).visual).toBe("OPENING");
    const open = sceneState(f, T + TRANSITION_MS + 10);
    expect(open.visual).toBe("OPEN");
    expect(open.relockInSeconds).toBe(4);
    expect(open.personLabel).toBe("Amrutha S");
    expect(open.decision).toBe("ALLOW");
    f = applyDoorEvent(f, ev("door_state", { state: "LOCKED" }, 7, T / 1000 + 5), T + 5000);
    expect(sceneState(f, T + 5100).visual).toBe("CLOSING");
    expect(sceneState(f, T + 5000 + TRANSITION_MS + 1).visual).toBe("CLOSED");
  });
  test("DENY and HOLD never open the door", () => {
    for (const outcome of ["DENY", "HOLD"]) {
      const f = facts({ lastDecision: decisionFromEvent(ev("access_decision", { outcome, member_name: null, reason: "recognition uncertain: 0.41" })) });
      const s = sceneState(f, T + 10);
      expect(s.visual).toBe("CLOSED");
      expect(s.doorOpen).toBe(false);
      expect(s.decision).toBe(outcome as "DENY" | "HOLD");
    }
    expect(decisionFromEvent(ev("access_decision", { outcome: "DENY", member_name: null }))!.label).toBe("Unknown visitor");
    expect(decisionFromEvent(ev("access_decision", { outcome: "HOLD", reason: "recognition uncertain: x" }))!.label).toBe("Recognition uncertain");
    expect(decisionFromEvent(ev("access_decision", { outcome: "ALLOW", kind: "MANUAL" }))!.label).toBe("Homeowner (manual override)");
  });
  test("old decisions are not shown", () => {
    const f = facts({ lastDecision: { id: 1, outcome: "DENY", label: "Unknown visitor", at: T } });
    expect(sceneState(f, T + 60_000).decision).toBe(null);
  });
  test("non-decision events are ignored", () => {
    expect(decisionFromEvent(ev("unknown_person", { outcome: "ALLOW" }))).toBe(null);
    expect(decisionFromEvent(ev("access_decision", { outcome: "UNLOCK" }))).toBe(null);
  });
});
