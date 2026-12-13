/**
 * Access & schedule for one member (Page 3): active / inactive, allowed days and hours, and this member's access
 * history. Everything is saved through PATCH /api/members/{id}; AccessEngine enforces it (deactivated -> DENY,
 * outside the schedule -> DENY). The browser only edits the values.
 */
import { useEffect, useState } from "preact/hooks";
import { api } from "../api/client";
import type { AccessDecisionRow, MemberDto, MemberSchedule } from "../api/types";
import { Modal } from "./ui";
import { errText } from "./shared";
import { formatClock, navigate } from "../lib/hooks";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Validation the backend also does (HH:MM, start != end, at least one day). Returns an error message or null. */
export function scheduleError(s: MemberSchedule | null): string | null {
  if (!s) return null;
  if (s.days && s.days.length === 0) return "Choose at least one day, or switch the schedule off.";
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  if ((s.start && !s.end) || (!s.start && s.end)) return "Set both a start and an end time.";
  if (s.start && !hhmm.test(s.start)) return "Start time must be HH:MM.";
  if (s.end && !hhmm.test(s.end)) return "End time must be HH:MM.";
  if (s.start && s.start === s.end) return "Start and end must differ.";
  return null;
}

export function describeSchedule(s: MemberSchedule | null | undefined): string {
  if (!s) return "Any day, any time";
  const days = !s.days || s.days.length === 7 ? "Every day" : s.days.map((d) => DAYS[d]).join(", ");
  const hours = s.start && s.end ? `${s.start}–${s.end}${s.end < s.start ? " (overnight)" : ""}` : "any time";
  return `${days}, ${hours}`;
}

export function MemberAccessDialog({ member, onClose, onSaved }: { member: MemberDto; onClose: () => void; onSaved: (text: string, tone: "ok" | "warn") => void }) {
  const [active, setActive] = useState(member.active);
  const [limited, setLimited] = useState(!!member.schedule);
  const [days, setDays] = useState<number[]>(member.schedule?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [start, setStart] = useState(member.schedule?.start ?? "07:00");
  const [end, setEnd] = useState(member.schedule?.end ?? "22:00");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<AccessDecisionRow[] | null>(null);
  const [histErr, setHistErr] = useState<string | null>(null);

  useEffect(() => {
    api.decisions({ limit: 20, memberId: member.id }).then(setHistory, (e) => setHistErr(errText(e)));
  }, [member.id]);

  const schedule: MemberSchedule | null = limited ? { days: [...days].sort(), start, end } : null;
  const invalid = scheduleError(schedule);

  const save = async () => {
    if (invalid) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateMember(member.id, { active, schedule });
      const parts = [active !== member.active ? (active ? "reactivated" : "deactivated") : "", `access ${describeSchedule(schedule)}`].filter(Boolean);
      onSaved(`${member.name}: ${parts.join(", ")}.`, active ? "ok" : "warn");
      onClose();
    } catch (e) {
      setError(errText(e));
      setBusy(false);
    }
  };

  return (
    <Modal title={`Access for ${member.name}`} icon="keyRound" onClose={onClose} busy={busy} wide>
      <div class="grid gap-14 text-12" data-testid="member-access">
        <label class="flex items-center justify-between gap-10 rounded-10 p-10 am-photo-panel">
          <span>
            <span class="block font-semibold">Active</span>
            <span class="text-11 text-(color:--text-muted)">{active ? "Recognised at the door within the schedule below." : "Deactivated: AccessEngine denies this member even when recognised."}</span>
          </span>
          <input type="checkbox" role="switch" aria-label="Member active" checked={active} onChange={(e) => setActive((e.target as HTMLInputElement).checked)} />
        </label>

        <div class="am-photo-panel grid gap-8 rounded-10 p-10">
          <label class="flex items-center gap-8 font-semibold">
            <input type="checkbox" aria-label="Limit to a schedule" checked={limited} onChange={(e) => setLimited((e.target as HTMLInputElement).checked)} />
            Limit access to a schedule
          </label>
          {limited ? (
            <>
              <div class="flex flex-wrap gap-6" role="group" aria-label="Allowed days">
                {DAYS.map((d, i) => (
                  <label key={d} class={`am-day cursor-pointer rounded-6 px-8 py-3 ${days.includes(i) ? "am-day-on" : ""}`}>
                    <input type="checkbox" class="sr-only" aria-label={d} checked={days.includes(i)}
                      onChange={(e) => setDays((x) => ((e.target as HTMLInputElement).checked ? [...x, i] : x.filter((y) => y !== i)))} />
                    {d}
                  </label>
                ))}
              </div>
              <div class="flex flex-wrap items-center gap-8">
                <label>From <input type="time" class="am-input ml-4 w-auto" aria-label="Start time" value={start} onInput={(e) => setStart((e.target as HTMLInputElement).value)} /></label>
                <label>to <input type="time" class="am-input ml-4 w-auto" aria-label="End time" value={end} onInput={(e) => setEnd((e.target as HTMLInputElement).value)} /></label>
                <span class="text-11 text-(color:--text-muted)">An end before the start is an overnight window.</span>
              </div>
            </>
          ) : (
            <div class="text-11 text-(color:--text-muted)">No schedule: any day, any time.</div>
          )}
          <div class="text-11" data-testid="schedule-summary">{invalid ? <span class="text-bad">{invalid}</span> : describeSchedule(schedule)}</div>
        </div>

        <div>
          <div class="mb-6 flex items-center justify-between">
            <span class="font-semibold">Access history</span>
            <button type="button" class="am-link cursor-pointer border-0 bg-transparent p-0 text-11 font-semibold" onClick={() => { onClose(); navigate("security-events", { member: String(member.id) }); }}>
              All in Security Events
            </button>
          </div>
          {!history ? (
            <div class="text-11 text-(color:--text-muted)">{histErr ? `History not available: ${histErr}` : "Loading…"}</div>
          ) : history.length === 0 ? (
            <div class="text-11 text-(color:--text-muted)" data-testid="member-history-empty">No access attempts recorded for {member.name} yet.</div>
          ) : (
            <ul class="m-0 grid max-h-160 list-none gap-4 overflow-y-auto p-0" data-testid="member-history">
              {history.map((h) => (
                <li key={h.id} class="flex items-center gap-8 text-11" data-decision-id={h.id}>
                  <span class={`am-outcome am-outcome-${h.outcome.toLowerCase()} rounded-4 px-5 font-bold`}>{h.outcome}</span>
                  <span class="tabular-nums text-(color:--text-muted)">{formatClock(new Date(h.created_at * 1000))}</span>
                  <span class="truncate" title={h.reason}>{h.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert">{error}</p>}
        <div class="flex justify-end gap-10">
          <button type="button" class="am-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" class="am-btn am-btn-primary" disabled={busy || !!invalid} onClick={save}>{busy ? "Saving…" : "Save access"}</button>
        </div>
      </div>
    </Modal>
  );
}

/** Pending HOLD requests; decisions are recorded by AccessEngine. */
export function PendingApprovalsDialog({ onClose, onChanged }: {
  onClose: () => void;
  onChanged: (text: string, tone: "ok" | "warn") => void;
}) {
  const [items, setItems] = useState<AccessDecisionRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const load = () => api.decisions({ limit: 50, pendingHolds: true }).then((x) => { setItems(x); setErr(null); }, (e) => setErr(errText(e)));
  const resolve = async (id: number, action: "approve" | "reject") => {
    setBusyId(id);
    setErr(null);
    try {
      const result = await api.resolveHold(id, action);
      setItems((current) => current?.filter((item) => item.id !== id) ?? null);
      onChanged(result.message, action === "approve" ? "ok" : "warn");
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusyId(null);
    }
  };
  useEffect(() => { load(); }, []);
  return (
    <Modal title="Pending approvals" icon="circlePause" onClose={onClose} busy={busyId !== null} wide>
      <div class="grid gap-8 text-12" data-testid="pending-approvals">
        <p class="m-0 text-11 text-(color:--text-muted)">Unknown visitors and faces AccessEngine could not decide on. Approve or deny a request here; only AccessEngine can apply the decision. Unanswered requests expire with the door locked.</p>
        {!items ? <div>{err ? `Not available: ${err}` : "Loading…"}</div>
          : items.length === 0 ? <div data-testid="pending-empty">No pending approvals.</div>
          : (
            <ul class="m-0 grid list-none gap-6 p-0">
              {items.map((h) => (
                <li key={h.id} class="am-photo-panel flex flex-wrap items-center gap-8 rounded-8 p-8" data-hold-id={h.id}>
                  <span class="min-w-0 flex-1">
                    <span class="block font-semibold">{h.member_name ? `Possibly ${h.member_name}` : h.guest_name ? `Possibly ${h.guest_name} (guest)` : "Unknown person"} · #{h.id}</span>
                    <span class="block truncate text-11 text-(color:--text-muted)" title={h.reason}>{formatClock(new Date(h.created_at * 1000))} · {h.reason}</span>
                  </span>
                  <span class="shrink-0 text-10 font-semibold" data-testid="pending-status">WAITING FOR ADMIN APPROVAL</span>
                  <div class="flex shrink-0 gap-6">
                    <button type="button" class="am-btn am-btn-primary" disabled={busyId !== null}
                      aria-label={`Approve request ${h.id}`} data-testid="pending-approve" onClick={() => void resolve(h.id, "approve")}>
                      {busyId === h.id ? "Processing…" : "APPROVE"}
                    </button>
                    <button type="button" class="am-btn am-btn-danger" disabled={busyId !== null}
                      aria-label={`Deny request ${h.id}`} data-testid="pending-deny" onClick={() => void resolve(h.id, "reject")}>
                      {busyId === h.id ? "Processing…" : "DENY"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        {err && items && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert">{err}</p>}
      </div>
    </Modal>
  );
}
