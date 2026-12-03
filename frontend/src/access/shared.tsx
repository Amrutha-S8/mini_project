/**
 * Pieces shared by the access pages: card chrome and one data hook that reads members and system status
 * from the backend. Nothing here invents data: when the backend is
 * unreachable the values stay null and `error` says why.
 */
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { api, ApiError, subscribeEvents } from "../api/client";
import type { MemberDto, SystemStatusDto } from "../api/types";

export function Card({ children, class: cls = "", label, delay = 0, id }: { children: ComponentChildren; class?: string; label: string; delay?: number; id?: string }) {
  return (
    <section aria-label={label} id={id} class={`glass-card rise-in ${cls}`} style={{ "--d": `${delay}ms` }}>
      {children}
    </section>
  );
}

export function CardTitle({ icon, children, tone = "text-[#9fd0ff]" }: { icon: IconName; children: ComponentChildren; tone?: string }) {
  return (
    <h2 class="m-0 flex items-center gap-10 text-14 font-semibold">
      <Icon name={icon} size="1.25rem" strokeWidth={2.2} class={`glow-icon ${tone}`} />
      {children}
    </h2>
  );
}

export const errText = (e: unknown) => (e instanceof ApiError && e.status === 0 ? "Backend offline" : (e as Error).message);

/** Members and system status for Access Management. `error` is set only when the members can't be loaded. */
export function useAccessData() {
  const [members, setMembers] = useState<MemberDto[] | null>(null);
  const [status, setStatus] = useState<SystemStatusDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMembers = useCallback(() => api.members().then(setMembers), []);
  const loadStatus = useCallback(() => api.status().then(setStatus), []);

  const loadAll = useCallback(async () => {
    const [m] = await Promise.allSettled([loadMembers(), loadStatus()]);
    setError(m.status === "rejected" ? errText(m.reason) : null);
  }, []);

  useEffect(() => {
    loadAll();
    const unsub = subscribeEvents(
      (e) => {
        if (e.type === "enrollment") loadMembers().catch(() => {});
        if (e.type === "system") loadStatus().catch(() => {});
      },
      (connected) => {
        if (connected) loadAll();
        else setError((e) => e ?? "Backend offline"); // live link lost: stop presenting the shown data as current
      },
    );
    // Also check every 10 s, so the page notices the backend going away or coming back.
    const poll = window.setInterval(() => {
      api.status().then(
        (s) => {
          setStatus(s);
          setError((e) => {
            if (e) loadAll();
            return e;
          });
        },
        (e) => setError(errText(e)),
      );
    }, 10000);
    return () => {
      unsub();
      window.clearInterval(poll);
    };
  }, []);

  return { members, status, error, loadMembers, loadAll };
}
