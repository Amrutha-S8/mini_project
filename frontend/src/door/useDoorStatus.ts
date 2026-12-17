/**
 * The virtual door as the backend reports it: door state (GET /api/door), the pending approval requests (HOLDs) and
 * the latest decision. Refreshed on every decision or door event (live updates) and every 10 s as a safety net; while
 * the backend does not answer the view is "closed" (never "open"). The relock countdown runs on the local clock.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { api } from "../api/client";
import type { DecisionDto, DoorDto } from "../api/types";
import { backendState } from "../lib/backend";
import { onBackendEvent } from "../lib/eventHub";
import { doorView, type DoorView } from "./logic";

export interface DoorStatus {
  view: DoorView;
  door: DoorDto | null;
  pending: DecisionDto[];
  pendingIds: Set<number>;
  reachable: boolean | null;
  reload: () => void;
}

const POLL_MS = 10_000;

export function useDoorStatus(): DoorStatus {
  const [s, setS] = useState<{ door: DoorDto | null; pending: DecisionDto[]; last: DecisionDto | null; reachable: boolean | null; skew?: number }>(
    { door: null, pending: [], last: null, reachable: null });
  const [now, setNow] = useState(() => Date.now() / 1000);
  const loadRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();
    let seq = 0, applied = 0; // a slower, older response never overwrites a newer one
    let relockTimer = 0;
    const load = async () => {
      const mine = ++seq;
      try {
        const [door, pending, recent] = await Promise.all([api.door(ctrl.signal), api.decisions({ limit: 10, pendingHolds: true }, ctrl.signal),
          api.decisions({ limit: 1 }, ctrl.signal)]);
        if (!alive || mine < applied) return;
        applied = mine;
        const skew = typeof door.server_time === "number" ? door.server_time - Date.now() / 1000 : 0;
        setS({ door, pending, last: recent[0] ?? null, reachable: true, skew });
        // ask again right after the backend's relock deadline (the live event normally arrives first)
        window.clearTimeout(relockTimer);
        if (door.state === "UNLOCKED" && door.unlocked_until) {
          relockTimer = window.setTimeout(load, Math.max(0, (door.unlocked_until - skew - Date.now() / 1000) * 1000) + 150);
        }
      } catch (e) {
        if (alive && mine >= applied && (e as Error).name !== "AbortError") setS((x) => ({ ...x, reachable: false }));
      }
    };
    loadRef.current = load;
    load();
    const off = onBackendEvent(
      (e) => { if (e.type === "access_decision" || e.type === "door_state") load(); },
      (connected) => { if (connected) load(); else setS((x) => ({ ...x, reachable: false })); },
    );
    // no requests while the backend is known to be offline (the live-update connection reports when it is back)
    const t = window.setInterval(() => { if (!document.hidden && backendState() !== "offline") load(); }, POLL_MS);
    const clock = window.setInterval(() => setNow(Date.now() / 1000), 250); // fine enough for the opening / closing phases
    return () => { alive = false; ctrl.abort(); off(); window.clearInterval(t); window.clearInterval(clock); window.clearTimeout(relockTimer); };
  }, []);

  const view = doorView({ ...s, now });
  const pendingIds = useMemo(() => new Set(s.pending.map((p) => p.id)), [s.pending]);
  return { view, door: s.door, pending: s.pending, pendingIds, reachable: s.reachable, reload: () => loadRef.current() };
}
