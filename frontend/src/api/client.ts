import type { DoorDto, EventDto, SystemStatusDto } from "./types";

/**
 * Backend base URL.
 * - Served by the backend itself (http://127.0.0.1:8000): same origin.
 * - Otherwise: localStorage "shs-api-base", or http://127.0.0.1:8000.
 */
export function apiBase(): string {
  const w = window as unknown as { SHS_API_BASE?: string };
  if (w.SHS_API_BASE) return w.SHS_API_BASE.replace(/\/$/, "");
  try {
    const saved = localStorage.getItem("shs-api-base");
    if (saved) return saved.replace(/\/$/, "");
  } catch {
    /* storage unavailable */
  }
  if (location.protocol.startsWith("http") && location.port === "8000") return location.origin;
  return "http://127.0.0.1:8000";
}

export function wsUrl(path: string): string {
  return apiBase().replace(/^http/, "ws") + path;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiBase() + path, { signal, headers: { Accept: "application/json" } });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "backend unreachable");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* not json */
    }
    throw new ApiError(res.status, String(detail));
  }
  return (await res.json()) as T;
}

export const api = {
  status: (signal?: AbortSignal) => get<SystemStatusDto>("/api/system/status", signal),
  door: (signal?: AbortSignal) => get<DoorDto>("/api/door", signal),
  events: (params: { limit?: number; types?: string[] } = {}, signal?: AbortSignal) => {
    const q = new URLSearchParams({ limit: String(params.limit ?? 30) });
    for (const t of params.types ?? []) q.append("type", t);
    return get<{ items: EventDto[] }>(`/api/events?${q}`, signal).then((r) => r.items);
  },
  snapshotUrl: (eventId: number) => `${apiBase()}/api/events/${eventId}/snapshot`,
};

/** Subscribes to /ws/events with automatic reconnect. Returns an unsubscribe function. */
export function subscribeEvents(onEvent: (e: EventDto) => void, onState: (connected: boolean) => void): () => void {
  let ws: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  let timer = 0;
  const connect = () => {
    if (closed) return;
    ws = new WebSocket(wsUrl("/ws/events"));
    ws.onopen = () => {
      retry = 0;
      onState(true);
    };
    ws.onmessage = (m) => {
      try {
        const msg = JSON.parse(m.data);
        if (msg.type === "event") onEvent(msg.event as EventDto);
      } catch {
        /* ignore malformed */
      }
    };
    ws.onclose = () => {
      onState(false);
      if (!closed) timer = window.setTimeout(connect, Math.min(10000, 1000 * 2 ** retry++));
    };
  };
  connect();
  return () => {
    closed = true;
    window.clearTimeout(timer);
    ws?.close();
  };
}
