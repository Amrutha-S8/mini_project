/**
 * Display helpers for Access Management (unit tested in tests/access-logic.test.ts).
 * Nothing here decides access: texts and colours only describe what the backend AccessEngine recorded.
 */
import type { AccessDecisionRow, AccessStatsDto, MemberDto } from "../api/types";

export type Tone = "ok" | "bad" | "hold" | "alert";

export const TONE_COLOR: Record<Tone, string> = {
  ok: "#20F5A0", // authorized
  bad: "#FFA53D", // denied (orange)
  alert: "#FF3D5E", // suspicious: unknown person
  hold: "#FFC53D", // on hold / uncertain
};

export interface AccessActivity {
  id: number;
  at: number; // ms
  title: string;
  detail: string;
  tone: Tone;
  pendingHold: boolean;
}

export function decisionToActivity(d: AccessDecisionRow): AccessActivity {
  const name = d.member_name;
  const at = d.created_at * 1000;
  const base = { id: d.id, at, detail: d.reason, pendingHold: d.outcome === "HOLD" && d.hold_state === "pending" };
  if (d.outcome === "ALLOW") {
    if (d.kind === "AUTO") return { ...base, title: `${name ?? "Member"} accessed the home`, tone: "ok" };
    if (d.parent_id) return { ...base, title: `${name ?? "Visitor"} let in by homeowner`, tone: "ok" };
    return { ...base, title: "Door unlocked by manual override", tone: "ok" };
  }
  if (d.outcome === "DENY") {
    if (d.kind === "TIMEOUT") return { ...base, title: `${name ?? "Visitor"} - Hold expired, denied`, tone: "bad" };
    if (d.kind === "MANUAL") return { ...base, title: `${name ?? "Visitor"} - Denied by homeowner`, tone: "bad" };
    if (d.member_id === null) return { ...base, title: "Unknown Person - Denied", tone: "alert" };
    return { ...base, title: `${name ?? "Member"} - Denied`, tone: "bad" };
  }
  // HOLD. For an uncertain match the stored name is only the closest guess, so it is not shown as an identity.
  const uncertain = d.reason.startsWith("recognition uncertain");
  const who = uncertain || !name ? "Recognition uncertain" : name;
  const state = d.hold_state === "pending" ? "On Hold" : d.hold_state === "expired" ? "Hold expired" : "Hold resolved";
  return { ...base, title: `${who} - ${state}`, tone: "hold" };
}

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** "Today, 21:15", "Yesterday, 19:42", "24 Nov, 17:50" in the laptop's local time. */
export function fmtWhen(ms: number, nowMs: number = Date.now()): string {
  const d = new Date(ms);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((day(new Date(nowMs)) - day(d)) / 86_400_000);
  const t = timeFmt.format(d);
  if (diffDays === 0) return `Today, ${t}`;
  if (diffDays === 1) return `Yesterday, ${t}`;
  return `${dateFmt.format(d)}, ${t}`;
}

export interface StatSlice {
  key: "authorized" | "denied" | "suspicious" | "hold";
  label: string;
  count: number;
  color: string;
  percent: number;
}

/** Whole-number percentages that add up to 100 (largest remainder), 0 when there are no attempts. */
export function statSlices(s: Pick<AccessStatsDto, "total" | "authorized" | "denied" | "suspicious" | "hold">): StatSlice[] {
  const base = [
    { key: "authorized" as const, label: "Authorized", count: s.authorized, color: TONE_COLOR.ok },
    { key: "denied" as const, label: "Denied", count: s.denied, color: TONE_COLOR.bad },
    { key: "suspicious" as const, label: "Suspicious", count: s.suspicious, color: TONE_COLOR.alert },
    { key: "hold" as const, label: "On Hold", count: s.hold, color: TONE_COLOR.hold },
  ];
  if (s.total <= 0) return base.map((b) => ({ ...b, percent: 0 }));
  const raw = base.map((b) => (b.count / s.total) * 100);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - floors[i], i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    if (base[i].count > 0) {
      floors[i]++;
      left--;
    }
  }
  return base.map((b, i) => ({ ...b, percent: floors[i] }));
}

export type EnrollBadge = { label: string; tone: "ok" | "warn"; title: string };

export function enrollBadge(m: Pick<MemberDto, "enrolled" | "has_photo" | "enroll_error">): EnrollBadge {
  if (m.enrolled && !m.enroll_error) return { label: "Enrolled", tone: "ok", title: "Face enrolled: this member can be recognized" };
  if (m.enrolled) return { label: "Enrolled", tone: "ok", title: `Recognized from earlier photos. Current photo: ${m.enroll_error}` };
  if (!m.has_photo) return { label: "Not enrolled", tone: "warn", title: "No photo yet: add a photo to enroll this member" };
  return { label: "Not enrolled", tone: "warn", title: m.enroll_error ?? "Photo not enrolled yet" };
}

export const RELATIONSHIPS = ["Self (Homeowner)", "Spouse", "Mother", "Father", "Son", "Daughter", "Brother", "Sister", "Grandparent", "Relative", "Other"];
