/** Settings page helpers (pure, unit-tested in tests/settings-logic.test.ts). */
import type { AlertLevel, DeliveryDto, NotifyStatus } from "../api/types";

export const RELOCK_CHOICES = [5, 10, 30, 60];
export const COOLDOWN_CHOICES = [30, 60, 120, 300, 600, 1800, 3600];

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

/** "+91 98123 45678" / "9812345678" -> "+919812345678" (a 10-digit number gets +91). null when it is not a phone number. */
export function normalizePhone(v: string): string | null {
  let d = v.replace(/[\s().-]/g, "");
  if (/^\d{10}$/.test(d)) d = "+91" + d;
  return /^\+[1-9]\d{7,14}$/.test(d) ? d : null;
}

export function phoneError(v: string): string | null {
  if (!v.trim()) return null;
  return normalizePhone(v) ? null : "Enter a mobile number with the country code, e.g. +91 98123 45678";
}

export function emailError(v: string): string | null {
  if (!v.trim()) return null;
  return /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(v.trim()) ? null : "Enter a valid email address";
}

/** One short line for the notification status, never claiming more than the provider confirmed. */
export function serviceText(st: NotifyStatus | undefined): { tone: "ok" | "warn" | "bad"; text: string; connect?: boolean } {
  if (!st) return { tone: "warn", text: "Loading…" };
  const wa = st.whatsapp_on, sms = st.sms_on;
  if (!wa && !sms) return { tone: "warn", text: "No channel is on: turn on WhatsApp or the SMS backup." };
  if (wa && !st.whatsapp_service) return { tone: "warn", text: "WhatsApp is not linked yet: connect it and scan the QR code.", connect: true };
  if (sms && !st.sms_service && !wa) return { tone: "warn", text: "The SMS service needs to be connected.", connect: true };
  if (!st.phone) return { tone: "warn", text: "Add your phone number to receive alerts." };
  if (wa && st.whatsapp_link !== "ready" && st.whatsapp_link !== "starting" && st.whatsapp_link !== "authenticating")
    return { tone: "bad", text: "WhatsApp is not connected right now: open WhatsApp below and reconnect it.", connect: true };
  const states = [...(wa ? [st.whatsapp_state] : []), ...(sms && st.sms_service ? [st.sms_state] : [])];
  if (states.includes("error")) return { tone: "bad", text: "Connected, but the last message was refused. See the message history." };
  const backup = sms && !st.sms_service ? " The SMS backup is not set up." : "";
  if (states.every((x) => x === "ok")) return { tone: backup ? "warn" : "ok", text: "Connected. Alerts will be sent." + backup };
  return { tone: backup ? "warn" : "ok", text: "Connected. Send a test message to check it." + backup };
}

/** One line for the most recent message. */
export function deliveryText(d: DeliveryDto | null, nowMs: number): string {
  if (!d) return "No messages sent yet";
  const when = relative(d.created_at * 1000, nowMs);
  const ch = d.channel && d.channel !== "none" ? ` (${d.channel === "sms" ? "SMS" : "WhatsApp"})` : "";
  if (d.status === "delivered") return `Delivered${ch} ${when}`;
  if (d.status === "sent") return `Sent${ch} ${when}, not delivered to the phone yet`;
  if (d.status === "read") return `Delivered and read${ch} ${when}`;
  if (d.status === "skipped") return `Not sent ${when}: the request was already answered`;
  if (d.status === "submitted" || d.status === "accepted") return `Submitted${ch} ${when}, delivery not confirmed yet`;
  if (d.status === "not_configured") return `Not sent ${when}: service not connected`;
  if (d.status === "retrying") return `Pending${ch} ${when}: retrying automatically`;
  return `Failed${ch} ${when}`;
}

function relative(at: number, now: number): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}
