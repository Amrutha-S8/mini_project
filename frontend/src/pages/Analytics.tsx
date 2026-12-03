/**
 * Page 5 - Analytics.
 *
 * Read-only charts over recorded AccessEngine decisions and security alerts, all from GET /api/analytics.
 * Each series is built from the same attempt rows, so trend, distribution, time of day and member rows add
 * up to the totals. With no records the cards say so; with no backend they say the backend is offline.
 */
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { DonutChart, type AccessBreakdown } from "../components/DonutChart";
import { MemberAvatar } from "../components/Avatar";
import { api, saveFile, subscribeEvents, type TimeWindow } from "../api/client";
import { WindowDialog } from "./SecurityEvents";
import type { AnalyticsDto, AnalyticsFilters, MemberDto, SecurityRange } from "../api/types";
import { Card, CardTitle, errText } from "../access/shared";
import { Toasts, useToasts } from "../access/ui";
import { fmtEventTime, fmtFull } from "../events/logic";
import { useClock } from "../lib/hooks";
import { HourBars, SuspiciousChart, TrendChart, TrendLegend } from "../analytics/charts";
import { change, hoursText, RANGE_TEXT, SERIES, share } from "../analytics/logic";

const RANGES: { id: SecurityRange; label: string; long: string }[] = [
  { id: "today", label: "Today", long: "period since midnight" },
  { id: "24h", label: "24H", long: "last 24 hours" },
  { id: "7d", label: "7D", long: "last 7 days" },
  { id: "30d", label: "30D", long: "last 30 days" },
  { id: "90d", label: "90D", long: "last 90 days" },
  { id: "all", label: "All", long: "all time" },
];
const LIVE = new Set(["access_decision", "security_alert"]);

function useAnalytics(range: SecurityRange, win: TimeWindow | null, f: AnalyticsFilters) {
  const [data, setData] = useState<AnalyticsDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const r = useRef(range);
  r.current = range;
  const w = useRef(win);
  w.current = win;
  const fk = JSON.stringify(f);
  const fr = useRef(f);
  fr.current = f;
  const fkr = useRef(fk);
  fkr.current = fk;
  const load = useCallback(() => {
    const want = r.current;
    const wantWin = w.current;
    const wantF = fkr.current;
    return api.analytics(want, undefined, wantWin, fr.current).then(
      (d) => {
        if (r.current === want && w.current === wantWin && fkr.current === wantF) {
          setData(d);
          setError(null);
        }
      },
      (e) => {
        if (r.current === want && w.current === wantWin && fkr.current === wantF) setError(errText(e)); // a failure for a range the user already left must not hide the new one
      },
    );
  }, []);
  useEffect(() => {
    setData(null);
    load();
  }, [range, win, fk]);
  useEffect(() => {
    let timer = 0;
    const unsub = subscribeEvents(
      (e) => {
        if (!LIVE.has(e.type)) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(load, 800);
      },
      (connected) => (connected ? load() : setError((x) => x ?? "Backend offline")),
    );
    // no polling while offline: the live-update connection reports when the backend is back, and then this reloads
    return () => {
      unsub();
      window.clearTimeout(timer);
    };
  }, []);
  return { data: error ? null : data, error, loading: !data && !error };
}

/* ------------------------------------------------------------------ page */

export function Analytics() {
  const [range, setRange] = useState<SecurityRange>("7d");
  const [win, setWin] = useState<TimeWindow | null>(null);
  const [pick, setPick] = useState(false);
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const [qText, setQText] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setFilters((f) => (f.q === qText ? f : { ...f, q: qText || undefined })), 400); // search after typing stops
    return () => window.clearTimeout(t);
  }, [qText]);
  const { data, error, loading } = useAnalytics(range, win, filters);
  const [members, setMembers] = useState<MemberDto[]>([]);
  useEffect(() => { api.members().then(setMembers, () => {}); }, []);
  const filtered = !!(filters.member || filters.outcome || filters.q);
  const toasts = useToasts();
  const empty = !!data && data.totals.total === 0;
  const long = win ? "selected period" : RANGES.find((x) => x.id === range)!.long;

  const exportPdf = async () => {
    try {
      const f = await api.analyticsPdf(range, win, filters);
      saveFile(f);
      toasts.push("ok", `Saved ${f.filename}`);
    } catch (e) {
      toasts.push("bad", `PDF failed: ${errText(e)}`, 8000);
    }
  };

  const exportCsv = async () => {
    try {
      const f = await api.analyticsExport(range, win, filters);
      saveFile(f);
      toasts.push("ok", `Exported ${f.filename}`);
    } catch (e) {
      toasts.push("bad", `Export failed: ${errText(e)}`, 8000);
    }
  };

  return (
    <>
      <div class="an-toolbar rise-in flex items-center justify-between gap-10" style={{ "--d": "40ms" }}>
        <p class="m-0 text-11 text-(color:--text-muted) [overflow-wrap:anywhere]" data-testid="an-basis">
          {error ? "Backend unavailable: no analytics can be shown."
            : !data ? "Loading analytics…"
            : empty ? `No access attempts recorded in the ${long}.`
            : `${data.totals.total} recorded access attempt${data.totals.total === 1 ? "" : "s"} · ${fmtFull(data.since * 1000)} – ${win ? fmtFull(data.until * 1000) : "now"} · per ${data.bucket}`}
        </p>
        <div class="flex shrink-0 items-center gap-8">
          <div class="an-seg flex rounded-8 p-2" role="radiogroup" aria-label="Date range">
            {RANGES.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={!win && range === x.id} title={x.long}
                class={`an-seg-btn h-24 cursor-pointer rounded-6 px-12 text-11 font-semibold ${!win && range === x.id ? "an-seg-on" : ""}`}
                onClick={() => { setWin(null); setRange(x.id); }}>{x.label}</button>
            ))}
            <button type="button" role="radio" aria-checked={!!win} title="Choose a start and end"
              class={`an-seg-btn h-24 cursor-pointer rounded-6 px-12 text-11 font-semibold ${win ? "an-seg-on" : ""}`} data-testid="an-custom"
              onClick={() => setPick(true)}>Custom</button>
          </div>
          <button type="button" class="neon-button inline-flex h-28 cursor-pointer items-center gap-6 rounded-8 px-10 text-11 font-medium disabled:cursor-default disabled:opacity-50"
            disabled={!data} title={data ? "Download this report as CSV" : "Backend unavailable"} onClick={exportCsv}>
            <Icon name="download" size="0.9rem" strokeWidth={2.2} /> Export CSV
          </button>
          <button type="button" class="neon-button inline-flex h-28 cursor-pointer items-center gap-6 rounded-8 px-10 text-11 font-medium disabled:cursor-default disabled:opacity-50"
            disabled={!data} title={data ? "Download this report as PDF" : "Backend unavailable"} onClick={exportPdf} data-testid="an-pdf">
            <Icon name="download" size="0.85rem" /> PDF
          </button>
        </div>
        <div class="an-filters flex items-center gap-8 text-11" data-testid="an-filters">
          <span class="font-semibold">Filter</span>
          <select class="st-select" aria-label="Person" data-testid="an-f-member" value={filters.member ?? ""}
            onChange={(e) => setFilters((f) => ({ ...f, member: (e.target as HTMLSelectElement).value || undefined }))}>
            <option value="">Everyone</option>
            {members.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
            <option value="guests">Guests</option>
            <option value="unknown">Unknown visitors</option>
            <option value="manual">Manual overrides</option>
          </select>
          <select class="st-select" aria-label="Outcome" data-testid="an-f-outcome" value={filters.outcome ?? ""}
            onChange={(e) => setFilters((f) => ({ ...f, outcome: ((e.target as HTMLSelectElement).value || undefined) as AnalyticsFilters["outcome"] }))}>
            <option value="">All outcomes</option>
            <option value="allowed">Allowed</option>
            <option value="denied">Denied (member)</option>
            <option value="suspicious">Unknown face denied</option>
            <option value="hold">On hold</option>
          </select>
          <input class="am-input" type="search" aria-label="Search reasons and names" placeholder="Search reasons, names…" maxLength={100}
            data-testid="an-f-q" value={qText} onInput={(e) => setQText((e.target as HTMLInputElement).value)} />
          {filtered && <button type="button" class="am-btn am-btn-sm" onClick={() => { setFilters({}); setQText(""); }}>Clear</button>}
          <span class="an-f-hint text-(color:--text-muted)" title="Counts come from AccessEngine's recorded decisions">{filtered ? "Showing matching attempts only (charts, counts, exports)" : "From AccessEngine decisions"}</span>
        </div>
      </div>

      <Kpis data={data} error={error} range={win ? "custom" : range} />

      <ChartCard cls="an-trend-card" icon="chartNoAxesColumn" title="Access Activity Trend" delay={140} state={{ data, error, loading, empty, long }} right={data && !empty ? <TrendLegend /> : null}>
        {data && <TrendChart data={data} range={range} />}
      </ChartCard>
      <ChartCard cls="an-dist-card" icon="shieldCheck" title="Decision Distribution" delay={170} state={{ data, error, loading, empty, long }}>
        {data && <Distribution data={data} />}
      </ChartCard>
      <ChartCard cls="an-hour-card" icon="clock" title="Attempts by Time of Day" delay={200} state={{ data, error, loading, empty, long }}
        right={data && !empty ? <BusiestHour data={data} /> : null}>
        {data && <HourBars data={data} />}
      </ChartCard>
      <ChartCard cls="an-susp-card" icon="triangleAlert" title="Suspicious Activity" delay={230}
        state={{ data, error, loading, empty: !!data && data.totals.suspicious === 0 && data.alerts.total === 0, long, emptyText: `No suspicious activity in the ${long}.`, emptyOk: true }}
        right={data && (data.totals.suspicious || data.alerts.total) ? <SuspiciousLegend /> : null}>
        {data && <SuspiciousChart data={data} range={range} />}
      </ChartCard>
      <ChartCard cls="an-members-card" icon="users" title="Member Statistics" delay={260} state={{ data, error, loading, empty, long }}
        right={data && !empty ? <span class="text-10 text-(color:--text-muted)" data-testid="an-member-count">{data.members.length} {data.members.length === 1 ? "row" : "rows"}</span> : null}>
        {data && <Members data={data} />}
      </ChartCard>
      {data && <MonitoringStrip data={data} />}
      {pick && <WindowDialog initial={win} onClose={() => setPick(false)} onApply={(w) => { setWin(w); setPick(false); }} />}
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}

/** Tampering, camera and recognition figures for the same period (from recorded events and decisions). */
function MonitoringStrip({ data }: { data: AnalyticsDto }) {
  const { tamper: t, camera: c, recognition: r, unknown_visitors: u, guests: g } = data;
  const pct = r.recognized_share === null ? "–" : `${Math.round(r.recognized_share * 100)}%`;
  return (
    <div class="an-monitor glass-card rise-in flex flex-wrap items-center gap-x-18 gap-y-4 px-14 py-8 text-11" data-testid="an-monitor" style={{ "--d": "290ms" }}>
      <span title={`Unknown faces denied by AccessEngine. Attempts less than ${u.visit_gap_s / 60} minutes apart count as one visit, so retries are not counted twice.`}>
        <b>Unknown visitors</b> <span data-testid="an-unknown-visits">{u.visits}</span> visits · {u.attempts} attempts
      </span>
      {g && (
        <span title="First-time visitors: phone numbers that asked to register. Returning guests: registered guests who came back and were checked by AccessEngine (face or one-time code). Guest attempts: every decision for a guest.">
          <b>Guests</b> <span data-testid="an-first-time">{g.first_time_visitors}</span> first-time · <span data-testid="an-returning">{g.returning_guests}</span> returning ·{" "}
          <span data-testid="an-guest-attempts">{g.attempts}</span> attempts ({g.by_face} by face, {g.by_code} by code)
        </span>
      )}
      <span title="Camera tampering (frozen, covered, interrupted), untrusted camera text, liveness failures, wrong-token bursts">
        <b>Tampering</b> <span data-testid="an-tamper">{t.total}</span> · camera {t.camera} · liveness {t.liveness_failed} · tokens {t.wrong_admin_tokens}
      </span>
      <span title={`Camera sessions started, disconnects, frames analysed, and time with / without a connected camera${c.unclosed_sessions ? ` (${c.unclosed_sessions} session(s) without a recorded end are not counted)` : ""}`}>
        <b>Camera</b> <span data-testid="an-camera-sessions">{c.sessions}</span> sessions · {c.disconnects} disconnects · {c.frames} frames
        {c.measured_from !== null && <> · connected <span data-testid="an-camera-online">{hoursText(c.online_s)}</span> · not connected {hoursText(c.offline_s)}</>}
      </span>
      <span title="Manual overrides: the homeowner opened the door by hand (recorded by AccessEngine)">
        <b>Manual overrides</b> <span data-testid="an-manual">{data.manual_overrides}</span>
      </span>
      <span title="Messages to the homeowner. Delivered only when MSG91 reported it; email is never confirmed as delivered.">
        <b>Notifications</b> {data.notifications.submitted} submitted · {data.notifications.delivered} delivered ·{" "}
        <span class={data.notifications.failed ? "text-bad" : ""} data-testid="an-notify-failed">{data.notifications.failed}</span> failed
        {data.notifications.not_configured ? ` · ${data.notifications.not_configured} not sent (service not connected)` : ""}
      </span>
      <span title="Faces AccessEngine decided on automatically">
        <b>Recognition</b> <span data-testid="an-recognized">{r.recognized}</span> recognized · {r.uncertain} uncertain · {r.unknown} unknown · {pct} recognized
        {r.avg_match_similarity !== null && ` · avg similarity ${r.avg_match_similarity.toFixed(2)}`}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ KPI cards */

function Kpis({ data, error, range }: { data: AnalyticsDto | null; error: string | null; range: SecurityRange | "custom" }) {
  const t = data?.totals;
  const denied = t ? t.denied + t.suspicious : 0;
  const rates = data?.rates;
  const pct = (v: number | null | undefined) => (v === null || v === undefined ? "–" : `${Number.isInteger(v) ? v : v.toFixed(1)}%`);
  const ch = data ? change(data.totals.total, data.previous?.total) : null;
  const cards: { key: string; label: string; icon: IconName; color: string; value: string | null; sub: ComponentChildren }[] = [
    {
      key: "total", label: "Attempts", icon: "users", color: "#4aa8ff", value: t ? String(t.total) : null,
      sub: !data ? null : range === "all"
        ? data.first_record_at ? `Since ${fmtFull(data.first_record_at * 1000).slice(0, 11)}` : "No records yet"
        : <span class={ch?.dir === "up" ? "text-[#4aa8ff]" : ch?.dir === "down" ? "text-[#8ea4d2]" : ""}
            title={ch?.dir !== "none" ? `${ch?.text} compared with ${RANGE_TEXT[range]}` : undefined}>
            {ch?.dir === "up" ? "▲ " : ch?.dir === "down" ? "▼ " : ""}{ch?.text}{ch?.dir !== "none" && ch?.dir !== "flat" ? " vs before" : ""}
          </span>,
    },
    {
      key: "rate", label: "Success rate", icon: "circleCheck", color: SERIES.authorized.color, value: t ? pct(rates?.success_pct) : null,
      sub: t ? (t.total ? `${t.authorized} of ${t.total} allowed` : "No attempts") : null,
    },
    {
      key: "denied", label: "Denied", icon: "circleX", color: SERIES.denied.color, value: t ? String(denied) : null,
      sub: t ? `${pct(rates?.denial_pct)} · ${t.suspicious} unknown, ${t.denied} known` : null,
    },
    {
      key: "unknown", label: "Unknown faces", icon: "scanFace", color: "#ff7a3d", value: data ? String(data.unknown_visitors.visits) : null,
      sub: data ? `visits · ${data.unknown_visitors.attempts} attempt${data.unknown_visitors.attempts === 1 ? "" : "s"}` : null,
    },
    {
      key: "guests", label: "Guest entries", icon: "userCheck", color: "#b18cff", value: data ? String(data.guests.allowed) : null,
      sub: data ? `of ${data.guests.attempts} · ${data.guests.first_time_visitors} new visitor${data.guests.first_time_visitors === 1 ? "" : "s"}` : null,
    },
    {
      key: "alerts", label: "Alerts", icon: "triangleAlert", color: SERIES.suspicious.color, value: data ? String(data.alerts.total) : null,
      sub: data ? `${data.alerts.high} high · ${data.alerts.medium} med · ${data.repeated_failures} repeated` : null,
    },
  ];
  return (
    <div class="an-kpis grid gap-10" role="list" aria-label="Key figures">
      {cards.map((c, i) => (
        <section key={c.key} role="listitem" aria-label={c.label} title={c.key === "rate" ? data?.rates.definition : undefined}
          class="glass-card se-stat rise-in flex items-center gap-10 px-12" style={{ "--d": `${60 + i * 30}ms`, "--c": c.color }}>
          <span class="se-stat-icon grid h-30 w-30 shrink-0 place-items-center rounded-8"><Icon name={c.icon} size="1.1rem" strokeWidth={2.3} /></span>
          <div class="min-w-0">
            <div class="truncate text-10 text-(color:--text-muted)">{c.label}</div>
            <div class="text-16 leading-tight font-bold tabular-nums" data-testid={`an-kpi-${c.key}`}
              title={c.value === null ? (error ? `${error}: no figures available` : "Loading…") : undefined}>
              {c.value ?? <span class="text-(color:--text-muted)">–</span>}
            </div>
            <div class="truncate text-9 leading-tight text-(color:--text-muted)" data-testid={`an-kpi-${c.key}-sub`}
              title={typeof c.sub === "string" ? c.sub : undefined}>{c.sub ?? (error ? "Backend offline" : "")}</div>
          </div>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ card shell with empty / offline states */

function ChartCard({ cls, icon, title, delay, state, right, children }: {
  cls: string;
  icon: IconName;
  title: string;
  delay: number;
  state: { data: AnalyticsDto | null; error: string | null; loading: boolean; empty: boolean; long: string; emptyText?: string; emptyOk?: boolean };
  right?: ComponentChildren;
  children: ComponentChildren;
}) {
  const { error, loading, empty } = state;
  return (
    <Card label={title} class={`${cls} flex min-h-0 flex-col px-14 pt-12 pb-10`} delay={delay}>
      <div class="flex min-h-22 flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <div class="whitespace-nowrap">
          <CardTitle icon={icon}>{title}</CardTitle>
        </div>
        {right && <div class="whitespace-nowrap">{right}</div>}
      </div>
      <div class="relative mt-6 min-h-0 flex-1">
        {error || loading || empty ? (
          <div class="an-empty absolute inset-0 grid place-items-center text-center" role="status" data-state={error ? "offline" : loading ? "loading" : "empty"}>
            <div class="max-w-260">
              <Icon name={error ? "circleAlert" : loading ? "clock" : state.emptyOk ? "circleCheck" : "chartNoAxesColumn"} size="1.3rem"
                class={`mx-auto ${error ? "text-[#ffc53d]" : state.emptyOk ? "text-ok" : "text-(color:--text-muted)"}`} />
              <div class="mt-6 text-12 font-semibold">{error ? "Backend offline" : loading ? "Loading…" : state.emptyText ?? "No data for this period"}</div>
              {(error || (!loading && !state.emptyOk)) && (
                <div class="mt-2 text-10 leading-snug text-(color:--text-muted)">
                  {error ? "Analytics use real records only, so nothing is shown until the backend is running." : `No access attempts recorded in the ${state.long}.`}
                </div>
              )}
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ distribution */

function Distribution({ data }: { data: AnalyticsDto }) {
  const t = data.totals;
  const slices = [
    { key: "allowed", label: "Allowed", full: "Allowed (ALLOW)", count: t.authorized, color: "#20F5A0" },
    { key: "denied", label: "Denied (known)", full: "Denied (DENY), registered member", count: t.denied, color: SERIES.denied.color },
    { key: "suspicious", label: "Unknown face", full: "Denied (DENY), unknown face", count: t.suspicious, color: SERIES.suspicious.color },
    { key: "hold", label: "On hold", full: "Still on HOLD, waiting for a decision", count: t.hold, color: SERIES.hold.color },
  ];
  const ho = data.hold_outcomes;
  return (
    <div class="flex h-full flex-col">
      <div class="flex min-h-0 flex-1 items-center gap-10">
        <DonutChart key={`${data.range}-${t.total}`} data={slices as unknown as AccessBreakdown[]} size={94} thickness={11} class="shrink-0">
          <div class="text-22 leading-none font-bold tabular-nums" data-testid="an-dist-total">{t.total}</div>
          <div class="mt-3 text-9 text-(color:--text-muted)">attempts</div>
        </DonutChart>
        <ul class="m-0 flex min-w-0 flex-1 list-none flex-col gap-6 p-0 text-11">
          {slices.map((s) => (
            <li key={s.key} class="flex items-center gap-6" title={s.full} data-slice={s.key} data-count={s.count}>
              <span class="status-dot h-8 w-8 shrink-0 rounded-full" style={{ background: s.color, color: s.color }} />
              <span class="min-w-0 flex-1 truncate">{s.label}</span>
              <span class="font-semibold tabular-nums">{s.count}</span>
              <span class="w-26 text-right text-10 text-(color:--text-muted) tabular-nums">{share(s.count, t.total)}%</span>
            </li>
          ))}
        </ul>
      </div>
      <p class="m-0 mt-4 text-10 leading-snug text-(color:--text-muted)" data-testid="an-hold-outcomes">
        {ho.raised === 0 ? "No HOLD decisions in this period." : (
          <>HOLD decisions: <b class="text-(color:--text)">{ho.raised}</b> · {ho.approved} approved · {ho.denied} denied · {ho.expired} expired
            {ho.superseded ? ` · ${ho.superseded} replaced by a later decision` : ""} · {ho.pending} waiting</>
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ small legends */

/** Peak hour and weekday: a conclusion only with enough attempts (backend `peak.min_attempts`). */
function BusiestHour({ data }: { data: AnalyticsDto }) {
  const p = data.peak;
  if (!p.sufficient || !p.hour)
    return (
      <span class="text-10 text-(color:--text-muted)" data-testid="an-busiest" title="A busiest hour or day is only named with enough attempts to mean something">
        Peak: not enough data ({p.attempts}/{p.min_attempts})
      </span>
    );
  return (
    <span class="text-10 text-(color:--text-muted)" data-testid="an-busiest">
      Busiest: <b class="text-(color:--text)">{String(p.hour.hour).padStart(2, "0")}:00</b> ({p.hour.share_pct}%)
      {p.weekday && <> · <b class="text-(color:--text)">{p.weekday.name}</b> ({p.weekday.share_pct}%)</>}
    </span>
  );
}

function SuspiciousLegend() {
  return (
    <div class="flex items-center gap-10 text-10 text-(color:--text-muted)">
      <span class="inline-flex items-center gap-4"><span class="h-8 w-8 rounded-2" style={{ background: SERIES.suspicious.color }} /> Unknown faces</span>
      <span class="inline-flex items-center gap-4"><span class="h-7 w-7 rotate-45 bg-[#ff3d5e]" /> Alerts</span>
    </div>
  );
}

/* ------------------------------------------------------------------ members */

const KIND_ICON: Record<string, IconName> = { unknown: "triangleAlert", uncertain: "circlePause", manual: "tabletDoor", guest: "userCheck" };

function Members({ data }: { data: AnalyticsDto }) {
  const now = useClock().getTime();
  const max = Math.max(...data.members.map((m) => m.total), 1);
  return (
    <ul class="an-members m-0 flex h-full list-none flex-col gap-7 overflow-y-auto p-0 pr-4 pb-14">
      {data.members.map((m) => {
        const rate = share(m.authorized, m.total);
        return (
          <li key={m.key} class="flex items-center gap-8" data-member-key={m.key} data-total={m.total} data-allowed={m.authorized}>
            {m.kind === "member" && m.member_id !== null ? (
              <span class="an-ava grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full"><MemberAvatar seed={m.member_id} class="h-24 w-24" /></span>
            ) : (
              <span class="an-ava grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{ color: m.kind === "unknown" ? SERIES.suspicious.color : m.kind === "uncertain" ? SERIES.hold.color : m.kind === "guest" ? "#b18cff" : "#4aa8ff" }}>
                <Icon name={KIND_ICON[m.kind]} size="0.85rem" strokeWidth={2.3} />
              </span>
            )}
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline justify-between gap-6">
                <span class="truncate text-11 font-semibold" title={m.name}>{m.name}</span>
                <span class="shrink-0 text-11 font-bold tabular-nums">{m.total}</span>
              </div>
              <div class="an-mbar mt-3 flex h-4 overflow-hidden rounded-full" style={{ width: `${Math.max(8, (m.total / max) * 100)}%` }}
                title={`Allowed ${m.authorized} · Denied ${m.denied + m.suspicious} · On hold ${m.hold}`}>
                {(["authorized", "denied", "suspicious", "hold"] as const).map((k) => m[k] ? <span key={k} style={{ flex: m[k], background: SERIES[k].color }} /> : null)}
              </div>
              <div class="mt-2 truncate text-9 text-(color:--text-muted)">
                {rate === null ? "" : `${rate}% allowed`}
                {m.last_at ? ` · last ${fmtEventTime(m.last_at * 1000, now)}` : ""}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
