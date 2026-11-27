/**
 * Page 3 - Access Management.
 *
 * Family members, recent access activity, access control settings and statistics, all read from the
 * backend database. Registration sends the homeowner's real photo to the backend enrolment pipeline.
 * Every ALLOW / DENY / HOLD shown here was decided and recorded by the backend AccessEngine.
 */
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { MemberAvatar } from "../components/Avatar";
import { DonutChart } from "../components/DonutChart";
import { api, ApiError, subscribeEvents } from "../api/client";
import type { AccessDecisionRow, AccessSettingsDto, AccessStatsDto, MemberDto, StatsRange, SystemStatusDto } from "../api/types";
import type { AccessBreakdown } from "../data/preview";
import { useClock, useDismiss } from "../lib/hooks";
import { decisionToActivity, enrollBadge, fmtWhen, statSlices, TONE_COLOR, type AccessActivity } from "../access/logic";
import { MemberDialog } from "../access/MemberDialog";
import { AdminTokenDialog, ConfirmDialog, Modal, Toasts, Toggle, useToasts } from "../access/ui";

function Card({ children, class: cls = "", label, delay = 0 }: { children: ComponentChildren; class?: string; label: string; delay?: number }) {
  return (
    <section aria-label={label} class={`glass-card rise-in ${cls}`} style={{ "--d": `${delay}ms` }}>
      {children}
    </section>
  );
}

function CardTitle({ icon, children, tone = "text-[#9fd0ff]" }: { icon: IconName; children: ComponentChildren; tone?: string }) {
  return (
    <h2 class="m-0 flex items-center gap-10 text-14 font-semibold">
      <Icon name={icon} size="1.25rem" strokeWidth={2.2} class={`glow-icon ${tone}`} />
      {children}
    </h2>
  );
}

const errText = (e: unknown) => (e instanceof ApiError && e.status === 0 ? "Backend offline" : (e as Error).message);

/* ------------------------------------------------------------------ data */

function usePageData() {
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

/* ------------------------------------------------------------------ page */

export function AccessManagement() {
  const d = usePageData();
  const toasts = useToasts();
  const [dialog, setDialog] = useState<
    | { kind: "add" }
    | { kind: "edit"; member: MemberDto }
    | { kind: "remove"; member: MemberDto }
    | { kind: "activity" }
    | { kind: "override" }
    | null
  >(null);
  const close = () => setDialog(null);

  return (
    <>
      <FamilyCard members={d.members} error={d.error} onAdd={() => setDialog({ kind: "add" })}
        onEdit={(m) => setDialog({ kind: "edit", member: m })}
        onRemove={(m) => setDialog({ kind: "remove", member: m })}
        onRetry={async (m) => {
          try {
            const r = await api.retryEnrollment(m.id);
            toasts.push(r.enrollment.enrolled ? "ok" : "warn", r.enrollment.enrolled ? `${m.name} is now enrolled.` : `${m.name} is still not enrolled: ${r.enrollment.reason}`);
          } catch (e) {
            toasts.push("bad", `Enrollment failed for ${m.name}: ${(e as Error).message}`, 9000);
          }
          d.loadMembers().catch(() => {});
        }} />
      <ActivityCard decisions={d.decisions} error={d.error} onViewAll={() => setDialog({ kind: "activity" })} />
      <SettingsCard settings={d.settings} status={d.status} error={d.error}
        onChange={async (changes) => {
          try {
            d.setSettings(await api.updateAccessSettings(changes));
          } catch (e) {
            toasts.push("bad", `Setting not changed: ${(e as Error).message}`, 8000);
          }
        }}
        onOverride={() => setDialog({ kind: "override" })} />
      <StatsCard stats={d.stats} range={d.range} onRange={d.setRange} error={d.error} />

      {dialog?.kind === "add" && <MemberDialog member={null} onClose={close} onSaved={(r) => { toasts.push(r.tone, r.text, 9000); d.loadMembers(); }} />}
      {dialog?.kind === "edit" && <MemberDialog member={dialog.member} onClose={close} onSaved={(r) => { toasts.push(r.tone, r.text, 9000); d.loadMembers(); }} />}
      {dialog?.kind === "remove" && (
        <ConfirmDialog
          title={`Remove ${dialog.member.name}?`}
          danger
          confirmLabel="Remove Registration"
          body={<>This deletes {dialog.member.name}'s registration, photo and face data. They will no longer be recognized at the door. Past access records are kept.</>}
          onClose={close}
          onConfirm={async () => {
            await api.deleteMember(dialog.member.id);
            toasts.push("ok", `${dialog.member.name} was removed.`);
            await d.loadMembers();
          }}
        />
      )}
      {dialog?.kind === "activity" && <ActivityDialog settings={d.settings} onClose={close} onChanged={() => { d.loadDecisions(); d.loadStats(); }} />}
      {dialog?.kind === "override" && <OverrideDialog seconds={d.settings?.auto_relock_enabled ? d.settings.relock_seconds : null} onClose={close}
        onDone={(msg) => toasts.push("warn", msg, 8000)} />}
      <AdminTokenDialog />
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}

/* ------------------------------------------------------------------ family members */

function FamilyCard({ members, error, onAdd, onEdit, onRemove, onRetry }: {
  members: MemberDto[] | null;
  error: string | null;
  onAdd: () => void;
  onEdit: (m: MemberDto) => void;
  onRemove: (m: MemberDto) => void;
  onRetry: (m: MemberDto) => Promise<void>;
}) {
  return (
    <Card label="Family members" class="family-card flex min-h-0 flex-col px-16 pt-14 pb-14" delay={60}>
      <div class="flex items-center justify-between">
        <CardTitle icon="users">Family Members</CardTitle>
        <button type="button" class="neon-button am-add inline-flex h-28 cursor-pointer items-center gap-6 rounded-8 px-12 text-12 font-medium" onClick={onAdd}>
          <Icon name="plus" size="0.875rem" strokeWidth={2.6} /> Add Member
        </button>
      </div>
      {/* No registered members to show (offline, loading, or none yet): four labelled placeholders. */}
      {members === null || members.length === 0 ? (
        <>
          <div class="am-members am-members-4 mt-14 flex-none" role="list" aria-label="Preview placeholders, not registered members">
            {[1, 2, 3, 4].map((n) => <PreviewMemberCard key={n} n={n} onAdd={onAdd} />)}
          </div>
          <p class="am-note m-0 mt-auto flex items-center gap-6 text-11" role="status">
            <Icon name="circleAlert" size="0.85rem" class="shrink-0" />
            {members === null
              ? error
                ? `${error}: registered members can't be loaded. These are preview placeholders only.`
                : "Loading registered members…"
              : "No family members registered yet. These are preview placeholders: click Add Member to register a real person."}
          </p>
        </>
      ) : (
        <>
          <div class="am-members mt-14 flex-none" role="list">
            {members.map((m, i) => <MemberCard key={m.id} member={m} index={i} onEdit={onEdit} onRemove={onRemove} onRetry={onRetry} />)}
          </div>
          {error && (
            <p class="am-note m-0 mt-auto flex items-center gap-6 text-11" role="status">
              <Icon name="circleAlert" size="0.85rem" class="shrink-0" /> {error}: showing the last loaded members; changes can't be saved right now.
            </p>
          )}
        </>
      )}
    </Card>
  );
}

/** Illustrated placeholder card. Not a member: no id, no menu, never sent to the backend. */
function PreviewMemberCard({ n, onAdd }: { n: number; onAdd: () => void }) {
  return (
    <div role="listitem" class="am-member am-member-preview rise-in relative flex flex-col items-center justify-center rounded-10 px-6 pt-10 pb-10"
      style={{ "--d": `${120 + n * 50}ms` }} data-preview="true">
      <div class="am-avatar-ring relative grid h-72 w-72 shrink-0 place-items-center rounded-full">
        <MemberAvatar seed={n - 1} class="h-66 w-66 rounded-full" />
        <span class="am-preview-tag absolute -bottom-4 left-1/2 -translate-x-1/2 rounded-full px-6 text-[0.5rem] leading-[0.875rem] font-semibold tracking-[0.06em] uppercase">Preview</span>
      </div>
      <div class="mt-9 w-full shrink-0 truncate text-center text-12 leading-[1.25] font-semibold" title={`Family Member ${n} (preview, not registered)`}>Family Member {n}</div>
      <button type="button" class="am-badge am-badge-preview mt-8 inline-flex h-22 shrink-0 cursor-pointer items-center gap-5 rounded-full px-10 text-11 font-medium whitespace-nowrap"
        title="Placeholder only, not a registered member. Click to register a real family member." onClick={onAdd}>
        <Icon name="circleAlert" size="0.8rem" strokeWidth={2.4} /> Not Registered
      </button>
    </div>
  );
}

function MemberPhoto({ member, class: cls }: { member: MemberDto; class: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [member.photo_updated_at]);
  if (member.has_photo && !failed)
    return <img src={api.memberPhotoUrl(member.id, member.photo_updated_at)} alt={`Photo of ${member.name}`} class={`${cls} object-cover`} onError={() => setFailed(true)} />;
  return <MemberAvatar seed={member.id} class={cls} />;
}

function MemberCard({ member, index, onEdit, onRemove, onRetry }: {
  member: MemberDto;
  index: number;
  onEdit: (m: MemberDto) => void;
  onRemove: (m: MemberDto) => void;
  onRetry: (m: MemberDto) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, closeMenu);
  const badge = enrollBadge(member);
  const canRetry = member.has_photo && !member.enrolled;
  const item = "flex w-full cursor-pointer items-center gap-8 rounded-6 border-0 bg-transparent px-8 py-6 text-left text-12 hover:bg-[rgba(70,140,255,0.15)]";
  return (
    <div role="listitem" class="am-member rise-in relative flex flex-col items-center justify-center rounded-10 px-8 pt-10 pb-10" style={{ "--d": `${120 + index * 50}ms` }} data-member-id={member.id}>
      <div class="absolute top-6 right-4" ref={ref}>
        <button type="button" class="am-icon-btn grid h-22 w-22 cursor-pointer place-items-center rounded-6" aria-label={`Actions for ${member.name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name="ellipsisVertical" size="1rem" strokeWidth={2.6} />
        </button>
        {open && (
          <div role="menu" class="menu pop absolute top-24 right-0 z-30 w-180 rounded-10 p-6">
            <button type="button" role="menuitem" class={item} onClick={() => { setOpen(false); onEdit(member); }}>
              <Icon name="pencil" size="0.875rem" /> Edit details
            </button>
            <button type="button" role="menuitem" class={item} onClick={() => { setOpen(false); onEdit(member); }}>
              <Icon name="image" size="0.875rem" /> {member.has_photo ? "Update photo" : "Add photo"}
            </button>
            {canRetry && (
              <button type="button" role="menuitem" class={item} disabled={retrying}
                onClick={async () => { setOpen(false); setRetrying(true); await onRetry(member); setRetrying(false); }}>
                <Icon name="refreshCw" size="0.875rem" /> Retry enrollment
              </button>
            )}
            <button type="button" role="menuitem" class={`${item} text-bad`} onClick={() => { setOpen(false); onRemove(member); }}>
              <Icon name="trash" size="0.875rem" /> Remove registration
            </button>
          </div>
        )}
      </div>
      <div class="am-avatar-ring grid h-72 w-72 shrink-0 place-items-center rounded-full">
        <MemberPhoto member={member} class="h-66 w-66 rounded-full" />
      </div>
      <div class="mt-9 w-full shrink-0 truncate px-4 text-center text-13 leading-[1.25] font-semibold" title={`${member.name} · ${member.relation}`}>{member.name}</div>
      <span class={`am-badge am-badge-${badge.tone} mt-8 inline-flex h-22 shrink-0 items-center gap-5 rounded-full px-10 text-11 font-medium whitespace-nowrap`} title={badge.title}>
        <Icon name={badge.tone === "ok" ? "circleCheck" : "circleAlert"} size="0.8rem" strokeWidth={2.4} />
        {retrying ? "Enrolling…" : badge.label}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ recent access activity */

function ActivityDot({ a }: { a: AccessActivity }) {
  return (
    <span class="am-dot relative z-10 mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ "--c": TONE_COLOR[a.tone] }} aria-hidden="true">
      {a.tone === "alert" && <Icon name="triangleAlert" size="0.45rem" strokeWidth={3.5} class="text-[#2a0008]" />}
    </span>
  );
}

function ActivityCard({ decisions, error, onViewAll }: { decisions: AccessDecisionRow[] | null; error: string | null; onViewAll: () => void }) {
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

function ActivityDialog({ settings, onClose, onChanged }: { settings: AccessSettingsDto | null; onClose: () => void; onChanged: () => void }) {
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

function SettingsCard({ settings, status, error, onChange, onOverride }: {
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

function OverrideDialog({ seconds, onClose, onDone }: { seconds: number | null; onClose: () => void; onDone: (msg: string) => void }) {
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

function StatsCard({ stats, range, onRange, error }: { stats: AccessStatsDto | null; range: StatsRange; onRange: (r: StatsRange) => void; error: string | null }) {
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
