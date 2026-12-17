import { describe, expect, test } from "bun:test";
import { applyCheck, canFinishEarly, currentAngle, initialScan, REQUIRED_STEPS, SCAN_STEPS, scanAngles, scanDone, slow, STEADY, SLOW_AFTER_MS, type ScanCheck } from "../src/access/scan";

const ok = (pitch: number | null = 0.61): ScanCheck => ({ ok: true, hint: "Hold still…", pitch, faces: 1 });
const no = (hint = "Turn your head slowly to your left"): ScanCheck => ({ ok: false, hint, pitch: 0.6, faces: 1 });
const blob = (s: string) => new Blob([s], { type: "image/jpeg" });

describe("guided face scan steps", () => {
  test("goes front, left, right, up, down, keeping the accepted frame of each", () => {
    let s = initialScan(0);
    expect(SCAN_STEPS).toEqual(["front", "left", "right", "up", "down"]);
    for (const angle of SCAN_STEPS) {
      expect(currentAngle(s)).toBe(angle);
      for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(angle === "front" ? 0.62 : 0.5), blob(`${angle}-${i}`), 1);
    }
    expect(scanDone(s)).toBe(true);
    expect(s.frontPitch).toBe(0.62); // only the front frame sets the straight-ahead value
    const a = scanAngles(s)!;
    expect(Object.keys(a)).toEqual(["left", "right", "up", "down"]);
    expect(s.captured.front).toBeDefined();
  });

  test("an angle needs several accepted frames in a row", () => {
    let s = initialScan(0);
    s = applyCheck(s, ok(), blob("a"), 1);
    expect(s.step).toBe(0);
    s = applyCheck(s, no("Look straight at the camera"), blob("b"), 2); // moved away: start counting again
    expect(s.streak).toBe(0);
    expect(s.hint).toBe("Look straight at the camera");
    s = applyCheck(s, ok(), blob("c"), 3);
    expect(s.step).toBe(0);
    s = applyCheck(s, ok(), blob("d"), 4);
    expect(s.step).toBe(1);
  });

  test("the backend's instruction is shown while the head is not there yet", () => {
    let s = initialScan(0);
    for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(), blob("f"), 1);
    s = applyCheck(s, no(), blob("x"), 2);
    expect(currentAngle(s)).toBe("left");
    expect(s.hint).toBe("Turn your head slowly to your left");
  });

  test("an incomplete scan has no angles to send", () => {
    let s = initialScan(0);
    for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(), blob("f"), 1);
    expect(scanAngles(s)).toBeNull();
  });

  test("up and down are optional: Finish now is offered only after front, left and right", () => {
    let s = initialScan(0);
    expect(REQUIRED_STEPS).toBe(3);
    for (const angle of SCAN_STEPS.slice(0, 2)) for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(), blob(angle), 1);
    expect(canFinishEarly(s)).toBe(false); // right is still missing
    expect(scanAngles(s)).toBeNull();
    for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(), blob("right"), 1);
    expect(canFinishEarly(s)).toBe(true);
    expect(Object.keys(scanAngles(s)!)).toEqual(["left", "right"]); // nothing invented for up / down
    for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(), blob("up"), 1);
    expect(Object.keys(scanAngles(s)!)).toEqual(["left", "right", "up"]);
    for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(), blob("down"), 1);
    expect(canFinishEarly(s)).toBe(false); // complete: nothing left to skip
  });

  test("tips appear when one angle takes long, and the timer restarts on each new angle", () => {
    let s = initialScan(0);
    expect(slow(s, SLOW_AFTER_MS - 1)).toBe(false);
    expect(slow(s, SLOW_AFTER_MS + 1)).toBe(true);
    for (let i = 0; i < STEADY; i++) s = applyCheck(s, ok(), blob("f"), 20000);
    expect(slow(s, 20000 + SLOW_AFTER_MS - 1)).toBe(false);
  });
});
