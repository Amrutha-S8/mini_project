/**
 * Security Events display logic (pure functions, unit-tested in tests/security-logic.test.ts).
 * Everything here describes records that the backend already stored; nothing is invented.
 */
import type { IconName } from "../components/Icon";
import type { EventDto, FindingSeverity, SecurityCategory, SecurityEventDto } from "../api/types";

export type StatusBadge = "ALLOW" | "DENY" | "HOLD" | "ALERT" | "WARN" | "INFO";

export interface EventRowView {
  id: number;
  at: number; // ms
  title: string;
  icon: IconName;
  badge: StatusBadge;
  who: string;
  details: string;
  /** a HOLD that is still waiting for the homeowner */
  pending: boolean;
}

export const BADGE_COLOR: Record<StatusBadge, string> = {
  ALLOW: "#1fd68c",
  DENY: "#ff3d5e",
  HOLD: "#ffb020",
  ALERT: "#b56cff",
  WARN: "#ffc53d",
  INFO: "#4aa8ff",
};

export const BADGE_ICON: Record<StatusBadge, IconName> = {
  ALLOW: "circleCheck",
  DENY: "circleX",
  HOLD: "circlePause",
  ALERT: "triangleAlert",
  WARN: "circleAlert",
  INFO: "info",
};

export const TABS: { id: SecurityCategory; label: string; short: string; icon: IconName }[] = [
  { id: "all", label: "All Events", short: "All", icon: "layoutGrid" },
  { id: "access", label: "Access Decisions", short: "Access", icon: "circleCheck" },
  { id: "suspicious", label: "Suspicious Activity", short: "Suspicious", icon: "triangleAlert" },
  { id: "alerts", label: "Alerts", short: "Alerts", icon: "bell" },
  { id: "notifications", label: "Notifications", short: "Notifications", icon: "mail" },
  { id: "guests", label: "Guests", short: "Guests", icon: "users" },
];

interface DecisionData {
  actor?: string | null;
  outcome?: "ALLOW" | "DENY" | "HOLD";
  kind?: "AUTO" | "MANUAL" | "TIMEOUT";
  reason?: string;
  member_id?: number | null;
  member_name?: string | null;
  similarity?: number | null;
  parent_id?: number | null;
  guest_id?: number | null;
  guest_name?: string | null;
  evidence?: "face" | "otp" | "homeowner" | null;
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function decisionRow(e: SecurityEventDto, d: DecisionData) {
  const reason = d.reason ?? e.message;
  const sim = typeof d.similarity === "number" ? ` (${d.similarity.toFixed(2)})` : "";
  const name = d.member_name ?? (d.member_id ? `Member #${d.member_id}` : null);
  if (d.guest_id || d.guest_name) {
    const who = `${d.guest_name ?? `Guest #${d.guest_id}`} (guest)`;
    if (d.outcome === "ALLOW") {
      if (d.evidence === "homeowner") return { title: "Visitor Approved and Admitted", who, details: "Let in by the homeowner", badge: "ALLOW" as const };
      if (d.kind === "MANUAL") return { title: "HOLD Approved", who, details: "Approved by homeowner", badge: "ALLOW" as const };
      return { title: "Returning Guest Recognized", who, details: `Face recognized${sim} · permission valid`, badge: "ALLOW" as const };
    }
    if (d.outcome === "DENY") {
      if (d.kind === "TIMEOUT") return { title: "HOLD Expired", who, details: "Not answered in time", badge: "DENY" as const };
      if (d.kind === "MANUAL") return { title: "HOLD Denied", who, details: "Denied by homeowner", badge: "DENY" as const };
      return { title: "Guest Access Denied", who, details: cap(reason.replace(/^.*?\(guest\)[:\s]*/, "")), badge: "DENY" as const };
    }
    return { title: "Access On Hold", who: `Possibly ${who}`, details: `Recognition uncertain${sim} · waiting for approval`, badge: "HOLD" as const };
  }
  if (d.outcome === "ALLOW") {
    if (d.kind === "MANUAL" && d.parent_id) return { title: name ? "HOLD Approved" : "Visitor Approved", who: name ?? "Visitor", details: `Approved by the administrator${/whatsapp/i.test(d.actor ?? "") ? " via WhatsApp" : ""} · door opened`, badge: "ALLOW" as const };
    if (d.kind === "MANUAL") return { title: "Manual Override Unlock", who: "Homeowner", details: reason.replace(/^manual override by [^:]+:\s*/, "Reason: "), badge: "ALLOW" as const };
    return { title: "Access Granted", who: name ?? "Family member", details: `Face recognized${sim}`, badge: "ALLOW" as const };
  }
  if (d.outcome === "DENY") {
    if (d.kind === "TIMEOUT") return { title: name ? "HOLD Expired" : "Approval Request Expired", who: name ?? "Unknown Visitor", details: "Not answered in time · door stayed closed", badge: "DENY" as const };
    if (d.kind === "MANUAL") return { title: name ? "HOLD Denied" : "Visitor Rejected", who: name ?? "Unknown Visitor", details: `Rejected by the administrator${/whatsapp/i.test(d.actor ?? "") ? " via WhatsApp" : ""} · door stayed closed`, badge: "DENY" as const };
    if (!d.member_id) return { title: "Access Denied", who: "Unknown Visitor", details: `Face not recognized${sim}`, badge: "DENY" as const };
    return { title: "Access Denied", who: name ?? "Member", details: cap(reason.replace(new RegExp(`^${escapeRe(name ?? "")}\\s*`), "")), badge: "DENY" as const };
  }
  const uncertain = reason.startsWith("recognition uncertain");
  if (!d.member_id && !d.member_name && reason.startsWith("unknown person"))
    return { title: "Unknown Person: Waiting for Approval", who: "Unknown Visitor", details: `Face not recognized${sim} · door closed`, badge: "HOLD" as const };
  return {
    title: "Access On Hold",
    who: uncertain ? (name ? `Possibly ${name}` : "Unconfirmed face") : name ?? "Visitor",
    details: uncertain ? `Recognition uncertain${sim}` : "Face access off: approval needed",
    badge: "HOLD" as const,
  };
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const viaName = (c: unknown) => ({ whatsapp: "WhatsApp" } as Record<string, string>)[String(c ?? "").toLowerCase()] ?? "SMS";

export function eventRow(e: SecurityEventDto): EventRowView {
  const d = (e.data ?? {}) as Record<string, unknown>;
  const base = { id: e.id, at: e.created_at * 1000, pending: false };
  const sevBadge: StatusBadge = e.severity === "critical" ? "ALERT" : e.severity === "warning" ? "WARN" : "INFO";
  const row = (title: string, who: string, details: string, badge: StatusBadge, icon?: IconName): EventRowView => ({
    ...base, title, who, details, badge, icon: icon ?? BADGE_ICON[badge],
  });
  switch (e.type) {
    case "access_decision": {
      const r = decisionRow(e, d as DecisionData);
      const pending = (d as DecisionData).outcome === "HOLD" && e.hold_state === "pending";
      const details = (d as DecisionData).outcome === "HOLD" && e.hold_state && e.hold_state !== "pending" ? `${r.details} · ${e.hold_state}` : r.details;
      return { ...row(r.title, r.who, details, r.badge), pending };
    }
    case "security_alert": {
      const points = (d.points as string[] | undefined) ?? [];
      const who = (d.member_name as string | null) ?? (["repeated_denied", "night_unknown"].includes(String(d.kind)) ? "Unknown Visitor" : "–");
      return row(String(d.title ?? "Suspicious Activity"), who, points[0] ?? e.message, "ALERT", "shieldAlert");
    }
    case "unknown_person":
      return row("Unknown Person Detected", "Unknown Visitor", e.camera_id ? `At ${e.camera_id}` : "At the camera", "ALERT");
    case "recognition_uncertain": {
      const sim = typeof d.similarity === "number" ? ` (${(d.similarity as number).toFixed(2)})` : "";
      return row("Recognition Uncertain", "Unconfirmed face", `Similarity between thresholds${sim}`, "WARN");
    }
    case "notification_sent": {
      const via = viaName(d.channel);
      // "delivered" only when the provider's report confirmed it (WhatsApp / TextBee)
      return row(d.delivery === "delivered" ? `Alert Delivered via ${via}` : `Alert Sent via ${via}`, "Homeowner",
        `${d.delivery === "delivered" ? `Delivery confirmed by ${via === "WhatsApp" ? "WhatsApp" : "TextBee"}${d.read ? " (read)" : ""}` : "Delivery not confirmed"}${e.for_message ? ` · ${e.for_message}` : ""}`, "INFO", "mail");
    }
    case "notification_accepted":
      return row(`Alert Submitted (${viaName(d.channel)})`, "Homeowner",
        `Delivery not confirmed yet${e.for_message ? ` · ${e.for_message}` : ""}`, "INFO", "mail");
    case "notification_fallback":
      return row("Alert Sent by SMS Instead", "Homeowner", `WhatsApp could not send it${e.for_message ? ` · ${e.for_message}` : ""}`, "INFO", "mail");
    case "notification_unconfirmed":
      return row("Alert Delivery Not Confirmed", "Homeowner", e.message.replace(/^Alert delivery by \w+ not confirmed:\s*/i, ""), "WARN", "mail");
    case "notification_failed":
      return row("Alert Delivery Failed", "Homeowner", e.for_message ?? "Every channel failed", "WARN", "mail");
    case "notification_not_configured":
      return row("Alert Not Sent", "Homeowner", `Notification service not connected${e.for_message ? ` · ${e.for_message}` : ""}`, "WARN", "mail");
    case "door_state": {
      const unlocked = d.state === "UNLOCKED";
      return row(unlocked ? "Door Unlocked" : "Door Locked", "Virtual door", e.message.replace(/^Door (locked|unlocked):\s*/i, ""), "INFO", unlocked ? "lockOpen" : "lock");
    }
    case "camera_connected":
    case "camera_disconnected":
    case "camera_error":
      return row(e.type === "camera_connected" ? "Camera Connected" : e.type === "camera_error" ? "Camera Error" : "Camera Disconnected", e.camera_id ?? "Camera", e.message, sevBadge, "camera");
    case "settings":
      return row("Setting Changed", "Homeowner", `${String(d.key ?? "setting")}: ${String(d.old)} → ${String(d.new)}`, sevBadge, "settings");
    case "visitor":
    case "guest": {
      const step = String(d.step ?? "");
      const who = (d.guest_name as string | undefined) ?? (e.message.match(/(?:visitor|request: |approved: |rejected: )([^(:]+)/i)?.[1]?.trim() || "Visitor");
      const titles: Record<string, [string, StatusBadge, IconName]> = {
        requested: ["New Visitor Request", "WARN", "userPlus"], approval_needed: ["Visitor Waiting for Approval", "WARN", "userPlus"],
        approved: ["Guest Approved", "ALLOW", "userCheck"], rejected: ["Visitor Rejected", "DENY", "userX"],
        consent_given: ["Face Registration Consent", "INFO", "scanFace"], consent_declined: ["Face Registration Declined", "INFO", "scanFace"],
        face_registered: ["Guest Face Registered", "INFO", "scanFace"], face_deleted: ["Guest Face Data Deleted", "INFO", "scanFace"],
        recognized: ["Returning Guest Recognized", "INFO", "scanFace"], revoked: ["Guest Access Revoked", "DENY", "userX"],
        deactivated: ["Guest Deactivated", "WARN", "userX"], reactivated: ["Guest Re-enabled", "INFO", "userCheck"],
        expired: [e.type === "guest" ? "Guest Permission Expired" : "Visitor Request Expired", "INFO", "clock"],
        permission_changed: ["Guest Permission Changed", "INFO", "settings"], cancelled: ["Visitor Request Cancelled", "INFO", "x"],
        refused_revoked: ["Visitor Refused (Revoked)", "WARN", "userX"], refused_deactivated: ["Visitor Refused (Deactivated)", "WARN", "userX"],
      };
      const [title, badge, icon] = titles[step] ?? [e.type === "guest" ? "Guest" : "Visitor", sevBadge, "users" as IconName];
      return row(title, who, e.message, badge, icon);
    }
    case "enrollment":
      return row("Enrollment", e.member_id ? `Member #${e.member_id}` : "–", e.message, sevBadge, "scanFace");
    default:
      return row(e.type === "system" ? (e.severity === "info" ? "System" : "System Warning") : cap(e.type.replace(/_/g, " ")), "System", e.message, sevBadge);
  }
}

/** Same rule as the backend "alerts" category: what the header bell shows. */
export function isAlert(e: Pick<EventDto, "type" | "severity">): boolean {
  return (e.severity === "warning" || e.severity === "critical") && !["notification_not_configured", "notification_sent", "notification_accepted", "camera_disconnected"].includes(e.type);
}

/** Read state for the bell: everything up to `upTo` plus individually opened ids. */
export interface ReadState {
  upTo: number;
  ids: number[];
}

export function isUnread(id: number, s: ReadState): boolean {
  return id > s.upTo && !s.ids.includes(id);
}

export function markRead(s: ReadState, id: number): ReadState {
  return isUnread(id, s) ? { upTo: s.upTo, ids: [...s.ids, id].slice(-200) } : s;
}

export function markAllRead(s: ReadState, ids: number[]): ReadState {
  return { upTo: Math.max(s.upTo, ...ids), ids: [] };
}

export function pct(n: number, total: number): string {
  return total > 0 ? `${Math.round((n / total) * 100)}%` : "";
}

export const SEVERITY_COLOR: Record<FindingSeverity | "none", string> = { high: "#ff3d5e", medium: "#ffb020", low: "#4aa8ff", none: "#1fd68c" };

/** "14:35:12" today, "21 Nov 14:35" on other days. */
export function fmtEventTime(ms: number, now: number): string {
  const d = new Date(ms);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: sameDay ? "2-digit" : undefined, hour12: false });
  return sameDay ? time : `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} ${time}`;
}

export function fmtFull(ms: number): string {
  return new Date(ms).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
}

export function pageWindow(page: number, pages: number, size = 5): number[] {
  if (pages <= 0) return [];
  const start = Math.max(1, Math.min(page - Math.floor(size / 2), pages - size + 1));
  return Array.from({ length: Math.min(size, pages) }, (_, i) => start + i);
}
