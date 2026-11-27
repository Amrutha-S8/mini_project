/**
 * Access activity, access control settings and statistics cards. They used to live on Access Management;
 * until Security Events, Analytics and Settings are built they are shown on those routes so they keep working.
 * Every ALLOW / DENY / HOLD shown here was decided and recorded by the backend AccessEngine.
 */
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { DonutChart } from "../components/DonutChart";
import { api } from "../api/client";
import type { AccessDecisionRow, AccessSettingsDto, AccessStatsDto, StatsRange, SystemStatusDto } from "../api/types";
import type { AccessBreakdown } from "../data/preview";
import { useClock } from "../lib/hooks";
import { decisionToActivity, fmtWhen, statSlices, TONE_COLOR, type AccessActivity } from "./logic";
import { Modal, Toggle } from "./ui";
import { Card, CardTitle, errText } from "./shared";

/* ------------------------------------------------------------------ recent access activity */

function ActivityDot({ a }: { a: AccessActivity }) {
  return (
    <span class="am-dot relative z-10 mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ "--c": TONE_COLOR[a.tone] }} aria-hidden="true">
      {a.tone === "alert" && <Icon name="triangleAlert" size="0.45rem" strokeWidth={3.5} class="text-[#2a0008]" />}
    </span>
  );
}

export function ActivityCard({ decisions, error, onViewAll }: { decisions: AccessDecisionRow[] | null; error: string | null; onViewAll: () => void }) {
  const now = useClock().getTime();
  const items = (decisions ?? []).slice(0, 6).map(decisionToActivity);
  return (
    <Card label="Recent access activity" class="am-activity-card flex min-h-0 flex-col px-16 pt-14 pb-10" delay={100}>
      <div class="flex items-center justify-between">
        <CardTitle icon="clock">Recent Access Activity</CardTitle>
        <button type="button" class="flex cursor-pointer items-center gap-5 border-0 bg-transparent p-0 text-12 font-semibold text-[#4aa8ff] hover:text-cyan" onClick={onViewAll}>
          View All <Icon name="arrowRight" size="0.875rem" strokeWidth={2.4} />
        </button>
      </div>
      <ul class="am-timeline m-0 mt-12 min-h-0 flex-1 list-none overflow-y-auto p-0 pr-4">
        {decisions === null ? (
          <TimelineEmpty
            tone={error ? "warn" : "info"}
            title={error ? "No access records available" : "Loading access records…"}
            text={error ? `${error}. Real access records appear here once the backend is running.` : "Reading the access log from the backend."}
          />
        ) : items.length === 0 ? (
          <TimelineEmpty tone="info" title="No access attempts recorded yet" text="Records appear here when AccessEngine makes a decision at the door." />
        ) : (
          items.map((a) => (
            <li key={a.id} class="am-tl-row relative flex gap-12 pb-12" title={a.detail}>
              <ActivityDot a={a} />
              <div class="min-w-0">
                <div class="truncate text-12 font-semibold">{a.title}</div>
                <div class="mt-2 text-11 text-(color:--text-muted)">{fmtWhen(a.at, now)}</div>
              </div>
            </li>
          ))
        )}
      </ul>
    </Card>
  );
}

/** Empty timeline: a message plus faded, text-free timeline rows (layout only, no invented events). */
function TimelineEmpty({ tone, title, text }: { tone: "warn" | "info"; title: string; text: string }) {
  return (
    <>
      <li class="am-tl-row am-tl-empty relative flex gap-12 pb-14" role="status">
        <span class={`am-dot-hollow relative z-10 mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-full ${tone === "warn" ? "am-dot-warn" : ""}`} aria-hidden="true" />
        <div class="min-w-0">
          <div class="text-12 font-semibold">{title}</div>
          <div class="mt-2 text-11 leading-relaxed text-(color:--text-muted)">{text}</div>
        </div>
      </li>
      {[0.42, 0.3, 0.2].map((o, i) => (
        <li key={i} class="am-tl-row relative flex gap-12 pb-14" aria-hidden="true" style={{ opacity: o }}>
          <span class="am-dot-hollow relative z-10 mt-3 h-11 w-11 shrink-0 rounded-full" />
          <div class="flex-1 pt-2">
            <div class="am-skel h-8 rounded-full" style={{ width: `${[72, 58, 66][i]}%` }} />
            <div class="am-skel mt-7 h-6 w-64 rounded-full" />
          </div>
        </li>
      ))}
    </>
  );
}

export function ActivityDialog({ settings, onClose, onChanged }: { settings: AccessSettingsDto | null; onClose: () => void; onChanged: () => void }) {
  const [filter, setFilter] = useState<"" | "ALLOW" | "DENY" | "HOLD">("");
  const [rows, setRows] = useState<AccessDecisionRow[] | null>(null);
  const [more, setMore] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [acting, setActing] = useState<number | null>(null);
  const now = useClock().getTime();
  const PAGE = 30;

  const load = async (reset: boolean) => {
    try {
      const before = reset || !rows?.length ? undefined : rows[rows.length - 1].id;
      const next = await api.decisions({ limit: PAGE, outcome: filter || undefined, beforeId: before });
      setRows((r) => (reset ? next : [...(r ?? []), ...next]));
      setMore(next.length === PAGE);
      setErr(null);
    } catch (e) {
      setErr(errText(e));
    }
  };
  useEffect(() => { setRows(null); load(true); }, [filter]);

  const resolve = async (id: number, action: "ALLOW" | "DENY") => {
    setActing(id);
    try {
      await api.resolveHold(id, action);
      await load(true);
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    }
    setActing(null);
  };

  return (
    <Modal title="All Access Activity" icon="clock" onClose={onClose} wide>
      <div class="mb-10 flex items-center justify-between gap-10">
        <span class="text-11 text-(color:--text-muted)">Every decision recorded by AccessEngine, newest first.</span>
        <select class="am-input am-select-sm w-auto" aria-label="Filter by result" value={filter} onChange={(e) => setFilter((e.target as HTMLSelectElement).value as typeof filter)}>
          <option value="">All results</option>
          <option value="ALLOW">Authorized</option>
          <option value="DENY">Denied</option>
          <option value="HOLD">On hold</option>
        </select>
      </div>
      {err && <p class="am-error mt-0 mb-10 rounded-8 px-10 py-6 text-12" role="alert">{err}</p>}
      <ul class="am-all-list m-0 max-h-[60vh] list-none overflow-y-auto p-0 pr-4">
        {rows === null ? (
          <li class="py-8 text-12 text-(color:--text-muted)">Loading…</li>
        ) : rows.length === 0 ? (
          <li class="py-8 text-12 text-(color:--text-muted)">No records{filter ? " with this result" : ""}.</li>
        ) : (
          rows.map((d) => {
            const a = decisionToActivity(d);
            return (
              <li key={d.id} class="am-all-row flex items-start gap-10 py-8">
                <ActivityDot a={a} />
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-baseline justify-between gap-x-10">
                    <span class="text-12 font-semibold">{a.title}</span>
                    <span class="text-11 text-(color:--text-muted) tabular-nums">{fmtWhen(a.at, now)}</span>
                  </div>
                  <div class="mt-2 text-11 break-words text-(color:--text-muted)">
                    {d.reason}
                    {d.similarity !== null && ` · similarity ${d.similarity.toFixed(2)}`} · #{d.id} {d.kind.toLowerCase()}
                  </div>
                  {a.pendingHold && (
                    <div class="mt-6 flex flex-wrap items-center gap-8">
                      <button type="button" class="am-btn am-btn-sm am-btn-primary" disabled={acting !== null || settings?.manual_override_enabled === false}
                        title={settings?.manual_override_enabled === false ? "Manual Override is off" : "AccessEngine records your approval, then unlocks"}
                        onClick={() => resolve(d.id, "ALLOW")}>Allow</button>
                      <button type="button" class="am-btn am-btn-sm am-btn-danger" disabled={acting !== null} onClick={() => resolve(d.id, "DENY")}>Deny</button>
                      {settings?.manual_override_enabled === false && <span class="text-10 text-(color:--text-muted)">Manual Override is off, so this HOLD can only be denied.</span>}
                    </div>
                  )}
                </div>
              </li>
            );
          })
        )}
      </ul>
      {rows && more && rows.length > 0 && (
        <div class="mt-10 flex justify-center">
          <button type="button" class="am-btn am-btn-sm" onClick={() => load(false)}>Load more</button>
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ access control settings */

const RELOCK_CHOICES = [5, 10, 15, 30, 60, 120];

function SettingRow({ icon, title, subtitle, children }: { icon: IconName; title: string; subtitle: ComponentChildren; children: ComponentChildren }) {
  return (
    <div class="am-setting flex items-center gap-14 py-7">
      <Icon name={icon} size="1.5rem" strokeWidth={1.9} class="glow-icon shrink-0 text-[#9fd0ff]" />
      <div class="min-w-0 flex-1">
        <div class="text-13 font-medium">{title}</div>
        <div class="mt-2 truncate text-11 text-(color:--text-muted)">{subtitle}</div>
      </div>
      {children}
    </div>
  );
}

export function SettingsCard({ settings, status, error, onChange, onOverride }: {
  settings: AccessSettingsDto | null;
  status: SystemStatusDto | null;
  error: string | null;
  onChange: (c: Partial<AccessSettingsDto>) => Promise<void>;
  onOverride: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const set = async (key: string, changes: Partial<AccessSettingsDto>) => {
    setBusy(key);
    await onChange(changes);
    setBusy(null);
  };
  const s = settings;
  const visionDown = status && !status.vision.ready;
  return (
    <Card label="Access control settings" class="am-settings-card flex min-h-0 flex-col px-16 pt-14 pb-6" delay={160}>
      <div class="flex items-center justify-between">
        <CardTitle icon="shieldCheck" tone="text-ok">Access Control Settings</CardTitle>
        {error && <span class="am-chip-warn rounded-full px-8 py-2 text-10 font-semibold">Backend unavailable</span>}
      </div>
      {!s || error ? (
        // Same three rows, but disabled: the real values are unknown, so no switch is shown as on.
        <div class="am-settings mt-4 min-h-0 flex-1 overflow-y-auto pl-4" aria-disabled="true">
          {([
            ["scanFace", "Face Recognition", "Face recognition access"],
            ["tabletDoor", "Manual Override", "Manual Override"],
            ["lock", "Auto Lock", "Auto Lock"],
          ] as const).map(([icon, title, label]) => (
            <SettingRow key={title} icon={icon} title={title}
              subtitle={error ? <span class="am-warn-text">Backend unavailable: setting can't be read or changed</span> : "Loading…"}>
              <Toggle label={`${label} (unavailable)`} checked={false} disabled onChange={() => {}} />
            </SettingRow>
          ))}
        </div>
      ) : (
        <div class="am-settings mt-4 min-h-0 flex-1 overflow-y-auto pl-4">
          <SettingRow icon="scanFace" title="Face Recognition"
            subtitle={
              !s.face_access_enabled ? "Off: recognized members wait for your approval (HOLD)"
                : visionDown ? <span class="am-warn-text" title={status!.vision.reason ?? ""}>On, but face recognition is not running (hover for the reason)</span>
                : "Allow access via face recognition"
            }>
            <Toggle label="Face Recognition access" checked={s.face_access_enabled} busy={busy === "face"} onChange={(v) => set("face", { face_access_enabled: v })} />
          </SettingRow>
          <SettingRow icon="tabletDoor" title="Manual Override"
            subtitle={
              s.manual_override_enabled ? (
                <span>
                  Allow admin manual access ·{" "}
                  <button type="button" class="am-link cursor-pointer border-0 bg-transparent p-0 text-11 font-semibold" onClick={onOverride}>Unlock now…</button>
                </span>
              ) : "Off: nobody can grant access by hand"
            }>
            <Toggle label="Manual Override" checked={s.manual_override_enabled} busy={busy === "manual"} onChange={(v) => set("manual", { manual_override_enabled: v })} />
          </SettingRow>
          <SettingRow icon="lock" title="Auto Lock"
            subtitle={
              s.auto_relock_enabled ? (
                <span>
                  Lock door{" "}
                  <select class="am-inline-select" aria-label="Seconds before the door relocks" value={String(s.relock_seconds)} disabled={busy === "secs"}
                    onChange={(e) => set("secs", { relock_seconds: Number((e.target as HTMLSelectElement).value) })}>
                    {[...new Set([...RELOCK_CHOICES, s.relock_seconds])].sort((a, b) => a - b).map((n) => <option key={n} value={String(n)}>{n}s</option>)}
                  </select>{" "}
                  after it unlocks
                </span>
              ) : <span class="am-warn-text">Off: the door stays unlocked until it is locked manually</span>
            }>
            <Toggle label="Auto Lock" checked={s.auto_relock_enabled} busy={busy === "relock"} onChange={(v) => set("relock", { auto_relock_enabled: v })} />
          </SettingRow>
        </div>
      )}
    </Card>
  );
}

export function OverrideDialog({ seconds, onClose, onDone }: { seconds: number | null; onClose: () => void; onDone: (msg: string) => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal title="Manual Override" icon="tabletDoor" onClose={onClose} busy={busy}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            await api.manualOverride(note.trim());
            onDone(`Virtual door unlocked by manual override${seconds ? `. It relocks after ${seconds}s` : ". Auto Lock is off, so lock it manually"}. This was logged.`);
            onClose();
          } catch (e2) {
            setErr((e2 as Error).message);
            setBusy(false);
          }
        }}
      >
        <p class="mt-0 mb-12 text-12 leading-relaxed text-(color:--text-muted)">
          AccessEngine records a manual ALLOW with your reason, then unlocks the virtual door. The homeowner is notified.
        </p>
        <label class="am-label" for="am-note">Reason (saved in the access log)</label>
        <input id="am-note" class="am-input" maxLength={200} value={note} placeholder="e.g. letting the plumber in" onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
        {err && <p class="am-error mt-10 mb-0 rounded-8 px-10 py-6 text-12" role="alert">{err}</p>}
        <div class="mt-16 flex justify-end gap-10">
          <button type="button" class="am-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="submit" class="am-btn am-btn-primary" disabled={busy || note.trim().length < 3}>{busy ? "Unlocking…" : "Unlock Door"}</button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ statistics */

const RANGE_LABEL: Record<StatsRange, string> = { today: "Today", week: "This Week", month: "This Month" };

export function StatsCard({ stats, range, onRange, error }: { stats: AccessStatsDto | null; range: StatsRange; onRange: (r: StatsRange) => void; error: string | null }) {
  const slices = stats ? statSlices(stats) : [];
  return (
    <Card label="Access statistics" class="am-stats-card flex min-h-0 flex-col px-16 pt-14 pb-10" delay={200}>
      <div class="flex items-center justify-between">
        <CardTitle icon="chartNoAxesColumn">Access Statistics</CardTitle>
        <label class="am-range relative inline-flex items-center">
          <span class="sr-only">Time range</span>
          <select class="am-input am-select-sm" value={range} disabled={!!error} onChange={(e) => onRange((e.target as HTMLSelectElement).value as StatsRange)}>
            {(Object.keys(RANGE_LABEL) as StatsRange[]).map((r) => <option key={r} value={r}>{RANGE_LABEL[r]}</option>)}
          </select>
        </label>
      </div>
      {!stats || error ? (
        // Empty chart: grey track only, no totals or percentages.
        <div class="flex min-h-0 flex-1 items-center gap-18 pl-6" role="status">
          <DonutChart data={[]} size={112} thickness={12} class="shrink-0 opacity-70">
            <Icon name="chartNoAxesColumn" size="1.1rem" class="text-(color:--text-muted)" />
            <div class="mt-4 max-w-72 text-center text-10 leading-tight text-(color:--text-muted)">{error ? "No statistics available" : "Loading…"}</div>
          </DonutChart>
          <ul class="m-0 flex flex-1 list-none flex-col gap-10 p-0 text-12">
            {statSlices({ total: 0, authorized: 0, denied: 0, suspicious: 0, hold: 0 }).map((s) => (
              <li key={s.key} class="flex items-center gap-8 opacity-60">
                <span class="h-9 w-9 shrink-0 rounded-full" style={{ background: s.color }} />
                <span class="flex-1">{s.label}</span>
                <span class="w-40 text-right text-(color:--text-muted)">–</span>
              </li>
            ))}
            {error && <li class="am-warn-text text-10">{error}: statistics can't be loaded.</li>}
          </ul>
        </div>
      ) : (
        <div class="flex min-h-0 flex-1 items-center gap-18 pl-6">
          {/* shared Dashboard donut (unchanged); its key type lists the Dashboard's categories, hence the cast */}
          <DonutChart key={`${range}-${stats.total}`} data={slices.map((s) => ({ key: s.key, label: s.label, count: s.count, color: s.color })) as unknown as AccessBreakdown[]} size={112} thickness={12} class="shrink-0">
            <div class="text-24 leading-none font-bold tabular-nums" data-testid="stats-total">{stats.total}</div>
            <div class="mt-4 text-10 text-(color:--text-muted)" title={stats.total === 0 ? `No access attempts ${RANGE_LABEL[range].toLowerCase()}` : undefined}>Total Access</div>
          </DonutChart>
          <ul class="m-0 flex flex-1 list-none flex-col gap-10 p-0 text-12">
            {slices.map((s) => (
              <li key={s.key} class="flex items-center gap-8" data-testid={`stat-${s.key}`}>
                <span class="status-dot h-9 w-9 shrink-0 rounded-full" style={{ background: s.color, color: s.color }} />
                <span class="flex-1">{s.label}</span>
                <span class="font-semibold tabular-nums">{s.count}</span>
                <span class="w-40 text-right text-(color:--text-muted) tabular-nums">({s.percent}%)</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
