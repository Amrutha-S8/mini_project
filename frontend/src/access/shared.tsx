/**
 * Pieces shared by the access pages: card chrome and one data hook that reads members, access decisions,
 * settings, statistics and system status from the backend. Nothing here invents data: when the backend is
 * unreachable the values stay null and `error` says why.
 */
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { api, ApiError, subscribeEvents } from "../api/client";
import type { AccessDecisionRow, AccessSettingsDto, AccessStatsDto, MemberDto, StatsRange, SystemStatusDto } from "../api/types";

export function Card({ children, class: cls = "", label, delay = 0 }: { children: ComponentChildren; class?: string; label: string; delay?: number }) {
  return (
    <section aria-label={label} class={`glass-card rise-in ${cls}`} style={{ "--d": `${delay}ms` }}>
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

export function useAccessData() {
  const [members, setMembers] = useState<MemberDto[] | null>(null);
  const [decisions, setDecisions] = useState<AccessDecisionRow[] | null>(null);
  const [settings, setSettings] = useState<AccessSettingsDto | null>(null);
  const [status, setStatus] = useState<SystemStatusDto | null>(null);
  const [range, setRange] = useState<StatsRange>("week");
  const [stats, setStats] = useState<AccessStatsDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rangeRef = useRef(range);
  rangeRef.current = range;

  const loadMembers = useCallback(() => api.members().then(setMembers), []);
  const loadDecisions = useCallback(() => api.decisions({ limit: 20 }).then(setDecisions), []);
  const loadStats = useCallback(() => api.stats(rangeRef.current).then(setStats), []);
  const loadSettings = useCallback(() => api.accessSettings().then(setSettings), []);
  const loadStatus = useCallback(() => api.status().then(setStatus), []);

  const loadAll = useCallback(async () => {
    const results = await Promise.allSettled([loadMembers(), loadDecisions(), loadStats(), loadSettings(), loadStatus()]);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    setError(failed ? errText(failed.reason) : null);
  }, []);

  useEffect(() => {
    loadAll();
    let timer = 0;
    const unsub = subscribeEvents(
      (e) => {
        if (e.type === "access_decision" || e.type === "door_state") {
          window.clearTimeout(timer);
          timer = window.setTimeout(() => { loadDecisions().catch(() => {}); loadStats().catch(() => {}); }, 250);
        }
        if (e.type === "enrollment") loadMembers().catch(() => {});
        if (e.type === "settings") loadSettings().catch(() => {});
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
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, []);

  useEffect(() => {
    setStats(null);
    loadStats().catch((e) => setError(errText(e)));
  }, [range]);

  return { members, decisions, settings, setSettings, status, stats, range, setRange, error, loadMembers, loadDecisions, loadStats, loadAll };
}
