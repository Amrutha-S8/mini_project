/** Settings page helpers (pure, unit-tested in tests/settings-logic.test.ts). */
import type { AlertLevel, DeliveryDto } from "../api/types";

export const RELOCK_CHOICES = [5, 10, 15, 30, 60, 120, 300];
export const COOLDOWN_CHOICES = [30, 60, 120, 300, 600, 1800, 3600];
export const FRAME_RATE_CHOICES = [1, 2, 3, 5, 7, 10];

/** The fixed choices plus the saved value (so a value set another way is still shown as it is), sorted. */
export function choices(fixed: number[], current: number): number[] {
  return [...new Set([...fixed, current])].sort((a, b) => a - b);
}

/** 5 -> "5 s", 90 -> "1 min 30 s", 120 -> "2 min", 3600 -> "1 h". */
export function durationText(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  if (s % 3600 === 0) return `${s / 3600} h`;
  const m = Math.floor(s / 60), r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}

export const ALERT_LEVEL_TEXT: Record<AlertLevel, { label: string; sub: string }> = {
  off: { label: "Off", sub: "No messages for findings" },
  high: { label: "High only", sub: "e.g. repeated failures" },
  medium: { label: "Medium and high", sub: "Also e.g. night visitors" },
};

const ACCOUNT_VARS = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"];

/**
 * Split the backend's missing-variable lists into the shared Twilio account values and each channel's own
 * sender. HOMEOWNER_PHONE is left out: it has its own row.
 */
export function splitMissing(missing: { whatsapp: string[]; sms: string[] }) {
  const all = new Set([...missing.whatsapp, ...missing.sms]);
  const own = (xs: string[]) => xs.filter((x) => !ACCOUNT_VARS.includes(x) && x !== "HOMEOWNER_PHONE");
  return { account: ACCOUNT_VARS.filter((x) => all.has(x)), own: { whatsapp: own(missing.whatsapp), sms: own(missing.sms) } };
}

/** One line for the most recent WhatsApp/SMS attempt. */
export function deliveryText(d: DeliveryDto | null, nowMs: number): string {
  if (!d) return "No messages attempted yet";
  const when = relative(d.created_at * 1000, nowMs);
  if (d.status === "delivered") return `Delivered by ${d.channel.toUpperCase()} ${when} (confirmed by Twilio)`;
  if (d.status === "sent") return `Sent by ${d.channel.toUpperCase()} ${when}, delivery not confirmed`;
  if (d.status === "accepted") return `Queued at Twilio (${d.channel.toUpperCase()}) ${when}, not confirmed yet`;
  if (d.status === "not_configured") return `Not sent ${when}: not configured`;
  if (d.status === "retrying") return `Not sent ${when}: Twilio not reachable, retrying automatically`;
  return `Failed ${when}${d.channel && d.channel !== "none" ? ` (${d.channel.toUpperCase()})` : ""}`;
}

function relative(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
