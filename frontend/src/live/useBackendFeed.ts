import { backendState } from "../lib/backend";
import { useEffect, useState } from "preact/hooks";
import { api, subscribeEvents } from "../api/client";
import type { DoorDto, EventDto, SystemStatusDto } from "../api/types";

export interface BackendFeed {
  reachable: boolean | null; // null while the first request is pending
  events: EventDto[]; // newest first
  status: SystemStatusDto | null;
  door: DoorDto | null;
}

/** Real events from the backend: initial page via REST, then live via /ws/events. */
export function useBackendFeed(): BackendFeed {
  const [feed, setFeed] = useState<BackendFeed>({ reachable: null, events: [], status: null, door: null });

  useEffect(() => {
    const ctrl = new AbortController();
    let alive = true;

    const refresh = async () => {
      try {
        const [status, events] = await Promise.all([api.status(ctrl.signal), api.events({ limit: 40 }, ctrl.signal)]);
        if (alive) setFeed((f) => ({ ...f, reachable: true, status, door: status.door, events: mergeEvents(events, f.events) }));
      } catch (e) {
        if (alive && (e as Error).name !== "AbortError") setFeed((f) => ({ ...f, reachable: false }));
      }
    };
    refresh();
    const unsubscribe = subscribeEvents(
      (ev) => {
        setFeed((f) => ({
          ...f,
          events: mergeEvents([ev], f.events),
          door: ev.type === "door_state" ? { ...(f.door ?? { since: ev.created_at, unlocked_until: null, last_decision_id: null, virtual: true }), state: (ev.data?.state as "LOCKED" | "UNLOCKED") ?? "LOCKED", since: ev.created_at, last_decision_id: ev.decision_id } : f.door,
        }));
      },
      (connected) => {
        if (connected) refresh();
        else setFeed((f) => ({ ...f, reachable: false }));
      },
    );
    // no requests while the backend is known to be offline (the live-update connection reports when it is back)
    const poll = window.setInterval(() => { if (!document.hidden && backendState() !== "offline") refresh(); }, 15000);
    return () => {
      alive = false;
      ctrl.abort();
      unsubscribe();
      window.clearInterval(poll);
    };
  }, []);

  return feed;
}

function mergeEvents(incoming: EventDto[], existing: EventDto[]): EventDto[] {
  const byId = new Map<number, EventDto>();
  for (const e of existing) byId.set(e.id, e);
  for (const e of incoming) byId.set(e.id, e);
  return [...byId.values()].sort((a, b) => b.id - a.id).slice(0, 80);
}
