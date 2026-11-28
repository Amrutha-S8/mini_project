import { AuthedImg } from "./AuthedImg";
import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "./Icon";
import { Portrait, SecureShield, StatsIcon } from "./Graphics";
import { DonutChart, type AccessBreakdown } from "./DonutChart";
import { navigate, useClock, useCountUp, type RouteId } from "../lib/hooks";
import { api } from "../api/client";
import { eventRow } from "../events/logic";
import type { DashboardData, SecurityState } from "../dashboard/useDashboard";
import { totalChange } from "../dashboard/useDashboard";

/* Dashboard cards. Every value comes from the backend (last 24 hours); null data = loading or backend offline. */

function Card({ children, class: className = "", delay = 0, label }: { children: ComponentChildren; class?: string; delay?: number; label: string }) {
  return (
    <section aria-label={label} class={`glass-card rise-in ${className}`} style={{ "--d": `${delay}ms` }}>
      {children}
    </section>
  );
}

export function SecurityStatusCard({ status }: { status: SecurityState }) {
  const tone = status.state === "secure" ? "text-ok" : status.state === "alert" ? "text-bad" : "text-(color:--text-muted)";
  return (
    <Card label="Security status" class="flex h-108 items-center gap-14 pr-10 pl-12" delay={80}>
      {/* the green check shield only means "secure"; otherwise it is shown greyed out */}
      <span class="shrink-0" style={status.state === "secure" ? undefined : { filter: "grayscale(1)", opacity: 0.35 }}>
        <SecureShield class="shield-glow h-76 w-68" />
      </span>
      <div class="min-w-0 pt-2">
        <h2 class="m-0 text-14 font-medium">Security Status</h2>
        <div class={`mt-2 text-22 leading-tight font-bold ${status.state === "secure" ? "text-glow-green" : ""} ${tone}`} data-testid="dash-status">
          {status.state === "secure" ? "Secure" : status.state === "alert" ? "Alert" : "Unknown"}
        </div>
        <div class={`mt-3 truncate text-11 ${tone}`} title={status.detail ? `${status.text}: ${status.detail}` : status.text} data-testid="dash-status-text">{status.text}</div>
      </div>
    </Card>
  );
}

export function TotalEventsCard({ data, error }: { data: DashboardData | null; error: string | null }) {
  const total = data?.analytics.totals.total ?? 0;
  const count = useCountUp(total);
  const ch = data ? totalChange(data) : null;
  const up = ch?.dir !== "down";
  return (
    <Card label="Total events" class="mt-12 flex h-87 items-center gap-20 pl-20" delay={160}>
      <StatsIcon class="glow-icon h-38 w-42 shrink-0" />
      <div class="min-w-0">
        <h2 class="m-0 text-13 font-medium" title="Access attempts recorded by AccessEngine in the last 24 hours">Total Events</h2>
        <div class="text-22 leading-tight font-semibold tabular-nums" data-testid="dash-total">{data ? count : "–"}</div>
        {!data ? (
          <div class="truncate text-11 text-(color:--text-muted)">{error ? "Backend offline" : "Loading…"}</div>
        ) : ch && (ch.dir === "up" || ch.dir === "down") ? (
          <div class={`flex items-center gap-3 text-13 font-semibold ${up ? "text-ok" : "text-bad"}`} title="vs. previous 24 h" data-testid="dash-change">
            <Icon name="arrowUp" size="0.8125rem" strokeWidth={2.6} class={up ? "" : "rotate-180"} />
            {ch.text}
          </div>
        ) : (
          <div class="truncate text-11 text-(color:--text-muted)" data-testid="dash-change">{ch?.dir === "flat" ? "Same as previous 24 h" : total ? "None in previous 24 h" : "Last 24 hours"}</div>
        )}
      </div>
    </Card>
  );
}

export function RecentActivityCard({ data, error }: { data: DashboardData | null; error: string | null }) {
  const now = useClock().getTime();
  const e = data?.latest ?? null;
  const v = e ? eventRow(e) : null;
  return (
    <Card label="Recent activity" class="mt-11 h-102 px-14 pt-14" delay={240}>
      <h2 class="m-0 text-14 font-medium">Recent Activity</h2>
      <div class="mt-9 flex items-center gap-18">
        <div class="relative h-57 w-66 shrink-0 overflow-hidden rounded-6 border border-[rgba(120,180,255,0.7)] shadow-[0_0_0.5rem_rgba(60,140,255,0.5)]">
          {e?.has_snapshot ? (
            <AuthedImg src={api.snapshotUrl(e.id)} alt="Camera snapshot of this event" class="h-full w-full object-cover" />
          ) : (
            <>
              <Portrait variant="profile" class={`h-full w-full ${e ? "" : "opacity-40"}`} />
              <span class="sr-only">Illustration (no camera snapshot for this event)</span>
            </>
          )}
          <span class="thumb-scan absolute right-0 left-0 h-2 bg-cyan/80 shadow-[0_0_0.4rem_#00D9FF]" aria-hidden="true" />
        </div>
        <ul class="m-0 flex min-w-0 list-none flex-col gap-6 p-0 text-12 whitespace-nowrap">
          <li class="flex min-w-0 items-center gap-8" data-testid="dash-recent">
            <span class={`status-dot h-6 w-6 shrink-0 rounded-full ${v ? "" : "bg-[#8ea4d2] text-[#8ea4d2]"}`} style={v ? { background: badgeColor(v.badge), color: badgeColor(v.badge) } : undefined} />
            <span class="line-clamp-2 leading-tight whitespace-normal [overflow-wrap:anywhere]" title={v ? `${v.title} · ${v.who}` : undefined}>
              {v ? v.title : !data ? (error ? "Backend offline" : "Loading…") : "No activity in 24 h"}
            </span>
          </li>
          <li class="flex min-w-0 items-center gap-8 text-(color:--text-muted)">
            <span class={`status-dot h-6 w-6 shrink-0 rounded-full ${v ? "" : "bg-[#8ea4d2] text-[#8ea4d2]"}`} style={v ? { background: badgeColor(v.badge), color: badgeColor(v.badge) } : undefined} />
            <span class="truncate">{e ? ago(e.created_at * 1000, now) : "–"}</span>
          </li>
        </ul>
      </div>
    </Card>
  );
}

function badgeColor(b: string): string {
  return b === "ALLOW" || b === "INFO" ? "#20F5A0" : b === "HOLD" || b === "WARN" ? "#ffc53d" : "#ff3d5e";
}

function ago(at: number, now: number): string {
  const m = Math.floor(Math.max(0, now - at) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  return `${Math.floor(m / 60)} h ago`;
}

export function AccessOverviewCard({ data, error }: { data: DashboardData | null; error: string | null }) {
  const t = data?.analytics.totals;
  const access: AccessBreakdown[] = [
    { key: "allowed", label: "Allowed", count: t?.authorized ?? 0, color: "#20F5A0" },
    { key: "denied", label: "Denied", count: t ? t.denied + t.suspicious : 0, color: "#ff3d5e" },
    { key: "hold", label: "Hold", count: t?.hold ?? 0, color: "#ffc53d" },
  ];
  const safe = t && t.total ? Math.round((t.authorized / t.total) * 100) : null;
  const shown = useCountUp(safe ?? 0);
  return (
    <Card label="Access overview" class="h-184 px-15 pt-18" delay={120}>
      <h2 class="m-0 text-14 font-semibold" title="Access attempts in the last 24 hours">Access Overview</h2>
      <div class="mt-8 flex items-center">
        <DonutChart key={t ? `${t.total}-${t.authorized}` : "none"} data={access} size={108} thickness={12} class="shrink-0">
          <div class="text-20 leading-none font-bold tabular-nums" data-testid="dash-safe">{safe === null ? "–" : `${shown}%`}</div>
          <div class="mt-4 text-11 text-(color:--text-muted)">{!t ? (error ? "Offline" : "…") : t.total ? "Allowed" : "No attempts"}</div>
        </DonutChart>
        <ul class="m-0 ml-16 flex flex-1 list-none flex-col gap-17 p-0 pr-6 text-12">
          {access.map((a) => (
            <li key={a.key} class="flex items-center gap-8" data-dash-access={a.key}>
              <span class="status-dot h-8 w-8 rounded-full" style={{ background: a.color, color: a.color }} />
              <span class="flex-1">{a.label}</span>
              <span class="font-semibold tabular-nums">{t ? a.count : "–"}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

const quickActions: { label: string; icon: IconName; to: RouteId }[] = [
  { label: "View Live Feed", icon: "camera", to: "live-monitoring" },
  { label: "Check Reports", icon: "fileChartColumn", to: "analytics" },
  { label: "AI Event Analysis", icon: "bot", to: "security-events" },
];

export function QuickActionsCard() {
  return (
    <Card label="Quick actions" class="mt-12 h-179 px-15 pt-16" delay={200}>
      <h2 class="m-0 text-15 font-semibold">Quick Actions</h2>
      <div class="mt-12 flex flex-col gap-8">
        {quickActions.map((a) => (
          <button
            key={a.to}
            type="button"
            class="neon-button flex h-35 cursor-pointer items-center gap-0 rounded-8 pl-20 text-13 font-medium"
            onClick={() => navigate(a.to)}
          >
            <Icon name={a.icon} size="1.125rem" class="glow-icon w-28 shrink-0" strokeWidth={2.2} />
            <span class="ml-17">{a.label}</span>
          </button>
        ))}
      </div>
    </Card>
  );
}
