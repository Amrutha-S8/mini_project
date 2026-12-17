/**
 * Dashboard data, all from the backend:
 *   GET /api/dashboard/summary?range=today       counts, members, camera, recognition, door, pending HOLDs, tampering
 *   GET /api/dashboard/summary?range=<7d|30d>    Access Overview when another range is selected
 *   GET /api/security/analysis?range=24h          medium/high findings (advisory rule-based analysis)
 *   GET /api/security/events?range=all&page_size=5 Recent Activity
 * Nothing is invented: while loading, on an error or with the backend offline the values are null and the cards say so.
 */
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { api, ApiError, subscribeEvents } from "../api/client";
import type { DashboardRange, DashboardSummaryDto, SecurityAnalysisDto, SecurityEventDto } from "../api/types";

export type LoadError = "offline" | "database" | string;

export interface DashboardData {
  today: DashboardSummaryDto | null;
  overview: DashboardSummaryDto | null;
  analysis: SecurityAnalysisDto | null;
  recent: SecurityEventDto[] | null;
}

export interface DashboardErrors {
  summary: LoadError | null;
  overview: LoadError | null;
  analysis: LoadError | null;
  recent: LoadError | null;
}

export function loadError(e: unknown): LoadError {
  if (e instanceof ApiError && e.status === 0) return "offline";
  if (e instanceof ApiError && e.status === 503 && /database/i.test(e.message)) return "database";
  return (e as Error).message || "request failed";
}

export function errorText(e: LoadError | null, what: string): string {
  return e === "offline" ? "Backend unavailable" : e === "database" ? "Database unavailable" : e ? `${what} not available: ${e}` : "";
}

/* ------------------------------------------------------------------ security status */

export type SecurityLevel = "protected" | "alert" | "critical" | "unknown" | "offline";

export interface SecurityState {
  state: SecurityLevel;
  label: string;
  text: string;
  /** longer explanation (tooltip) */
  detail?: string;
}

/**
 * Protected only when every condition was checked: backend and database answer, recognition is running, a camera
 * is streaming, and there are no high/medium findings, no tampering, no unknown faces and no pending HOLD today.
 * Critical: a high finding or tampering today. Alert: medium findings, unknown faces or pending HOLDs.
 */
export function securityState(online: boolean | null, d: DashboardData, errors: DashboardErrors): SecurityState {
  if (online === false) return { state: "offline", label: "Offline", text: "Backend unavailable" };
  if (errors.summary === "database") return { state: "unknown", label: "Unknown", text: "Database unavailable" };
  const s = d.today;
  if (!s || !d.analysis) return { state: "unknown", label: "Unknown", text: errors.summary || errors.analysis ? errorText(errors.summary ?? errors.analysis, "Status") : "Checking…" };
  const high = d.analysis.findings.filter((f) => f.severity === "high").length;
  const medium = d.analysis.findings.filter((f) => f.severity === "medium").length;
  const tamper = s.tamper.total;
  if (high || tamper) {
    const parts = [high ? `${high} high-risk finding${high === 1 ? "" : "s"}` : "", tamper ? `${tamper} tampering event${tamper === 1 ? "" : "s"}` : ""].filter(Boolean);
    return { state: "critical", label: "Critical", text: parts.join(", "), detail: "Today. Open Security Events for details." };
  }
  const unknown = s.access.suspicious;
  const holds = s.pending_holds.count;
  if (medium || unknown || holds) {
    const parts = [medium ? `${medium} alert${medium === 1 ? "" : "s"}` : "", unknown ? `${unknown} unknown face${unknown === 1 ? "" : "s"}` : "",
      holds ? `${holds} awaiting approval` : ""].filter(Boolean);
    return { state: "alert", label: "Alert", text: parts.join(", "), detail: "Today. Open Security Events for details." };
  }
  if (!s.recognition.ready) return { state: "unknown", label: "Unknown", text: "Not monitoring: recognition unavailable", detail: s.recognition.reason ?? undefined };
  if (!s.camera.connected) return { state: "unknown", label: "Unknown", text: "Not monitoring: camera disconnected", detail: "Open Live Monitoring to start the camera." };
  if (!s.camera.streaming) return { state: "unknown", label: "Unknown", text: "Not monitoring: no camera frames", detail: "The camera is connected but has not sent a frame in the last few seconds." };
  return { state: "protected", label: "Protected", text: "Monitoring, no threats today" };
}

/* ------------------------------------------------------------------ 3D stage status */

export interface StageStatus {
  tone: "ok" | "warn" | "bad" | "muted";
  text: string;
  /** the scanning beam runs only while recognition really runs on a streaming camera */
  scanning: boolean;
}

export function stageStatus(online: boolean | null, s: DashboardSummaryDto | null, err: LoadError | null): StageStatus {
  if (online === false) return { tone: "bad", text: "Backend unavailable: camera and recognition status unknown", scanning: false };
  if (err === "database") return { tone: "warn", text: "Database unavailable", scanning: false };
  if (!s) return { tone: "muted", text: "Checking camera and recognition…", scanning: false };
  const td = s.recognition.test_double ? " (TEST DOUBLE)" : "";
  if (!s.recognition.ready) {
    const cam = s.camera.connected ? "Camera connected" : "Camera disconnected";
    return { tone: "bad", text: `${cam} · Recognition service unavailable${s.recognition.reason ? `: ${s.recognition.reason}` : ""}`, scanning: false };
  }
  if (!s.camera.connected) return { tone: "warn", text: "Camera disconnected · Recognition ready", scanning: false };
  if (!s.camera.streaming) return { tone: "warn", text: "Camera connected · waiting for frames", scanning: false };
  return { tone: "ok", text: `Camera connected · Face detection and recognition active${td}`, scanning: true };
}

/* ------------------------------------------------------------------ hook */

const RELOAD_ON = new Set(["access_decision", "security_alert", "unknown_person", "door_state", "recognition_uncertain", "enrollment", "visitor", "guest",
  "camera_connected", "camera_disconnected", "system", "settings"]);
const POLL_MS = 10000; // camera streaming state and relative times

export function useDashboard() {
  const [range, setRange] = useState<DashboardRange>("today");
  const [data, setData] = useState<DashboardData>({ today: null, overview: null, analysis: null, recent: null });
  const [errors, setErrors] = useState<DashboardErrors>({ summary: null, overview: null, analysis: null, recent: null });
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const rangeRef = useRef(range);
  rangeRef.current = range;
  const seq = useRef(0);

  const load = useCallback(async () => {
    const my = ++seq.current;
    const want = rangeRef.current;
    const settle = <T,>(p: Promise<T>) => p.then((v) => ({ v, e: null as LoadError | null }), (e) => ({ v: null as T | null, e: loadError(e) }));
    const [today, overview, analysis, recent] = await Promise.all([
      settle(api.dashboardSummary("today")),
      want === "today" ? Promise.resolve(null) : settle(api.dashboardSummary(want)),
      settle(api.securityAnalysis("24h")),
      settle(api.securityEvents({ range: "all", category: "all", page: 1, pageSize: 5 }).then((p) => p.items)),
    ]);
    if (my !== seq.current) return; // a newer load (range change, event) is on its way
    const ov = overview ?? today;
    setData({ today: today.v, overview: ov.v, analysis: analysis.v, recent: recent.v });
    setErrors({ summary: today.e, overview: ov.e, analysis: analysis.e, recent: recent.e });
    if (!today.e) setLoadedAt(Date.now());
  }, []);

  useEffect(() => {
    load();
  }, [range]);

  useEffect(() => {
    let timer = 0;
    const unsub = subscribeEvents(
      (e) => {
        if (!RELOAD_ON.has(e.type)) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(load, 500);
      },
      (connected) => {
        if (connected) load();
        else {
          setErrors({ summary: "offline", overview: "offline", analysis: "offline", recent: "offline" });
          setData({ today: null, overview: null, analysis: null, recent: null });
        }
      },
    );
    const poll = window.setInterval(load, POLL_MS);
    return () => {
      unsub();
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, []);

  return { data, errors, range, setRange, reload: load, loadedAt };
}

/* ------------------------------------------------------------------ hologram scanning signal */

let scanning = false;
const scanListeners = new Set<(s: boolean) => void>();
/** Set by the Dashboard; read by the 3D stage, which is mounted outside it. */
export function setStageScanning(s: boolean) {
  if (s === scanning) return;
  scanning = s;
  scanListeners.forEach((l) => l(s));
}
export function useStageScanning(): boolean {
  const [s, setS] = useState(scanning);
  useEffect(() => {
    scanListeners.add(setS);
    setS(scanning);
    return () => void scanListeners.delete(setS);
  }, []);
  return s;
}
