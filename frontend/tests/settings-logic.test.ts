import { describe, expect, test } from "bun:test";
import { choices, deliveryText, durationText, splitMissing } from "../src/settings/logic";
import { backendLabel } from "../src/lib/backend";

describe("choices", () => {
  test("keeps a saved value that is not one of the fixed choices", () => {
    expect(choices([5, 10, 30], 45)).toEqual([5, 10, 30, 45]);
    expect(choices([5, 10, 30], 10)).toEqual([5, 10, 30]);
  });
});

describe("durationText", () => {
  test("seconds, minutes and hours", () => {
    expect(durationText(5)).toBe("5 s");
    expect(durationText(90)).toBe("1 min 30 s");
    expect(durationText(120)).toBe("2 min");
    expect(durationText(3600)).toBe("1 h");
  });
});

describe("splitMissing", () => {
  test("shared Twilio values once, each channel's sender on its own row", () => {
    const all = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "HOMEOWNER_PHONE"];
    expect(splitMissing({ whatsapp: [...all, "TWILIO_WHATSAPP_FROM"], sms: [...all, "TWILIO_SMS_FROM"] })).toEqual({
      account: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"],
      own: { whatsapp: ["TWILIO_WHATSAPP_FROM"], sms: ["TWILIO_SMS_FROM"] },
    });
  });
  test("nothing missing", () => {
    expect(splitMissing({ whatsapp: [], sms: [] })).toEqual({ account: [], own: { whatsapp: [], sms: [] } });
  });
});

describe("deliveryText", () => {
  const now = 1_800_000_000_000;
  test("never claims a message was sent unless it was", () => {
    expect(deliveryText(null, now)).toBe("No messages attempted yet");
    expect(deliveryText({ created_at: now / 1000 - 5, event_id: null, channel: "none", status: "not_configured", detail: null }, now)).toBe("Not sent just now: not configured");
    expect(deliveryText({ created_at: now / 1000 - 600, event_id: 1, channel: "sms", status: "failed", detail: "HTTP 401" }, now)).toBe("Failed 10 min ago (SMS)");
    expect(deliveryText({ created_at: now / 1000 - 7200, event_id: 1, channel: "whatsapp", status: "sent", detail: null }, now)).toBe("Sent by WHATSAPP 2 h ago, delivery not confirmed");
    expect(deliveryText({ created_at: now / 1000 - 30, event_id: 1, channel: "sms", status: "accepted", detail: null }, now)).toBe("Queued at Twilio (SMS) just now, not confirmed yet");
    expect(deliveryText({ created_at: now / 1000 - 30, event_id: 1, channel: "sms", status: "delivered", detail: null }, now)).toBe("Delivered by SMS just now (confirmed by Twilio)");
  });
});

describe("header backend status", () => {
  test("System Online only when the backend answered", () => {
    expect(backendLabel("online").text).toBe("System Online");
    expect(backendLabel("offline").text).toBe("Backend Offline");
    expect(backendLabel("checking").text).not.toContain("Online");
  });
});

test("deliveryText: a scheduled retry is not reported as sent", () => {
  const t = deliveryText({ created_at: 1000, event_id: 1, channel: "none", status: "retrying", detail: "retry 1 of 3 in 30 s" } as never, 1000_000 + 5000);
  expect(t.startsWith("Not sent")).toBe(true);
  expect(t).toContain("retrying");
});
