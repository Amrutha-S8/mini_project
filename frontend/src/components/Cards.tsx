import { AuthedImg } from "./AuthedImg";
import type { ComponentChildren } from "preact";
import { Icon, type IconName } from "./Icon";
import { SecureShield, StatsIcon } from "./Graphics";
import { DonutChart, type AccessBreakdown } from "./DonutChart";
import { formatClock, navigate, useClock, useCountUp, type RouteId } from "../lib/hooks";
import { api } from "../api/client";
import { errText } from "../access/shared";
import { eventRow } from "../events/logic";
import type { DashboardRange, DashboardSummaryDto, SecurityEventDto } from "../api/types";
import { errorText, type LoadError, type SecurityState, type StageStatus } from "../dashboard/useDashboard";
import { useState } from "preact/hooks";

/* Dashboard cards. Every value comes from the backend; null data = loading, an error, or the backend offline,
   and the card says which. Nothing is filled in with sample values. */

function Card({ children, class: className = "", delay = 0, label }: { children: ComponentChildren; class?: string; delay?: number; label: string }) {
  return (
    <section aria-label={label} class={`glass-card rise-in ${className}`} style={{ "--d": `${delay}ms` }}>
      {children}
    </section>
  );
}

const LEVEL_TONE: Record<SecurityState["state"], string> = {
  protected: "text-ok", alert: "text-[#ffc53d]", critical: "text-bad", unknown: "text-(color:--text-muted)", offline: "text-bad",
};

export function SecurityStatusCard({ status }: { status: SecurityState }) {
  const tone = LEVEL_TONE[status.state];
  const ok = status.state === "protected";
  return (
    <Card label="Security status" class="flex h-108 shrink-0 items-center gap-14 pr-10 pl-12" delay={80}>
      {/* the green check shield only means "protected"; otherwise it is shown greyed out */}
      <span class="shrink-0" style={ok ? undefined : { filter: "grayscale(1)", opacity: 0.35 }}>
        <SecureShield class="shield-glow h-76 w-68" />
      </span>
      <div class="min-w-0 pt-2">
        <h2 class="m-0 text-14 font-medium">Security Status</h2>
        <div class={`mt-2 text-22 leading-tight font-bold ${ok ? "text-glow-green" : ""} ${tone}`} data-testid="dash-status" data-state={status.state}>
          {status.label}
        </div>
        <div class={`mt-3 line-clamp-2 text-11 leading-tight ${tone}`} title={status.detail ? `${status.text}. ${status.detail}` : status.text} data-testid="dash-status-text">{status.text}</div>
      </div>
    </Card>
  );
}

function msg(err: LoadError | null, loading: string) {
  return err ? errorText(err, "Data") : loading;
}

const BREAKDOWN: { key: string; label: string; color: string; title: string; get: (s: DashboardSummaryDto) => number }[] = [
  { key: "allowed", label: "Allowed", color: "#20F5A0", title: "Allowed by AccessEngine", get: (s) => s.access.authorized },
  { key: "denied", label: "Denied", color: "#ff3d5e", title: "Registered member denied (schedule, deactivated)", get: (s) => s.access.denied },
  { key: "hold", label: "HOLD", color: "#ffc53d", title: "Waiting for the homeowner's decision", get: (s) => s.access.hold },
  { key: "suspicious", label: "Unknown", color: "#ff7a3d", title: "Unknown face denied (suspicious)", get: (s) => s.access.suspicious },
  { key: "tamper", label: "Tamper", color: "#c86bff", title: "Liveness (photo/screen) failures and bursts of wrong admin tokens", get: (s) => s.tamper.total },
];

export function TotalEventsCard({ s, err }: { s: DashboardSummaryDto | null; err: LoadError | null }) {
  const count = useCountUp(s?.access.total ?? 0);
  return (
    <Card label="Total events" class="mt-12 shrink-0" delay={160}>
      <button type="button" class="dash-card-btn flex w-full cursor-pointer items-center gap-16 border-0 bg-transparent px-16 pt-12 pb-10 text-left"
        onClick={() => navigate("security-events", { tab: "access" })} title="Open these access attempts in Security Events" data-testid="dash-total-card">
        <StatsIcon class="glow-icon h-38 w-42 shrink-0" />
        <div class="min-w-0 flex-1">
          <h2 class="m-0 text-13 font-medium">Total Events <span class="text-10 font-normal text-(color:--text-muted)">today</span></h2>
          <div class="text-22 leading-tight font-semibold tabular-nums" data-testid="dash-total">{s ? count : "–"}</div>
          {!s && <div class="truncate text-11 text-(color:--text-muted)" data-testid="dash-total-msg">{msg(err, "Loading…")}</div>}
          {s && s.access.total === 0 && s.tamper.total === 0 && <div class="truncate text-11 text-(color:--text-muted)" data-testid="dash-total-msg">No access attempts today</div>}
        </div>
      </button>
      {s && (s.access.total > 0 || s.tamper.total > 0) && (
        <ul class="m-0 flex list-none flex-wrap gap-x-8 gap-y-2 px-16 pb-10 text-10" data-testid="dash-breakdown">
          {BREAKDOWN.map((b) => (
            <li key={b.key} class="flex items-center gap-3" title={b.title} data-dash-count={b.key}>
              <span class="status-dot h-6 w-6 rounded-full" style={{ background: b.color, color: b.color }} />
              <span class="text-(color:--text-muted)">{b.label}</span>
              <span class="font-semibold tabular-nums">{b.get(s)}</span>
            </li>
          ))}
        </ul>
      )}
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
  if (m < 48 * 60) return `${Math.floor(m / 60)} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function RecentActivityCard({ items, err, onRetry }: { items: SecurityEventDto[] | null; err: LoadError | null; onRetry: () => void }) {
  const now = useClock().getTime();
  return (
    <Card label="Recent activity" class="dash-recent mt-11 flex min-h-0 flex-col px-14 pt-12 pb-8" delay={240}>
      <div class="flex items-center justify-between">
        <h2 class="m-0 text-14 font-medium">Recent Activity</h2>
        <button type="button" class="am-link cursor-pointer border-0 bg-transparent p-0 text-11 font-semibold" onClick={() => navigate("security-events")} data-testid="dash-view-all">View all</button>
      </div>
      {!items ? (
        <div class="mt-10 text-12 text-(color:--text-muted)" data-testid="dash-recent-msg">
          {msg(err, "Loading…")}
          {err && <button type="button" class="am-link ml-6 cursor-pointer border-0 bg-transparent p-0 text-11 font-semibold" onClick={onRetry}>Retry</button>}
        </div>
      ) : items.length === 0 ? (
        <div class="mt-10 text-12 text-(color:--text-muted)" data-testid="dash-recent-msg">No security events recorded yet.</div>
      ) : (
        <ul class="m-0 mt-8 flex min-h-0 list-none flex-col gap-6 overflow-y-auto p-0" data-testid="dash-recent-list">
          {items.map((e) => {
            const v = eventRow(e);
            return (
              <li key={e.id}>
                <button type="button" class="dash-recent-row flex w-full cursor-pointer items-center gap-8 rounded-6 border-0 bg-transparent p-2 text-left"
                  onClick={() => navigate("security-events", { event: String(e.id) })} data-testid="dash-recent" data-event-id={e.id}
                  title={`${v.title} · ${v.who}${v.details ? ` · ${v.details}` : ""}`}>
                  <span class="dash-thumb relative grid h-32 w-32 shrink-0 place-items-center overflow-hidden rounded-6">
                    {e.has_snapshot ? <AuthedImg src={api.snapshotUrl(e.id)} alt="Camera snapshot of this event" class="h-full w-full object-cover" />
                      : <Icon name={v.icon} size="1rem" style={{ color: badgeColor(v.badge) }} aria-hidden="true" />}
                  </span>
                  <span class="min-w-0 flex-1 leading-tight">
                    <span class="block truncate text-11 font-semibold">{v.title}</span>
                    <span class="block truncate text-10 text-(color:--text-muted)">{v.who} · {ago(e.created_at * 1000, now)}</span>
                  </span>
                  <span class="dash-badge shrink-0 rounded-4 px-4 text-9 font-bold" style={{ color: badgeColor(v.badge), borderColor: badgeColor(v.badge) }}>{v.badge}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

const RANGE_TABS: { id: DashboardRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "30d", label: "30 days" },
];

export function AccessOverviewCard({ s, err, range, onRange }: { s: DashboardSummaryDto | null; err: LoadError | null; range: DashboardRange; onRange: (r: DashboardRange) => void }) {
  const t = s?.access;
  const access: AccessBreakdown[] = [
    { key: "allowed", label: "Allowed", count: t?.authorized ?? 0, color: "#20F5A0" },
    { key: "denied", label: "Denied", count: t ? t.denied + t.suspicious : 0, color: "#ff3d5e" },
    { key: "hold", label: "HOLD", count: t?.hold ?? 0, color: "#ffc53d" },
  ];
  const safe = t && t.total ? Math.round((t.authorized / t.total) * 100) : null;
  const shown = useCountUp(safe ?? 0);
  return (
    <Card label="Access overview" class="shrink-0 px-15 pt-14 pb-12" delay={120}>
      <div class="flex items-center justify-between gap-6">
        <h2 class="m-0 text-14 font-semibold">Access Overview</h2>
        <div class="dash-range flex rounded-6 p-1" role="radiogroup" aria-label="Access Overview period">
          {RANGE_TABS.map((r) => (
            <button key={r.id} type="button" role="radio" aria-checked={range === r.id} data-range={r.id}
              class={`cursor-pointer rounded-4 border-0 px-5 py-1 text-9 font-semibold ${range === r.id ? "dash-range-on" : "bg-transparent text-(color:--text-muted)"}`}
              onClick={() => onRange(r.id)}>{r.label}</button>
          ))}
        </div>
      </div>
      <div class="mt-8 flex items-center">
        <DonutChart key={t ? `${range}-${t.total}-${t.authorized}` : "none"} data={access} size={104} thickness={12} class="shrink-0">
          <div class="text-20 leading-none font-bold tabular-nums" data-testid="dash-safe">{safe === null ? "–" : `${shown}%`}</div>
          <div class="mt-4 text-10 text-(color:--text-muted)" data-testid="dash-safe-sub">{!t ? (err ? (err === "database" ? "DB down" : "Offline") : "…") : t.total ? "Allowed" : "No attempts"}</div>
        </DonutChart>
        <ul class="m-0 ml-12 flex flex-1 list-none flex-col gap-10 p-0 text-12">
          {access.map((a) => (
            <li key={a.key}>
              <button type="button" class="dash-legend flex w-full cursor-pointer items-center gap-8 rounded-4 border-0 bg-transparent px-2 py-2 text-left text-12"
                data-dash-access={a.key} onClick={() => navigate("security-events", { tab: "access" })} title={`Open ${a.label.toLowerCase()} attempts in Security Events`}>
                <span class="status-dot h-8 w-8 rounded-full" style={{ background: a.color, color: a.color }} />
                <span class="flex-1">{a.label}</span>
                <span class="font-semibold tabular-nums">{t ? a.count : "–"}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {!t && err && <div class="mt-6 text-10 text-(color:--text-muted)" data-testid="dash-overview-msg">{errorText(err, "Access Overview")}</div>}
    </Card>
  );
}

const quickActions: { label: string; icon: IconName; to: RouteId }[] = [
  { label: "View Live Feed", icon: "camera", to: "live-monitoring" },
  { label: "Check Reports", icon: "fileChartColumn", to: "analytics" },
];

export function QuickActionsCard({ s }: { s: DashboardSummaryDto | null }) {
  const [ai, setAi] = useState<{ busy: boolean; msg: string | null; bad: boolean }>({ busy: false, msg: null, bad: false });
  const runAi = async () => {
    setAi({ busy: true, msg: null, bad: false });
    try {
      // the existing AI pipeline: a manual daily report over the recorded events (advisory only; it cannot unlock anything)
      await api.makeReport("daily");
      setAi({ busy: false, msg: null, bad: false });
      navigate("security-events", { findings: "1" });
    } catch (e) {
      setAi({ busy: false, msg: `AI analysis not started: ${errText(e)}`, bad: true });
    }
  };
  const holds = s?.pending_holds.count ?? null;
  const alerts = s?.alerts ?? null;
  return (
    <Card label="Quick actions" class="mt-12 shrink-0 px-15 pt-14 pb-12" delay={200}>
      <h2 class="m-0 text-15 font-semibold">Quick Actions</h2>
      <div class="mt-10 flex flex-col gap-8">
        {quickActions.map((a) => (
          <button key={a.to} type="button" class="neon-button flex h-35 cursor-pointer items-center gap-0 rounded-8 pl-20 text-13 font-medium" onClick={() => navigate(a.to)}>
            <Icon name={a.icon} size="1.125rem" class="glow-icon w-28 shrink-0" strokeWidth={2.2} />
            <span class="ml-17">{a.label}</span>
          </button>
        ))}
        <button type="button" class="neon-button flex h-35 cursor-pointer items-center gap-0 rounded-8 pl-20 text-13 font-medium disabled:opacity-60" disabled={ai.busy}
          onClick={runAi} data-testid="dash-ai" title="Start an AI report on today's recorded security events, then open it in Security Events">
          <Icon name="bot" size="1.125rem" class="glow-icon w-28 shrink-0" strokeWidth={2.2} />
          <span class="ml-17">{ai.busy ? "Starting analysis…" : "AI Event Analysis"}</span>
        </button>
        {ai.msg && <p class={`m-0 text-10 ${ai.bad ? "text-bad" : ""}`} role="alert" data-testid="dash-ai-msg">{ai.msg}</p>}
        <div class="grid grid-cols-2 gap-6">
          <button type="button" class="dash-chip cursor-pointer rounded-6 px-6 py-4 text-left text-10" onClick={() => navigate("security-events", { tab: "access" })} data-testid="dash-pending">
            <span class="block text-(color:--text-muted)">Pending approvals</span>
            <span class={`text-14 font-bold tabular-nums ${holds ? "text-[#ffc53d]" : ""}`}>{holds ?? "–"}</span>
          </button>
          <button type="button" class="dash-chip cursor-pointer rounded-6 px-6 py-4 text-left text-10" onClick={() => navigate("security-events", { tab: "alerts" })} data-testid="dash-alerts">
            <span class="block text-(color:--text-muted)">Security alerts today</span>
            <span class={`text-14 font-bold tabular-nums ${alerts ? "text-bad" : ""}`}>{alerts ?? "–"}</span>
          </button>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ centre: connection banner, 3D status, system tiles */

export function ConnectionBanner({ state, lastOkAt, nextCheckAt, database, onRetry }: {
  state: "checking" | "online" | "offline"; lastOkAt: number | null; nextCheckAt: number | null; database: boolean | null; onRetry: () => void;
}) {
  const now = useClock().getTime();
  const [busy, setBusy] = useState(false);
  if (state !== "offline" && database !== false) return null;
  const retry = async () => {
    setBusy(true);
    try {
      await onRetry();
    } finally {
      setBusy(false);
    }
  };
  const inS = nextCheckAt ? Math.max(0, Math.ceil((nextCheckAt - now) / 1000)) : null;
  return (
    <div class="dash-banner pointer-events-auto flex flex-wrap items-center gap-x-10 gap-y-4 rounded-10 px-12 py-8 text-11" role="alert" data-testid="dash-banner">
      <Icon name="triangleAlert" size="1rem" class="shrink-0 text-bad" />
      <span class="font-semibold">{state === "offline" ? "Backend unavailable" : "Database unavailable"}</span>
      <span class="text-(color:--text-muted)">
        {lastOkAt ? `Last connected ${formatClock(new Date(lastOkAt))}` : "Not connected since this page opened"}
        {inS !== null && ` · next check in ${inS} s`}
      </span>
      <button type="button" class="am-btn am-btn-sm" disabled={busy} onClick={retry} data-testid="dash-retry">{busy ? "Checking…" : "Retry now"}</button>
    </div>
  );
}

export function StageStatusPill({ status }: { status: StageStatus }) {
  const color = status.tone === "ok" ? "#20F5A0" : status.tone === "warn" ? "#ffc53d" : status.tone === "bad" ? "#ff3d5e" : "#8ea4d2";
  return (
    <div class="dash-pill pointer-events-auto inline-flex max-w-full items-center gap-6 rounded-full px-10 py-4 text-11" data-testid="dash-stage-status" data-scanning={status.scanning}>
      <span class={`status-dot h-7 w-7 shrink-0 rounded-full ${status.scanning ? "blink" : ""}`} style={{ background: color, color }} />
      <span class="truncate" title={status.text}>{status.text}</span>
    </div>
  );
}

function Tile({ icon, label, value, sub, tone, to, query, testid }: {
  icon: IconName; label: string; value: string; sub: string; tone?: "ok" | "warn" | "bad"; to: RouteId; query?: Record<string, string>; testid: string;
}) {
  const color = tone === "ok" ? "text-ok" : tone === "warn" ? "text-[#ffc53d]" : tone === "bad" ? "text-bad" : "";
  return (
    <button type="button" class="dash-tile glass-card pointer-events-auto flex min-w-0 cursor-pointer items-center gap-8 px-10 py-8 text-left"
      onClick={() => navigate(to, query)} data-testid={testid} title={sub}>
      <Icon name={icon} size="1.25rem" class="glow-icon shrink-0" />
      <span class="min-w-0 leading-tight">
        <span class="block truncate text-10 text-(color:--text-muted)">{label}</span>
        <span class={`block truncate text-12 font-semibold ${color}`} data-testid={`${testid}-value`}>{value}</span>
        <span class="block truncate text-9 text-(color:--text-muted)">{sub}</span>
      </span>
    </button>
  );
}

export function SystemTiles({ s, err }: { s: DashboardSummaryDto | null; err: LoadError | null }) {
  const none = err ? errorText(err, "Status") : "Loading…";
  const time = (t: number) => new Date(t * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const relock = s?.door.state === "UNLOCKED" && s.door.unlocked_until ? `Relocks at ${time(s.door.unlocked_until)}` : null;
  return (
    <div class="dash-tiles grid grid-cols-4 gap-8" data-testid="dash-tiles">
      <Tile icon="users" label="Family members & guests" testid="dash-members" to="access-management"
        value={s ? String(s.members.total) : "–"} tone={s?.guests?.awaiting_approval ? "warn" : undefined}
        sub={s ? (s.guests?.awaiting_approval ? `${s.guests.awaiting_approval} visitor${s.guests.awaiting_approval === 1 ? "" : "s"} waiting for approval`
          : `${s.members.enrolled} enrolled · ${s.guests?.active ?? 0} guest${s.guests?.active === 1 ? "" : "s"}${s.guests?.allowed ? ` · ${s.guests.allowed} guest entr${s.guests.allowed === 1 ? "y" : "ies"}` : ""}`) : none} />
      <Tile icon={s?.camera.connected ? "video" : "cameraOff"} label="Camera" testid="dash-camera" to="live-monitoring"
        value={s ? (s.camera.connected ? (s.camera.streaming ? "Streaming" : "Connected") : "Disconnected") : "–"}
        tone={s ? (s.camera.streaming ? "ok" : "warn") : undefined}
        sub={s ? (s.camera.connected ? s.camera.label ?? "Camera" : "Start in Live Monitoring") : none} />
      <Tile icon={s?.door.state === "UNLOCKED" ? "lockOpen" : "lock"} label="Virtual door" testid="dash-door" to="settings"
        value={s ? (s.door.state === "UNLOCKED" ? "Unlocked" : "Locked") : "–"} tone={s ? (s.door.state === "UNLOCKED" ? "warn" : "ok") : undefined}
        sub={s ? relock ?? `Since ${time(s.door.since)}` : none} />
      <Tile icon="circlePause" label="Pending HOLD" testid="dash-holds" to="security-events" query={{ tab: "access" }}
        value={s ? String(s.pending_holds.count) : "–"} tone={s ? (s.pending_holds.count ? "warn" : "ok") : undefined}
        sub={s ? (s.pending_holds.count ? "Waiting for your decision" : "No pending approvals") : none} />
    </div>
  );
}
