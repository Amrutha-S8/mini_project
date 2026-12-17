import { describe, expect, test } from "bun:test";
import type { EventDto } from "../src/api/types";
import { describeCameraError, eventToActivity, faceStyle, mapBoxToView, packFrame, lowLightText } from "../src/live/logic";

const ev = (type: string, data: Record<string, unknown> = {}): EventDto =>
  ({ id: 1, type, created_at: 1_700_000_000, data } as unknown as EventDto);

describe("mapBoxToView (object-fit: cover)", () => {
  test("same aspect ratio scales linearly", () => {
    expect(mapBoxToView([64, 36, 128, 72], { w: 640, h: 360 }, { w: 1280, h: 720 })).toEqual({ left: 128, top: 72, width: 256, height: 144 });
  });
  test("taller view crops the sides and centres horizontally", () => {
    // 640x360 frame into 360x360 view: scale = 1, 140 px cropped from each side.
    const r = mapBoxToView([320, 0, 10, 10], { w: 640, h: 360 }, { w: 360, h: 360 });
    expect(r.left).toBe(180);
    expect(r.top).toBe(0);
  });
  test("wider view crops top and bottom", () => {
    const r = mapBoxToView([0, 180, 10, 10], { w: 640, h: 360 }, { w: 1280, h: 360 });
    expect(r.top).toBe(180); // scale 2, offY = -180, 180*2 - 180
  });
});

describe("faceStyle", () => {
  const q = { ok: true } as never;
  test("recognized is green with the member name", () => {
    const s = faceStyle({ status: "recognized", member: { name: "Amrutha" } as never, quality: q });
    expect(s).toMatchObject({ tone: "ok", label: "Amrutha" });
  });
  test("unknown is red 'Unknown Person'", () => {
    expect(faceStyle({ status: "unknown", member: null, quality: q })).toMatchObject({ tone: "bad", label: "Unknown Person" });
  });
  test("uncertain is yellow 'Recognition Uncertain'", () => {
    expect(faceStyle({ status: "uncertain", member: null, quality: q })).toMatchObject({ tone: "hold", label: "Recognition Uncertain" });
  });
  test("analyzing asks for a better pose when quality is poor", () => {
    expect(faceStyle({ status: "analyzing", member: null, quality: { ok: false } as never }).label).toBe("Hold still / face the camera");
  });
});

describe("eventToActivity", () => {
  test("access decisions name AccessEngine and use the backend's outcome", () => {
    expect(eventToActivity(ev("access_decision", { outcome: "ALLOW", member_name: "A" }))).toMatchObject({ text: "Access Granted · A (AccessEngine)", tone: "ok" });
    expect(eventToActivity(ev("access_decision", { outcome: "DENY" }))).toMatchObject({ text: "Access Denied · unknown person (AccessEngine)", tone: "bad" });
    expect(eventToActivity(ev("access_decision", { outcome: "HOLD", member_name: "A" }))?.tone).toBe("hold");
  });
  test("timestamps convert seconds to ms", () => {
    expect(eventToActivity(ev("unknown_person"))?.at).toBe(1_700_000_000_000);
  });
  test("door state and unconfigured notifications", () => {
    expect(eventToActivity(ev("door_state", { state: "UNLOCKED" }))).toMatchObject({ text: "Door unlocked (virtual)", tone: "ok" });
    expect(eventToActivity(ev("notification_not_configured"))?.text).toBe("Alert not sent: notifications not configured");
  });
  test("notification steps say only what the provider confirmed, with the reason for a failure", () => {
    expect(eventToActivity(ev("notification_accepted", { channel: "sms" }))?.text).toBe("Alert submitted by SMS: delivery not confirmed yet");
    expect(eventToActivity(ev("notification_sent", { channel: "sms", delivery: "delivered" }))?.text).toBe("Alert delivered by SMS (reported by TextBee)");
    const failed = { ...ev("notification_failed", { channel: "sms" }), message: "Alert not delivered by SMS (TextBee rejected the API key (create a new key in the TextBee dashboard))" };
    expect(eventToActivity(failed)).toMatchObject({ text: "Alert not delivered by SMS: TextBee rejected the API key (create a new key in the TextBee dashboard)", tone: "hold" });
    const fb = { ...ev("notification_failed", { channel: "sms" }), message: "Alert not delivered by SMS (the phone number was refused); sending it by Email instead" };
    expect(eventToActivity(fb)?.text).toBe("Alert not delivered by SMS: the phone number was refused");
  });
  test("unrelated event types are dropped", () => {
    expect(eventToActivity(ev("member_created"))).toBeNull();
  });
});

describe("packFrame", () => {
  test("8-byte big-endian header followed by the JPEG bytes", () => {
    const buf = packFrame(258, 0x01020304, new Uint8Array([0xff, 0xd8]).buffer);
    expect([...new Uint8Array(buf)]).toEqual([0, 0, 1, 2, 1, 2, 3, 4, 0xff, 0xd8]);
  });
  test("client time wraps to uint32", () => {
    const dv = new DataView(packFrame(1, 2 ** 32 + 5, new ArrayBuffer(0)));
    expect(dv.getUint32(4)).toBe(5);
  });
});

describe("describeCameraError", () => {
  test.each([
    ["NotAllowedError", "denied"],
    ["NotFoundError", "notfound"],
    ["NotReadableError", "busy"],
    ["InsecureContext", "insecure"],
    ["Weird", "other"],
  ])("%s -> %s", (name, kind) => {
    expect(describeCameraError({ name, message: "x" }).kind).toBe(kind as never);
  });
});

describe("quality labels on the face box", () => {
  test("the backend's reason becomes a short instruction", async () => {
    const { qualityLabel } = await import("../src/live/logic");
    expect(qualityLabel("face too small (30 px): move closer")).toBe("Move closer");
    expect(qualityLabel("face too dark (20/255): LOW LIGHT – FACE NOT CLEARLY VISIBLE. Please improve lighting")).toBe("LOW LIGHT");
    expect(lowLightText({ exposure: "auto", controls: [], irName: false })).toBe("Auto · no infrared");
    expect(lowLightText({ exposure: "not reported", controls: [], irName: true })).toBe("Not reported · IR camera?");
    expect(qualityLabel("image too blurry (0.004): hold still")).toBe("Hold still");
    expect(qualityLabel("face partly outside the picture: step into the middle of the camera view")).toBe("Step into the view");
    expect(qualityLabel("head turned too far: look towards the camera")).toBe("Face the camera");
    expect(qualityLabel(null)).toBe("Hold still / face the camera");
  });
});
