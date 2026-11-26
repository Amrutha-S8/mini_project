import { describe, expect, test } from "bun:test";
import type { AccessDecisionRow } from "../src/api/types";
import { decisionToActivity, enrollBadge, fmtWhen, statSlices } from "../src/access/logic";
import { checkFile, fitWithin } from "../src/access/photo";

const row = (o: Partial<AccessDecisionRow>): AccessDecisionRow => ({
  id: 1, created_at: 1_700_000_000, outcome: "ALLOW", kind: "AUTO", reason: "x", member_id: 1, member_name: "Amrutha S",
  similarity: 0.6, camera_id: "front-door", track_id: 1, parent_id: null, actor: "access-engine", hold_state: null, ...o,
});

describe("decisionToActivity", () => {
  test("texts and colours follow the recorded AccessEngine outcome", () => {
    expect(decisionToActivity(row({}))).toMatchObject({ title: "Amrutha S accessed the home", tone: "ok" });
    expect(decisionToActivity(row({ outcome: "DENY", member_id: null, member_name: null }))).toMatchObject({ title: "Unknown Person - Denied", tone: "alert" });
    expect(decisionToActivity(row({ outcome: "DENY", reason: "Amrutha S is outside their allowed schedule" }))).toMatchObject({ title: "Amrutha S - Denied", tone: "bad" });
    expect(decisionToActivity(row({ outcome: "DENY", kind: "TIMEOUT", parent_id: 3 })).title).toBe("Amrutha S - Hold expired, denied");
    expect(decisionToActivity(row({ kind: "MANUAL", member_id: null, member_name: null, actor: "homeowner" })).title).toBe("Door unlocked by manual override");
    expect(decisionToActivity(row({ kind: "MANUAL", parent_id: 3 })).title).toBe("Amrutha S let in by homeowner");
  });
  test("an uncertain HOLD never shows the closest guess as an identity", () => {
    const a = decisionToActivity(row({ outcome: "HOLD", reason: "recognition uncertain: similarity below", hold_state: "pending" }));
    expect(a).toMatchObject({ title: "Recognition uncertain - On Hold", tone: "hold", pendingHold: true });
    expect(a.title).not.toContain("Amrutha");
  });
  test("a HOLD because face access is off names the recognised member", () => {
    const a = decisionToActivity(row({ outcome: "HOLD", reason: "Amrutha S recognized, but face recognition access is turned off", hold_state: "expired" }));
    expect(a).toMatchObject({ title: "Amrutha S - Hold expired", pendingHold: false });
  });
});

describe("statSlices", () => {
  test("percentages add up to 100", () => {
    const s = statSlices({ total: 3, authorized: 1, denied: 1, suspicious: 1, hold: 0 });
    expect(s.map((x) => x.percent)).toEqual([34, 33, 33, 0]);
    expect(s.reduce((a, x) => a + x.percent, 0)).toBe(100);
  });
  test("reference example 20 / 3 / 1", () => {
    expect(statSlices({ total: 24, authorized: 20, denied: 3, suspicious: 1, hold: 0 }).map((x) => x.percent)).toEqual([83, 13, 4, 0]);
  });
  test("no attempts gives 0%", () => {
    expect(statSlices({ total: 0, authorized: 0, denied: 0, suspicious: 0, hold: 0 }).every((x) => x.percent === 0)).toBe(true);
  });
});

describe("enrollBadge", () => {
  test("Enrolled only with a stored face embedding", () => {
    expect(enrollBadge({ enrolled: true, has_photo: true, enroll_error: null }).label).toBe("Enrolled");
    expect(enrollBadge({ enrolled: false, has_photo: true, enroll_error: "face recognition unavailable: x" })).toMatchObject({ label: "Not enrolled", title: "face recognition unavailable: x" });
    expect(enrollBadge({ enrolled: false, has_photo: false, enroll_error: null }).title).toContain("add a photo");
  });
});

describe("fmtWhen", () => {
  const now = new Date(2026, 10, 26, 21, 30).getTime();
  test.each([
    [new Date(2026, 10, 26, 21, 15).getTime(), "Today, 21:15"],
    [new Date(2026, 10, 25, 19, 42).getTime(), "Yesterday, 19:42"],
    [new Date(2026, 10, 20, 7, 5).getTime(), "20 Nov, 07:05"],
  ])("%p -> %s", (ms, text) => expect(fmtWhen(ms, now)).toBe(text));
});

describe("photo checks", () => {
  test("type and size", () => {
    expect(checkFile({ name: "a.jpg", type: "image/jpeg", size: 1000 })).toBeNull();
    expect(checkFile({ name: "a.webp", type: "image/webp", size: 1000 })).toBeNull();
    expect(checkFile({ name: "a.gif", type: "image/gif", size: 1000 })).toContain("not a supported image");
    expect(checkFile({ name: "a.heic", type: "image/heic", size: 1000 })).toContain("not a supported image");
    expect(checkFile({ name: "a.jpg", type: "image/jpeg", size: 0 })).toContain("empty");
    expect(checkFile({ name: "a.jpg", type: "image/jpeg", size: 11 * 1024 * 1024 })).toContain("under 10 MB");
  });
  test("downscale keeps aspect ratio", () => {
    expect(fitWithin(4000, 3000)).toEqual({ w: 1280, h: 960 });
    expect(fitWithin(800, 600)).toEqual({ w: 800, h: 600 });
  });
});
