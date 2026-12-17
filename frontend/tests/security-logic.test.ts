import { describe, expect, test } from "bun:test";
import { eventRow, isAlert, isUnread, markAllRead, markRead, pageWindow, pct } from "../src/events/logic";
import { parseQuery } from "../src/lib/hooks";
import type { SecurityEventDto } from "../src/api/types";

const ev = (over: Partial<SecurityEventDto>): SecurityEventDto => ({
  id: 1, created_at: 1_700_000_000, type: "access_decision", severity: "info", message: "", camera_id: "front_door",
  member_id: null, decision_id: 1, data: null, has_snapshot: false, ...over,
});
const decision = (data: Record<string, unknown>, over: Partial<SecurityEventDto> = {}) => ev({ data, ...over });

describe("eventRow: AccessEngine decisions", () => {
  test("granted", () => {
    const r = eventRow(decision({ outcome: "ALLOW", kind: "AUTO", member_id: 2, member_name: "Rohan S", similarity: 0.812, reason: "Rohan S recognized" }));
    expect([r.title, r.who, r.details, r.badge]).toEqual(["Access Granted", "Rohan S", "Face recognized (0.81)", "ALLOW"]);
  });
  test("unknown face denied", () => {
    const r = eventRow(decision({ outcome: "DENY", kind: "AUTO", member_id: null, similarity: 0.11, reason: "unknown person: no match" }));
    expect([r.title, r.who, r.badge]).toEqual(["Access Denied", "Unknown Visitor", "DENY"]);
  });
  test("registered member denied keeps AccessEngine's reason", () => {
    const r = eventRow(decision({ outcome: "DENY", kind: "AUTO", member_id: 3, member_name: "Sneha R", reason: "Sneha R is outside their allowed schedule" }));
    expect(r.details).toBe("Is outside their allowed schedule");
  });
  test("pending vs resolved HOLD", () => {
    const d = { outcome: "HOLD", kind: "AUTO", member_id: 2, member_name: "Rohan S", similarity: 0.42, reason: "recognition uncertain: margin" };
    const pending = eventRow(decision(d, { hold_state: "pending" }));
    expect([pending.title, pending.who, pending.badge, pending.pending]).toEqual(["Access On Hold", "Possibly Rohan S", "HOLD", true]);
    const done = eventRow(decision(d, { hold_state: "resolved" }));
    expect(done.pending).toBe(false);
    expect(done.details).toContain("resolved");
  });
  test("HOLD resolutions, expiry and manual override", () => {
    expect(eventRow(decision({ outcome: "ALLOW", kind: "MANUAL", parent_id: 4, member_name: "Rohan S", reason: "x" })).title).toBe("HOLD Approved");
    expect(eventRow(decision({ outcome: "DENY", kind: "MANUAL", parent_id: 4, member_name: "Rohan S", reason: "x" })).title).toBe("HOLD Denied");
    expect(eventRow(decision({ outcome: "DENY", kind: "TIMEOUT", parent_id: 4, member_name: "Rohan S", reason: "x" })).title).toBe("HOLD Expired");
    // an unknown visitor's approval request: rejected, expired, approved, and while it waits
    expect(eventRow(decision({ outcome: "DENY", kind: "MANUAL", parent_id: 4, reason: "x" })).title).toBe("Visitor Rejected");
    expect(eventRow(decision({ outcome: "DENY", kind: "TIMEOUT", parent_id: 4, reason: "x" })).title).toBe("Approval Request Expired");
    expect(eventRow(decision({ outcome: "ALLOW", kind: "MANUAL", parent_id: 4, reason: "x" })).title).toBe("Visitor Approved");
    expect(eventRow(decision({ outcome: "HOLD", kind: "AUTO", reason: "unknown person, waiting for administrator approval: x" })).title).toBe("Unknown Person: Waiting for Approval");
    const m = eventRow(decision({ outcome: "ALLOW", kind: "MANUAL", parent_id: null, reason: "manual override by homeowner: plumber" }));
    expect([m.title, m.who, m.details]).toEqual(["Manual Override Unlock", "Homeowner", "Reason: plumber"]);
  });
});

describe("eventRow: other records", () => {
  test("security alert shows the finding", () => {
    const r = eventRow(ev({ type: "security_alert", severity: "critical", data: { kind: "repeated_denied", title: "Repeated failed access attempts", points: ["4 failed attempts in 2 min"], member_name: null } }));
    expect([r.title, r.who, r.details, r.badge]).toEqual(["Repeated failed access attempts", "Unknown Visitor", "4 failed attempts in 2 min", "ALERT"]);
  });
  test("notification history", () => {
    expect(eventRow(ev({ type: "notification_sent", data: { channel: "sms" }, for_message: "Unknown person detected" })).title).toBe("Alert Sent via SMS");
    expect(eventRow(ev({ type: "notification_sent", data: { channel: "sms", delivery: "delivered" } })).title).toBe("Alert Delivered via SMS");
    expect(eventRow(ev({ type: "notification_accepted", data: { channel: "whatsapp" } })).title).toBe("Alert Submitted (WhatsApp)");
    const nc = eventRow(ev({ type: "notification_not_configured", severity: "warning", for_message: "Unknown person detected" }));
    expect([nc.title, nc.badge]).toEqual(["Alert Not Sent", "WARN"]);
  });
});

describe("bell", () => {
  test("alert rule mirrors the backend", () => {
    expect(isAlert({ type: "unknown_person", severity: "critical" })).toBe(true);
    expect(isAlert({ type: "security_alert", severity: "warning" })).toBe(true);
    expect(isAlert({ type: "access_decision", severity: "info" })).toBe(false);
    expect(isAlert({ type: "notification_not_configured", severity: "warning" })).toBe(false);
    expect(isAlert({ type: "camera_disconnected", severity: "warning" })).toBe(false);
  });
  test("read state", () => {
    let s = { upTo: 0, ids: [] as number[] };
    expect(isUnread(5, s)).toBe(true);
    s = markRead(s, 5);
    expect(isUnread(5, s)).toBe(false);
    expect(isUnread(6, s)).toBe(true);
    s = markAllRead(s, [6, 9, 7]);
    expect([isUnread(9, s), isUnread(10, s), s.ids.length]).toEqual([false, true, 0]);
  });
});

describe("helpers", () => {
  test("percent never divides by zero", () => {
    expect(pct(6, 14)).toBe("43%");
    expect(pct(0, 0)).toBe("");
  });
  test("page window", () => {
    expect(pageWindow(1, 7)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(7, 7)).toEqual([3, 4, 5, 6, 7]);
    expect(pageWindow(2, 2)).toEqual([1, 2]);
    expect(pageWindow(1, 0)).toEqual([]);
  });
  test("route query", () => {
    expect(parseQuery("#/security-events?event=12&n=3")).toEqual({ event: "12", n: "3" });
    expect(parseQuery("#/security-events")).toEqual({});
  });
});
