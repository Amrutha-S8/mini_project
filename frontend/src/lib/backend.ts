/**
 * Shared backend reachability for the header status line ("System Online" / "Backend Offline") and the Dashboard.
 * One GET /api/health for the whole app: every 5 s while online; while offline the gap grows (5, 10, 20, 30 s) so a
 * stopped backend is not hammered, and "Retry now", the browser coming back online or the tab becoming visible check
 * at once. The time of the last successful answer is kept. A database problem is reported separately: the backend
 * still answers, so it is not "offline".
 */
import { useEffect, useState } from "preact/hooks";
import { checkHealth, liveUpdatesOk, offlineHelp, onLiveUpdates, reconnectLiveUpdates } from "../api/client";

export type BackendState = "checking" | "online" | "offline";

export interface BackendInfo {
  state: BackendState;
  /** unix ms of the last successful health check, null if none yet */
  lastOkAt: number | null;
  /** false: the backend answers but its database does not; null: unknown */
  database: boolean | null;
  /** false: this tab may not read without a valid admin token (another device, or strict mode) */
  readOk: boolean | null;
  /** true: changes from this tab need the admin token (another device); false: this laptop */
  changesNeedToken: boolean | null;
  /** face recognition service; null: unknown */
  recognition: { ready: boolean; reason: string | null } | null;
  /** unix ms of the next automatic check */
  nextCheckAt: number | null;
  /** failed checks in a row */
  failures: number;
}

export const POLL_MS = 5000;
export const MAX_RETRY_MS = 30000;
/** Gap before the next check: steady while online, growing while offline. */
export function retryDelay(failures: number): number {
  return failures <= 0 ? POLL_MS : Math.min(MAX_RETRY_MS, POLL_MS * 2 ** (failures - 1));
}

let info: BackendInfo = { state: "checking", lastOkAt: null, database: null, readOk: null, changesNeedToken: null, recognition: null, nextCheckAt: null, failures: 0 };
let timer = 0;
let running = false;
let inFlight: Promise<void> | null = null;
const listeners = new Set<(i: BackendInfo) => void>();

function publish(next: BackendInfo) {
  info = next;
  listeners.forEach((l) => l(info));
}

async function check(): Promise<void> {
  window.clearTimeout(timer);
  const h = await checkHealth();
  const failures = h ? 0 : info.failures + 1;
  const delay = retryDelay(failures);
  const recovered = !!h && info.state === "offline";
  publish({
    state: h ? "online" : "offline",
    lastOkAt: h ? Date.now() : info.lastOkAt,
    database: h ? h.database !== false : info.database,
    readOk: h ? h.read_ok !== false : info.readOk,
    changesNeedToken: h ? h.token_for_changes === true : info.changesNeedToken,
    recognition: h ? h.recognition ?? null : info.recognition,
    failures,
    nextCheckAt: running ? Date.now() + delay : null,
  });
  if (recovered) reconnectLiveUpdates(); // every page reloads as soon as its live-update socket is back
  if (running) timer = window.setTimeout(() => void runCheck(), delay);
}

function runCheck(): Promise<void> {
  inFlight ??= check().finally(() => (inFlight = null));
  return inFlight;
}

/** Check the backend now (the "Retry now" button). */
export function retryNow(): Promise<void> {
  return runCheck();
}

const onWake = () => {
  if (document.visibilityState !== "hidden") void runCheck();
};

function start() {
  running = true;
  window.addEventListener("online", onWake);
  window.addEventListener("offline", onWake);
  document.addEventListener("visibilitychange", onWake);
  void runCheck();
}

function stop() {
  running = false;
  window.clearTimeout(timer);
  window.removeEventListener("online", onWake);
  window.removeEventListener("offline", onWake);
  document.removeEventListener("visibilitychange", onWake);
}

export function useBackendInfo(): BackendInfo {
  const [s, setS] = useState<BackendInfo>(info);
  useEffect(() => {
    listeners.add(setS);
    if (listeners.size === 1) start();
    setS(info);
    return () => {
      listeners.delete(setS);
      if (listeners.size === 0) stop();
    };
  }, []);
  return s;
}

export function useBackendState(): BackendState {
  return useBackendInfo().state;
}

/** Is the live-update socket (/ws/events) connected? null until the first attempt finishes. */
export function useLiveUpdates(): boolean | null {
  const [ok, setOk] = useState(liveUpdatesOk());
  useEffect(() => onLiveUpdates(setOk), []);
  return ok;
}

/** Text, dot colour and explanation for the header status line. Order: offline > database > token > live updates > recognition. */
export function backendLabel(s: BackendState, live: boolean | null = null, database: boolean | null = null,
  readOk: boolean | null = null, recognition: BackendInfo["recognition"] = null): { text: string; tone: "ok" | "warn" | "bad" | "muted"; help: string } {
  if (s === "online" && database === false)
    return { text: "System Online · database unavailable", tone: "warn", help: "The backend answers, but its database query failed. Check the backend window for the error." };
  if (s === "online" && readOk === false)
    return { text: "System Online · admin token needed", tone: "warn",
      help: "The backend answers, but this device must enter the admin token (SHS_ADMIN_TOKEN in backend\\.env on the laptop) before it can see any data." };
  if (s === "online" && live === false)
    return { text: "System Online · live updates off", tone: "warn",
      help: "The backend answers, but its WebSocket does not (often the websockets package is missing: pip install -r requirements.txt). Pages refresh every few seconds instead." };
  if (s === "online" && recognition && !recognition.ready)
    return { text: "System Online · recognition off", tone: "warn",
      help: `The backend and database work, but face recognition is not running: ${recognition.reason ?? "unknown reason"}.` };
  if (s === "online") return { text: "System Online", tone: "ok", help: "The backend and database answer." };
  if (s === "offline") return { text: "Backend Offline", tone: "bad", help: offlineHelp() };
  return { text: "Connecting…", tone: "muted", help: "Checking the backend…" };
}

/** The latest known backend state, for timers that should not send requests while the backend is offline. */
export function backendState(): BackendState {
  return info.state;
}
