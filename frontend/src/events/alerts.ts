/**
 * Header bell: the latest real alerts from the backend (/api/security/events?category=alerts).
 * Updated live over /ws/events and re-checked every 30 s. With no backend there are no alerts to show,
 * so the bell shows no count and says so; it never falls back to sample notifications.
 */
import { useCallback, useEffect, useState } from "preact/hooks";
import { api, subscribeEvents } from "../api/client";
import type { SecurityEventDto } from "../api/types";
import { isAlert, markAllRead, markRead, type ReadState } from "./logic";

const KEY = "shs.alerts.read";
const LIMIT = 8;

function loadRead(): ReadState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "");
    if (typeof v?.upTo === "number" && Array.isArray(v.ids)) return v;
  } catch {
    /* none saved, or storage unavailable */
  }
  return { upTo: 0, ids: [] };
}

function saveRead(s: ReadState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable (private mode / file viewer): read state lasts for this page only */
  }
}

export function useAlerts() {
  const [items, setItems] = useState<SecurityEventDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [read, setRead] = useState<ReadState>(loadRead);

  const load = useCallback(() => {
    api.securityEvents({ range: "30d", category: "alerts", page: 1, pageSize: LIMIT }).then(
      (r) => {
        setItems(r.items);
        setError(null);
      },
      () => {
        setItems(null);
        setError("Backend offline");
      },
    );
  }, []);

  useEffect(() => {
    load();
    let timer = 0;
    const unsub = subscribeEvents(
      (e) => {
        if (!isAlert(e) && e.type !== "access_decision") return; // decisions can resolve a HOLD shown here
        window.clearTimeout(timer);
        timer = window.setTimeout(load, 300);
      },
      (connected) => connected && load(),
    );
    const poll = window.setInterval(load, 30000);
    return () => {
      unsub();
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, []);

  const update = (next: ReadState) => {
    setRead(next);
    saveRead(next);
  };
  return {
    items,
    error,
    read,
    markRead: (id: number) => update(markRead(read, id)),
    markAllRead: () => items && items.length && update(markAllRead(read, items.map((i) => i.id))),
  };
}
