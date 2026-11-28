/**
 * AI Security Intelligence on Page 4 (no separate AI page).
 *
 * Shows the backend's investigations of rule findings and the generated reports. Everything here is advisory:
 * the deterministic rules flag a pattern, the agent explains it with retrieved knowledge and (if configured) a
 * language model. Nothing here can change an ALLOW / DENY / HOLD decision or unlock the door.
 */
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../components/Icon";
import { api } from "../api/client";
import type { AiInvestigation, AiReport, AiRisk } from "../api/types";
import { errText } from "../access/shared";
import { fmtFull, SEVERITY_COLOR } from "./logic";

const RISK_COLOR: Record<AiRisk, string> = { high: SEVERITY_COLOR.high, medium: SEVERITY_COLOR.medium, low: SEVERITY_COLOR.low };

/** All investigations, refreshed on `tick` (new events) and every 3 s while one is running. */
export function useInvestigations(tick: number, enabled = true) {
  const [items, setItems] = useState<AiInvestigation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const load = useCallback(async () => {
    window.clearTimeout(timer.current);
    try {
      const list = await api.investigations({ limit: 50 });
      setItems(list);
      setError(null);
      if (list.some((x) => x.status === "running")) timer.current = window.setTimeout(load, 3000);
    } catch (e) {
      setError(errText(e));
    }
  }, []);
  useEffect(() => {
    if (enabled) load();
    return () => window.clearTimeout(timer.current);
  }, [tick, enabled]);
  const latest = (fingerprint: string) => items?.find((x) => x.fingerprint === fingerprint) ?? null; // newest first
  return { items, error, load, latest };
}

function RiskTag({ r }: { r: AiRisk }) {
  return <span class="se-badge inline-flex h-16 items-center rounded-4 px-6 text-9 font-bold uppercase" style={{ "--c": RISK_COLOR[r] }}>{r}</span>;
}

function statusText(inv: AiInvestigation): string {
  if (inv.status === "running") return "Investigating…";
  if (inv.status === "failed") return `Failed: ${inv.error ?? "unknown error"}`;
  if (inv.status === "fallback") return `Rule-based summary${inv.error ? ` (${inv.error})` : ""}`;
  return `Explained by ${inv.model}`;
}

/** One line for the AI Security Analysis card. */
export function AiLine({ inv }: { inv: AiInvestigation | null }) {
  if (!inv) return null;
  return (
    <div class="mt-6 flex min-w-0 items-center gap-6 text-10" data-testid="se-ai-line" title={statusText(inv)}>
      <Icon name="sparkles" size="0.8rem" class="shrink-0 text-[#9fd0ff]" />
      <span class="shrink-0 font-semibold">AI investigation</span>
      {inv.status === "running" ? <span class="text-(color:--text-muted)">running…</span>
        : inv.risk ? <RiskTag r={inv.risk} /> : <span class="text-(color:--text-muted)">failed</span>}
      <span class="truncate text-(color:--text-muted)">{inv.status === "completed" ? inv.model : inv.status === "fallback" ? "rule-based summary" : ""}</span>
    </div>
  );
}

/** Investigation of one finding, inside the findings and event-detail dialogs. */
export function InvestigationPanel({ inv, fingerprint, eventId, onOpen, onChanged, onError }: {
  inv: AiInvestigation | null;
  fingerprint?: string;
  eventId?: number;
  onOpen: (eventId: number) => void;
  onChanged: () => void;
  onError: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      onChanged();
    } catch (e) {
      onError(errText(e));
    }
    setBusy(false);
  };
  const start = () => act(() => api.investigate(fingerprint ? { fingerprint } : { event_id: eventId }));
  if (!inv) {
    return (
      <div class="mt-8 flex flex-wrap items-center gap-8 text-10" data-testid="se-ai-none">
        <button type="button" class="am-btn am-btn-sm text-10" disabled={busy} onClick={start}><Icon name="sparkles" size="0.8rem" /> Investigate with AI</button>
        <span class="text-(color:--text-muted)">Not investigated yet. Needs the admin token.</span>
      </div>
    );
  }
  const sources = inv.sources.items ?? [];
  const cited = new Set(inv.sources.cited ?? []);
  const events = (inv.evidence.cited_events?.length ? inv.evidence.cited_events : inv.evidence.event_ids) ?? [];
  const flags = [...(inv.flags.instruction_like_text ?? []), ...(inv.flags.instruction_like_text_in_sources ?? [])];
  return (
    <section class="se-ai-inv mt-8 rounded-8 px-10 py-8" aria-label="AI investigation" data-testid="se-ai-inv" data-status={inv.status}>
      <div class="flex flex-wrap items-center justify-between gap-6">
        <span class="flex items-center gap-6 text-12 font-semibold">
          <Icon name="sparkles" size="0.85rem" class="text-[#9fd0ff]" /> AI investigation #{inv.id}
          {inv.risk && inv.status !== "running" && <><span class="text-10 font-normal text-(color:--text-muted)">suggested risk</span> <RiskTag r={inv.risk} /></>}
        </span>
        <span class="text-9 tabular-nums text-(color:--text-muted)">{fmtFull((inv.finished_at ?? inv.created_at) * 1000)} · {inv.trigger === "auto" ? "automatic" : "requested"}</span>
      </div>
      <div class="mt-2 text-9 text-(color:--text-muted)" data-testid="se-ai-status">{statusText(inv)}</div>
      {inv.status === "running" ? (
        <p class="m-0 mt-6 text-11 text-(color:--text-muted)" role="status">Reading the related events, comparing them with the previous week and searching the knowledge base…</p>
      ) : inv.status === "failed" ? null : (
        <>
          <p class="m-0 mt-6 text-11 leading-relaxed" data-testid="se-ai-summary">{inv.summary}</p>
          <p class="m-0 mt-4 text-11 leading-relaxed"><span class="font-semibold">AI explanation: </span>{inv.explanation}</p>
          <p class="m-0 mt-4 text-11 leading-relaxed text-(color:--text-muted)"><span class="font-semibold">Suggested action: </span>{inv.recommendation}</p>
          {flags.length > 0 && (
            <p class="m-0 mt-6 flex items-start gap-6 text-10 text-[#ffc53d]" data-testid="se-ai-flags">
              <Icon name="triangleAlert" size="0.85rem" class="mt-1 shrink-0" />
              <span>Instruction-like text was found in the records ({flags.slice(0, 2).map((f) => `"${f}"`).join(", ")}). It was treated as data and ignored.</span>
            </p>
          )}
          {events.length > 0 && (
            <div class="mt-6 flex flex-wrap items-center gap-6 text-10">
              <span class="text-(color:--text-muted)">Supporting events:</span>
              {events.slice(0, 8).map((id) => <button key={id} type="button" class="am-btn am-btn-sm text-10" onClick={() => onOpen(id)}>#{id}</button>)}
            </div>
          )}
          {sources.length > 0 && (
            <div class="mt-6 text-10">
              <span class="text-(color:--text-muted)">Knowledge sources (retrieved):</span>
              <ul class="m-0 mt-2 flex list-none flex-col gap-1 p-0" data-testid="se-ai-sources">
                {sources.map((s) => (
                  <li key={s.n} class={cited.has(s.n) ? "" : "text-(color:--text-muted)"}>
                    [S{s.n}] {s.title} › {s.heading}{cited.has(s.n) ? " · cited" : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {inv.tools.length > 0 && (
        <details class="mt-6 text-10">
          <summary class="cursor-pointer text-(color:--text-muted)">Agent steps ({inv.tools.length} tool calls, read-only)</summary>
          <ol class="m-0 mt-2 flex flex-col gap-1 pl-16 text-(color:--text-muted)">
            {inv.tools.map((t, i) => <li key={i}>{t.tool} · {t.ok ? t.result : <span class="text-[#ffc53d]">{t.result}</span>} · {t.ms} ms</li>)}
          </ol>
        </details>
      )}
      <div class="mt-8 flex flex-wrap items-center gap-6">
        {inv.status !== "running" && <button type="button" class="am-btn am-btn-sm text-10" disabled={busy} onClick={start}><Icon name="refreshCw" size="0.8rem" /> Re-run</button>}
        {inv.status !== "running" && inv.review_state !== "reviewed" &&
          <button type="button" class="am-btn am-btn-sm text-10" disabled={busy} onClick={() => act(() => api.reviewInvestigation(inv.id, "reviewed"))}>Mark reviewed</button>}
        {inv.status !== "running" && inv.review_state !== "dismissed" &&
          <button type="button" class="am-btn am-btn-sm am-btn-quiet text-10" disabled={busy} onClick={() => act(() => api.reviewInvestigation(inv.id, "dismissed"))}>Dismiss</button>}
        {inv.review_state !== "open" && <span class="text-10 text-(color:--text-muted)" data-testid="se-ai-review">{inv.review_state === "reviewed" ? "Reviewed" : "Dismissed"}</span>}
      </div>
      <p class="m-0 mt-6 text-9 text-(color:--text-muted)">AI interpretation of the rule finding above. Advisory only: it cannot change any decision or unlock the door.</p>
    </section>
  );
}

/** Generated daily and weekly reports, at the top of the findings dialog. */
export function ReportsPanel({ onError }: { onError: (msg: string) => void }) {
  const [items, setItems] = useState<AiReport[] | null>(null);
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const load = useCallback(async () => {
    window.clearTimeout(timer.current);
    try {
      const list = await api.reports();
      setItems(list);
      if (list.some((r) => r.status === "running")) timer.current = window.setTimeout(load, 3000);
    } catch (e) {
      onError(errText(e));
    }
  }, []);
  useEffect(() => {
    load();
    return () => window.clearTimeout(timer.current);
  }, []);
  const make = async (period: AiReport["period"]) => {
    try {
      await api.makeReport(period);
      setOpen(true);
      load();
    } catch (e) {
      onError(errText(e));
    }
  };
  const r = items?.[0];
  return (
    <section class="se-ai-inv mb-10 rounded-8 px-10 py-8" aria-label="Security reports" data-testid="se-reports">
      <div class="flex flex-wrap items-center justify-between gap-6">
        <span class="flex items-center gap-6 text-12 font-semibold"><Icon name="fileChartColumn" size="0.9rem" class="text-[#9fd0ff]" /> Security report</span>
        <span class="flex gap-6">
          <button type="button" class="am-btn am-btn-sm text-10" onClick={() => make("daily")}>Daily</button>
          <button type="button" class="am-btn am-btn-sm text-10" onClick={() => make("weekly")}>Weekly</button>
        </span>
      </div>
      {!items ? <p class="m-0 mt-4 text-10 text-(color:--text-muted)">Loading…</p>
        : !r ? <p class="m-0 mt-4 text-10 text-(color:--text-muted)">No report yet. A daily report is also generated automatically each evening.</p>
        : (
          <>
            <button type="button" class="am-link mt-4 cursor-pointer border-0 bg-transparent p-0 text-left text-10" onClick={() => setOpen((o) => !o)}>
              {r.period === "daily" ? "Daily" : "Weekly"} report · {fmtFull(r.created_at * 1000)} · {r.status === "running" ? "generating…" : r.status === "completed" ? r.model : r.status === "fallback" ? "rule-based summary" : `failed: ${r.error}`}
              {r.status !== "running" && (open ? " · hide" : " · show")}
            </button>
            {open && r.text && <pre class="m-0 mt-4 max-h-[14rem] overflow-y-auto font-[inherit] text-11 leading-relaxed whitespace-pre-wrap" data-testid="se-report-text">{r.text}</pre>}
            {open && r.sources && r.sources.length > 0 && (
              <div class="mt-4 text-9 text-(color:--text-muted)">Sources: {r.sources.map((s) => `[S${s.n}] ${s.title} › ${s.heading}`).join(" · ")}</div>
            )}
          </>
        )}
    </section>
  );
}
