/**
 * Shared backend reachability for the header status line ("System Online" / "Backend Offline").
 * One poll of GET /api/health for the whole app, every 5 s, plus an immediate check when the browser
 * comes back online or the tab becomes visible.
 */
import { useEffect, useState } from "preact/hooks";
import { pingBackend } from "../api/client";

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

/** Text and dot colour for the header status line. */
export function backendLabel(s: BackendState): { text: string; tone: "ok" | "bad" | "muted" } {
  return s === "online" ? { text: "System Online", tone: "ok" } : s === "offline" ? { text: "Backend Offline", tone: "bad" } : { text: "Connecting…", tone: "muted" };
}
