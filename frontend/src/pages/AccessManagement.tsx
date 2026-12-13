/**
 * Page 3 - Access Management.
 *
 * Family members only: registration, default cartoon avatars, photo upload, webcam capture, face enrollment,
 * editing and removal. Everything is read from and written to the backend database. Access records, access
 * control settings and statistics live on Security Events, Settings and Analytics.
 */
import { AuthedImg } from "../components/AuthedImg";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../components/Icon";
import { Portal } from "../components/Portal";
import { MemberAvatar } from "../components/Avatar";
import { api, subscribeEvents } from "../api/client";
import { backendState } from "../lib/backend";
import type { MemberDto, SystemStatusDto } from "../api/types";
import { navigate, useDismiss } from "../lib/hooks";
import { enrollBadge } from "../access/logic";
import { MemberDialog } from "../access/MemberDialog";
import { ConfirmDialog, Toasts, useToasts } from "../access/ui";
import { MemberAccessDialog, PendingApprovalsDialog, describeSchedule } from "../access/MemberAccessDialog";
import { Card, CardTitle, useAccessData } from "../access/shared";
import { GuestsDialog } from "../guests/GuestsDialog";

/* ------------------------------------------------------------------ page */

export function AccessManagement() {
  const d = useAccessData();
  const toasts = useToasts();
  const [dialog, setDialog] = useState<{ kind: "add" } | { kind: "pending" } | { kind: "guests" } | { kind: "edit" | "access" | "remove"; member: MemberDto } | null>(null);
  const close = () => setDialog(null);
  // visitors who verified their phone and wait for the homeowner (the button shows the count)
  const [waiting, setWaiting] = useState<number | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    const load = () => api.visitorRequests("pending", ctl.signal).then((r) => setWaiting(r.length), () => setWaiting(null));
    load();
    // new visitor requests arrive as live events; the slow timer only covers a missed event. No requests while the
    // backend is known to be offline or the tab is hidden.
    const unsub = subscribeEvents((e) => { if (e.type === "visitor" || e.type === "guest") load(); }, (connected) => { if (connected) load(); });
    const t = window.setInterval(() => { if (!document.hidden && backendState() !== "offline") load(); }, 15000);
    return () => { ctl.abort(); window.clearInterval(t); unsub(); };
  }, []);
  useEffect(() => {
    if (dialog === null) api.visitorRequests("pending").then((r) => setWaiting(r.length), () => {}); // counts after a dialog closes
  }, [dialog]);

  return (
    <>
      <FamilyCard members={d.members} error={d.error} onAdd={() => setDialog({ kind: "add" })}
        onEdit={(m) => setDialog({ kind: "edit", member: m })}
        onAccess={(m) => setDialog({ kind: "access", member: m })}
        onPending={() => setDialog({ kind: "pending" })}
        onGuests={() => setDialog({ kind: "guests" })} waiting={waiting}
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
      <EnrollmentStatusCard members={d.members} status={d.status} error={d.error} />
      <GuidelinesCard />

      {dialog?.kind === "add" && <MemberDialog member={null} onClose={close} onSaved={(r) => { toasts.push(r.tone, r.text, 9000); d.loadMembers(); }} />}
      {dialog?.kind === "edit" && <MemberDialog member={dialog.member} onClose={close} onSaved={(r) => { toasts.push(r.tone, r.text, 9000); d.loadMembers(); }} />}
      {dialog?.kind === "access" && <MemberAccessDialog member={dialog.member} onClose={close} onSaved={(t, tone) => { toasts.push(tone, t, 9000); d.loadMembers(); }} />}
      {dialog?.kind === "pending" && <PendingApprovalsDialog onClose={close} onChanged={(text, tone) => toasts.push(tone, text, 9000)} />}
      {dialog?.kind === "guests" && <GuestsDialog onClose={close} initialTab={waiting ? "requests" : "guests"} onChanged={(t, tone) => toasts.push(tone, t, 9000)} />}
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
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}

/* ------------------------------------------------------------------ family members */

function FamilyCard({ members, error, onAdd, onEdit, onAccess, onPending, onGuests, waiting, onRemove, onRetry }: {
  onAccess: (m: MemberDto) => void;
  onPending: () => void;
  onGuests: () => void;
  waiting: number | null;
  members: MemberDto[] | null;
  error: string | null;
  onAdd: () => void;
  onEdit: (m: MemberDto) => void;
  onRemove: (m: MemberDto) => void;
  onRetry: (m: MemberDto) => Promise<void>;
}) {
  return (
    <Card label="Family members" class="family-card flex min-h-0 flex-col px-16 pt-14 pb-14" delay={60}>
      <div class="am-head flex items-center justify-between gap-8">
        <CardTitle icon="users">Family Members</CardTitle>
        <span class="flex flex-wrap gap-8">
          <button type="button" class={`am-btn am-btn-sm inline-flex items-center gap-6 ${waiting ? "visitor-chip-alert" : ""}`} onClick={onGuests} data-testid="am-guests"
            title="Visitor requests waiting for approval, and registered guests">
            <Icon name="userPlus" size="0.85rem" /> Guests{waiting ? ` · ${waiting} waiting` : ""}
          </button>
          <button type="button" class="am-btn am-btn-sm inline-flex items-center gap-6" onClick={onPending} data-testid="am-pending"
            title="Pending approvals: faces AccessEngine put on HOLD" aria-label="Pending approvals">
            <Icon name="circlePause" size="0.85rem" /> HOLDs
          </button>
          <button type="button" class="neon-button am-add inline-flex h-28 cursor-pointer items-center gap-6 rounded-8 px-12 text-12 font-medium" onClick={onAdd}>
            <Icon name="plus" size="0.875rem" strokeWidth={2.6} /> Add Member
          </button>
        </span>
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
            {members.map((m, i) => <MemberCard key={m.id} member={m} index={i} onEdit={onEdit} onAccess={onAccess} onRemove={onRemove} onRetry={onRetry} />)}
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
    return <AuthedImg src={api.memberPhotoUrl(member.id, member.photo_updated_at)} alt={`Photo of ${member.name}`} class={`${cls} object-cover`} onError={() => setFailed(true)} />;
  return <MemberAvatar seed={member.id} class={cls} />;
}

function MemberCard({ member, index, onEdit, onAccess, onRemove, onRetry }: {
  onAccess: (m: MemberDto) => void;
  member: MemberDto;
  index: number;
  onEdit: (m: MemberDto) => void;
  onRemove: (m: MemberDto) => void;
  onRetry: (m: MemberDto) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, closeMenu, menuRef);
  // The menu is rendered outside the card (Portal): the member row scrolls sideways and clipped it. It opens under
  // the button, right-aligned to it, and is kept inside the window. It follows the button when the page or the row
  // scrolls, and closes once the button itself is scrolled out of sight.
  useLayoutEffect(() => {
    if (!open) return setPos(null);
    const place = () => {
      const b = ref.current?.getBoundingClientRect();
      const m = menuRef.current;
      if (!b || !m) return;
      const row = ref.current!.closest(".am-members")?.getBoundingClientRect();
      const hidden = b.bottom < 0 || b.top > window.innerHeight || (row && (b.right < row.left || b.left > row.right));
      if (hidden) return closeMenu();
      const w = m.offsetWidth, h = m.offsetHeight, gap = 4, edge = 8;
      const left = Math.min(Math.max(edge, b.right - w), window.innerWidth - w - edge);
      const below = b.bottom + gap;
      const top = below + h > window.innerHeight - edge && b.top - gap - h >= edge ? b.top - gap - h : Math.min(below, window.innerHeight - h - edge);
      setPos({ top: Math.max(edge, top), left });
    };
    place();
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
    };
  }, [open, closeMenu]);
  const badge = enrollBadge(member);
  const canRetry = member.has_photo && !member.enrolled;
  const item = "flex w-full cursor-pointer items-start gap-8 rounded-6 border-0 bg-transparent px-8 py-6 text-left text-12 leading-snug whitespace-normal hover:bg-[rgba(70,140,255,0.15)] [&>svg]:mt-2 [&>svg]:shrink-0";
  return (
    <div role="listitem" class="am-member rise-in relative flex flex-col items-center justify-start rounded-10 px-8 pt-16 pb-10" style={{ "--d": `${120 + index * 50}ms` }} data-member-id={member.id}>
      <div class="absolute top-6 right-4" ref={ref}>
        <button type="button" class="am-icon-btn grid h-22 w-22 cursor-pointer place-items-center rounded-6" aria-label={`Actions for ${member.name}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name="ellipsisVertical" size="1rem" strokeWidth={2.6} />
        </button>
        {open && (
          <Portal>
          <div role="menu" ref={menuRef} aria-label={`Actions for ${member.name}`} data-testid="member-menu"
            class="am-member-menu menu pop fixed z-60 w-220 max-w-[calc(100vw-1rem)] rounded-10 p-6"
            style={pos ? { top: `${pos.top}px`, left: `${pos.left}px` } : { top: "0px", left: "0px", visibility: "hidden" }}>
            <button type="button" role="menuitem" class={item} onClick={() => { setOpen(false); onEdit(member); }}>
              <Icon name="pencil" size="0.875rem" /> {member.has_photo ? "Edit details, photo or face scan" : "Edit details / add photo"}
            </button>
            <button type="button" role="menuitem" class={item} onClick={() => { setOpen(false); onAccess(member); }}>
              <Icon name="keyRound" size="0.875rem" /> Access &amp; schedule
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
          </Portal>
        )}
      </div>
      <div class="am-avatar-ring grid h-72 w-72 shrink-0 place-items-center rounded-full">
        <MemberPhoto member={member} class="h-66 w-66 rounded-full" />
      </div>
      <div class="mt-9 mb-8 line-clamp-3 w-full shrink-0 px-4 text-center text-13 leading-[1.25] font-semibold [overflow-wrap:anywhere]" title={`${member.name} · ${member.relation}`}>{member.name}</div>
      <span class={`am-badge am-badge-${badge.tone} mt-auto inline-flex h-22 shrink-0 items-center gap-5 rounded-full px-10 text-11 font-medium whitespace-nowrap`} title={badge.title}>
        <Icon name={badge.tone === "ok" ? "circleCheck" : "circleAlert"} size="0.8rem" strokeWidth={2.4} />
        {retrying ? "Enrolling…" : badge.label}
      </span>
      {(!member.active || member.schedule) && ( // shown only when access is limited (the default needs no line)
        <span class={`mt-4 text-10 ${member.active ? "text-(color:--text-muted)" : "font-semibold text-bad"}`} data-testid="member-access-state" title={describeSchedule(member.schedule)}>
          {member.active ? "Scheduled access" : "Deactivated"}
        </span>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ enrollment status */

/** The backend's reason plus what to do about it. */
function visionFix(reason: string | null): string | null {
  if (!reason) return null;
  if (/model file|models could not be loaded/i.test(reason)) return `${reason}. Fix: run start-windows.bat (it downloads the models), or backend\.venv\Scripts\python.exe scripts\download_models.py, then restart.`;
  if (/dependency/i.test(reason)) return `${reason}. Fix: run start-windows.bat (it installs the packages), then restart.`;
  return reason;
}

function EnrollmentStatusCard({ members, status, error }: { members: MemberDto[] | null; status: SystemStatusDto | null; error: string | null }) {
  const known = members !== null && !error;
  const count = (f: (m: MemberDto) => boolean) => (known ? String(members!.filter(f).length) : "–");
  const rows = [
    { label: "Registered members", value: known ? String(members!.length) : "–", color: "#4aa8ff", testid: "enr-registered" },
    { label: "Enrolled (face data stored)", value: count((m) => m.enrolled), color: "#1fd68c", testid: "enr-enrolled" },
    { label: "Photo saved, not enrolled", value: count((m) => m.has_photo && !m.enrolled), color: "#ffb020", testid: "enr-pending" },
    { label: "No photo yet", value: count((m) => !m.has_photo), color: "#8ea4d2", testid: "enr-nophoto" },
  ];
  const engine: { ok: boolean; text: string; reason: string | null } =
    error || !status
      ? { ok: false, text: error ? "Unknown: backend unavailable" : "Checking…", reason: null }
      : status.vision.ready
        ? { ok: true, text: "Running: photos are enrolled when they are saved", reason: null }
        : { ok: false, text: "Not running. Photos are kept and enrolled automatically once it runs.", reason: visionFix(status.vision.reason) };
  return (
    <Card label="Enrollment status" class="am-enroll-card flex min-h-0 flex-col px-16 pt-14 pb-12" delay={100}>
      <CardTitle icon="scanFace">Enrollment Status</CardTitle>
      <div class={`am-engine mt-10 rounded-8 px-10 py-6 ${engine.ok ? "am-engine-ok" : "am-engine-warn"}`} data-testid="enr-engine">
        <div class="flex items-center gap-7 text-12 font-semibold">
          <span class="am-engine-dot h-8 w-8 shrink-0 rounded-full" aria-hidden="true" />
          Face recognition
        </div>
        <div class="mt-3 text-11 leading-snug">{engine.text}</div>
        {engine.reason && <div class="mt-2 text-10 leading-snug text-(color:--text-muted) [overflow-wrap:anywhere]">{engine.reason}</div>}
      </div>
      <ul class="m-0 mt-6 flex list-none flex-col gap-4 p-0 text-12">
        {rows.map((r) => (
          <li key={r.label} class="flex items-center gap-8">
            <span class="h-8 w-8 shrink-0 rounded-full" style={{ background: r.color }} aria-hidden="true" />
            <span class="flex-1 text-(color:--text-muted)">{r.label}</span>
            <span class="font-semibold tabular-nums" data-testid={r.testid}>{r.value}</span>
          </li>
        ))}
      </ul>
      <button type="button" class="mt-auto flex cursor-pointer items-center gap-5 self-start border-0 bg-transparent p-0 pt-4 text-11 font-semibold text-[#4aa8ff] hover:text-cyan"
        onClick={() => navigate("security-events")}>
        Member access records: Security Events <Icon name="arrowRight" size="0.8rem" strokeWidth={2.4} />
      </button>
    </Card>
  );
}

/* ------------------------------------------------------------------ guidelines */

const PHOTO_RULES = [
  "One person only, face clearly visible and facing the camera.",
  "Even lighting on the face. Avoid strong light behind the person.",
  "No sunglasses, masks or heavy filters.",
  "JPEG, PNG or WebP. Resized to 1280 px, location data removed.",
];
const ENROLL_RULES = [
  "With face recognition running, only a clear single face is saved; otherwise the photo is kept and enrolled later.",
  "Photos and face data stay on this computer, served only via the API.",
  "Cartoon avatars are never used for face recognition.",
  "Unknown visitors are never auto-enrolled. Only an admin registers members.",
];

function GuidelinesCard() {
  return (
    <Card label="Enrollment guidelines" class="am-guide-card flex min-h-0 flex-col px-16 pt-14 pb-12" delay={160}>
      <CardTitle icon="shieldCheck" tone="text-ok">Enrollment Guidelines</CardTitle>
      <div class="am-guide mt-8 grid min-h-0 flex-1 gap-x-28 gap-y-8 overflow-y-auto">
        {([["camera", "Photo requirements", PHOTO_RULES], ["lock", "How enrollment works", ENROLL_RULES]] as const).map(([icon, title, rules]) => (
          <div key={title} class="min-w-0">
            <div class="flex items-center gap-7 text-13 font-semibold">
              <Icon name={icon} size="1rem" class="text-[#9fd0ff]" /> {title}
            </div>
            <ul class="m-0 mt-6 flex list-none flex-col gap-5 p-0">
              {rules.map((t) => (
                <li key={t} class="flex gap-7 text-11 leading-snug text-(color:--text-muted)">
                  <Icon name="circleCheck" size="0.8rem" strokeWidth={2.4} class="mt-1 shrink-0 text-ok" /> {t}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );
}
