/**
 * Guests (Access Management): visitor requests waiting for approval, and registered guests.
 *
 * Approving creates the guest with the permission set here (one-time or recurring, start and end, days and hours).
 * Every later entry is decided by AccessEngine against that permission: a recognised face (an uncertain or unregistered
 * face waits for the homeowner's approval instead). Deactivate, revoke and expiry take effect at once. Nothing here unlocks the
 * door except "let them in now", which asks AccessEngine to record a MANUAL ALLOW (Manual Override must be on).
 */
import { useEffect, useState } from "preact/hooks";
import { api } from "../api/client";
import type { GuestDto, GuestPermissionInput, MemberSchedule, VisitorRequestDto } from "../api/types";
import { Modal } from "../access/ui";
import { errText } from "../access/shared";
import { describeSchedule, scheduleError } from "../access/MemberAccessDialog";
import { formatClock } from "../lib/hooks";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_S = 86400;

const toLocalInput = (t: number) => {
  const d = new Date(t * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => (v ? Math.floor(new Date(v).getTime() / 1000) : NaN);
const fmtDate = (t: number | null) => (t ? new Date(t * 1000).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "–");

export const PERMISSION_LABEL: Record<GuestDto["permission"], string> = {
  active: "Access valid", scheduled: "Not started yet", expired: "Expired", used: "One-time access used",
  revoked: "Revoked", deactivated: "Deactivated", outside_hours: "Valid (outside allowed hours now)",
};

export function GuestsDialog({ onClose, onChanged, initialTab = "requests" }: {
  onClose: () => void;
  onChanged: (text: string, tone: "ok" | "warn" | "bad") => void;
  initialTab?: "requests" | "guests";
}) {
  const [tab, setTab] = useState(initialTab);
  const [requests, setRequests] = useState<VisitorRequestDto[] | null>(null);
  const [guests, setGuests] = useState<GuestDto[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<{ kind: "approve"; req: VisitorRequestDto } | { kind: "guest"; id: number } | null>(null);
  const load = async () => {
    try {
      const [r, g] = await Promise.all([api.visitorRequests("pending"), api.guests()]);
      setRequests(r);
      setGuests(g);
      setErr(null);
    } catch (e) {
      setErr(errText(e));
    }
  };
  useEffect(() => {
    load();
    const t = window.setInterval(load, 4000); // new requests arrive while the dialog is open
    return () => window.clearInterval(t);
  }, []);

  return (
    <Modal title="Guests" icon="users" onClose={onClose} wide>
      <div class="grid gap-10 text-12" data-testid="guests-dialog">
        <div class="an-seg flex w-max rounded-8 p-2" role="tablist">
          {(["requests", "guests"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} data-testid={`guests-tab-${t}`}
              class={`an-seg-btn h-24 cursor-pointer rounded-6 px-12 text-11 font-semibold ${tab === t ? "an-seg-on" : ""}`} onClick={() => { setTab(t); setOpen(null); }}>
              {t === "requests" ? `Visitor requests${requests?.length ? ` (${requests.length})` : ""}` : `Registered guests${guests ? ` (${guests.length})` : ""}`}
            </button>
          ))}
        </div>
        {err && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert">{err}</p>}

        {tab === "requests" && !open && (
          !requests ? <div>Loading…</div> : requests.length === 0 ? (
            <div class="text-(color:--text-muted)" data-testid="requests-empty">No visitor is waiting for approval. Visitors check in on the Live Monitoring screen;
              you are notified when one has verified their phone.</div>
          ) : (
            <ul class="m-0 grid list-none gap-6 p-0" data-testid="requests-list">
              {requests.map((r) => (
                <li key={r.id} class="am-photo-panel flex flex-wrap items-center gap-8 rounded-8 p-8" data-request-id={r.id}>
                  <span class="min-w-0 flex-1">
                    <span class="block font-semibold">{r.name} · {r.phone_masked}</span>
                    <span class="block text-11 text-(color:--text-muted)">
                      {r.purpose ? `${r.purpose} · ` : ""}phone verified {r.verified_at ? formatClock(new Date(r.verified_at * 1000)) : ""} · request #{r.id}
                    </span>
                  </span>
                  <RejectButton req={r} onDone={(t) => { onChanged(t, "ok"); load(); }} onError={(t) => onChanged(t, "bad")} />
                  <button type="button" class="am-btn am-btn-sm am-btn-primary" onClick={() => setOpen({ kind: "approve", req: r })} data-testid="request-approve">Approve…</button>
                </li>
              ))}
            </ul>
          )
        )}
        {open?.kind === "approve" && (
          <ApproveForm req={open.req} onCancel={() => setOpen(null)} onDone={(t, tone) => { onChanged(t, tone); setOpen(null); load(); }} />
        )}

        {tab === "guests" && !open && (
          !guests ? <div>Loading…</div> : guests.length === 0 ? (
            <div class="text-(color:--text-muted)" data-testid="guests-empty">No registered guests yet.</div>
          ) : (
            <ul class="m-0 grid max-h-360 list-none gap-6 overflow-y-auto p-0" data-testid="guests-list">
              {guests.map((g) => (
                <li key={g.id} class="am-photo-panel flex flex-wrap items-center gap-8 rounded-8 p-8" data-guest-id={g.id}>
                  <span class="min-w-0 flex-1">
                    <span class="block font-semibold">{g.name} <span class="font-normal text-(color:--text-muted)">· {g.phone_masked}</span></span>
                    <span class="block truncate text-11 text-(color:--text-muted)" title={g.describe}>{g.describe}</span>
                  </span>
                  <span class={`am-outcome rounded-4 px-6 text-10 font-bold ${g.permission === "active" || g.permission === "outside_hours" ? "am-outcome-allow" : g.permission === "scheduled" ? "am-outcome-hold" : "am-outcome-deny"}`}
                    data-testid="guest-permission">{PERMISSION_LABEL[g.permission]}</span>
                  <span class="text-10 text-(color:--text-muted)" data-testid="guest-face">{g.face_registered ? `Face registered (${g.face_count})` : g.face_consent === "declined" ? "No face (declined)" : "No face data"}</span>
                  <button type="button" class="am-btn am-btn-sm" onClick={() => setOpen({ kind: "guest", id: g.id })} data-testid="guest-manage">Manage…</button>
                </li>
              ))}
            </ul>
          )
        )}
        {open?.kind === "guest" && <GuestDetail id={open.id} onBack={() => { setOpen(null); load(); }} onChanged={onChanged} />}
      </div>
    </Modal>
  );
}

function RejectButton({ req, onDone, onError }: { req: VisitorRequestDto; onDone: (t: string) => void; onError: (t: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" class="am-btn am-btn-sm" disabled={busy} data-testid="request-reject" onClick={async () => {
      setBusy(true);
      try {
        await api.rejectVisitor(req.id);
        onDone(`${req.name}'s visit was rejected. The door stays locked.`);
      } catch (e) {
        onError(errText(e));
      }
      setBusy(false);
    }}>Reject</button>
  );
}

/** Permission fields shared by approval and editing. */
function PermissionEditor({ value, onChange }: { value: GuestPermissionInput; onChange: (v: GuestPermissionInput) => void }) {
  const s = value.schedule;
  const set = (p: Partial<GuestPermissionInput>) => onChange({ ...value, ...p });
  const setSched = (p: Partial<MemberSchedule> | null) => set({ schedule: p === null ? null : { days: s?.days ?? [0, 1, 2, 3, 4, 5, 6], start: s?.start, end: s?.end, ...p } as MemberSchedule });
  return (
    <div class="grid gap-8" data-testid="permission-editor">
      <div class="flex flex-wrap gap-12" role="radiogroup" aria-label="Access type">
        {(["once", "recurring"] as const).map((m) => (
          <label key={m} class="flex items-center gap-6">
            <input type="radio" name="access_mode" checked={value.access_mode === m} onChange={() => set({ access_mode: m, valid_until: value.valid_until ?? value.valid_from + (m === "once" ? DAY_S : 30 * DAY_S) })} />
            {m === "once" ? "One-time access (one entry)" : "Recurring access"}
          </label>
        ))}
      </div>
      <div class="grid grid-cols-2 gap-10">
        <div><label class="am-label" for="p-from">Valid from</label>
          <input id="p-from" type="datetime-local" class="am-input" value={toLocalInput(value.valid_from)} onInput={(e) => set({ valid_from: fromLocalInput((e.target as HTMLInputElement).value) })} /></div>
        <div><label class="am-label" for="p-until">Valid until</label>
          <input id="p-until" type="datetime-local" class="am-input" disabled={value.valid_until === null} value={value.valid_until === null ? "" : toLocalInput(value.valid_until)}
            onInput={(e) => set({ valid_until: fromLocalInput((e.target as HTMLInputElement).value) })} />
          {value.access_mode === "recurring" && (
            <label class="mt-4 flex items-center gap-6 text-11"><input type="checkbox" checked={value.valid_until === null}
              onChange={(e) => set({ valid_until: (e.target as HTMLInputElement).checked ? null : value.valid_from + 30 * DAY_S })} /> No end date</label>
          )}
        </div>
      </div>
      <label class="flex items-center gap-8 font-semibold">
        <input type="checkbox" aria-label="Limit to days and hours" checked={!!s} onChange={(e) => setSched((e.target as HTMLInputElement).checked ? { start: "09:00", end: "18:00" } : null)} />
        Limit to days and hours
      </label>
      {s && (
        <>
          <div class="flex flex-wrap gap-6" role="group" aria-label="Allowed days">
            {DAYS.map((d, i) => (
              <label key={d} class={`am-day cursor-pointer rounded-6 px-8 py-3 ${(s.days ?? []).includes(i) ? "am-day-on" : ""}`}>
                <input type="checkbox" class="sr-only" aria-label={d} checked={(s.days ?? []).includes(i)}
                  onChange={(e) => setSched({ days: (e.target as HTMLInputElement).checked ? [...(s.days ?? []), i].sort() : (s.days ?? []).filter((y) => y !== i) })} />
                {d}
              </label>
            ))}
          </div>
          <div class="flex flex-wrap items-center gap-8">
            <label>From <input type="time" class="am-input ml-4 w-auto" aria-label="Guest start time" value={s.start ?? ""} onInput={(e) => setSched({ start: (e.target as HTMLInputElement).value })} /></label>
            <label>to <input type="time" class="am-input ml-4 w-auto" aria-label="Guest end time" value={s.end ?? ""} onInput={(e) => setSched({ end: (e.target as HTMLInputElement).value })} /></label>
          </div>
        </>
      )}
    </div>
  );
}

function permissionError(p: GuestPermissionInput): string | null {
  if (!Number.isFinite(p.valid_from)) return "Choose when the permission starts.";
  if (p.valid_until !== null && !Number.isFinite(p.valid_until)) return "Choose when the permission ends.";
  if (p.access_mode === "once" && p.valid_until === null) return "One-time access needs an end date.";
  if (p.valid_until !== null && p.valid_until <= p.valid_from) return "The end must be after the start.";
  return scheduleError(p.schedule);
}

function summary(p: GuestPermissionInput): string {
  return `${p.access_mode === "once" ? "One entry" : "Recurring"} from ${fmtDate(p.valid_from)}${p.valid_until ? ` until ${fmtDate(p.valid_until)}` : ", no end date"} · ${describeSchedule(p.schedule)}`;
}

function ApproveForm({ req, onCancel, onDone }: { req: VisitorRequestDto; onCancel: () => void; onDone: (t: string, tone: "ok" | "warn" | "bad") => void }) {
  const now = Math.floor(Date.now() / 1000);
  const [perm, setPerm] = useState<GuestPermissionInput>({ access_mode: "recurring", valid_from: now, valid_until: now + 30 * DAY_S, schedule: null });
  const [admit, setAdmit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const invalid = permissionError(perm);
  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.approveVisitor(req.id, { ...perm, admit_now: admit });
      const entry = r.entry ? " AccessEngine recorded the entry and unlocked the virtual door." : r.entry_error ? ` Not let in now: ${r.entry_error}.` : "";
      onDone(`${req.name} is now a guest (${r.guest.describe}).${entry}`, r.entry_error ? "warn" : "ok");
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  };
  return (
    <div class="grid gap-10" data-testid="approve-form">
      <p class="m-0"><b>{req.name}</b> ({req.phone_masked}){req.purpose ? `, ${req.purpose}` : ""}: waiting at the door for your approval.</p>
      <PermissionEditor value={perm} onChange={setPerm} />
      <label class="flex items-center gap-8"><input type="checkbox" checked={admit} onChange={(e) => setAdmit((e.target as HTMLInputElement).checked)} data-testid="approve-admit" />
        Let them in now (AccessEngine records it as a manual ALLOW)</label>
      <div class="text-11" data-testid="approve-summary">{invalid ? <span class="text-bad">{invalid}</span> : summary(perm)}</div>
      <p class="m-0 text-11 text-(color:--text-muted)">After approval the visitor is asked, on the door screen, whether they agree to register their face. With it, later visits open the door
        automatically while this permission is valid. Without it, you approve each visit.</p>
      {err && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert">{err}</p>}
      <div class="flex justify-end gap-10">
        <button type="button" class="am-btn" disabled={busy} onClick={onCancel}>Back</button>
        <button type="button" class="am-btn am-btn-primary" disabled={busy || !!invalid} onClick={save} data-testid="approve-save">{busy ? "Saving…" : "Approve guest"}</button>
      </div>
    </div>
  );
}

function GuestDetail({ id, onBack, onChanged }: { id: number; onBack: () => void; onChanged: (t: string, tone: "ok" | "warn" | "bad") => void }) {
  const [g, setG] = useState<GuestDto | null>(null);
  const [perm, setPerm] = useState<GuestPermissionInput | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    try {
      const x = await api.guest(id);
      setG(x);
      setPerm({ access_mode: x.access_mode, valid_from: x.valid_from, valid_until: x.valid_until, schedule: x.schedule });
    } catch (e) {
      setErr(errText(e));
    }
  };
  useEffect(() => { load(); }, [id]);
  const act = async (fn: () => Promise<GuestDto>, text: string, tone: "ok" | "warn" = "ok") => {
    setBusy(true);
    setErr(null);
    try {
      const x = await fn();
      setG(x);
      setPerm({ access_mode: x.access_mode, valid_from: x.valid_from, valid_until: x.valid_until, schedule: x.schedule });
      onChanged(text, tone);
      load();
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(false);
  };
  // destructive actions ask once more, inside this dialog
  const [confirm, setConfirm] = useState<{ text: string; label: string; run: () => void } | null>(null);
  const ask = (text: string, label: string, run: () => void) => setConfirm({ text, label, run });
  if (!g || !perm) return <div>{err ?? "Loading…"}</div>;
  const invalid = permissionError(perm);
  return (
    <div class="grid gap-10" data-testid="guest-detail" data-guest-id={g.id}>
      <div class="flex flex-wrap items-center gap-8">
        <span class="text-14 font-semibold">{g.name}</span>
        <span class="text-(color:--text-muted)">{g.phone_masked}{g.purpose ? ` · ${g.purpose}` : ""}</span>
        <span class={`am-outcome rounded-4 px-6 text-10 font-bold ${g.permission === "active" || g.permission === "outside_hours" ? "am-outcome-allow" : "am-outcome-deny"}`}
          data-testid="guest-detail-permission">{PERMISSION_LABEL[g.permission]}</span>
      </div>
      <div class="text-11 text-(color:--text-muted)">
        Approved {fmtDate(g.approved_at)} · {g.uses} {g.uses === 1 ? "entry" : "entries"} · last visit {fmtDate(g.last_visit_at)} ·{" "}
        <span data-testid="guest-detail-face">{g.face_registered ? `face registered ${fmtDate(g.face_registered_at)} (${g.face_count} angles)` : g.face_consent === "declined" ? "declined face registration (enters with a code)" : "no face data"}</span>
        {g.revoked_at ? ` · revoked ${fmtDate(g.revoked_at)}${g.revoke_reason ? `: ${g.revoke_reason}` : ""}` : ""}
      </div>
      <PermissionEditor value={perm} onChange={setPerm} />
      <div class="text-11">{invalid ? <span class="text-bad">{invalid}</span> : summary(perm)}</div>
      <div class="flex flex-wrap gap-8">
        <button type="button" class="am-btn am-btn-primary" disabled={busy || !!invalid} data-testid="guest-save"
          onClick={() => act(() => api.updateGuest(g.id, perm), `${g.name}: permission saved.`)}>Save permission</button>
        {g.status === "active" ? (
          <>
            <button type="button" class="am-btn" disabled={busy} data-testid="guest-deactivate" onClick={() => ask(`Deactivate ${g.name}? AccessEngine will deny them until you re-enable them.`, "Deactivate",
              () => act(() => api.guestAction(g.id, "deactivate"), `${g.name} deactivated: AccessEngine denies them.`, "warn"))}>Deactivate</button>
            <button type="button" class="am-btn" disabled={busy} data-testid="guest-revoke" onClick={() => ask(`Revoke ${g.name}'s access now? Their permission ends immediately.`, "Revoke access",
              () => act(() => api.guestAction(g.id, "revoke", "revoked by the homeowner"), `${g.name}'s access was revoked immediately.`, "warn"))}>Revoke access</button>
          </>
        ) : (
          <button type="button" class="am-btn" disabled={busy} data-testid="guest-reactivate" onClick={() => act(() => api.guestAction(g.id, "reactivate"), `${g.name} re-enabled (${g.describe}).`)}>Re-enable</button>
        )}
        {g.face_registered && (
          <button type="button" class="am-btn" disabled={busy} data-testid="guest-delete-face" onClick={() => ask(`Delete ${g.name}'s face data? They will no longer be recognised; each visit then needs your approval. Past records are kept.`,
              "Delete face data", () => act(() => api.deleteGuestFaces(g.id), `${g.name}'s face data was deleted.`, "warn"))}>Delete face data</button>
        )}
        <button type="button" class="am-btn ml-auto" disabled={busy} onClick={onBack}>Back</button>
      </div>
      {confirm && (
        <div class="am-error flex flex-wrap items-center gap-8 rounded-8 px-10 py-8 text-11" role="alertdialog" data-testid="guest-confirm">
          <span class="min-w-0 flex-1">{confirm.text}</span>
          <button type="button" class="am-btn am-btn-sm" onClick={() => setConfirm(null)}>Cancel</button>
          <button type="button" class="am-btn am-btn-sm am-btn-primary" data-testid="guest-confirm-yes"
            onClick={() => { const r = confirm.run; setConfirm(null); r(); }}>{confirm.label}</button>
        </div>
      )}
      {err && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert">{err}</p>}
      <div>
        <div class="mb-6 font-semibold">Visit history</div>
        {!g.visits?.length ? <div class="text-11 text-(color:--text-muted)" data-testid="guest-visits-empty">No visits recorded yet.</div> : (
          <ul class="m-0 grid max-h-140 list-none gap-4 overflow-y-auto p-0" data-testid="guest-visits">
            {g.visits.map((v) => (
              <li key={v.id} class="flex items-center gap-8 text-11" data-decision-id={v.id}>
                <span class={`am-outcome am-outcome-${v.outcome.toLowerCase()} rounded-4 px-5 font-bold`}>{v.outcome}</span>
                <span class="tabular-nums text-(color:--text-muted)">{formatClock(new Date(v.created_at * 1000))}</span>
                <span class="text-(color:--text-muted)">{v.evidence === "face" ? "face" : v.evidence === "otp" ? "code (old record)" : v.evidence === "homeowner" ? "homeowner" : v.kind.toLowerCase()}</span>
                <span class="truncate" title={v.reason}>{v.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
