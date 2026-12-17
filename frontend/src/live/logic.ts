/**
 * Pure display helpers for Live Monitoring (unit tested in tests/live-logic.test.ts).
 * No access decisions are made here: colours and labels only reflect the backend's status/outcome.
 */
import type { EventDto, FaceDto, FaceStatus } from "../api/types";

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Map a box from the sent frame's pixel space onto the displayed <video> element, which uses
 * `object-fit: cover` (scaled to fill, centred, overflow cropped).
 */
export function mapBoxToView(
  box: [number, number, number, number],
  frame: { w: number; h: number },
  view: { w: number; h: number },
): Rect {
  const scale = Math.max(view.w / frame.w, view.h / frame.h);
  const offX = (view.w - frame.w * scale) / 2;
  const offY = (view.h - frame.h * scale) / 2;
  return { left: offX + box[0] * scale, top: offY + box[1] * scale, width: box[2] * scale, height: box[3] * scale };
}

export interface FaceStyle {
  tone: "ok" | "bad" | "hold" | "scan";
  color: string;
  label: string;
}

const STYLE: Record<FaceStatus, Omit<FaceStyle, "label">> = {
  recognized: { tone: "ok", color: "#20F5A0" },
  unknown: { tone: "bad", color: "#ff3d5e" },
  uncertain: { tone: "hold", color: "#ffc53d" },
  analyzing: { tone: "scan", color: "#00D9FF" },
};

export function faceStyle(face: Pick<FaceDto, "status" | "member" | "quality"> & { guest?: FaceDto["guest"] }): FaceStyle {
  const s = STYLE[face.status];
  switch (face.status) {
    case "recognized":
      return { ...s, label: face.member?.name ?? (face.guest ? `${face.guest.name} (Guest)` : "Recognized") };
    case "unknown":
      return { ...s, label: "Unknown Person" };
    case "uncertain":
      return { ...s, label: "Recognition Uncertain" };
    default:
      return { ...s, label: face.quality.ok ? "Analyzing…" : qualityLabel(face.quality.reason) };
  }
}

/** Short box label for why a face is not analysed yet (the backend's quality reason). */
export function qualityLabel(reason: string | null | undefined): string {
  const r = (reason ?? "").toLowerCase();
  if (r.includes("too small")) return "Move closer";
  if (r.includes("too dark")) return "LOW LIGHT";
  if (r.includes("overexposed")) return "Too bright";
  if (r.includes("blurry")) return "Hold still";
  if (r.includes("outside the picture")) return "Step into the view";
  if (r.includes("turned too far")) return "Face the camera";
  if (r.includes("flat") || r.includes("covered")) return "Face not clear";
  return "Hold still / face the camera";
}

export interface ActivityItem {
  id: number;
  at: number; // ms
  text: string;
  tone: "ok" | "bad" | "hold" | "info";
}

export function eventToActivity(e: EventDto): ActivityItem | null {
  const d = (e.data ?? {}) as Record<string, unknown>;
  const at = e.created_at * 1000;
  const item = (text: string, tone: ActivityItem["tone"]): ActivityItem => ({ id: e.id, at, text, tone });
  switch (e.type) {
    case "face_detected":
      return item("Face detected", "info");
    case "member_recognized":
      return item(`Recognized: ${(d.member_name as string) ?? "family member"} (Family Member)`, "ok");
    case "unknown_person":
      return item("Unknown person detected", "bad");
    case "recognition_uncertain":
      return item("Recognition uncertain", "hold");
    case "access_decision": {
      const outcome = d.outcome as string;
      const guest = d.guest_name ? `${d.guest_name as string} (guest${d.evidence === "face" ? ", face" : ""})` : "";
      const who = (d.member_name as string) || guest || (outcome === "DENY" && !d.member_id ? "unknown person" : "");
      const label = outcome === "ALLOW" ? "Access Granted" : outcome === "DENY" ? "Access Denied" : "Access On Hold";
      return item(`${label}${who ? ` · ${who}` : ""} (AccessEngine)`, outcome === "ALLOW" ? "ok" : outcome === "DENY" ? "bad" : "hold");
    }
    case "camera_connected":
      return item("Camera connected", "ok");
    case "camera_disconnected":
      return item("Camera disconnected", "hold");
    case "door_state":
      return item(`Door ${String(d.state ?? "").toLowerCase() || "state changed"} (virtual)`, d.state === "UNLOCKED" ? "ok" : "info");
    case "notification_sent": // only sent for a delivery the provider confirmed
      return item(`Alert delivered by ${channelName(d.channel)} (reported by ${channelName(d.channel) === "WhatsApp" ? "WhatsApp" : "TextBee"})`, "ok");
    case "notification_accepted": // the provider accepted it; delivery is not confirmed (yet)
      return item(`Alert submitted by ${channelName(d.channel)}: delivery not confirmed yet`, "info");
    case "notification_failed":
      return item(`Alert not delivered by ${channelName(d.channel)}: ${failReason(e.message)}`, "hold");
    case "notification_not_configured":
      return item("Alert not sent: notifications not configured", "hold");
    case "notification_fallback":
      return item("WhatsApp could not send the alert: sent by SMS instead", "info");
    case "visitor":
      return item(e.message, e.severity === "info" ? "info" : "hold");
    case "guest":
      return item(e.message, d.step === "revoked" || d.step === "rejected" ? "bad" : d.step === "recognized" || d.step === "approved" ? "ok" : "info");
    default:
      return null;
  }
}

const channelName = (c: unknown) => ({ whatsapp: "WhatsApp" } as Record<string, string>)[String(c ?? "").toLowerCase()] ?? "SMS";
/** "Alert not delivered by SMS (TextBee rejected the API key ...)" -> "TextBee rejected the API key ..." */
function failReason(message: string): string {
  const m = message.match(/\((.*)\)(;.*)?$/);
  return m ? m[1] : message.replace(/^Alert not (delivered|confirmed)[^:]*:?\s*/i, "") || "see Settings > More settings";
}

export const ACTIVITY_TYPES = [
  "face_detected",
  "member_recognized",
  "unknown_person",
  "recognition_uncertain",
  "access_decision",
  "camera_connected",
  "camera_disconnected",
  "door_state",
  "notification_sent",
  "notification_accepted",
  "notification_failed",
  "notification_not_configured",
  "notification_fallback",
  "visitor",
  "guest",
];

/** Binary frame for /ws/camera: <uint32 seq><uint32 client ms> + JPEG bytes (big-endian). */
export function packFrame(seq: number, clientMs: number, jpeg: ArrayBuffer): ArrayBuffer {
  const out = new Uint8Array(8 + jpeg.byteLength);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, seq >>> 0);
  dv.setUint32(4, clientMs >>> 0);
  out.set(new Uint8Array(jpeg), 8);
  return out.buffer;
}

export type CameraErrorKind = "denied" | "notfound" | "busy" | "disconnected" | "insecure" | "unsupported" | "other";

export function describeCameraError(e: unknown): { kind: CameraErrorKind; message: string } {
  const name = (e as { name?: string })?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return { kind: "denied", message: "Camera permission was denied. Allow camera access for this site in your browser settings, then press Start." };
  if (name === "NotFoundError" || name === "OverconstrainedError") return { kind: "notfound", message: "No camera was found on this device." };
  if (name === "NotReadableError" || name === "AbortError")
    return { kind: "busy", message: "The camera is in use by another application, or could not be started." };
  if (name === "InsecureContext")
    return { kind: "insecure", message: "Camera access needs a secure page. Open the app at http://127.0.0.1:8000 or http://localhost." };
  if (name === "Unsupported") return { kind: "unsupported", message: "This browser does not support camera access." };
  return { kind: "other", message: `Camera error: ${(e as Error)?.message ?? String(e)}` };
}

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
export const fmtTime = (ms: number) => timeFmt.format(new Date(ms));
export const fmtStamp = (ms: number) => `${timeFmt.format(new Date(ms))}  ${dateFmt.format(new Date(ms))}`;

/** One short line for the Camera Status card: what the camera offers in low light (as the browser reports it). */
export function lowLightText(l: { exposure: "auto" | "fixed" | "not reported"; controls: string[]; irName: boolean }): string {
  const exp = { auto: "Auto", fixed: "Fixed", "not reported": "Not reported" }[l.exposure];
  return `${exp} · ${l.irName ? "IR camera?" : "no infrared"}`;
}
