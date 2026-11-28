/**
 * Guided multi-angle face scan: which angle comes next, and when a frame counts as captured.
 *
 * Pure logic (no DOM), so it is unit-tested. The backend decides from the face landmarks whether a frame shows
 * one clear face turned the right way (POST /api/enroll/scan-check). A frame is kept only after STEADY frames
 * in a row were accepted, so a head passing through an angle on its way somewhere else is not captured.
 */

export const SCAN_STEPS = ["front", "left", "right", "up", "down"] as const;
export type ScanAngle = (typeof SCAN_STEPS)[number];

export const STEADY = 2; // accepted frames in a row before an angle is captured
export const SLOW_AFTER_MS = 15000; // show extra tips when one angle takes longer than this

export const STEP_LABEL: Record<ScanAngle, string> = { front: "Front", left: "Left", right: "Right", up: "Up", down: "Down" };
export const STEP_PROMPT: Record<ScanAngle, string> = {
  front: "Look straight at the camera",
  left: "Turn your head slowly to your left",
  right: "Turn your head slowly to your right",
  up: "Tilt your head up slowly",
  down: "Tilt your head down slowly",
};

export interface ScanCheck {
  ok: boolean;
  hint: string;
  pitch: number | null;
  faces: number;
  test_double?: boolean;
}

export interface ScanState {
  step: number; // index into SCAN_STEPS; SCAN_STEPS.length when finished
  streak: number;
  frontPitch: number | null;
  captured: Partial<Record<ScanAngle, Blob>>;
  hint: string;
  stepStartedAt: number;
}

export function initialScan(now: number): ScanState {
  return { step: 0, streak: 0, frontPitch: null, captured: {}, hint: STEP_PROMPT.front, stepStartedAt: now };
}

export const currentAngle = (s: ScanState): ScanAngle | null => (s.step < SCAN_STEPS.length ? SCAN_STEPS[s.step] : null);
export const scanDone = (s: ScanState) => s.step >= SCAN_STEPS.length;

/** Apply the backend's answer for `frame` (the exact JPEG that was checked). */
export function applyCheck(s: ScanState, r: ScanCheck, frame: Blob, now: number): ScanState {
  const angle = currentAngle(s);
  if (!angle) return s;
  if (!r.ok) return { ...s, streak: 0, hint: r.hint };
  const streak = s.streak + 1;
  if (streak < STEADY) return { ...s, streak, hint: "Hold still…" };
  const next = s.step + 1;
  return {
    step: next,
    streak: 0,
    frontPitch: angle === "front" ? r.pitch : s.frontPitch, // up/down are judged against this person's straight-ahead value
    captured: { ...s.captured, [angle]: frame }, // the frame the backend accepted is the one that is enrolled
    hint: next < SCAN_STEPS.length ? STEP_PROMPT[SCAN_STEPS[next]] : "Face scan complete",
    stepStartedAt: now,
  };
}

/** The four non-front angles, in order, once the scan is complete. */
export function scanAngles(s: ScanState): Record<Exclude<ScanAngle, "front">, Blob> | null {
  const c = s.captured;
  return c.front && c.left && c.right && c.up && c.down ? { left: c.left, right: c.right, up: c.up, down: c.down } : null;
}

export const slow = (s: ScanState, now: number) => !scanDone(s) && now - s.stepStartedAt > SLOW_AFTER_MS;
