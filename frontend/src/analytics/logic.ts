/** Analytics chart helpers (pure, unit-tested in tests/analytics-logic.test.ts). */
import type { AnalyticsBucket, AnalyticsDto, SecurityRange } from "../api/types";

/** A round axis maximum >= max (at least 1), and its tick values. */
export function niceScale(max: number, ticks = 4): { max: number; ticks: number[] } {
  if (max <= 0) return { max: 1, ticks: [0, 1] };
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const step2 = Math.max(1, Math.round(step)); // counts are whole numbers
  const top = Math.ceil(max / step2) * step2;
  return { max: top, ticks: Array.from({ length: top / step2 + 1 }, (_, i) => i * step2) };
}

export interface Pt {
  x: number;
  y: number;
}

/**
 * Smooth path through the points with monotone cubic interpolation (Fritsch-Carlson): the curve never
 * overshoots between two points, so it never dips below zero or above a peak that isn't in the data.
 */
export function monotonePath(pts: Pt[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M${pts[0].x},${pts[0].y}`;
  const dx: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    m.push((pts[i + 1].y - pts[i].y) / (dx[i] || 1));
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  let d = `M${r(pts[0].x)},${r(pts[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${r(pts[i].x + h)},${r(pts[i].y + t[i] * h)} ${r(pts[i + 1].x - h)},${r(pts[i + 1].y - t[i + 1] * h)} ${r(pts[i + 1].x)},${r(pts[i + 1].y)}`;
  }
  return d;
}

const r = (v: number) => Math.round(v * 100) / 100;

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Axis label for a bucket start (seconds). */
export function bucketLabel(start: number, unit: AnalyticsDto["bucket"], range: SecurityRange): string {
  const d = new Date(start * 1000);
  if (unit === "hour") return `${String(d.getHours()).padStart(2, "0")}:00`;
  if (unit === "month") return `${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
  if (range === "7d") return `${WD[d.getDay()]} ${d.getDate()}`;
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}

/** Full label for tooltips. */
export function bucketTitle(b: AnalyticsBucket, unit: AnalyticsDto["bucket"]): string {
  const s = new Date(b.start * 1000);
  const day = `${WD[s.getDay()]} ${s.getDate()} ${MON[s.getMonth()]}`;
  if (unit === "hour") {
    const e = new Date(Math.min(b.end, b.start + 3600) * 1000);
    const hh = (x: Date) => `${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`;
    return `${day}, ${hh(s)}–${hh(e)}`;
  }
  if (unit === "week") return `Week of ${day}`;
  if (unit === "month") return `${MON[s.getMonth()]} ${s.getFullYear()}`;
  return day;
}

/** Indexes to label so labels don't collide: about `max` labels, always including the last. */
export function labelIndexes(n: number, max: number): number[] {
  if (n <= max) return Array.from({ length: n }, (_, i) => i);
  const step = Math.ceil(n / max);
  const out: number[] = [];
  for (let i = n - 1; i >= 0; i -= step) out.unshift(i);
  return out;
}

/** "+12%" / "-50%" vs the previous period, or a sentence when there is nothing to compare with. */
export function change(now: number, prev: number | null | undefined): { text: string; dir: "up" | "down" | "flat" | "none" } {
  if (prev === null || prev === undefined) return { text: "", dir: "none" };
  if (prev === 0) return { text: now === 0 ? "No change" : "None in previous period", dir: now === 0 ? "flat" : "none" };
  const p = Math.round(((now - prev) / prev) * 100);
  return { text: `${p > 0 ? "+" : ""}${p}%`, dir: p > 0 ? "up" : p < 0 ? "down" : "flat" };
}

export function share(n: number, total: number): number | null {
  return total > 0 ? Math.round((n / total) * 100) : null;
}

export const RANGE_TEXT: Record<SecurityRange | "custom", string> = {
  today: "the same hours yesterday",
  "24h": "previous day",
  "7d": "previous 7 days",
  "30d": "previous 30 days",
  "90d": "previous 90 days",
  all: "",
  custom: "the period of the same length before",
};

/** "2 h 05 min" for a duration in seconds. */
export function hoursText(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

export const SERIES = {
  total: { label: "Total attempts", color: "#00d9ff" },
  authorized: { label: "Allowed", color: "#1fd68c" },
  denied: { label: "Denied", color: "#ff3d5e" },
  suspicious: { label: "Suspicious", color: "#b56cff" },
  hold: { label: "On hold", color: "#ffb020" },
} as const;

/** Busiest hour of the day, or null when there were no attempts. */
export function busiestHour(hours: { hour: number; total: number }[]): { hour: number; total: number } | null {
  const best = hours.reduce<{ hour: number; total: number } | null>((b, h) => (h.total > (b?.total ?? 0) ? h : b), null);
  return best && best.total > 0 ? best : null;
}
