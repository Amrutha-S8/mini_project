/**
 * Dashboard data from the backend (last 24 hours), using existing read-only endpoints:
 *   /api/analytics?range=24h         attempt counts and the previous 24 h for the change
 *   /api/security/analysis?range=24h medium/high findings (advisory rule-based analysis)
 *   /api/security/events?range=24h   the newest event for Recent Activity
 * Nothing is invented: while loading or with the backend offline the values are null and the cards say so.
 */
import { useCallback, useEffect, useState } from "preact/hooks";
import { api, subscribeEvents } from "../api/client";
import type { AnalyticsDto, SecurityAnalysisDto, SecurityEventDto } from "../api/types";
import { errText } from "../access/shared";
import { change } from "../analytics/logic";

export interface DashboardData {
  analytics: AnalyticsDto;
  analysis: SecurityAnalysisDto;
  latest: SecurityEventDto | null;
}

export interface SecurityState {
  state: "secure" | "alert" | "unknown";
  threats: number | null;
  text: string;
  /** e.g. "3 alerts, 2 on hold" (tooltip) */
  detail?: string;
}

/** Active threats = medium/high analysis findings plus HOLD decisions waiting for the homeowner. */
export function securityState(d: DashboardData | null, error: string | null): SecurityState {
  if (!d) return { state: "unknown", threats: null, text: error ? "Backend offline: status unknown" : "Checking…" };
  const findings = d.analysis.findings.filter((f) => f.severity === "high" || f.severity === "medium").length;
  const holds = d.analytics.pending_holds_now;
  const threats = findings + holds;
  if (threats === 0) return { state: "secure", threats: 0, text: "No active threats" };
  const parts = [findings ? `${findings} alert${findings === 1 ? "" : "s"}` : "", holds ? `${holds} on hold` : ""].filter(Boolean);
  return { state: "alert", threats, text: `${threats} active threat${threats === 1 ? "" : "s"}`, detail: parts.join(", ") };
}

export function totalChange(d: DashboardData): { text: string; dir: "up" | "down" | "flat" | "none" } {
  return change(d.analytics.totals.total, d.analytics.previous?.total);
}

const RELOAD_ON = new Set(["access_decision", "security_alert", "unknown_person", "door_state", "member_recognized", "recognition_uncertain"]);

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [analytics, analysis, page] = await Promise.all([
        api.analytics("24h"),
        api.securityAnalysis("24h"),
        api.securityEvents({ range: "24h", category: "all", page: 1, pageSize: 1 }),
      ]);
      setData({ analytics, analysis, latest: page.items[0] ?? null });
      setError(null);
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => {
    load();
    let timer = 0;
    const unsub = subscribeEvents(
      (e) => {
        if (!RELOAD_ON.has(e.type)) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(load, 600);
      },
      (connected) => (connected ? load() : setError((x) => x ?? "Backend offline")),
    );
    const poll = window.setInterval(load, 15000); // relative times and offline detection
    return () => {
      unsub();
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, []);
  return { data: error ? null : data, error };
}
