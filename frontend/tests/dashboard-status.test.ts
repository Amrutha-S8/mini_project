import { describe, expect, test } from "bun:test";
import { securityState, stageStatus, type DashboardData, type DashboardErrors } from "../src/dashboard/useDashboard";
import { MAX_RETRY_MS, POLL_MS, retryDelay } from "../src/lib/backend";
import type { DashboardSummaryDto, SecurityAnalysisDto } from "../src/api/types";

function summary(over: Partial<DashboardSummaryDto> = {}): DashboardSummaryDto {
  return {
    generated_at: 1, range: "today", since: 0,
    access: { total: 0, authorized: 0, denied: 0, suspicious: 0, hold: 0 }, alerts: 0,
    tamper: { total: 0, liveness_failed: 0, wrong_admin_tokens: 0 }, pending_holds: { count: 0, oldest_at: null },
    members: { total: 1, active: 1, enrolled: 1 },
    camera: { connected: true, sessions: 1, streaming: true, last_frame_at: 1, label: "Webcam" },
    recognition: { ready: true, reason: null, test_double: false, enrolled_faces: 1 },
    door: { state: "LOCKED", since: 0, unlocked_until: null, last_decision_id: null, virtual: true } as DashboardSummaryDto["door"],
    ...over,
  };
}
const analysis = (sev: string[] = []) => ({ findings: sev.map((s) => ({ severity: s })) }) as unknown as SecurityAnalysisDto;
const data = (s: DashboardSummaryDto | null, a: SecurityAnalysisDto | null = analysis()): DashboardData => ({ today: s, overview: s, analysis: a, recent: [] });
const noErr: DashboardErrors = { summary: null, overview: null, analysis: null, recent: null };

describe("dashboard security status", () => {
  test("Protected only when monitoring runs and nothing is wrong", () => {
    expect(securityState(true, data(summary()), noErr).state).toBe("protected");
  });
  test("never Protected without a camera or recognition", () => {
    expect(securityState(true, data(summary({ camera: { connected: false, sessions: 0, streaming: false, last_frame_at: null, label: null } })), noErr))
      .toMatchObject({ state: "unknown", text: "Not monitoring: camera disconnected" });
    expect(securityState(true, data(summary({ recognition: { ready: false, reason: "models missing", test_double: false, enrolled_faces: 0 } })), noErr).state).toBe("unknown");
    expect(securityState(true, data(summary({ camera: { connected: true, sessions: 1, streaming: false, last_frame_at: 1, label: null } })), noErr).text).toBe("Not monitoring: no camera frames");
  });
  test("Alert for medium findings, unknown faces and pending approvals", () => {
    expect(securityState(true, data(summary(), analysis(["medium"])), noErr).state).toBe("alert");
    expect(securityState(true, data(summary({ access: { total: 1, authorized: 0, denied: 0, suspicious: 1, hold: 0 } })), noErr).text).toBe("1 unknown face");
    expect(securityState(true, data(summary({ pending_holds: { count: 2, oldest_at: 1 } })), noErr).text).toBe("2 awaiting approval");
  });
  test("Critical for high findings or tampering", () => {
    expect(securityState(true, data(summary(), analysis(["high"])), noErr).state).toBe("critical");
    expect(securityState(true, data(summary({ tamper: { total: 1, liveness_failed: 1, wrong_admin_tokens: 0 } })), noErr).text).toBe("1 tampering event");
  });
  test("Offline only when the backend does not answer; a database problem is Unknown", () => {
    expect(securityState(false, data(null), noErr).state).toBe("offline");
    expect(securityState(true, data(null), { ...noErr, summary: "database" })).toMatchObject({ state: "unknown", text: "Database unavailable" });
    expect(securityState(null, data(null), noErr)).toMatchObject({ state: "unknown", text: "Checking…" });
  });
});

describe("3D stage status", () => {
  test("the scanning beam runs only with recognition on a streaming camera", () => {
    expect(stageStatus(true, summary(), null)).toMatchObject({ tone: "ok", scanning: true });
    expect(stageStatus(true, summary({ camera: { connected: false, sessions: 0, streaming: false, last_frame_at: null, label: null } }), null))
      .toMatchObject({ text: "Camera disconnected · Recognition ready", scanning: false });
    const down = stageStatus(true, summary({ recognition: { ready: false, reason: "cv2 missing", test_double: false, enrolled_faces: 0 } }), null);
    expect(down.scanning).toBe(false);
    expect(down.text).toContain("Recognition service unavailable: cv2 missing");
    expect(stageStatus(false, null, "offline").scanning).toBe(false);
    expect(stageStatus(true, summary({ recognition: { ready: true, reason: null, test_double: true, enrolled_faces: 1 } }), null).text).toContain("TEST DOUBLE");
  });
});

describe("backend retry timing", () => {
  test("steady while online, growing to 30 s while offline", () => {
    expect(retryDelay(0)).toBe(POLL_MS);
    expect(retryDelay(1)).toBe(5000);
    expect(retryDelay(2)).toBe(10000);
    expect(retryDelay(3)).toBe(20000);
    expect(retryDelay(9)).toBe(MAX_RETRY_MS);
  });
});
