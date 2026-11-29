/**
 * Shared backend reachability for the header status line ("System Online" / "Backend Offline").
 * One poll of GET /api/health for the whole app, every 5 s, plus an immediate check when the browser
 * comes back online or the tab becomes visible.
 */
import { useEffect, useState } from "preact/hooks";
import { liveUpdatesOk, offlineHelp, onLiveUpdates, pingBackend } from "../api/client";

export type BackendState = "checking" | "online" | "offline";

const POLL_MS = 5000;
let state: BackendState = "checking";
let timer = 0;
let running = false;
const listeners = new Set<(s: BackendState) => void>();

async function check() {
  window.clearTimeout(timer);
  const ok = await pingBackend();
  const next: BackendState = ok ? "online" : "offline";
  if (next !== state) {
    state = next;
    listeners.forEach((l) => l(state));
  }
  if (running) timer = window.setTimeout(check, POLL_MS);
}

const onWake = () => {
  if (document.visibilityState !== "hidden") void check();
};

function start() {
  running = true;
  window.addEventListener("online", onWake);
  window.addEventListener("offline", onWake);
  document.addEventListener("visibilitychange", onWake);
  void check();
}

function stop() {
  running = false;
  window.clearTimeout(timer);
  window.removeEventListener("online", onWake);
  window.removeEventListener("offline", onWake);
  document.removeEventListener("visibilitychange", onWake);
}

export function useBackendState(): BackendState {
  const [s, setS] = useState<BackendState>(state);
  useEffect(() => {
    listeners.add(setS);
    if (listeners.size === 1) start();
    setS(state);
    return () => {
      listeners.delete(setS);
      if (listeners.size === 0) stop();
    };
  }, []);
  return s;
}

/** Is the live-update socket (/ws/events) connected? null until the first attempt finishes. */
export function useLiveUpdates(): boolean | null {
  const [ok, setOk] = useState(liveUpdatesOk());
  useEffect(() => onLiveUpdates(setOk), []);
  return ok;
}

/** Text, dot colour and explanation for the header status line. */
export function backendLabel(s: BackendState, live: boolean | null = null): { text: string; tone: "ok" | "warn" | "bad" | "muted"; help: string } {
  if (s === "online" && live === false)
    return { text: "System Online · live updates off", tone: "warn",
      help: "The backend answers, but its WebSocket does not (often the websockets package is missing: pip install -r requirements.txt). Pages refresh every few seconds instead." };
  if (s === "online") return { text: "System Online", tone: "ok", help: "The backend answers." };
  if (s === "offline") return { text: "Backend Offline", tone: "bad", help: offlineHelp() };
  return { text: "Connecting…", tone: "muted", help: "Checking the backend…" };
}
