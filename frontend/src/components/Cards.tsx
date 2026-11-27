import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "./Icon";
import { Portrait, SecureShield, StatsIcon } from "./Graphics";
import { DonutChart } from "./DonutChart";
import { formatAgo, safePercent, type DashboardData } from "../data/preview";
import { navigate, useCountUp, type RouteId } from "../lib/hooks";

function PreviewTag() {
  return (
    <span
      class="preview-chip absolute top-6 right-7 rounded-full px-5 text-[0.4375rem] leading-[0.75rem] font-semibold uppercase"
      title="Preview data - not real security events"
    >
      Preview
    </span>
  );
}

function Card({ children, class: className = "", delay = 0, label }: { children: ComponentChildren; class?: string; delay?: number; label: string }) {
  return (
    <section aria-label={label} class={`glass-card rise-in ${className}`} style={{ "--d": `${delay}ms` }}>
      {children}
    </section>
  );
}

export function SecurityStatusCard({ data }: { data: DashboardData["securityStatus"] }) {
  const secure = data.state === "secure";
  return (
    <Card label="Security status" class="flex h-108 items-center gap-14 pr-10 pl-12" delay={80}>
      <PreviewTag />
      <SecureShield class="shield-glow h-76 w-68 shrink-0" />
      <div class="pt-2">
        <h2 class="m-0 text-14 font-medium">Security Status</h2>
        <div class={`mt-2 text-22 leading-tight font-bold text-glow-green ${secure ? "text-ok" : "text-bad"}`}>{secure ? "Secure" : "Alert"}</div>
        <div class="text-ok mt-3 text-11">
          {data.activeThreats === 0 ? "No active threats" : `${data.activeThreats} active threats`}
        </div>
      </div>
    </Card>
  );
}

export function TotalEventsCard({ data }: { data: DashboardData["totalEvents"] }) {
  const count = useCountUp(data.count);
  const up = data.changePercent >= 0;
  return (
    <Card label="Total events" class="mt-12 flex h-87 items-center gap-20 pl-20" delay={160}>
      <PreviewTag />
      <StatsIcon class="glow-icon h-38 w-42 shrink-0" />
      <div>
        <h2 class="m-0 text-13 font-medium">Total Events</h2>
        <div class="text-22 leading-tight font-semibold tabular-nums">{count}</div>
        <div class={`flex items-center gap-3 text-13 font-semibold ${up ? "text-ok" : "text-bad"}`} title={data.period}>
          <Icon name="arrowUp" size="0.8125rem" strokeWidth={2.6} class={up ? "" : "rotate-180"} />
          {up ? "+" : ""}
          {data.changePercent}%
        </div>
      </div>
    </Card>
  );
}

export function RecentActivityCard({ data }: { data: DashboardData["recentActivity"] }) {
  return (
    <Card label="Recent activity" class="mt-11 h-102 px-14 pt-14" delay={240}>
      <PreviewTag />
      <h2 class="m-0 text-14 font-medium">Recent Activity</h2>
      <div class="mt-9 flex items-center gap-18">
        <div class="relative h-57 w-66 shrink-0 overflow-hidden rounded-6 border border-[rgba(120,180,255,0.7)] shadow-[0_0_0.5rem_rgba(60,140,255,0.5)]">
          <Portrait variant="profile" class="h-full w-full" />
          <span class="thumb-scan absolute right-0 left-0 h-2 bg-cyan/80 shadow-[0_0_0.4rem_#00D9FF]" aria-hidden="true" />
          <span class="sr-only">Preview snapshot</span>
        </div>
        <ul class="m-0 flex list-none flex-col gap-8 p-0 text-12 whitespace-nowrap">
          <li class="flex items-center gap-8">
            <span class="status-dot h-6 w-6 rounded-full bg-ok text-ok" />
            {data.label}
          </li>
          <li class="flex items-center gap-8 text-(color:--text-muted)">
            <span class="status-dot h-6 w-6 rounded-full bg-ok text-ok" />
            {formatAgo(data.minutesAgo)}
          </li>
        </ul>
      </div>
    </Card>
  );
}

export function AccessOverviewCard({ access }: { access: DashboardData["access"] }) {
  const safe = safePercent(access);
  const shown = useCountUp(safe);
  return (
    <Card label="Access overview" class="h-184 px-15 pt-18" delay={120}>
      <PreviewTag />
      <h2 class="m-0 text-14 font-semibold">Access Overview</h2>
      <div class="mt-8 flex items-center">
        <DonutChart data={access} size={108} thickness={12} class="shrink-0">
          <div class="text-20 leading-none font-bold tabular-nums">{shown}%</div>
          <div class="mt-4 text-11 text-(color:--text-muted)">Safe</div>
        </DonutChart>
        <ul class="m-0 ml-16 flex flex-1 list-none flex-col gap-17 p-0 pr-6 text-12">
          {access.map((a) => (
            <li key={a.key} class="flex items-center gap-8">
              <span class="status-dot h-8 w-8 rounded-full" style={{ background: a.color, color: a.color }} />
              <span class="flex-1">{a.label}</span>
              <span class="font-semibold tabular-nums">{a.count}</span>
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
