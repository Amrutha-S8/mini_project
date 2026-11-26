/**
 * PREVIEW DATA - NOT REAL SECURITY EVENTS.
 *
 * Every value in this file is placeholder content used to lay out the Dashboard until the backend
 * integration exists. Components show a "Preview" label wherever these values are rendered.
 * Replace `getDashboardPreview()` with a real API call when the backend is ready.
 */

export type AccessKey = "allowed" | "denied" | "hold";

export interface AccessBreakdown {
  key: AccessKey;
  label: string;
  count: number;
  color: string;
}

export interface RecentActivity {
  label: string;
  minutesAgo: number;
  location: string;
}

export interface PreviewNotification {
  id: string;
  title: string;
  detail: string;
  minutesAgo: number;
  tone: "ok" | "bad" | "hold";
}

export interface DashboardData {
  isPreview: true;
  securityStatus: { state: "secure" | "alert"; activeThreats: number };
  totalEvents: { count: number; changePercent: number; period: string };
  recentActivity: RecentActivity;
  access: AccessBreakdown[];
  notifications: PreviewNotification[];
}

export const dashboardPreview: DashboardData = {
  isPreview: true,
  securityStatus: { state: "secure", activeThreats: 0 },
  totalEvents: { count: 24, changePercent: 12, period: "vs. previous 24 h" },
  recentActivity: { label: "Face recognized", minutesAgo: 2, location: "Front door camera" },
  access: [
    { key: "allowed", label: "Allowed", count: 22, color: "#20F5A0" },
    { key: "denied", label: "Denied", count: 1, color: "#ff3d5e" },
    { key: "hold", label: "Hold", count: 1, color: "#ffc53d" },
  ],
  notifications: [
    { id: "n1", title: "Face recognized", detail: "Front door camera", minutesAgo: 2, tone: "ok" },
    { id: "n2", title: "Access on hold", detail: "Unknown visitor at gate", minutesAgo: 18, tone: "hold" },
    { id: "n3", title: "Access denied", detail: "Garage keypad, 3 failed attempts", minutesAgo: 64, tone: "bad" },
  ],
};

/** Percentage of access attempts that were allowed, derived from the breakdown above. */
export function safePercent(access: AccessBreakdown[]): number {
  const total = access.reduce((sum, a) => sum + a.count, 0);
  if (total === 0) return 100;
  const allowed = access.find((a) => a.key === "allowed")?.count ?? 0;
  return Math.round((allowed / total) * 100);
}

export function formatAgo(minutes: number): string {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const h = Math.round(minutes / 60);
  return `${h} h ago`;
}
