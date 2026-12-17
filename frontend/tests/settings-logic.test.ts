import { describe, expect, test } from "bun:test";
import { choices, deliveryText, durationText, emailError, normalizePhone, phoneError, RELOCK_CHOICES, serviceText } from "../src/settings/logic";
import type { NotifyStatus } from "../src/api/types";
import { backendLabel } from "../src/lib/backend";
import { isHealth } from "../src/api/client";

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

describe("relock choices", () => {
  test("5, 10, 30 and 60 seconds", () => {
    expect(RELOCK_CHOICES).toEqual([5, 10, 30, 60]);
  });
});

describe("phone and email", () => {
  test("Indian numbers default to +91; other countries need their code", () => {
    expect(normalizePhone("98123 45678")).toBe("+919812345678");
    expect(normalizePhone("+91 98123-45678")).toBe("+919812345678");
    expect(normalizePhone("+44 7700 900123")).toBe("+447700900123");
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("+91")).toBeNull();
  });
  test("errors only for something typed and wrong", () => {
    expect(phoneError("")).toBeNull();
    expect(phoneError("+91 98123 45678")).toBeNull();
    expect(phoneError("98abc")).toContain("country code");
    expect(emailError("")).toBeNull();
    expect(emailError("me@example.com")).toBeNull();
    expect(emailError("me@example")).toBe("Enter a valid email address");
    expect(emailError("a@b.com, c@d.com")).toBe("Enter a valid email address");
  });
});

describe("serviceText", () => {
  const base: NotifyStatus = { phone: true, method: "sms", ready: true, sms_service: true, sms: true, sms_on: true, sms_state: "ready",
    whatsapp_service: true, whatsapp_ready: true, whatsapp_on: true, whatsapp_state: "ready", whatsapp_link: "ready" };
  test("WhatsApp not linked: one plain line and the Connect link", () => {
    const t = serviceText({ ...base, whatsapp_service: false });
    expect(t).toEqual({ tone: "warn", text: "WhatsApp is not linked yet: connect it and scan the QR code.", connect: true });
    expect(t.text).not.toMatch(/MSG91|TEXTBEE_|SMTP|TWILIO|Meta|_/);
    // WhatsApp off: only the SMS service matters
    expect(serviceText({ ...base, whatsapp_on: false, sms_service: false }).connect).toBe(true);
    expect(serviceText({ ...base, whatsapp_on: false }).tone).toBe("ok");
  });
  test("a linked WhatsApp that is disconnected right now is shown as a problem", () => {
    expect(serviceText({ ...base, whatsapp_link: "disconnected" })).toMatchObject({ tone: "bad", connect: true });
    expect(serviceText({ ...base, whatsapp_link: "starting" }).tone).toBe("ok"); // reconnecting after a restart
  });
  test("SMS backup missing is mentioned, not hidden", () => {
    const t = serviceText({ ...base, sms_service: false, sms: false });
    expect(t.tone).toBe("warn");
    expect(t.text).toContain("SMS backup is not set up");
    expect(serviceText({ ...base, method: "none", sms_on: false, sms_service: false }).tone).toBe("ok"); // WhatsApp only
    expect(serviceText({ ...base, whatsapp_on: false, sms_on: false, method: "none" }).text).toContain("No channel is on");
  });
  test("delivery line names WhatsApp", () => {
    expect(deliveryText({ created_at: 1000, channel: "whatsapp", status: "delivered", event_id: 1, detail: null } as never, 1_000_500)).toBe("Delivered (WhatsApp) just now");
    expect(deliveryText({ created_at: 1000, channel: "whatsapp", status: "sent", event_id: 1, detail: null } as never, 1_000_500)).toBe("Sent (WhatsApp) just now, not delivered to the phone yet");
  });
  test("asks for the missing phone number", () => {
    expect(serviceText({ ...base, phone: false }).text).toContain("phone number");
  });
  test("never says delivered unless the provider said so", () => {
    expect(serviceText(base)).toMatchObject({ tone: "ok", text: "Connected. Send a test message to check it." });
    expect(serviceText({ ...base, sms_state: "ok", whatsapp_state: "ok" }).text).toBe("Connected. Alerts will be sent.");
    expect(serviceText({ ...base, sms_state: "error" }).tone).toBe("bad");
    expect(serviceText({ ...base, whatsapp_state: "error" }).tone).toBe("bad");
    expect(serviceText(undefined).text).toBe("Loading…");
  });
});

describe("deliveryText", () => {
  const now = 1_800_000_000_000;
  const d = (ago: number, channel: string, status: string) => ({ created_at: now / 1000 - ago, event_id: 1, channel, status, detail: null }) as never;
  test("Submitted / Sent / Delivered / Failed / Pending, never claiming more than confirmed", () => {
    expect(deliveryText(null, now)).toBe("No messages sent yet");
    expect(deliveryText(d(5, "none", "not_configured"), now)).toBe("Not sent just now: service not connected");
    expect(deliveryText(d(600, "sms", "failed"), now)).toBe("Failed (SMS) 10 min ago");
    expect(deliveryText(d(7200, "whatsapp", "submitted"), now)).toBe("Submitted (WhatsApp) 2 h ago, delivery not confirmed yet");
    expect(deliveryText(d(30, "sms", "submitted"), now)).toBe("Submitted (SMS) just now, delivery not confirmed yet");
    expect(deliveryText(d(30, "sms", "delivered"), now)).toBe("Delivered (SMS) just now");
    expect(deliveryText(d(30, "whatsapp", "read"), now)).toBe("Delivered and read (WhatsApp) just now");
    expect(deliveryText(d(5, "sms", "retrying"), now)).toBe("Pending (SMS) just now: retrying automatically");
    expect(deliveryText(d(5, "whatsapp", "skipped"), now)).toBe("Not sent just now: the request was already answered");
  });
});

describe("header backend status", () => {
  test("System Online only when the backend answered", () => {
    expect(backendLabel("online").text).toBe("System Online");
    expect(backendLabel("offline").text).toBe("Backend Offline");
    expect(backendLabel("checking").text).not.toContain("Online");
  });

  test("each dependent problem gets its own label; none of them is 'offline'", () => {
    expect(backendLabel("online", true, false).text).toBe("System Online · database unavailable");
    expect(backendLabel("online", true, true, false).text).toBe("System Online · admin token needed");
    expect(backendLabel("online", true, true, true, { ready: false, reason: "cv2 missing" })).toMatchObject({ text: "System Online · recognition off", tone: "warn" });
    expect(backendLabel("online", true, true, true, { ready: false, reason: "cv2 missing" }).help).toContain("cv2 missing");
    expect(backendLabel("online", true, true, true, { ready: true, reason: null }).text).toBe("System Online");
    // priority: database before token before live updates before recognition
    expect(backendLabel("online", false, false, false, { ready: false, reason: "x" }).text).toBe("System Online · database unavailable");
    expect(backendLabel("offline", true, true, true, { ready: true, reason: null }).text).toBe("Backend Offline");
  });

  test("only this backend's health answer counts as online", () => {
    expect(isHealth({ ok: true, version: "1.0", time: 1 })).toBe(true);
    expect(isHealth(null)).toBe(false); // another web server answered with an HTML page
    expect(isHealth({ ok: true })).toBe(false);
    expect(isHealth({ ok: "yes", version: "1.0" })).toBe(false);
  });

  test("a backend that answers but has no live updates is not called offline", () => {
    const l = backendLabel("online", false);
    expect(l.text).toBe("System Online · live updates off");
    expect(l.tone).toBe("warn");
    expect(l.help).toContain("websockets");
    expect(backendLabel("online", true).text).toBe("System Online");
    expect(backendLabel("offline", true).text).toBe("Backend Offline"); // a stale socket never makes it look online
  });
});
