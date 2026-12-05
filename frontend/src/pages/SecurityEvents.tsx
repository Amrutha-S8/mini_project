/**
 * Page 4 - Security Events.
 *
 * Every row, count and finding comes from the backend: the recorded event log, AccessEngine decisions and the
 * advisory security analysis. ALLOW / DENY / HOLD were decided by AccessEngine. The analysis panel explains
 * and flags patterns; it cannot change a decision or unlock the door. HOLD resolution goes to AccessEngine
 * through the admin-only /api/access/holds/{id}/resolve endpoint.
 */
import { AuthedImg } from "../components/AuthedImg";
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { saveFile, api, subscribeEvents, type TimeWindow } from "../api/client";
import type {
  AccessDecisionRow,
  AccessSettingsDto,
  MemberDto,
  SecurityAnalysisDto,
  SecurityCategory,
  SecurityEventDetail,
  SecurityEventsPage,
  SecurityFinding,
  SecurityRange,
  EventKind,
  EventSeverity,
  SecuritySummaryDto,
  SystemStatusDto,
} from "../api/types";
import { clearRouteQuery, useClock, useRouteQuery } from "../lib/hooks";
import { Card, CardTitle, errText } from "../access/shared";
import { Modal, Toasts, useToasts } from "../access/ui";
import { AiLine, InvestigationPanel, ReportsPanel, useInvestigations } from "../events/intel";
import type { AiInvestigation } from "../api/types";
import { BADGE_COLOR, eventRow, fmtEventTime, fmtFull, pageWindow, pct, SEVERITY_COLOR, TABS, type StatusBadge } from "../events/logic";

const PAGE_SIZE = 7;
const RANGES: { id: SecurityRange; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "24h", label: "Last 24 Hours" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "90d", label: "Last 90 Days" },
  { id: "all", label: "All Time" },
];
const KINDS: { id: EventKind; label: string }[] = [
  { id: "granted", label: "Entry granted" },
  { id: "denied", label: "Entry denied (known)" },
  { id: "unknown", label: "Unknown face" },
  { id: "hold", label: "On hold" },
  { id: "guest", label: "Guest entry / visitors" },
  { id: "manual", label: "Manual override" },
  { id: "door", label: "Door activity" },
  { id: "camera", label: "Camera issues" },
  { id: "system", label: "System issues" },
  { id: "notify_failed", label: "Notification failures" },
];
const QUIET = new Set(["face_detected", "member_recognized"]);

/* ------------------------------------------------------------------ data */

function useSecurityData(range: SecurityRange, category: SecurityCategory, member: string, page: number, search: string, win: TimeWindow | null,
  kind: EventKind | "", severity: EventSeverity | "") {
  const [list, setList] = useState<SecurityEventsPage | null>(null);
  const [summary, setSummary] = useState<SecuritySummaryDto | null>(null);
  const [analysis, setAnalysis] = useState<SecurityAnalysisDto | null>(null);
  const [members, setMembers] = useState<MemberDto[]>([]);
  const [settings, setSettings] = useState<AccessSettingsDto | null>(null);
  const [status, setStatus] = useState<SystemStatusDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0); // bumps when something new was recorded
  const q = useRef({ range, category, member, page, search, win, kind, severity });
  q.current = { range, category, member, page, search, win, kind, severity };

  // responses can arrive out of order: only the newest request for each part may update the page
  const seq = useRef({ list: 0, totals: 0 });
  const loadList = useCallback(async () => {
    const c = q.current;
    const my = ++seq.current.list;
    const page = await api.securityEvents({ range: c.range, category: c.category, member: c.member || undefined, q: c.search, window: c.win,
      kind: c.kind, severity: c.severity, page: c.page, pageSize: PAGE_SIZE });
    if (my === seq.current.list) setList(page);
  }, []);
  const loadAll = useCallback(async () => {
    const c = q.current;
    const my = ++seq.current.totals;
    const fresh = <T,>(set: (v: T) => void) => (v: T) => { if (my === seq.current.totals) set(v); };
    const results = await Promise.allSettled([
      loadList(),
      api.securitySummary(c.range, undefined, c.win).then(fresh(setSummary)),
      api.securityAnalysis(c.range, undefined, c.win).then(fresh(setAnalysis)),
      api.members().then(setMembers),
      api.accessSettings().then(setSettings),
      api.status().then(setStatus),
    ]);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    setError(failed ? errText(failed.reason) : null);
  }, []);

  useEffect(() => {
    setList(null);
    loadList().then(() => setError(null), (e) => setError(errText(e)));
  }, [category, member, page, search, kind, severity]);
  useEffect(() => {
    setSummary(null);
    setAnalysis(null);
    setList(null);
    loadAll();
  }, [range, win]);

  useEffect(() => {
    let timer = 0;
    const unsub = subscribeEvents(
      (e) => {
        if (QUIET.has(e.type)) return;
        if (e.type === "settings") api.accessSettings().then(setSettings, () => {});
        window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          loadAll();
          setTick((t) => t + 1);
        }, 400);
      },
      (connected) => {
        if (connected) loadAll();
        else setError((e) => e ?? "Backend offline");
      },
    );
    const poll = window.setInterval(() => {
      if (document.hidden) return;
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

  return { list, summary, analysis, members, settings, status, error, tick, loadAll };
}

/* ------------------------------------------------------------------ page */

export function SecurityEvents() {
  const query = useRouteQuery();
  const [category, setCategory] = useState<SecurityCategory>(() => (TABS.some((t) => t.id === query.tab) ? (query.tab as SecurityCategory) : "all"));
  const [range, setRange] = useState<SecurityRange>("24h");
  const [member, setMember] = useState(query.member ?? "");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<number | null>(query.event ? Number(query.event) : null);
  const [findingsOpen, setFindingsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [win, setWin] = useState<TimeWindow | null>(null);
  const [pickWindow, setPickWindow] = useState(false);
  const [kind, setKind] = useState<EventKind | "">("");
  const [severity, setSeverity] = useState<EventSeverity | "">("");
  const toasts = useToasts();
  const d = useSecurityData(range, category, member, page, search, win, kind, severity);
  const intel = useInvestigations(d.tick, !d.error);
  const aiError = (msg: string) => toasts.push("bad", `AI investigation: ${msg}`, 8000);

  // links from the bell, Page 3 and elsewhere: ?event=<id>, ?tab=<category>, ?member=<id|unknown>
  useEffect(() => {
    if (query.tab && TABS.some((t) => t.id === query.tab)) {
      setCategory(query.tab as SecurityCategory);
      setPage(1);
    }
    if (query.member !== undefined) setMember(query.member);
    if (query.event && Number(query.event) > 0) setDetail(Number(query.event));
    if (query.findings === "1") setFindingsOpen(true); // Dashboard "AI Event Analysis": the findings and AI reports panel
  }, [query]);

  const exportCsv = async () => {
    try {
      const { blob, filename } = await api.securityExport({ range, category, member: member || undefined, q: search, window: win, kind, severity });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      toasts.push("ok", `Exported ${filename}`);
    } catch (e) {
      toasts.push("bad", `Export failed: ${errText(e)}`, 8000);
    }
  };

  return (
    <>
      <Toolbar category={category} onCategory={(c) => { setCategory(c); setPage(1); }}
        range={range} onRange={(r) => { if (r === "custom") { setPickWindow(true); return; } setWin(null); setRange(r); setPage(1); }}
        win={win} canExport={!d.error} onExport={exportCsv} />
      <StatCards summary={d.summary} error={d.error} />
      <EventsTable list={d.list} error={d.error} page={page} onPage={setPage} onOpen={setDetail} category={category}
        member={member} members={d.members} onMember={(m) => { setMember(m); setPage(1); }}
        search={search} onSearch={(s) => { setSearch(s); setPage(1); }}
        kind={kind} onKind={(k) => { setKind(k); setPage(1); }} severity={severity} onSeverity={(v) => { setSeverity(v); setPage(1); }} />
      <AnalysisCard analysis={d.analysis} error={d.error} range={range} win={win} onDetails={() => setFindingsOpen(true)} onOpen={setDetail} latest={intel.latest} />

      {findingsOpen && d.analysis && (
        <FindingsDialog analysis={d.analysis} onClose={() => setFindingsOpen(false)} onOpen={(id) => { setFindingsOpen(false); setDetail(id); }}
          latest={intel.latest} onChanged={intel.load} onError={aiError} />
      )}
      {detail !== null && (
        <EventDetailDialog id={detail} tick={d.tick} settings={d.settings} latest={intel.latest} onAiChanged={intel.load} onAiError={aiError} onClose={() => { setDetail(null); clearRouteQuery(); }} onOpen={setDetail}
          onResolved={(msg, tone) => { toasts.push(tone, msg, 8000); d.loadAll(); }} />
      )}
      {pickWindow && <WindowDialog initial={win} onClose={() => setPickWindow(false)}
        onApply={(w) => { setWin(w); setPage(1); setPickWindow(false); }} />}
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}

/* ------------------------------------------------------------------ custom date/time window */

function toLocalInput(sec: number): string {
  const d = new Date(sec * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function windowLabel(w: TimeWindow): string {
  const f = (s: number) => {
    const d = new Date(s * 1000);
    return `${d.getDate()} ${d.toLocaleString(undefined, { month: "short" })} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  return `${f(w.from)} → ${w.to ? f(w.to) : "now"}`;
}

export function WindowDialog({ initial, onClose, onApply }: { initial: TimeWindow | null; onClose: () => void; onApply: (w: TimeWindow) => void }) {
  const now = Date.now() / 1000;
  const [from, setFrom] = useState(toLocalInput(initial?.from ?? now - 86400));
  const [to, setTo] = useState(initial?.to ? toLocalInput(initial.to) : "");
  const f = from ? new Date(from).getTime() / 1000 : NaN;
  const t = to ? new Date(to).getTime() / 1000 : null;
  const err = !Number.isFinite(f) ? "Choose a start date and time." : f > now ? "The start must be in the past."
    : t !== null && t <= f ? "The end must be after the start."
    : (t ?? now) - f > 400 * 86400 ? "At most 400 days." : null;
  return (
    <Modal title="Custom date and time" icon="clock" onClose={onClose}>
      <form class="flex flex-col gap-10" onSubmit={(e) => { e.preventDefault(); if (!err) onApply({ from: f, to: t }); }}>
        <label class="am-label" for="se-from">From</label>
        <input id="se-from" type="datetime-local" class="am-input" value={from} max={toLocalInput(now)} onInput={(e) => setFrom((e.target as HTMLInputElement).value)} />
        <label class="am-label" for="se-to">To (empty = now)</label>
        <input id="se-to" type="datetime-local" class="am-input" value={to} onInput={(e) => setTo((e.target as HTMLInputElement).value)} />
        {err && <p class="am-error m-0 rounded-8 px-10 py-6 text-12" role="alert">{err}</p>}
        <p class="m-0 text-11 text-(color:--text-muted)">Times are this computer's local time. The events, counts, analysis and CSV export all use this window.</p>
        <div class="flex justify-end gap-8">
          <button type="button" class="am-btn" onClick={onClose}>Cancel</button>
          <button type="submit" class="am-btn am-btn-primary" disabled={!!err}>Apply</button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ toolbar */

function Toolbar({ category, onCategory, range, onRange, win, canExport, onExport }: {
  category: SecurityCategory;
  onCategory: (c: SecurityCategory) => void;
  range: SecurityRange;
  onRange: (r: SecurityRange | "custom") => void;
  win: TimeWindow | null;
  canExport: boolean;
  onExport: () => void;
}) {
  return (
    <div class="se-toolbar rise-in flex items-center justify-between gap-10" style={{ "--d": "40ms" }}>
      <div class="se-tabs flex min-w-0 gap-6" role="tablist" aria-label="Event categories">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={category === t.id}
            class={`se-tab inline-flex h-28 shrink-0 cursor-pointer items-center gap-6 rounded-8 px-10 text-11 font-medium ${category === t.id ? "se-tab-on" : ""}`}
            onClick={() => onCategory(t.id)} title={t.label}>
            <Icon name={t.icon} size="0.9rem" strokeWidth={2.2} /> <span class="se-tab-long">{t.label}</span><span class="se-tab-short" aria-hidden="true">{t.short}</span>
          </button>
        ))}
      </div>
      <div class="flex shrink-0 items-center gap-6">
        <select class="am-input am-select-sm se-select w-auto max-w-[9.5rem]" aria-label="Time range" title={win ? windowLabel(win) : undefined} value={win ? "custom" : range}
          onChange={(e) => { const v = (e.target as HTMLSelectElement).value as SecurityRange | "custom"; onRange(v); if (v === "custom") (e.target as HTMLSelectElement).value = win ? "custom" : range; }}>
          {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          <option value="custom">{win ? windowLabel(win) : "Custom range…"}</option>
        </select>
        {win && <button type="button" class="am-btn am-btn-sm px-6" onClick={() => onRange("custom")} aria-label="Change the custom range" title="Change the custom range"><Icon name="pencil" size="0.8rem" /></button>}
        <button type="button" class="neon-button inline-flex h-28 cursor-pointer items-center gap-6 rounded-8 px-10 text-11 font-medium disabled:cursor-default disabled:opacity-50"
          disabled={!canExport} title={canExport ? "Download the filtered events as CSV" : "Backend unavailable"} onClick={onExport}>
          <Icon name="download" size="0.9rem" strokeWidth={2.2} /> Export
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ search */

function SearchBox({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return;
    const t = window.setTimeout(() => onChange(text), 350);
    return () => window.clearTimeout(t);
  }, [text]);
  return (
    <div class="se-search relative min-w-0 flex-1">
      <input type="search" class="am-input pr-22" placeholder="Search events, people, reasons, #id" aria-label="Search events"
        maxLength={100} value={text} onInput={(e) => setText((e.target as HTMLInputElement).value)} data-testid="se-search" />
      {text && <button type="button" class="absolute top-1/2 right-4 grid h-18 w-18 -translate-y-1/2 cursor-pointer place-items-center rounded-4 border-0 bg-transparent text-(color:--text-muted)"
        aria-label="Clear search" onClick={() => { setText(""); onChange(""); }}><Icon name="x" size="0.75rem" /></button>}
    </div>
  );
}

/* ------------------------------------------------------------------ stat cards */

function StatCards({ summary, error }: { summary: SecuritySummaryDto | null; error: string | null }) {
  const s = error ? null : summary;
  const cards: { key: string; label: string; icon: IconName; color: string; value: number | null; showPct: boolean }[] = [
    { key: "total", label: "Total Attempts", icon: "users", color: "#4aa8ff", value: s?.total ?? null, showPct: false },
    { key: "allowed", label: "Allowed", icon: "circleCheck", color: BADGE_COLOR.ALLOW, value: s?.authorized ?? null, showPct: true },
    { key: "denied", label: "Denied", icon: "circleX", color: BADGE_COLOR.DENY, value: s?.denied ?? null, showPct: true },
    { key: "hold", label: "On Hold", icon: "circlePause", color: BADGE_COLOR.HOLD, value: s?.hold ?? null, showPct: true },
    { key: "suspicious", label: "Suspicious", icon: "triangleAlert", color: BADGE_COLOR.ALERT, value: s?.suspicious ?? null, showPct: true },
  ];
  return (
    <div class="se-stats grid gap-10" role="list" aria-label="Access attempt counts">
      {cards.map((c, i) => (
        <section key={c.key} role="listitem" class="glass-card se-stat rise-in flex items-center gap-10 px-12" style={{ "--d": `${60 + i * 30}ms`, "--c": c.color }}
          aria-label={c.label} data-testid={`se-stat-${c.key}`}>
          <span class="se-stat-icon grid h-30 w-30 shrink-0 place-items-center rounded-8">
            <Icon name={c.icon} size="1.1rem" strokeWidth={2.3} />
          </span>
          <div class="min-w-0">
            <div class="truncate text-10 text-(color:--text-muted)">{c.label}</div>
            {c.value === null ? (
              <div class="text-16 leading-tight font-bold text-(color:--text-muted)" title={error ? `${error}: no counts available` : "Loading…"}>–</div>
            ) : (
              <div class="text-16 leading-tight font-bold tabular-nums">
                <span data-testid={`se-count-${c.key}`} style={c.key === "total" ? undefined : { color: c.color }}>{c.value}</span>
                {c.showPct && s && s.total > 0 && <span class="ml-4 text-11 font-semibold">({pct(c.value, s.total)})</span>}
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ table */

export function Badge({ b, pending = false }: { b: StatusBadge; pending?: boolean }) {
  return (
    <span class="se-badge inline-flex h-16 items-center gap-4 rounded-4 px-6 text-9 font-bold tracking-[0.04em]" style={{ "--c": BADGE_COLOR[b] }}>
      {b}
      {pending && <span class="se-pending h-5 w-5 rounded-full" title="Waiting for the homeowner" />}
    </span>
  );
}

const EMPTY_TEXT: Record<SecurityCategory, string> = {
  all: "No security events recorded in this period.",
  access: "No access decisions recorded in this period.",
  suspicious: "No suspicious activity recorded in this period.",
  alerts: "No alerts in this period.",
  notifications: "No WhatsApp or SMS notifications in this period.",
  guests: "No visitor requests or guest activity in this period.",
};

function EventsTable({ list, error, page, onPage, onOpen, category, member, members, onMember, search, onSearch, kind, onKind, severity, onSeverity }: {
  search: string;
  onSearch: (s: string) => void;
  member: string;
  members: MemberDto[];
  onMember: (m: string) => void;
  kind: EventKind | "";
  onKind: (k: EventKind | "") => void;
  severity: EventSeverity | "";
  onSeverity: (s: EventSeverity | "") => void;
  list: SecurityEventsPage | null;
  error: string | null;
  page: number;
  onPage: (p: number) => void;
  onOpen: (id: number) => void;
  category: SecurityCategory;
}) {
  const now = useClock().getTime();
  const rows = (error ? [] : list?.items ?? []).map(eventRow);
  const total = error ? 0 : list?.total ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  const first = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  return (
    <Card label="Recent security events" class="se-table-card flex min-h-0 flex-col px-14 pt-12 pb-10" delay={140}>
      <div class="se-table-head flex items-center justify-between gap-x-10 gap-y-6">
        <CardTitle icon="shieldCheck">{category === "all" ? "Recent Security Events" : TABS.find((t) => t.id === category)!.label}</CardTitle>
        <SearchBox value={search} onChange={onSearch} />
      </div>
      <div class="se-filters mt-6 grid gap-6" data-testid="se-filters">
        <select class="am-input am-select-sm se-select min-w-0" aria-label="Member or visitor" value={member} onChange={(e) => onMember((e.target as HTMLSelectElement).value)}>
          <option value="">All members and visitors</option>
          <option value="unknown">Unknown visitors</option>
          {members.map((m) => <option key={m.id} value={String(m.id)}>{m.name}</option>)}
          {member && member !== "unknown" && !members.some((m) => String(m.id) === member) && <option value={member}>Member #{member}</option>}
        </select>
        <select class="am-input am-select-sm se-select min-w-0" aria-label="Event type" data-testid="se-kind" value={kind}
          onChange={(e) => onKind((e.target as HTMLSelectElement).value as EventKind | "")}>
          <option value="">All event types</option>
          {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
        </select>
        <select class="am-input am-select-sm se-select min-w-0" aria-label="Severity" data-testid="se-severity" value={severity}
          onChange={(e) => onSeverity((e.target as HTMLSelectElement).value as EventSeverity | "")}>
          <option value="">Any severity</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </select>
      </div>
      <div class="se-table-wrap mt-8 min-h-0 flex-1 overflow-hidden">
        <table class="se-table w-full text-11">
          <colgroup>
            <col class="w-[4.25rem]" /><col class="w-[9.75rem]" /><col class="w-[6.5rem]" /><col /><col class="w-[4.5rem]" />
          </colgroup>
          <thead>
            <tr>
              <th>Time</th><th>Event</th><th>Member / Visitor</th><th>Details</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {error || list === null ? (
              <tr class="se-empty-row">
                <td colSpan={5} role="status">
                  <div class="flex items-center gap-8 py-12">
                    <Icon name={error ? "circleAlert" : "clock"} size="1rem" class={error ? "text-[#ffc53d]" : "text-(color:--text-muted)"} />
                    <span>
                      <span class="font-semibold">{error ? "No events available" : "Loading events…"}</span>
                      {error && <span class="text-(color:--text-muted)"> {error}. Real security events appear here once the backend is running.</span>}
                    </span>
                  </div>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr class="se-empty-row">
                <td colSpan={5} role="status"><div class="py-12 text-(color:--text-muted)">{search.trim() ? `No events match "${search.trim()}" with these filters.` : kind || severity ? "No events of this type or severity in this period." : EMPTY_TEXT[category]}</div></td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} class="se-row cursor-pointer" data-event-id={r.id} onClick={() => onOpen(r.id)}>
                  <td class="tabular-nums text-(color:--text-muted)">{fmtEventTime(r.at, now)}</td>
                  <td>
                    <button type="button" class="se-row-btn flex w-full min-w-0 cursor-pointer items-center gap-6 border-0 bg-transparent p-0 text-left font-medium"
                      onClick={(e) => { e.stopPropagation(); onOpen(r.id); }} aria-label={`${r.title}, open details`}>
                      <Icon name={r.icon} size="0.95rem" strokeWidth={2.3} class="shrink-0" style={{ color: BADGE_COLOR[r.badge] }} />
                      <span class="truncate">{r.title}</span>
                    </button>
                  </td>
                  <td class="truncate font-medium" title={r.who}>{r.who}</td>
                  <td class="truncate text-(color:--text-muted)" title={r.details}>{r.details}</td>
                  <td class="se-status"><Badge b={r.badge} pending={r.pending} /></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div class="mt-6 flex items-center justify-between text-10 text-(color:--text-muted)">
        <span data-testid="se-showing">{total ? `Showing ${first}–${first + rows.length - 1} of ${total} events` : error ? "Backend unavailable" : list ? "0 events" : ""}</span>
        {pages > 1 && (
          <nav class="flex items-center gap-4" aria-label="Pages">
            <button type="button" class="se-page" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><Icon name="chevronLeft" size="0.8rem" strokeWidth={2.6} /></button>
            {pageWindow(page, pages).map((p) => (
              <button key={p} type="button" class={`se-page ${p === page ? "se-page-on" : ""}`} aria-current={p === page ? "page" : undefined} onClick={() => onPage(p)}>{p}</button>
            ))}
            <button type="button" class="se-page" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><Icon name="chevronRight" size="0.8rem" strokeWidth={2.6} /></button>
          </nav>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ AI analysis */

const LEVEL_LABEL = { high: "HIGH", medium: "MEDIUM", low: "LOW", none: "NONE" } as const;

function AnalysisCard({ analysis, error, range, win, onDetails, onOpen, latest }: {
  win: TimeWindow | null;
  latest: (fingerprint: string) => AiInvestigation | null;
  analysis: SecurityAnalysisDto | null;
  error: string | null;
  range: SecurityRange;
  onDetails: () => void;
  onOpen: (id: number) => void;
}) {
  const a = error ? null : analysis;
  const top = a?.findings[0];
  const flagged = top && top.severity !== "low" ? top : null;
  const period = win ? `period ${windowLabel(win)}` : RANGES.find((r) => r.id === range)!.label.toLowerCase();
  return (
    <Card label="AI security analysis" class="se-ai-card flex min-h-0 flex-col px-14 pt-12 pb-12" delay={180}>
      <div class="flex items-center justify-between">
        <CardTitle icon="sparkles">AI Security Analysis</CardTitle>
        <span class="se-ai-chip grid h-22 w-22 place-items-center rounded-full text-9 font-bold" title="Rule-based findings, explained by the AI investigation agent">AI</span>
      </div>
      <div class="mt-10 min-h-0 flex-1 overflow-y-auto pr-2">
        {!a ? (
          <div class="se-ai-alert rounded-8 px-10 py-8" style={{ "--c": "#ffc53d" }} role="status">
            <div class="flex items-center gap-6 text-12 font-semibold"><Icon name="circleAlert" size="0.95rem" /> {error ? "Analysis unavailable" : "Analysing…"}</div>
            {error && <p class="m-0 mt-4 text-11 leading-snug text-(color:--text-muted)">{error}. The analysis only uses real records, so there is nothing to analyse until the backend is running.</p>}
          </div>
        ) : flagged ? (
          <button type="button" class="se-ai-alert block w-full cursor-pointer rounded-8 px-10 py-8 text-left" style={{ "--c": SEVERITY_COLOR[flagged.severity] }}
            onClick={() => flagged.evidence_events?.length && onOpen(flagged.evidence_events[flagged.evidence_events.length - 1])} data-testid="se-ai-top">
            <div class="flex items-center gap-6 text-12 font-semibold" style={{ color: SEVERITY_COLOR[flagged.severity] }}>
              <Icon name="triangleAlert" size="0.95rem" strokeWidth={2.4} /> {flagged.title}
            </div>
            <p class="m-0 mt-4 line-clamp-3 text-10 leading-snug">{flagged.explanation}</p>
            <AiLine inv={latest(flagged.fingerprint)} />
          </button>
        ) : (
          <div class="se-ai-alert rounded-8 px-10 py-8" style={{ "--c": SEVERITY_COLOR.none }} data-testid="se-ai-top">
            <div class="flex items-center gap-6 text-12 font-semibold text-ok"><Icon name="circleCheck" size="0.95rem" strokeWidth={2.4} /> No suspicious patterns</div>
            <p class="m-0 mt-4 text-11 leading-snug text-(color:--text-muted)">Nothing in the {period} matched a suspicious pattern.</p>
          </div>
        )}

        <div class="mt-8 text-12 font-semibold">Analysis Summary</div>
        <ul class="se-ai-list m-0 mt-4 flex list-none flex-col gap-3 p-0 text-11">
          {!a ? (
            <li class="text-(color:--text-muted)">No records available</li>
          ) : (
            <>
              {(flagged ? flagged.points.slice(0, 1) : [`${a.summary.total} access attempt${a.summary.total === 1 ? "" : "s"} in the ${period}`, `${a.summary.suspicious} by unrecognised faces`]).map((p) => <li key={p}>{p}</li>)}
              {a.summary.pending_holds > 0 && <li>{a.summary.pending_holds} HOLD waiting for you</li>}
              <li>
                Threat level: <span class="font-bold" style={{ color: SEVERITY_COLOR[a.threat_level] }} data-testid="se-threat">{LEVEL_LABEL[a.threat_level]}</span>
                {a.findings.length > 0 && <span class="text-(color:--text-muted)"> · {a.findings.length} finding{a.findings.length === 1 ? "" : "s"}</span>}
              </li>
            </>
          )}
        </ul>

        {flagged && (
          <div class="mt-8 flex gap-8">
            <Icon name="shieldCheck" size="1rem" class="mt-1 shrink-0 text-[#ffc53d]" />
            <div>
              <div class="text-12 font-semibold text-[#ffc53d]">Recommended Action</div>
              <p class="m-0 mt-2 line-clamp-3 text-10 leading-snug text-(color:--text-muted)">{flagged.recommendation}</p>
            </div>
          </div>
        )}
      </div>
      <p class="m-0 mt-6 text-9 leading-snug text-(color:--text-muted)">Advisory only: rules flag, AI explains. AccessEngine alone decides ALLOW, DENY and HOLD.</p>
      <button type="button" class="am-btn am-btn-primary mt-8 w-full justify-center" disabled={!a} onClick={onDetails}>
        View Details <Icon name="arrowRight" size="0.85rem" strokeWidth={2.4} />
      </button>
    </Card>
  );
}

function SeverityTag({ s }: { s: SecurityFinding["severity"] }) {
  return <span class="se-badge inline-flex h-16 items-center rounded-4 px-6 text-9 font-bold uppercase" style={{ "--c": SEVERITY_COLOR[s] }}>{s}</span>;
}

function FindingsDialog({ analysis, onClose, onOpen, latest, onChanged, onError }: {
  analysis: SecurityAnalysisDto; onClose: () => void; onOpen: (eventId: number) => void;
  latest: (fingerprint: string) => AiInvestigation | null; onChanged: () => void; onError: (msg: string) => void;
}) {
  const now = useClock().getTime();
  return (
    <Modal title="AI Security Analysis" icon="sparkles" onClose={onClose} wide>
      <p class="mt-0 mb-10 text-11 leading-relaxed text-(color:--text-muted)">
        <span class="font-semibold">Rules: </span>{analysis.method} Threat level: <span class="font-bold" style={{ color: SEVERITY_COLOR[analysis.threat_level] }}>{LEVEL_LABEL[analysis.threat_level]}</span>.
      </p>
      <ReportsPanel onError={onError} />
      {analysis.findings.length === 0 ? (
        <p class="m-0 py-8 text-12" role="status">No suspicious patterns in this period. {analysis.summary.total} access attempt(s) were analysed.</p>
      ) : (
        <ul class="m-0 flex max-h-[60vh] list-none flex-col gap-8 overflow-y-auto p-0 pr-4">
          {analysis.findings.map((f) => (
            <li key={f.fingerprint} class="se-finding rounded-8 px-12 py-10" style={{ "--c": SEVERITY_COLOR[f.severity] }} data-finding={f.kind}>
              <div class="flex flex-wrap items-center justify-between gap-6">
                <span class="flex items-center gap-6 text-13 font-semibold"><SeverityTag s={f.severity} /> {f.title}</span>
                <span class="text-10 text-(color:--text-muted) tabular-nums">
                  {fmtEventTime(f.first_at * 1000, now)}{f.last_at - f.first_at > 1 ? ` – ${fmtEventTime(f.last_at * 1000, now)}` : ""}
                </span>
              </div>
              <p class="m-0 mt-6 text-12 leading-relaxed"><span class="font-semibold">Why it was flagged: </span>{f.explanation}</p>
              <p class="m-0 mt-4 text-11 leading-relaxed text-(color:--text-muted)"><span class="font-semibold">Recommended: </span>{f.recommendation}</p>
              {f.evidence_events && f.evidence_events.length > 0 && (
                <div class="mt-6 flex flex-wrap items-center gap-6 text-10">
                  <span class="text-(color:--text-muted)">Evidence:</span>
                  {f.evidence_events.slice(0, 8).map((id) => (
                    <button key={id} type="button" class="am-btn am-btn-sm" onClick={() => onOpen(id)}>Event #{id}</button>
                  ))}
                  {f.evidence_events.length > 8 && <span class="text-(color:--text-muted)">+{f.evidence_events.length - 8} more</span>}
                </div>
              )}
              <InvestigationPanel inv={latest(f.fingerprint)} fingerprint={f.fingerprint} onOpen={onOpen} onChanged={onChanged} onError={onError} />
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ event detail */

function Field({ label, children }: { label: string; children: ComponentChildren }) {
  return (
    <div class="min-w-0">
      <div class="text-10 text-(color:--text-muted)">{label}</div>
      <div class="mt-1 text-12 break-words">{children}</div>
    </div>
  );
}

function decisionLine(d: AccessDecisionRow) {
  const who = d.actor === "access-engine" ? "AccessEngine" : d.actor;
  return `${d.outcome} · ${d.kind.toLowerCase()} · ${who}`;
}

function EventDetailDialog({ id, tick, settings, onClose, onOpen, onResolved, latest, onAiChanged, onAiError }: {
  latest: (fingerprint: string) => AiInvestigation | null;
  onAiChanged: () => void;
  onAiError: (msg: string) => void;
  id: number;
  tick: number;
  settings: AccessSettingsDto | null;
  onClose: () => void;
  onOpen: (id: number) => void;
  onResolved: (msg: string, tone: "ok" | "warn" | "bad") => void;
}) {
  const [det, setDet] = useState<SecurityEventDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [imgOk, setImgOk] = useState(true);

  const current = useRef(id);
  current.current = id;
  const load = useCallback(() => api.securityEvent(id).then(
    (r) => { if (current.current === id) { setDet(r); setErr(null); } },
    (e) => { if (current.current === id) setErr(errText(e)); }), [id]);
  useEffect(() => { setDet(null); setImgOk(true); load(); }, [id]);
  useEffect(() => { if (tick) load(); }, [tick]);

  const ev = det?.event;
  const row = ev ? eventRow(ev) : null;
  const dec = det?.decision ?? null;
  const pendingHold = dec?.outcome === "HOLD" && dec.hold_state === "pending";
  const overrideOff = settings?.manual_override_enabled === false;
  const snapshotId = ev?.has_snapshot ? ev.id : det?.evidence?.event_id ?? null;

  const resolve = async (action: "ALLOW" | "DENY") => {
    if (!dec) return;
    setBusy(true);
    try {
      await api.resolveHold(dec.id, action);
      onResolved(action === "ALLOW" ? `HOLD #${dec.id} approved. AccessEngine recorded the ALLOW and unlocked the virtual door.` : `HOLD #${dec.id} denied and recorded.`, action === "ALLOW" ? "warn" : "ok");
      await load();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Modal title={row ? row.title : `Event #${id}`} icon={row?.icon ?? "shieldCheck"} onClose={onClose} wide busy={busy}>
      {err && <p class="am-error mt-0 mb-10 rounded-8 px-10 py-6 text-12" role="alert">{err}</p>}
      {!det || !ev || !row ? (
        !err && <p class="m-0 py-8 text-12 text-(color:--text-muted)">Loading…</p>
      ) : (
        <div class="se-detail flex max-h-[68vh] flex-col gap-12 overflow-y-auto pr-4" data-testid="se-detail">
          <div class="flex justify-end">
            <button type="button" class="am-btn am-btn-sm" data-testid="se-incident-pdf"
              onClick={async () => { try { saveFile(await api.incidentPdf(id)); } catch (e) { onAiError(`PDF: ${(e as Error).message}`); } }}>
              <Icon name="download" size="0.85rem" /> Incident report (PDF)
            </button>
          </div>
          <div class="flex flex-wrap items-center gap-8">
            <Badge b={row.badge} pending={pendingHold} />
            <span class="text-12 tabular-nums text-(color:--text-muted)">{fmtFull(ev.created_at * 1000)} · event #{ev.id}</span>
          </div>

          <div class="flex gap-14">
            <div class="grid min-w-0 flex-1 grid-cols-2 gap-x-16 gap-y-8">
              <Field label="Member / visitor">{row.who}</Field>
              <Field label="Camera">{ev.camera_id ?? dec?.camera_id ?? "–"}</Field>
              <Field label="What was recorded">{ev.message}</Field>
              {dec && (
                <Field label="AccessEngine decision">
                  #{dec.id}: {decisionLine(dec)}
                </Field>
              )}
              {dec && dec.similarity !== null && <Field label="Face similarity">{det.similarity_note ?? dec.similarity.toFixed(2)}</Field>}
              {dec && <Field label="Reason (from AccessEngine)">{dec.reason}</Field>}
            </div>
            {snapshotId !== null && imgOk && (
              <figure class="m-0 w-120 shrink-0">
                <AuthedImg src={api.snapshotUrl(snapshotId)} alt="Camera snapshot recorded with this event" class="w-120 rounded-8 border border-(color:--card-border) object-cover" onError={() => setImgOk(false)} />
                <figcaption class="mt-2 text-9 text-(color:--text-muted)">Snapshot from the camera</figcaption>
              </figure>
            )}
          </div>

          {pendingHold && (
            <section class="se-hold rounded-8 px-12 py-10" aria-label="Resolve HOLD">
              <div class="text-12 font-semibold">This attempt is ON HOLD and waits for you</div>
              <p class="m-0 mt-2 text-11 text-(color:--text-muted)">
                Your choice goes to AccessEngine, which records it. Approving unlocks the virtual door. It expires {det.hold_timeout_s.toFixed(0)} s after it was created and is then denied.
              </p>
              <div class="mt-8 flex flex-wrap items-center gap-8">
                <button type="button" class="am-btn am-btn-primary" disabled={busy || overrideOff} title={overrideOff ? "Manual Override is off in Settings" : undefined} onClick={() => resolve("ALLOW")}>Allow</button>
                <button type="button" class="am-btn am-btn-danger" disabled={busy} onClick={() => resolve("DENY")}>Deny</button>
                {overrideOff && <span class="text-10 text-(color:--text-muted)">Manual Override is off in Settings, so this HOLD can only be denied.</span>}
              </div>
            </section>
          )}

          <section aria-label="Why it was flagged">
            <div class="text-12 font-semibold">Why it was flagged</div>
            {det.findings.length ? (
              <ul class="m-0 mt-6 flex list-none flex-col gap-6 p-0">
                {det.findings.map((f) => (
                  <li key={f.fingerprint} class="se-finding rounded-8 px-10 py-8" style={{ "--c": SEVERITY_COLOR[f.severity] }}>
                    <div class="flex items-center gap-6 text-12 font-semibold"><SeverityTag s={f.severity} /> {f.title}</div>
                    <p class="m-0 mt-4 text-11 leading-relaxed">{f.explanation}</p>
                    <p class="m-0 mt-2 text-11 text-(color:--text-muted)">Recommended: {f.recommendation}</p>
                    {(f.evidence_events ?? []).filter((x) => x !== ev.id).length > 0 && (
                      <div class="mt-6 flex flex-wrap items-center gap-6 text-10">
                        <span class="text-(color:--text-muted)">Related events:</span>
                        {(f.evidence_events ?? []).filter((x) => x !== ev.id).slice(0, 8).map((x) => (
                          <button key={x} type="button" class="am-btn am-btn-sm" onClick={() => onOpen(x)}>#{x}</button>
                        ))}
                      </div>
                    )}
                    <InvestigationPanel inv={latest(f.fingerprint)} fingerprint={f.fingerprint} onOpen={onOpen} onChanged={onAiChanged} onError={onAiError} />
                  </li>
                ))}
              </ul>
            ) : (
              <p class="m-0 mt-4 text-11 text-(color:--text-muted)">
                {row.badge === "DENY" || row.badge === "HOLD" || row.badge === "ALERT"
                  ? `Not part of a suspicious pattern. ${dec ? `AccessEngine's reason: ${dec.reason}.` : ev.message}`
                  : "Not flagged by the analysis."}
              </p>
            )}
            <p class="m-0 mt-4 text-9 text-(color:--text-muted)">The rules and the AI investigation are advisory. They cannot change this decision or unlock the door.</p>
          </section>

          {det.chain.length > 1 && (
            <section aria-label="Decision history">
              <div class="text-12 font-semibold">Decision history</div>
              <ol class="m-0 mt-4 flex list-none flex-col gap-4 p-0 text-11">
                {det.chain.map((c) => (
                  <li key={c.id} class="flex gap-8">
                    <span class="tabular-nums text-(color:--text-muted)">{fmtFull(c.created_at * 1000)}</span>
                    <span><span class="font-semibold">#{c.id} {decisionLine(c)}</span> · {c.reason}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {(det.door.length > 0 || det.notifications.length > 0) && (
            <section aria-label="What followed">
              <div class="text-12 font-semibold">What followed</div>
              <ul class="m-0 mt-4 flex list-none flex-col gap-3 p-0 text-11">
                {[...det.door, ...det.notifications].sort((x, y) => x.id - y.id).map((e) => (
                  <li key={e.id} class="flex gap-8">
                    <span class="tabular-nums text-(color:--text-muted)">{fmtFull(e.created_at * 1000)}</span>
                    <button type="button" class="am-link cursor-pointer border-0 bg-transparent p-0 text-left text-11" onClick={() => onOpen(e.id)}>{e.message}</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

        </div>
      )}
    </Modal>
  );
}
