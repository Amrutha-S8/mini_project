import { useEffect, useState } from "preact/hooks";

/* ---------- Routes: the six pages of the app (an old "#/ai-assistant" link falls back to the Dashboard) ---------- */

export const routes = [
  { id: "dashboard", label: "Dashboard" },
  { id: "live-monitoring", label: "Live Monitoring" },
  { id: "access-management", label: "Access Management" },
  { id: "security-events", label: "Security Events" },
  { id: "analytics", label: "Analytics" },
  { id: "settings", label: "Settings" },
] as const;

export type RouteId = (typeof routes)[number]["id"];

export function parseRoute(hash: string): RouteId {
  const id = hash.replace(/^#\/?/, "").split(/[?/]/)[0];
  return (routes.find((r) => r.id === id)?.id ?? "dashboard") as RouteId;
}

/** Query part of the hash, e.g. "#/security-events?event=12" -> { event: "12" }. */
export function parseQuery(hash: string): Record<string, string> {
  const i = hash.indexOf("?");
  return i < 0 ? {} : Object.fromEntries(new URLSearchParams(hash.slice(i + 1)));
}

function readHash(): string {
  try {
    return window.location.hash;
  } catch {
    return "";
  }
}

/*
 * The current route lives in memory and the URL hash only mirrors it. Navigation must never depend on
 * assigning `location.hash`: inside sandboxed iframes / embedded previews (about:srcdoc, blob:, some
 * file viewers) that assignment can reload the whole document, which restarts the app on the Dashboard.
 * `history.pushState` changes the URL without a reload; if it is not allowed, the in-memory route still works.
 */
let current: RouteId = parseRoute(readHash());
let currentQuery: Record<string, string> = parseQuery(readHash());
const listeners = new Set<(r: RouteId) => void>();
const queryListeners = new Set<(q: Record<string, string>) => void>();

function setCurrent(next: RouteId, query: Record<string, string> = {}) {
  const queryChanged = JSON.stringify(query) !== JSON.stringify(currentQuery);
  if (next === current && !queryChanged) return;
  const routeChanged = next !== current;
  current = next;
  currentQuery = query;
  if (routeChanged) listeners.forEach((l) => l(next));
  if (queryChanged) queryListeners.forEach((l) => l(query));
}

/** Go to a page. `query` (optional) tells the page what to show, e.g. { event: "12" } on Security Events. */
export function navigate(id: RouteId, query?: Record<string, string>) {
  const qs = query && Object.keys(query).length ? `?${new URLSearchParams(query)}` : "";
  const next = `#/${id}${qs}`;
  if (readHash() !== next) {
    try {
      window.history.pushState(null, "", next);
    } catch {
      /* URL not writable here (opaque origin); the in-memory route below is enough */
    }
  }
  setCurrent(id, query ?? {});
}

if (typeof window !== "undefined") {
  // Back/forward buttons and links typed into the address bar.
  const sync = () => setCurrent(parseRoute(readHash()), parseQuery(readHash()));
  window.addEventListener("hashchange", sync);
  window.addEventListener("popstate", sync);
}

export function useRoute(): RouteId {
  const [route, setRoute] = useState<RouteId>(current);
  useEffect(() => {
    listeners.add(setRoute);
    setRoute(current); // in case it changed between first render and subscription
    return () => {
      listeners.delete(setRoute);
    };
  }, []);
  return route;
}

/** Drop the query from the URL (e.g. after the linked event was closed) without adding a history entry. */
export function clearRouteQuery() {
  if (!Object.keys(currentQuery).length) return;
  try {
    window.history.replaceState(null, "", `#/${current}`);
  } catch {
    /* URL not writable here */
  }
  setCurrent(current, {});
}

export function useRouteQuery(): Record<string, string> {
  const [query, setQuery] = useState<Record<string, string>>(currentQuery);
  useEffect(() => {
    queryListeners.add(setQuery);
    setQuery(currentQuery);
    return () => {
      queryListeners.delete(setQuery);
    };
  }, []);
  return query;
}

/* ---------- Live clock ---------- */

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

export function formatClock(d: Date) {
  return `${dateFmt.format(d)}, ${timeFmt.format(d)}`;
}

export function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      setNow(new Date());
      // align to the next whole second
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    return () => window.clearTimeout(timer);
  }, []);
  return now;
}

/* ---------- Theme ---------- */

export type Theme = "dark" | "light";
const THEME_KEY = "shs-theme";

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* storage unavailable */
  }
  return "dark";
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);
  return [theme, setTheme];
}

/* ---------- Misc ---------- */

/** Animated count-up used for the statistic numbers. */
export function useCountUp(target: number, durationMs = 1200): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return value;
}

/** Close a popover when clicking outside of `ref` or pressing Escape. */
/** Close on a click outside `ref` (and outside `also`, e.g. a menu rendered in a Portal), or on Escape. */
export function useDismiss(open: boolean, ref: { current: HTMLElement | null }, close: () => void, also?: { current: HTMLElement | null }) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current && !ref.current.contains(t) && !also?.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, ref, close]);
}
