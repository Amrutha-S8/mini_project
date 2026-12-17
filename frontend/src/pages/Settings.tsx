/**
 * Page 6 - Settings: six simple sections and one collapsed Advanced Settings area.
 *
 *   Access Control · Camera · Notifications (WhatsApp, SMS backup by TextBee) · Alert Preferences · Admin & Security · System
 *
 * Every control saves through the backend and shows the value the backend returned (nothing is assumed). Technical
 * values (thresholds, backup, WhatsApp link, TextBee connection, AI model, logs) are only inside Advanced Settings.
 * No control here decides access: AccessEngine alone decides ALLOW / DENY / HOLD, and only it unlocks the virtual door.
 * The TextBee API key and device id stay in backend/.env: the page can replace them but never reads them back. The WhatsApp login stays in backend/data.
 */
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { api, checkHealth, offlineHelp, saveFile, subscribeEvents, type HealthDto } from "../api/client";
import { getAdminToken, setAdminToken } from "../api/admin";
import type { AlertLevel, AlertPrefsDto, ChannelTestResult, DeliveryStatus, IntelStatusDto, NotifyConfigDto, NotifyHistoryItem, SettingsDto,
  SystemHealthDto, SystemLogsDto, SystemSettingKey, TextBeeCheckDto, WhatsAppDto, WhatsAppLinkState } from "../api/types";
import { Card, errText } from "../access/shared";
import { Modal, Toasts, Toggle, useToasts } from "../access/ui";
import { OverrideDialog } from "../access/sections";
import { AiSettingsDialog, ProfileDialog, publishProfile, useProfile } from "../settings/ProfileAndAi";
import { Field, fieldClass } from "../settings/Field";
import { fmtFull } from "../events/logic";
import { navigate, useClock, type Theme } from "../lib/hooks";
import { getCameraDevice, setCameraDevice } from "../live/cameraDevice";
import { ALERT_LEVEL_TEXT, choices, COOLDOWN_CHOICES, deliveryText, durationText, normalizePhone, phoneError, RELOCK_CHOICES,
  serviceText } from "../settings/logic";

const RELOAD_ON = new Set(["settings", "camera_connected", "camera_disconnected", "door_state", "system",
  "notification_sent", "notification_failed", "notification_not_configured"]);

function useSettingsData() {
  const [data, setData] = useState<SettingsDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const load = useCallback(
    () =>
      api.settings().then(
        (d) => {
          setData(d);
          setError(null);
          setLoadedAt(Date.now());
        },
        (e) => setError(errText(e)),
      ),
    [],
  );
  useEffect(() => {
    load();
    let timer = 0;
    const unsub = subscribeEvents(
      (e) => {
        if (!RELOAD_ON.has(e.type)) return;
        window.clearTimeout(timer);
        timer = window.setTimeout(load, 300);
      },
      (connected) => (connected ? load() : setError((x) => x ?? "Backend offline")),
    );
    const poll = window.setInterval(load, 5000); // camera frame counts and door countdown
    return () => {
      unsub();
      window.clearTimeout(timer);
      window.clearInterval(poll);
    };
  }, []);
  return { data: error ? null : data, error, loadedAt, load, setData };
}

/* ------------------------------------------------------------------ page */

interface Ctx {
  s: SettingsDto | null;
  error: string | null;
  busy: string | null;
  locked: boolean;
  /** this laptop's browser: changes need no token */
  local: boolean;
  toast?: (text: string) => void;
  reload?: () => void;
}

type Save = <T>(key: string, label: string, call: () => Promise<T>, apply: (r: T) => void) => Promise<boolean>;

export function Settings({ theme, onThemeChange }: { theme: Theme; onThemeChange: (t: Theme) => void }) {
  const d = useSettingsData();
  const toasts = useToasts();
  const [busy, setBusy] = useState<string | null>(null);
  const [advanced, setAdvanced] = useState(false);
  const [focusConnect, setFocusConnect] = useState(0);
  const [override, setOverride] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const s = d.data;
  const local = !!s && !s.admin.changes_need_token;
  const locked = !!s && !local && !s.admin.admin_token_set;

  /** Send a change; show the saved value only after the backend confirms it. One change at a time (no double submit). */
  const save: Save = async (key, label, call, apply) => {
    if (busy) return false;
    setBusy(key);
    try {
      apply(await call());
      toasts.push("ok", `Saved: ${label}`);
      return true;
    } catch (e) {
      toasts.push("bad", `Not saved: ${errText(e)}`, 9000);
      d.load();
      return false;
    } finally {
      setBusy(null);
    }
  };
  const saveAlerts = (key: string, label: string, changes: Partial<AlertPrefsDto>) =>
    save(key, label, () => api.updateAlertPrefs(changes), (r) => d.setData((x) => (x ? { ...x, alerts: r } : x)));
  const ctx: Ctx = { s, error: d.error, busy, locked, local, toast: (t) => toasts.push("ok", t, 8000), reload: () => d.load() };
  const openConnect = () => {
    setAdvanced(true);
    setFocusConnect((n) => n + 1);
  };

  const health = useHealth(!!d.error);
  const draftCtl = useDraft(s, toasts, d);

  return (
    <>
      <StatusBanner ctx={ctx} h={health} offlineText={d.error ? (d.error === "Backend offline" ? offlineHelp() : d.error) : null} />
      <FaceCard ctx={ctx} dc={draftCtl} />
      <CameraSettingsCard ctx={ctx} onOpen={() => setCameraOpen(true)} />
      <NotificationsCard ctx={ctx} dc={draftCtl} onConfigure={openConnect} />
      <AutoLockCard ctx={ctx} dc={draftCtl} />
      {cameraOpen && (
        <Modal title="Camera settings" icon="camera" onClose={() => setCameraOpen(false)}>
          <CameraBody ctx={ctx} onDevice={(label) => toasts.push("ok", `Saved in this browser: ${label}. Live Monitoring uses it the next time the camera starts.`)} />
        </Modal>
      )}
      {override && (
        <OverrideDialog seconds={s?.access.auto_relock_enabled ? s.access.relock_seconds : null} onClose={() => setOverride(false)}
          onDone={(msg) => { toasts.push("ok", msg, 9000); d.load(); }} />
      )}
      <Advanced ctx={ctx} open={advanced} onToggle={() => setAdvanced((x) => !x)} focusConnect={focusConnect} save={save} onSaveAlerts={saveAlerts}
        extra={<>
          <div class="grid min-w-0 content-start gap-12">
            <DoorCard ctx={ctx} onSave={(key, label, c) => save(key, label, () => api.updateAccessSettings(c), (r) => { d.setData((x) => (x ? { ...x, access: r } : x)); d.load(); })}
              onOverride={() => setOverride(true)}
              onLock={() => save("lock", "virtual door locked", () => api.lockDoor(), (door) => d.setData((x) => (x ? { ...x, door } : x)))} />
            <AlertsCard ctx={ctx} onSave={saveAlerts} />
            <AdminCard ctx={ctx} />
          </div>
          <div class="grid min-w-0 content-start gap-12">
            <NotifyCard ctx={ctx} save={save} onConnect={openConnect} onTested={(text, tone) => toasts.push(tone, text, 12000)} />
            <SystemCard ctx={ctx} h={health} theme={theme} onThemeChange={(t) => { onThemeChange(t); toasts.push("ok", `Saved in this browser: ${t === "dark" ? "Dark" : "Light"} theme`); }} />
          </div>
        </>}
        onSystem={(key, label, changes) => save(key, label, () => api.updateSystemSettings(changes), (r) => d.setData((x) => (x ? { ...x, system: r } : x)))}
        onBackup={async () => {
          try {
            const f = await api.backup();
            saveFile(f);
            toasts.push("ok", `Backup saved: ${f.filename}. Keep it somewhere safe: it contains face data.`, 9000);
          } catch (e) {
            toasts.push("bad", `Backup failed: ${errText(e)}`, 9000);
          }
        }}
        onRestore={async (file) => {
          try {
            if (file) {
              const r = await api.restore(file);
              toasts.push("warn", `Backup checked (${r.members} members, ${r.decisions} decisions). Restart the backend to restore it; the current database is kept in data/backups.`, 12000);
            } else {
              await api.cancelRestore();
              toasts.push("ok", "Staged restore cancelled.");
            }
          } catch (e) {
            toasts.push("bad", `Restore refused: ${errText(e)}`, 12000);
          }
          d.load();
        }} />
      <ActionsBar ctx={ctx} dc={draftCtl} />
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}

/* ------------------------------------------------------------------ main-page changes: staged, then Save Changes */

type DraftKey = "face_access_enabled" | "auto_relock_enabled" | "relock_seconds" | "alerts_enabled";
type Draft = Partial<Record<DraftKey, boolean | number>>;
/** The backend's defaults (access/settings.py, prefs.py) for the settings on the main page. */
const DEFAULTS: Record<DraftKey, boolean | number> = { face_access_enabled: true, auto_relock_enabled: true, relock_seconds: 5, alerts_enabled: true };
const DRAFT_TEXT: Record<DraftKey, (v: boolean | number) => string> = {
  face_access_enabled: (v) => `Face Recognition ${v ? "on" : "off"}`,
  auto_relock_enabled: (v) => `Automatic Relock ${v ? "on" : "off"}`,
  relock_seconds: (v) => `relock after ${relockText(v as number)}`,
  alerts_enabled: (v) => `Security Alerts ${v ? "on" : "off"}`,
};
const relockText = (n: number) => (n % 60 === 0 ? `${n / 60} min` : `${n} sec`);

interface DraftCtl {
  value: <K extends DraftKey>(k: K) => boolean | number | undefined;
  set: (k: DraftKey, v: boolean | number) => void;
  changed: DraftKey[];
  reset: () => void;
  commit: () => Promise<void>;
  busy: boolean;
}

/** Main-page switches are staged and sent together with Save Changes (each change is still a separate, logged backend
 *  change through the existing endpoints). The values shown are the backend's until then, plus the staged ones. */
function useDraft(s: SettingsDto | null, toasts: ReturnType<typeof useToasts>, d: ReturnType<typeof useSettingsData>): DraftCtl {
  const [draft, setDraft] = useState<Draft>({});
  const [busy, setBusy] = useState(false);
  const saved = (k: DraftKey): boolean | number | undefined => (!s ? undefined : k === "alerts_enabled" ? s.alerts.alerts_enabled : s.access[k]);
  const value = (k: DraftKey) => (k in draft ? draft[k] : saved(k));
  const set = (k: DraftKey, v: boolean | number) =>
    setDraft((x) => { const n = { ...x }; if (saved(k) === v) delete n[k]; else n[k] = v; return n; });
  const changed = (Object.keys(draft) as DraftKey[]).filter((k) => draft[k] !== saved(k));
  const reset = () => setDraft(() => {
    const n: Draft = {};
    for (const k of Object.keys(DEFAULTS) as DraftKey[]) if (saved(k) !== DEFAULTS[k]) n[k] = DEFAULTS[k];
    return n;
  });
  const commit = async () => {
    if (busy || !changed.length) return;
    setBusy(true);
    const access: Partial<Record<"face_access_enabled" | "auto_relock_enabled" | "relock_seconds", boolean | number>> = {};
    for (const k of changed) if (k !== "alerts_enabled") access[k] = draft[k]!;
    const done: string[] = [];
    try {
      if (Object.keys(access).length) {
        const r = await api.updateAccessSettings(access as Parameters<typeof api.updateAccessSettings>[0]);
        d.setData((x) => (x ? { ...x, access: r } : x));
        done.push(...Object.entries(access).map(([k, v]) => DRAFT_TEXT[k as DraftKey](v!)));
      }
      if (changed.includes("alerts_enabled")) {
        const r = await api.updateAlertPrefs({ alerts_enabled: draft.alerts_enabled as boolean });
        d.setData((x) => (x ? { ...x, alerts: r } : x));
        done.push(DRAFT_TEXT.alerts_enabled(draft.alerts_enabled!));
      }
      setDraft({});
      toasts.push("ok", `Saved: ${done.join(", ")}`);
    } catch (e) {
      toasts.push("bad", `Not saved${done.length ? ` (saved before the error: ${done.join(", ")})` : ""}: ${errText(e)}`, 9000);
    }
    d.load();
    setBusy(false);
  };
  return { value, set, changed, reset, commit, busy };
}

function useHealth(offline: boolean): HealthDto | null | undefined {
  const [h, setH] = useState<HealthDto | null | undefined>(undefined);
  useEffect(() => {
    // while the page already knows the backend is offline, the header's back-off does the checking
    if (offline) { setH(null); return; }
    const load = () => checkHealth(4000).then(setH);
    load();
    const t = window.setInterval(load, 10000);
    return () => window.clearInterval(t);
  }, [offline]);
  return h;
}

/* ------------------------------------------------------------------ A. System status */

function StatusBanner({ ctx, h, offlineText }: { ctx: Ctx; h: HealthDto | null | undefined; offlineText: string | null }) {
  const backend = offlineText ? false : h === undefined ? null : !!h;
  const database = h ? h.database !== false : null;
  const vision = ctx.s?.camera.vision;
  const recReady = !!h?.recognition?.ready && !!vision?.ready; // "Active" only when both models loaded and passed their self-test
  const camOn = !!ctx.s?.camera.status.active_sessions.length;
  const tone = backend === false || database === false ? "bad" : backend === null || !ctx.s ? "muted" : recReady && camOn ? "ok" : "warn";
  const title = backend === false ? "Backend offline" : backend === null || !ctx.s ? "Checking…" : database === false ? "Database unavailable"
    : !recReady ? "Face recognition is not running" : !camOn ? "Camera not connected" : "System Status";
  const sub = backend === false ? `Settings can't be loaded or changed. ${offlineText}`
    : backend === null || !ctx.s ? "Reading the backend status…"
    : database === false ? "The backend runs, but its database does not answer."
    : !recReady ? visionFix(vision?.reason ?? h?.recognition?.reason ?? null) ?? "The face models are not loaded."
    : !camOn ? "Recognition is ready. Open Live Monitoring to start the camera."
    : "All systems are running smoothly";
  const recText = !ctx.s ? "–" : recReady ? (vision?.test_double ? "Test double" : "Active") : "Not running";
  return (
    <Card label="System status" class={`st3-status st3-tone-${tone} flex items-center gap-14 px-18 py-12`} delay={40}>
      <span class="st3-status-icon grid h-46 w-46 shrink-0 place-items-center rounded-full">
        <Icon name={tone === "ok" ? "check" : tone === "bad" ? "x" : "circleAlert"} size="1.5rem" strokeWidth={3} />
      </span>
      <div class="st3-status-text min-w-0 flex-1" data-testid="st-overall" role={tone === "bad" ? "alert" : undefined}>
        <h2 class="m-0 text-17 leading-tight font-semibold">{title}</h2>
        <p class="st3-status-sub m-0 mt-2 text-12 leading-snug" data-testid={offlineText ? "st-basis" : undefined}>
          {offlineText ? <>Backend offline: settings can't be loaded or changed. <span data-testid="st-offline-help">{offlineText}</span></> : sub}</p>
      </div>
      <div class="st3-chips flex shrink-0 gap-10">
        <Chip icon="scanFace" label="Face Recognition" value={recText} tone={!ctx.s ? "muted" : recReady ? "ok" : "bad"} testid="st-chip-recognition"
          title={recReady ? `${ctx.s?.camera.enrolled_faces ?? 0} enrolled face sample(s)` : vision?.reason ?? undefined} />
        <Chip icon="camera" label="Camera" value={!ctx.s ? "–" : camOn ? "Connected" : "Disconnected"} tone={!ctx.s ? "muted" : camOn ? "ok" : "warn"}
          testid="st-camera-live" title={camOn ? ctx.s?.camera.status.active_sessions[0]?.label ?? undefined : "Live Monitoring connects the camera"} />
      </div>
    </Card>
  );
}

function Chip({ icon, label, value, tone, testid, title }: { icon: IconName; label: string; value: string; tone: "ok" | "warn" | "bad" | "muted"; testid: string; title?: string }) {
  return (
    <div class="st3-chip flex items-center gap-10 rounded-10 px-12 py-7" data-testid={testid} title={title}>
      <Icon name={icon} size="1.35rem" class="glow-icon shrink-0 text-[#4aa8ff]" />
      <span class="leading-tight">
        <span class="block text-11 text-(color:--text-muted)">{label}</span>
        <span class={`flex items-center gap-5 text-12 font-semibold st3-t-${tone}`}><span class="status-dot inline-block h-7 w-7 rounded-full" />{value}</span>
      </span>
    </div>
  );
}

/** The backend's reason plus what to do about it. */
function visionFix(reason: string | null): string | null {
  if (!reason) return null;
  if (/model file|models could not be loaded/i.test(reason)) return `${reason}. Run start-windows.bat (it downloads the models), then restart.`;
  if (/dependency/i.test(reason)) return `${reason}. Run start-windows.bat (it installs the packages), then restart.`;
  return reason;
}

/* ------------------------------------------------------------------ B-E. main cards */

function MainCard({ cls, icon, title, children, right, delay, testid }: {
  cls: string; icon: IconName; title: string; children: ComponentChildren; right?: ComponentChildren; delay: number; testid?: string;
}) {
  return (
    <Card label={title} class={`${cls} st3-card flex items-center gap-14 px-18 py-12`} delay={delay}>
      <span class="st3-card-icon grid h-58 w-58 shrink-0 place-items-center rounded-12"><Icon name={icon} size="2rem" strokeWidth={1.8} class="glow-icon text-[#4aa8ff]" /></span>
      <div class="min-w-0 flex-1" data-testid={testid}>
        <h2 class="m-0 text-16 leading-tight font-semibold">{title}</h2>
        {children}
      </div>
      {right && <div class="flex shrink-0 items-center gap-8 self-start pt-2">{right}</div>}
    </Card>
  );
}

const Desc = ({ children }: { children: ComponentChildren }) => <p class="m-0 mt-4 text-12 leading-snug text-(color:--text-muted)">{children}</p>;
const Line = ({ tone, children, testid }: { tone: "ok" | "warn" | "bad" | "muted"; children: ComponentChildren; testid?: string }) => (
  <p class={`st3-line m-0 mt-6 flex min-w-0 items-center gap-6 text-11 st3-t-${tone}`} data-testid={testid}>
    <span class="status-dot inline-block h-7 w-7 shrink-0 rounded-full" /><span class="min-w-0">{children}</span></p>
);
const Staged = ({ on }: { on: boolean }) => (on ? <span class="st3-staged rounded-4 px-5 text-9 font-semibold" title="Not saved yet: press Save Changes">unsaved</span> : null);

function FaceCard({ ctx, dc }: { ctx: Ctx; dc: DraftCtl }) {
  const v = ctx.s?.camera.vision;
  const on = dc.value("face_access_enabled") as boolean | undefined;
  const off = !ctx.s || ctx.locked || dc.busy;
  return (
    <MainCard cls="st3-face" icon="scanFace" title="Face Recognition" delay={80} testid="st-face"
      right={<><Staged on={dc.changed.includes("face_access_enabled")} />
        <Toggle label="Face Recognition access" checked={!!on} disabled={off} onChange={(x) => dc.set("face_access_enabled", x)} /></>}>
      <Desc>{on === false ? "Off: recognised people wait for your approval (HOLD)." : "Enable or disable face recognition for secure access."}</Desc>
      {!ctx.s ? <Line tone="muted"><Unknown ctx={ctx} /></Line>
        : v?.ready ? <Line tone="ok" testid="st-face-engine">Engine running{v.test_double ? " (test double)" : ""} · {ctx.s.camera.enrolled_faces} enrolled face sample{ctx.s.camera.enrolled_faces === 1 ? "" : "s"}</Line>
        : <Line tone="bad" testid="st-face-engine"><span class="st3-clamp" title={v?.reason ?? ""}>Engine not running: {v?.reason ?? "unknown reason"}</span></Line>}
    </MainCard>
  );
}

function CameraSettingsCard({ ctx, onOpen }: { ctx: Ctx; onOpen: () => void }) {
  const c = ctx.s?.camera;
  const on = !!c?.status.active_sessions.length;
  const device = getCameraDevice();
  return (
    <MainCard cls="st3-camera" icon="camera" title="Camera Settings" delay={110}
      right={<button type="button" class="am-btn st3-open" data-testid="st-camera-open" onClick={onOpen}>Open <Icon name="chevronRight" size="0.9rem" /></button>}>
      <Desc>Configure the camera for live monitoring.</Desc>
      {!c ? <Line tone="muted"><Unknown ctx={ctx} /></Line>
        : <Line tone={on ? "ok" : "warn"} testid="st-camera-line">{on ? `Connected · ${c.status.active_sessions[0]?.label ?? "camera"}` : "Disconnected · Live Monitoring connects it"}
          {device ? " · chosen camera saved in this browser" : ""}</Line>}
    </MainCard>
  );
}

function NotificationsCard({ ctx, dc, onConfigure }: { ctx: Ctx; dc: DraftCtl; onConfigure: () => void }) {
  const on = dc.value("alerts_enabled") as boolean | undefined;
  const n = ctx.s?.notifications;
  const svc = serviceText(n?.status);
  const method = [...(n?.status.whatsapp_on ? ["WhatsApp"] : []), ...(n?.status.sms_on ? ["SMS backup"] : [])].join(" + ") || "No channel";
  return (
    <MainCard cls="st3-notify" icon="bell" title="Notifications" delay={140} testid="st-alerts-main"
      right={<><Staged on={dc.changed.includes("alerts_enabled")} />
        <Toggle label="Security Alerts" checked={!!on} disabled={!ctx.s || ctx.locked || dc.busy} onChange={(x) => dc.set("alerts_enabled", x)} /></>}>
      <Desc>{on === false ? "Off: events are still recorded in the app." : "Get alerts for security events (WhatsApp, with SMS as backup)."}</Desc>
      <div class="mt-6 flex min-w-0 flex-wrap items-center gap-x-8 gap-y-2">
        {n ? <Line tone={svc.tone === "ok" ? "ok" : svc.tone === "bad" ? "bad" : "warn"} testid="st-n-summary">{svc.connect ? "WhatsApp not connected" : `${method} · ${svc.tone === "bad" ? "last message refused" : "connected"}`}</Line>
          : <Line tone="muted"><Unknown ctx={ctx} /></Line>}
        <button type="button" class="am-link mt-6 inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-0 bg-transparent p-0 text-11 font-semibold" data-testid="st-notify-configure"
          onClick={onConfigure}>Configure <Icon name="chevronRight" size="0.7rem" /></button>
      </div>
    </MainCard>
  );
}

function AutoLockCard({ ctx, dc }: { ctx: Ctx; dc: DraftCtl }) {
  const on = dc.value("auto_relock_enabled") as boolean | undefined;
  const secs = dc.value("relock_seconds") as number | undefined;
  const off = !ctx.s || ctx.locked || dc.busy;
  return (
    <MainCard cls="st3-lock" icon="lock" title="Auto Lock" delay={170} testid="st-relock"
      right={<><Staged on={dc.changed.includes("auto_relock_enabled") || dc.changed.includes("relock_seconds")} />
        {secs !== undefined && (
          <Select label="Relock duration" testid="st-relock-seconds" value={String(secs)} disabled={off || !on}
            options={choices(RELOCK_CHOICES, secs).map((x) => ({ value: String(x), label: relockText(x) }))}
            onChange={(x) => dc.set("relock_seconds", Number(x))} />)}
        <Toggle label="Automatic Relock" checked={!!on} disabled={off} onChange={(x) => dc.set("auto_relock_enabled", x)} /></>}>
      <Desc>{on === false ? <span class="am-warn-text">Off: the door stays open until it is locked.</span> : "Automatically lock the door after a set time."}</Desc>
    </MainCard>
  );
}

/* ------------------------------------------------------------------ F. bottom actions */

function ActionsBar({ ctx, dc }: { ctx: Ctx; dc: DraftCtl }) {
  const n = dc.changed.length;
  return (
    <div class="st3-actions flex flex-wrap items-center justify-end gap-12" data-testid="st-actions">
      <span class="mr-auto text-11 text-(color:--text-muted)" data-testid="st-unsaved">
        {n ? `${n} unsaved change${n === 1 ? "" : "s"} in the cards above` : "Cards above: changes are saved with Save Changes. More settings save at once."}</span>
      <button type="button" class="am-btn st3-act" data-testid="st-reset" disabled={!ctx.s || ctx.locked || dc.busy} onClick={dc.reset}
        title="Face Recognition on, Notifications on, Auto Lock on after 5 sec (not saved until Save Changes)">
        <Icon name="refreshCw" size="1rem" /> Reset Defaults</button>
      <button type="button" class="am-btn am-btn-primary st3-act" data-testid="st-save" disabled={!n || ctx.locked || dc.busy} onClick={dc.commit}>
        <Icon name="check" size="1rem" strokeWidth={2.6} /> {dc.busy ? "Saving…" : "Save Changes"}</button>
    </div>
  );
}

/* ------------------------------------------------------------------ building blocks */

function SCard({ cls, icon, title, sub, delay, ctx, right, children, id }: {
  cls: string; icon: IconName; title: string; sub: string; delay: number; ctx: Ctx; right?: ComponentChildren; children: ComponentChildren; id?: string;
}) {
  return (
    <Card label={title} class={`${cls} st2-card flex flex-col px-16 pt-10 pb-10`} delay={delay} id={id}>
      <div class="flex flex-wrap items-start justify-between gap-8">
        <div class="flex min-w-0 items-start gap-10">
          <Icon name={icon} size="1.6rem" strokeWidth={2} class="glow-icon mt-1 shrink-0 text-[#4aa8ff]" />
          <div class="min-w-0">
            <h2 class="m-0 text-15 leading-tight font-semibold">{title}</h2>
            <p class="m-0 truncate text-11 text-(color:--text-muted)">{sub}</p>
          </div>
        </div>
        {ctx.error ? <span class="am-chip-warn shrink-0 rounded-full px-8 py-2 text-10 font-semibold">Offline</span> : right}
      </div>
      <div class="st2-body mt-4 flex flex-1 flex-col">{children}</div>
    </Card>
  );
}

function Row({ title, sub, children, testid }: { title: ComponentChildren; sub?: ComponentChildren; children?: ComponentChildren; testid?: string }) {
  return (
    <div class="st-row flex min-h-26 shrink-0 items-center gap-10 py-1" data-testid={testid}>
      <div class="min-w-0 flex-1">
        <div class="st-wrap text-12 font-medium">{title}</div>
        {sub !== undefined && <div class="st-wrap text-10 leading-snug text-(color:--text-muted)">{sub}</div>}
      </div>
      {children}
    </div>
  );
}

/** Value placeholder when the backend is offline or still loading: never a made-up value. */
function Unknown({ ctx }: { ctx: Ctx }) {
  return <span class="text-(color:--text-muted)">{ctx.error ? "Backend offline: not available" : "Loading…"}</span>;
}

function Select({ label, value, options, disabled, onChange, testid }: {
  label: string; value: string; options: { value: string; label: string }[]; disabled?: boolean; onChange: (v: string) => void; testid?: string;
}) {
  return (
    <select class="st-select shrink-0" aria-label={label} value={value} disabled={disabled} data-testid={testid}
      onChange={(e) => onChange((e.target as HTMLSelectElement).value)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function State({ ok, children }: { ok: boolean | null; children: ComponentChildren }) {
  return <span class={`st-state shrink-0 rounded-full px-7 py-1 text-10 font-semibold ${ok === null ? "st-state-muted" : ok ? "st-state-ok" : "st-state-bad"}`}>{children}</span>;
}

function Seg<T extends string>({ label, value, options, onChange, disabled, testid }: {
  label: string; value: T | undefined; options: [T, string][]; onChange: (v: T) => void; disabled?: boolean; testid?: string;
}) {
  return (
    <div class="an-seg flex shrink-0 rounded-8 p-2" role="radiogroup" aria-label={label} data-testid={testid}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} disabled={disabled}
          class={`an-seg-btn h-24 cursor-pointer rounded-6 px-10 text-11 font-semibold disabled:cursor-default ${value === v ? "an-seg-on" : ""}`}
          onClick={() => value !== v && onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ A. Access Control */

function DoorCard({ ctx, onSave, onOverride, onLock }: {
  ctx: Ctx; onSave: (key: string, label: string, c: Parameters<typeof api.updateAccessSettings>[0]) => void; onOverride: () => void; onLock: () => void;
}) {
  const now = useClock().getTime();
  const a = ctx.s?.access;
  const door = ctx.s?.door;
  const off = !a || ctx.locked;
  const open = door?.state === "UNLOCKED";
  // door state: AccessEngine alone unlocks; "Lock now" only locks
  const doorChip = door && (
    <span class="flex shrink-0 items-center gap-6" data-testid="st-door">
      <span class={`st-state rounded-full px-7 py-1 text-10 font-semibold ${open ? "st-state-bad" : "st-state-ok"}`} title="Virtual door">
        <span data-testid="st-door-state">{door.state}</span>
        {open && door.unlocked_until && <span data-testid="st-door-relock"> · {Math.max(0, Math.ceil(door.unlocked_until - now / 1000))} s</span>}</span>
      {open ? <button type="button" class="am-btn am-btn-sm" disabled={ctx.locked || ctx.busy === "lock"} onClick={onLock}><Icon name="lock" size="0.8rem" /> Lock now</button>
        : a?.manual_override_enabled && (
          <button type="button" class="am-btn am-btn-sm" disabled={ctx.locked} onClick={onOverride} title="AccessEngine records a manual ALLOW with your reason, then unlocks the door">
            <Icon name="lockOpen" size="0.8rem" /> Unlock now…</button>)}
    </span>
  );
  return (
    <SCard cls="st3-sub-card" icon="tabletDoor" title="Door & Manual Override" sub="Open the door by hand, lock it now" delay={0} ctx={ctx}>
      <Row title={<span class="flex items-center gap-8 whitespace-nowrap"><Icon name="lock" size="1rem" class="text-(color:--text-muted)" />Manual Override</span>} testid="st-override"
        sub={a && !a.manual_override_enabled ? "Off: nobody can open the door by hand" : undefined}>
        {doorChip}
        <Toggle label="Manual Override" checked={!!a?.manual_override_enabled} disabled={off} busy={ctx.busy === "manual"}
          onChange={(v) => onSave("manual", `Manual Override ${v ? "on" : "off"}`, { manual_override_enabled: v })} />
      </Row>
    </SCard>
  );
}

/* ------------------------------------------------------------------ B. Camera */

function CameraBody({ ctx, onDevice }: { ctx: Ctx; onDevice: (label: string) => void }) {
  const c = ctx.s?.camera;
  const connected = !!c?.status.active_sessions.length;
  const [devices, setDevices] = useState<{ id: string; label: string }[] | null>(null);
  const [device, setDevice] = useState(getCameraDevice());
  const listDevices = useCallback(async () => {
    try {
      const all = await navigator.mediaDevices?.enumerateDevices();
      setDevices((all ?? []).filter((x) => x.kind === "videoinput").map((x, i) => ({ id: x.deviceId, label: x.label || `Camera ${i + 1}` })));
    } catch {
      setDevices([]);
    }
  }, []);
  useEffect(() => { listDevices(); }, []);
  return (
    <div class="grid gap-10 text-12" data-testid="st-camera-dialog">
      <p class="m-0 text-11 text-(color:--text-muted)">Live Monitoring opens this camera (saved in this browser; device names only mean something here).</p>
      <div class="flex items-center gap-8" data-testid="st-device">
        <Icon name="camera" size="1rem" class="shrink-0 text-(color:--text-muted)" />
        {devices && devices.length > 0 ? (
          <select class="st-select st2-wide min-w-0 flex-1" aria-label="Camera device" data-testid="st-device-select"
            value={devices.some((x) => x.id === device) ? device : ""}
            onChange={(e) => {
              const v = (e.target as HTMLSelectElement).value;
              setCameraDevice(v);
              setDevice(v);
              onDevice(v ? devices.find((x) => x.id === v)?.label ?? "camera" : "default camera");
            }}>
            <option value="">Default Camera</option>
            {devices.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        ) : <span class="text-12 text-(color:--text-muted)">{devices === null ? "Looking for cameras…" : "No camera found in this browser"}</span>}
      </div>
      <div class="flex items-center gap-8 text-12" data-testid="st-camera-status">
        <span class={`status-dot inline-block h-9 w-9 rounded-full ${!c ? "bg-hold text-hold" : connected ? "bg-ok text-ok" : "bg-bad text-bad"}`} />
        {!c ? <Unknown ctx={ctx} /> : connected ? "Camera Connected" : "Camera Disconnected"}
        {c && !connected && <span class="text-10 text-(color:--text-muted)">· Live Monitoring connects it</span>}
      </div>
      <div class="flex justify-end gap-8">
        <button type="button" class="am-btn am-btn-sm" onClick={() => void listDevices()}><Icon name="refreshCw" size="0.8rem" /> Find cameras</button>
        <button type="button" class="am-btn am-btn-sm am-btn-primary" data-testid="st-camera-live-open" onClick={() => navigate("live-monitoring")}>
          <Icon name="video" size="0.8rem" /> Open Live Monitoring</button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ C. Notifications */

function NotifyCard({ ctx, save, onConnect, onTested }: {
  ctx: Ctx; save: Save; onConnect: () => void; onTested: (text: string, tone: "ok" | "warn" | "bad") => void;
}) {
  const now = useClock().getTime();
  const profile = useProfile();
  const n = ctx.s?.notifications;
  // nothing is shown as on until the backend said so (offline: every switch off and disabled)
  const savedSms = ctx.s ? ctx.s.alerts.method === "sms" : false;
  const savedWa = ctx.s ? ctx.s.alerts.whatsapp ?? true : false;
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [sms, setSms] = useState<boolean | null>(null);
  const [wa, setWa] = useState<boolean | null>(null);
  const [testing, setTesting] = useState(false);
  const vWa = wa ?? savedWa;
  const vSms = sms ?? savedSms;
  // shown values: what the user is typing, else what the backend saved
  const vName = name ?? profile?.name ?? "";
  const vPhone = phone ?? (profile ? profile.phone || "+91 " : "");
  const pErr = phoneError(vPhone.trim() === "+91" ? "" : vPhone);
  const needPhone = (vSms || vWa) && !normalizePhone(vPhone);
  const dirty = name !== null || phone !== null || (sms !== null && sms !== savedSms) || (wa !== null && wa !== savedWa);
  const invalid = !!pErr || vName.trim().length > 80 || needPhone;
  const svc = serviceText(n?.status);

  const saveAll = () => save("notify", "your notification details", async () => {
    const p = await api.updateProfile({ name: vName.trim(), phone: normalizePhone(vPhone) ?? "" });
    publishProfile(p);
    const change: Partial<AlertPrefsDto> = { ...(vSms !== savedSms ? { method: vSms ? "sms" : "none" } : {}), ...(vWa !== savedWa ? { whatsapp: vWa } : {}) };
    return Object.keys(change).length ? await api.updateAlertPrefs(change) : null;
  }, () => {
    setName(null); setPhone(null); setSms(null); setWa(null);
    ctx.reload?.();
  });
  const test = async () => {
    if (testing) return;
    setTesting(true);
    try {
      const r = await api.notifyTest();
      for (const x of r.results) onTested(...testText(x));
      ctx.reload?.();
    } catch (e) {
      onTested(`Test not sent: ${errText(e)}`, "bad");
    }
    setTesting(false);
  };
  const off = !n || ctx.locked;
  return (
    <SCard cls="st3-sub-card" id="st-notify-details" icon="bell" title="Notification details" sub="Your phone and the channels" delay={0} ctx={ctx}>
      <div class="st2-details grid gap-8" data-testid="st-notify-form">
        <Field label="Your name" htmlFor="st-n-name">
          <input id="st-n-name" data-testid="st-n-name" class={fieldClass(false)} maxLength={80} placeholder="Homeowner name" autoComplete="name" value={vName} disabled={off}
            onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </Field>
        <Field label="Your phone number (receives the alerts)" htmlFor="st-n-phone" error={pErr}>
          <input id="st-n-phone" data-testid="st-n-phone" class={fieldClass(false)} type="tel" inputMode="tel" maxLength={20} placeholder="+91 98123 45678" autoComplete="tel"
            value={vPhone} disabled={off} onInput={(e) => setPhone((e.target as HTMLInputElement).value)} />
        </Field>
      </div>
      <Row title={<span class="text-12">WhatsApp (main)</span>} sub="Photo of the visitor with Approve / Reject links, to the number above" testid="st-n-whatsapp">
        <Toggle label="WhatsApp alerts" checked={vWa} disabled={off} onChange={(v) => setWa(v)} />
      </Row>
      <Row title={<span class="text-12">SMS backup (TextBee)</span>} sub="Only when WhatsApp cannot send the alert (not connected or failed)" testid="st-n-sms">
        <Toggle label="SMS backup" checked={vSms} disabled={off} onChange={(v) => setSms(v)} />
      </Row>
      <div class="mt-8 flex flex-wrap items-center gap-8">
        <button type="button" class="am-btn am-btn-sm am-btn-primary" data-testid="st-n-save" disabled={off || !dirty || invalid || ctx.busy === "notify"}
          title={needPhone ? "WhatsApp and SMS need your phone number" : undefined} onClick={saveAll}>
          {ctx.busy === "notify" ? "Saving…" : "Save"}</button>
        <button type="button" class="am-btn am-btn-sm" data-testid="st-n-test" disabled={off || testing || dirty || !n?.status.ready} onClick={test}
          title={dirty ? "Save first" : !n?.status.ready ? "Connect WhatsApp or the SMS service first" : "Sends one test message on each channel that is on"}>
          <Icon name="arrowRight" size="0.8rem" /> {testing ? "Sending…" : "Send Test Message"}</button>
      </div>
      <div class="mt-auto flex min-w-0 flex-wrap items-center gap-x-6 pt-6 text-11" data-testid="st-n-status">
        <span class={`status-dot inline-block h-8 w-8 shrink-0 rounded-full ${svc.tone === "ok" ? "bg-ok text-ok" : svc.tone === "bad" ? "bg-bad text-bad" : "bg-hold text-hold"}`} />
        <span class="min-w-0">{svc.text}</span>
        {n && svc.connect && (
          <button type="button" class="am-link shrink-0 cursor-pointer border-0 bg-transparent p-0 text-11 font-semibold" data-testid="st-n-connect"
            disabled={ctx.locked} onClick={onConnect}>Connect</button>
        )}
        {n && !svc.connect && <span class="ml-auto min-w-0 truncate text-10 text-(color:--text-muted)" data-testid="st-last-delivery">{deliveryText(n.last_delivery, now)}</span>}
      </div>
    </SCard>
  );
}

/** What a test send result means, never claiming more than the provider confirmed. */
function testText(x: ChannelTestResult): [string, "ok" | "warn" | "bad"] {
  const ch = CHANNEL_NAME[x.channel ?? "sms"] ?? "SMS";
  if (x.status === "submitted") return [`Test ${ch} ${x.channel === "whatsapp" ? "accepted by WhatsApp Web" : "accepted by TextBee"}. Check your phone (not confirmed as delivered yet).`, "ok"];
  if (x.status === "delivered") return [`Test ${ch} delivered.`, "ok"];
  if (x.status === "not_configured") return [`Test ${ch} not sent: needs ${(x.missing ?? ["setting up"]).join(", ")}.`, "warn"];
  return [`Test ${ch} failed: ${x.errors?.join(" · ") ?? "not sent"}`, "bad"];
}

/* ------------------------------------------------------------------ D. Alert Preferences */

type CatKey = "notify_unknown_person" | "notify_access_denied" | "notify_repeated_failures" | "notify_tampering" | "notify_system";
const CATEGORIES: [CatKey, string][] = [
  ["notify_unknown_person", "Unknown Face Detected"],
  ["notify_access_denied", "Entry Denied"],
  ["notify_repeated_failures", "Repeated Failed Attempts"],
  ["notify_tampering", "Camera Disconnected"],
  ["notify_system", "System Warnings"],
];

function AlertsCard({ ctx, onSave }: { ctx: Ctx; onSave: (key: string, label: string, c: Partial<AlertPrefsDto>) => void }) {
  const p = ctx.s?.alerts;
  const off = !p || ctx.locked;
  return (
    <SCard cls="st3-sub-card" icon="shieldAlert" title="Security event alerts" sub="Which events send a message" delay={0} ctx={ctx}>
      {!p ? <Unknown ctx={ctx} /> : (
        <>
          {!p.alerts_enabled && <p class="m-0 text-11 am-warn-text" data-testid="st-alerts-off">Notifications are off (main page): no messages are sent.</p>}
          <div id="st-alert-types" class="st2-types grid" data-testid="st-alert-types">
            {CATEGORIES.map(([k, label]) => (
              <Row key={k} title={<span class="text-11 leading-tight">{label}</span>} testid={`st-${k}`}>
                <Toggle label={`Alert: ${label}`} checked={!!p[k]} disabled={off || !p.alerts_enabled} busy={ctx.busy === k}
                  onChange={(v) => onSave(k, `${label} alerts ${v ? "on" : "off"}`, { [k]: v })} />
              </Row>
            ))}
          </div>
        </>
      )}
    </SCard>
  );
}

/* ------------------------------------------------------------------ E. Admin & Security */

type PairQrDto = { url: string; qr: string | null; expires_in_s: number; created_at: number; expires_at: number; session_ttl_s: number; public: boolean };
type AdminSessionsDto = {
  items: { id: string; label: string; created_at: number; expires_at: number; remaining_s: number }[];
  ttl_s: number;
  pair_ttl_s: number;
  session_ttl_s: number;
  qr_state: "none" | "waiting" | "expired" | "revoked";
  session_state: "none" | "active" | "expired" | "revoked";
  pending_qr: { created_at: number; expires_at: number; remaining_s: number } | null;
};

function PairPhoneControl({
  ctx,
  sessions,
  onStatusChange,
  label,
}: {
  ctx: Ctx;
  sessions?: AdminSessionsDto | null;
  onStatusChange?: () => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pair, setPair] = useState<PairQrDto | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (!open && !pair) return;
    const t = window.setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(t);
  }, [open, !!pair]);

  useEffect(() => {
    if (!open || !onStatusChange) return;
    const t = window.setInterval(onStatusChange, 4000);
    return () => window.clearInterval(t);
  }, [open, onStatusChange]);

  const activeCount = sessions?.items.length ?? 0;
  useEffect(() => {
    if (sessions?.qr_state === "revoked" || activeCount > 0) setPair(null);
  }, [sessions?.qr_state, activeCount]);

  const generate = async (force = false) => {
    setOpen(true);
    setErr(null);
    if (pair && !force && pair.expires_at > Math.floor(Date.now() / 1000) && sessions?.qr_state !== "revoked") {
      try {
        const cfg = await api.notifyConfig();
        const curPub = cfg.public.url?.replace(/\/$/, "");
        if (!curPub || pair.url.startsWith(curPub + "/")) return;
      } catch {
        return;
      }
    }
    setBusy(true);
    try {
      const next = await api.createPairCode();
      setPair(next);
      setNowSec(Math.floor(Date.now() / 1000));
      onStatusChange?.();
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(false);
  };

  const qrRemaining = pair ? Math.max(0, pair.expires_at - nowSec) : 0;
  const qrExpired = Boolean(pair && qrRemaining <= 0);
  const qrHours = pair ? Math.max(1, Math.round(pair.expires_in_s / 3600)) : 24;
  const sessionHours = pair ? Math.max(1, Math.round(pair.session_ttl_s / 3600)) : 24;

  return (
    <>
      <button type="button" class="am-btn am-btn-sm shrink-0" disabled={busy || ctx.locked} onClick={() => generate(false)} data-testid="st-pair-phone-btn">
        <Icon name="keyRound" size="0.8rem" /> {busy ? "Creating…" : label ?? (pair && !qrExpired ? "Show QR code" : qrExpired ? "Generate new QR code" : "Pair phone (QR code)")}
      </button>
      {open && (
        <Modal title="Pair administrator phone" icon="keyRound" onClose={() => { setOpen(false); setErr(null); }}>
          {err && <p class="am-error m-0 rounded-8 px-10 py-6 text-12" role="alert">{err}</p>}
          {activeCount > 0 && sessions ? (
            <div class="grid gap-10" data-testid="st-pair-dialog">
              <p class="m-0 text-13 font-semibold text-ok">Administrator phone paired.</p>
              <p class="m-0 text-12 font-semibold text-ok">Session active – {Math.max(1, Math.round(sessions.session_ttl_s / 3600))} hours.</p>
              <p class="m-0 text-11 text-(color:--text-muted)">
                Your phone can now open WhatsApp approval links without entering <code>SHS_ADMIN_TOKEN</code>.
              </p>
              <div class="flex justify-end gap-8">
                <button type="button" class="am-btn am-btn-sm" onClick={() => generate(true)} disabled={busy}>{busy ? "Creating…" : "New QR code"}</button>
                <button type="button" class="am-btn am-btn-sm am-btn-primary" onClick={() => setOpen(false)}>Done</button>
              </div>
            </div>
          ) : pair && (
            <div class="grid gap-10" data-testid="st-pair-dialog">
              <p class="m-0 text-12 leading-relaxed text-(color:--text-muted)">
                Scan this one-time QR code with your Android phone camera, then tap <b>Pair this phone as administrator</b>.
                It expires in {qrHours} hours ({qrHours * 60} minutes) and keeps your phone paired for {sessionHours} hours without exposing <code>SHS_ADMIN_TOKEN</code>.
              </p>
              <div class="flex flex-wrap items-center justify-between gap-6 rounded-8 border border-white/10 px-10 py-6 text-11">
                <span class={qrExpired ? "text-bad font-semibold" : "text-(color:--text-muted) font-semibold"}>
                  {qrExpired ? "Pairing QR expired." : "Waiting for phone pairing."}
                </span>
                <span class="tabular-nums text-(color:--text-muted)">
                  QR expires: <b>{fmtFull(pair.expires_at * 1000)}</b>{!qrExpired && ` · Remaining: ${durationText(qrRemaining)}`}
                </span>
              </div>
              {!pair.public && !qrExpired && (
                <p class="am-error m-0 rounded-8 px-10 py-6 text-11">
                  Public HTTPS tunnel is still connecting or unavailable, so this QR code uses your local Wi-Fi address. Connect your phone to the same Wi-Fi network as this laptop before scanning.
                </p>
              )}
              {qrExpired ? (
                <p class="am-error m-0 rounded-8 px-10 py-6 text-12">
                  Pairing QR expired. Generate a new 24-hour QR code below to pair your phone.
                </p>
              ) : pair.qr ? (
                <div class="flex justify-center">
                  <img src={pair.qr} alt="One-time phone pairing QR code" width={220} height={220} class="rounded-8 bg-white p-6" style={{ width: "220px", height: "220px" }} />
                </div>
              ) : (
                <p class="m-0 text-11 text-(color:--text-muted)">QR renderer unavailable; open the one-time link below on your phone.</p>
              )}
              {!qrExpired && <code class="block rounded-8 p-8 text-10 [overflow-wrap:anywhere]">{pair.url}</code>}
              <div class="flex justify-end gap-8">
                <button type="button" class={`am-btn am-btn-sm ${qrExpired ? "am-btn-primary" : ""}`} onClick={() => generate(true)} disabled={busy}>
                  {busy ? "Creating…" : qrExpired ? "Generate new QR code" : "New QR code"}
                </button>
                <button type="button" class={`am-btn am-btn-sm ${qrExpired ? "" : "am-btn-primary"}`} onClick={() => setOpen(false)}>Done</button>
              </div>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}

function AdminCard({ ctx }: { ctx: Ctx }) {
  const p = useProfile();
  const [open, setOpen] = useState(false);
  const [sessions, setSessions] = useState<AdminSessionsDto | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  const loadSessions = useCallback(() => {
    if (ctx.locked || ctx.error) return;
    api.adminSessions().then(
      (r) => { setSessions(r); setNowSec(Math.floor(Date.now() / 1000)); },
      () => setSessions(null),
    );
  }, [ctx.locked, ctx.error]);

  useEffect(() => { loadSessions(); }, [loadSessions, ctx.s]);

  useEffect(() => {
    if (!sessions || (sessions.items.length === 0 && !sessions.pending_qr)) return;
    const t = window.setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 15000);
    return () => window.clearInterval(t);
  }, [sessions]);

  const revokeAll = async () => {
    setRevoking(true);
    try {
      const r = await api.revokeAdminSessions();
      ctx.toast?.(r.revoked > 0 ? `Pairing revoked (${r.revoked} active session(s) cleared).` : "Pairing revoked.");
      loadSessions();
    } catch (e) {
      ctx.toast?.(errText(e));
    }
    setRevoking(false);
  };

  const a = ctx.s?.admin;
  const token = !!getAdminToken();
  const activeCount = sessions?.items.length ?? 0;
  const maxExp = sessions?.items.reduce((m, s) => Math.max(m, s.expires_at), 0) ?? 0;
  const sessionRem = maxExp > 0 ? Math.max(0, maxExp - nowSec) : 0;
  const sessionExpired = Boolean((activeCount > 0 && sessionRem <= 0) || (activeCount === 0 && sessions?.session_state === "expired"));
  const pendingQr = sessions?.pending_qr ?? null;
  const qrRem = pendingQr ? Math.max(0, pendingQr.expires_at - nowSec) : 0;
  const qrExpired = Boolean((pendingQr && qrRem <= 0) || (!pendingQr && sessions?.qr_state === "expired"));
  const revoked = activeCount === 0 && !pendingQr && (sessions?.session_state === "revoked" || sessions?.qr_state === "revoked");
  const sessHours = sessions ? Math.max(1, Math.round(sessions.session_ttl_s / 3600)) : 24;

  const pairSub = !sessions
    ? "Waiting for phone pairing · QR & session stay valid for 24 hours without typing SHS_ADMIN_TOKEN"
    : activeCount > 0 && sessionRem > 0
      ? `Administrator phone paired · Session active – ${sessHours} hours (${activeCount} active) · Session expires: ${fmtFull(maxExp * 1000)} · Remaining: ${durationText(sessionRem)}`
      : revoked
        ? "Pairing revoked. Generate a new 24-hour QR code to pair your phone."
        : sessionExpired
          ? "Administrator session expired. Generate a new QR code to pair your phone."
          : pendingQr && qrRem > 0
            ? `Waiting for phone pairing · QR expires: ${fmtFull(pendingQr.expires_at * 1000)} · Remaining: ${durationText(qrRem)}`
            : qrExpired
              ? "Pairing QR expired. Generate a new 24-hour QR code."
              : "Waiting for phone pairing · QR & administrator session are each valid for 24 hours";

  return (
    <SCard cls="st3-sub-card" icon="users" title="Admin & Security" sub="Your profile and admin access" delay={0} ctx={ctx}>
      <Row title={<span class="flex items-center gap-8"><Icon name="users" size="1rem" class="text-(color:--text-muted)" />Homeowner Profile</span>} testid="st-profile"
        sub={!p ? <Unknown ctx={ctx} /> : p.name ? `${p.name}${p.home ? ` · ${p.home}` : ""}` : "Not set yet"}>
        <button type="button" class="am-btn am-btn-sm shrink-0" disabled={!p || ctx.locked} onClick={() => setOpen(true)} data-testid="st-profile-edit">
          <Icon name="pencil" size="0.8rem" /> Edit</button>
      </Row>
      <Row title={<span class="flex items-center gap-8"><Icon name="keyRound" size="1rem" class="text-(color:--text-muted)" />Admin Access</span>} testid="st-local"
        sub={!a ? <Unknown ctx={ctx} /> : ctx.local ? "This laptop has full access" : ctx.locked ? "Changes are not possible from this device" : "This device needs the admin token or phone pairing"}>
        {a && <State ok={ctx.local || token ? true : ctx.locked ? false : null}>{ctx.local ? "Full access" : token ? "Signed in" : ctx.locked ? "Locked" : "Sign-in needed"}</State>}
      </Row>
      <Row title={<span class="flex items-center gap-8"><Icon name="tabletDoor" size="1rem" class="text-(color:--text-muted)" />Mobile Approval Pairing</span>} testid="st-pair-phone"
        sub={pairSub}>
        {(activeCount > 0 || (pendingQr && qrRem > 0)) && (
          <button type="button" class="am-btn am-btn-sm am-btn-quiet shrink-0" disabled={revoking || ctx.locked} onClick={revokeAll} data-testid="st-pair-revoke">
            {revoking ? "Revoking…" : "Revoke"}</button>
        )}
        <PairPhoneControl ctx={ctx} sessions={sessions} onStatusChange={loadSessions} label={qrExpired || sessionExpired ? "Generate new QR code" : undefined} />
      </Row>
      {open && <ProfileDialog onClose={() => { setOpen(false); ctx.reload?.(); }} onSaved={(t) => ctx.toast?.(t)} />}
    </SCard>
  );
}

/* ------------------------------------------------------------------ F. System */

function SystemCard({ ctx, h, theme, onThemeChange }: { ctx: Ctx; h: HealthDto | null | undefined; theme: Theme; onThemeChange: (t: Theme) => void }) {
  const backend = h === undefined ? null : !!h;
  const database = h ? h.database !== false : h === null ? false : null;
  const allOk = backend && database && h?.recognition?.ready;
  const overall = backend === null ? "Checking…" : !backend ? "Backend offline" : !database ? "Database problem" : allOk ? "All Systems OK"
    : "Face recognition not running";
  return (
    <SCard cls="st3-sub-card" icon="settings" title="Theme & system" sub="Appearance and component status" delay={0} ctx={{ ...ctx, error: null }}
      right={<span class={`flex shrink-0 items-center gap-6 text-12 font-semibold ${allOk ? "text-ok" : backend === false || database === false ? "text-bad" : "am-warn-text"}`}
        data-testid="st-sys-overall"><Icon name={allOk ? "circleCheck" : "circleAlert"} size="1rem" /> {overall}</span>}>
      <div class="flex flex-wrap items-center gap-10">
        <span class="flex items-center gap-8 text-12"><Icon name="sun" size="1rem" class="text-(color:--text-muted)" />Theme:</span>
        <span data-testid="st-theme"><Seg label="Theme" value={theme} options={[["dark", "Dark"], ["light", "Light"]]} onChange={onThemeChange} /></span>
      </div>
      <div class="mt-8 flex flex-wrap gap-x-16 gap-y-4 text-11" data-testid="st-system">
        <span data-testid="st-sys-backend"><span class={`status-dot mr-6 inline-block h-7 w-7 rounded-full ${backend ? "bg-ok" : backend === null ? "bg-hold" : "bg-bad"}`} />Backend {backend === null ? "checking" : backend ? "connected" : "offline"}</span>
        <span data-testid="st-sys-database"><span class={`status-dot mr-6 inline-block h-7 w-7 rounded-full ${database ? "bg-ok" : database === null ? "bg-hold" : "bg-bad"}`} />Database {database === null ? "checking" : database ? "connected" : "unavailable"}</span>
      </div>
    </SCard>
  );
}

/* ------------------------------------------------------------------ Advanced Settings (collapsed) */

const MATCH_CHOICES = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];
const UNCERTAIN_CHOICES = [0.25, 0.3, 0.35, 0.4, 0.45, 0.5];
const HOLD_CHOICES = [30, 60, 120, 300, 600, 1800];
const RETENTION_CHOICES = [7, 14, 30, 60, 90, 180, 365];

function Advanced({ ctx, open, onToggle, focusConnect, save, onSaveAlerts, onSystem, onBackup, onRestore, extra }: {
  ctx: Ctx; open: boolean; onToggle: () => void; focusConnect: number; save: Save; extra: ComponentChildren;
  onSaveAlerts: (key: string, label: string, c: Partial<AlertPrefsDto>) => void;
  onSystem: (key: string, label: string, changes: Partial<Record<SystemSettingKey, number>>) => void;
  onBackup: () => void; onRestore: (file: File | null) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open && focusConnect) setTimeout(() => ref.current?.querySelector("#st-notify-details")?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
  }, [focusConnect, open]);
  return (
    <section aria-label="More settings" class={`st2-advanced glass-card rise-in ${open ? "st2-advanced-open" : ""}`} style={{ "--d": "240ms" }} ref={ref}>
      <button type="button" class="st2-adv-toggle flex w-full cursor-pointer items-center gap-10 border-0 bg-transparent px-16 py-7 text-left text-13 font-semibold"
        aria-expanded={open} aria-controls="st-advanced-body" data-testid="st-advanced-toggle" onClick={onToggle}>
        <Icon name="chevronDown" size="1rem" class={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} /> <span class="shrink-0 whitespace-nowrap">More settings</span>
        {!open && <span class="st2-adv-hint truncate text-11 font-normal text-(color:--text-muted)">Manual override, notification details, WhatsApp and SMS, alert types, profile and admin, theme, thresholds, HOLD, backup, AI</span>}
      </button>
      {open && (
        <div id="st-advanced-body" class="st2-adv-grid grid gap-12 px-16 pb-14" data-testid="st-advanced">
          {extra}
          <div class="grid min-w-0 content-start gap-12">
            <AdvSystem ctx={ctx} onSystem={onSystem} onBackup={onBackup} onRestore={onRestore} />
            <MoreAlerts ctx={ctx} onSave={onSaveAlerts} />
            <div class="st2-sub"><h3 class="st2-h3">AI, network and health</h3><AdminToken ctx={ctx} /><StatusRows ctx={ctx} /></div>
          </div>
          <div class="grid min-w-0 content-start gap-12">
            <ConnectService ctx={ctx} save={save} />
          </div>
        </div>
      )}
    </section>
  );
}

function AdvSystem({ ctx, onSystem, onBackup, onRestore }: {
  ctx: Ctx; onSystem: (key: string, label: string, changes: Partial<Record<SystemSettingKey, number>>) => void;
  onBackup: () => void; onRestore: (file: File | null) => void;
}) {
  const y = ctx.s?.system;
  const off = !y || ctx.locked;
  const fileRef = useRef<HTMLInputElement>(null);
  const sel = (key: SystemSettingKey, title: string, value: number, opts: number[], text: (n: number) => string) => (
    <Row title={title} testid={`st-sys-${key}`}>
      <Select label={title} testid={`st-sys-${key}-select`} value={String(value)} disabled={off || ctx.busy === key}
        options={choices(opts, value).map((n) => ({ value: String(n), label: text(n) }))}
        onChange={(v) => onSystem(key, `${title} ${text(Number(v))}`, { [key]: Number(v) })} />
    </Row>
  );
  return (
    <div class="st2-sub">
      <h3 class="st2-h3">Recognition and data</h3>
      {!y ? <Unknown ctx={ctx} /> : <>
        {sel("recognized_at_similarity", "Face recognition threshold", y.recognized_at_similarity, MATCH_CHOICES, (n) => `≥ ${n.toFixed(2)}`)}
        {sel("unknown_below_similarity", "Unknown below", y.unknown_below_similarity, UNCERTAIN_CHOICES, (n) => `< ${n.toFixed(2)}`)}
        {sel("hold_timeout_s", "HOLD timeout", y.hold_timeout_s, HOLD_CHOICES, durationText)}
        {sel("snapshot_retention_days", "Snapshot retention", y.snapshot_retention_days, RETENTION_CHOICES, (n) => `${n} days`)}
        <Row title="Database backup" testid="st-backup" sub={y.restore_pending ? <span class="am-warn-text">Restore staged: restart the backend to apply</span> : "Members, face data and history"}>
          <span class="flex shrink-0 gap-6">
            <button type="button" class="am-btn am-btn-sm" disabled={off} onClick={onBackup} data-testid="st-backup-btn">Backup</button>
            <input ref={fileRef} type="file" accept=".db,.sqlite,application/octet-stream" class="hidden" data-testid="st-restore-input"
              onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) onRestore(f); (e.target as HTMLInputElement).value = ""; }} />
            {y.restore_pending
              ? <button type="button" class="am-btn am-btn-sm am-btn-quiet" disabled={off} onClick={() => onRestore(null)}>Cancel restore</button>
              : <button type="button" class="am-btn am-btn-sm" disabled={off} onClick={() => fileRef.current?.click()} data-testid="st-restore-btn">Restore…</button>}
          </span>
        </Row>
      </>}
    </div>
  );
}

const STATE_TEXT = { not_connected: "Not connected", ready: "Set up, not tested yet", ok: "Connected", error: "Last message refused" } as const;
const CHANNEL_NAME: Record<string, string> = { sms: "SMS", whatsapp: "WhatsApp" };
const LINK_TEXT: Record<WhatsAppLinkState, string> = {
  off: "Not connected", unavailable: "Cannot start", starting: "Starting WhatsApp Web…", qr: "Scan the QR code", authenticating: "Linking…",
  ready: "Connected", disconnected: "Disconnected", failed: "Problem",
};
const HISTORY_TEXT: Partial<Record<DeliveryStatus, string>> = {
  pending: "Queued", retrying: "Retrying", sending: "Sending",
  submitted: "Submitted", sent: "Sent", delivered: "Delivered", failed: "Failed", expired: "Expired", skipped: "Not sent", interrupted: "Not confirmed",
};

function ConnectService({ ctx, save }: { ctx: Ctx; save: Save }) {
  const [cfg, setCfg] = useState<NotifyConfigDto | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [hist, setHist] = useState<NotifyHistoryItem[] | null>(null);
  const load = () => {
    api.notifyConfig().then((c) => { setCfg(c); setErr(null); }, (e) => setErr(errText(e)));
    api.notifyHistory().then((h) => setHist(h.items), () => setHist(null));
  };
  useEffect(() => { if (!ctx.locked) load(); }, [ctx.locked, ctx.s?.notifications.last_delivery?.created_at]);
  return (
    <div class="st2-sub" id="st-connect" data-testid="st-connect">
      <h3 class="st2-h3">WhatsApp and SMS (administrator)</h3>
      {ctx.locked ? <p class="m-0 text-11 text-(color:--text-muted)">Only the laptop running the backend, or a device with the admin token, can connect the services.</p>
        : err ? <p class="am-error m-0 rounded-8 px-10 py-6 text-11" role="alert">{err}</p> : !cfg ? <p class="m-0 text-11">Loading…</p> : <>
        <WhatsAppService cfg={cfg} onChange={load} />
        <SmsService ctx={ctx} cfg={cfg} save={save} onSaved={(c) => { setCfg(c); ctx.reload?.(); }} onTested={load} />
        <p class="m-0 mt-8 text-11" data-testid="st-c-public">
          <b>Approval links:</b>{" "}
          {cfg.public.url ? <>the WhatsApp alert links to <code class="[overflow-wrap:anywhere]">{cfg.public.url}</code>
            {cfg.public.mode === "quick" && " (Cloudflare quick tunnel: a new address on every start, so links sent before a restart stop working)"}.
            Each link requires a paired phone or admin sign-in and works once, for {durationText(cfg.hold_timeout_s)}.</>
            : cfg.public.problem ? <span class="am-warn-text">{cfg.public.problem}</span>
            : cfg.public.mode === "quick" ? "starting the Cloudflare tunnel…"
            : <>off. Set <code>SHS_TUNNEL=quick</code> in backend\.env (and install cloudflared) to approve visitors from anywhere. Until then the alerts have no links and visitor requests cannot be approved (they expire, door closed).</>}
        </p>
        {cfg.public.url && (
          <div class="mt-4 flex flex-wrap items-center gap-8">
            <PairPhoneControl ctx={ctx} />
            <span class="text-10 text-(color:--text-muted)">Scan once so your phone never asks for SHS_ADMIN_TOKEN.</span>
          </div>
        )}
        {cfg.latest_error && <p class="m-0 mt-4 text-10 text-(color:--text-muted)" data-testid="st-c-error">Latest problem ({CHANNEL_NAME[cfg.latest_error.channel] ?? cfg.latest_error.channel}): {cfg.latest_error.detail ?? cfg.latest_error.status}</p>}
        {cfg.last_button_event && (
          <p class="m-0 mt-4 text-10" data-testid="st-c-button-outcome">
            <b>Latest button response:</b>{" "}
            {cfg.last_button_event.kind === "whatsapp_button_accepted"
              ? (cfg.last_button_event.action === "approve" ? "Approval received" : "Denial received")
              : cfg.last_button_event.kind === "whatsapp_button_refused" ? "Button tap refused"
              : cfg.last_button_event.kind === "whatsapp_button_failed" ? "Button action failed"
              : "Button test reply"}{" "}
            ({fmtFull(cfg.last_button_event.created_at * 1000)}): {cfg.last_button_event.message}
          </p>
        )}
        {hist && hist.length > 0 && (
          <ul class="m-0 mt-8 grid list-none gap-3 p-0" data-testid="st-c-history">
            {hist.slice(0, 8).map((h) => (
              <li key={h.id} class="flex min-w-0 items-center gap-8 text-10" data-status={h.status} title={h.label}>
                <span class={`am-outcome shrink-0 rounded-4 px-5 font-bold ${h.status === "delivered" ? "am-outcome-allow" : h.status === "failed" ? "am-outcome-deny" : "am-outcome-hold"}`}>
                  {h.status === "delivered" && h.read ? "Delivered · Read" : HISTORY_TEXT[h.status] ?? "Queued"}</span>
                <span class="shrink-0 tabular-nums text-(color:--text-muted)">{fmtFull(h.created_at * 1000)}</span>
                <span class="shrink-0">{CHANNEL_NAME[h.channel ?? "sms"] ?? "SMS"}</span>
                <span class="truncate">{h.event_type === "test" ? "Test message" : h.text}{h.error ? ` · ${h.error}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </>}
    </div>
  );
}

function WhatsAppService({ cfg, onChange }: { cfg: NotifyConfigDto; onChange: () => void }) {
  const [w, setW] = useState<WhatsAppDto>(cfg.whatsapp);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => setW(cfg.whatsapp), [cfg.whatsapp]);
  // while either bridge starts or waits for the QR code, ask for the state every 2 s
  const nb = w.native_buttons;
  const waiting = (w.state === "starting" || w.state === "qr" || w.state === "authenticating")
    || (!!nb?.enabled && (nb.state === "starting" || nb.state === "qr" || nb.state === "authenticating"));
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => api.whatsapp().then((x) => { setW(x); if (x.state === "ready" || x.native_buttons?.state === "ready") onChange(); }, () => {}), 2000);
    return () => clearInterval(t);
  }, [waiting]);
  const act = async (a: "connect" | "disconnect" | "reconnect") => {
    if (a === "disconnect" && !confirm("Disconnect WhatsApp? This computer is unlinked from your WhatsApp and alerts go by SMS only until you scan a new QR code.")) return;
    setBusy(a); setMsg(null);
    try { setW(await api.whatsappAction(a)); onChange(); } catch (e) { setMsg(errText(e)); }
    setBusy(null);
  };
  const actButtons = async (a: "reconnect" | "disconnect") => {
    if (a === "disconnect" && !confirm("Disconnect native WhatsApp buttons and reset the Baileys session to show a fresh QR code?")) return;
    setBusy(`btn-${a}`); setMsg(null);
    try { setW(await api.whatsappButtonsAction(a)); onChange(); } catch (e) { setMsg(errText(e)); }
    setBusy(null);
  };
  const testNative = async () => {
    setBusy("btn-test"); setMsg("Sending native button test…");
    try {
      const r = await api.whatsappNativeTest();
      setMsg(`Native test ${r.status} (door stays ${r.door}). Check your phone and tap APPROVE or DENY.`);
      onChange();
    } catch (e) { setMsg(errText(e)); }
    setBusy(null);
  };
  const test = async () => {
    setBusy("test"); setMsg("Sending…");
    try { setMsg(testText((await api.notifyTest("whatsapp")).results[0])[0]); onChange(); } catch (e) { setMsg(errText(e)); }
    setBusy(null);
  };
  const tone = w.state === "ready" ? "ok" : w.state === "failed" || w.state === "unavailable" || w.state === "disconnected" ? "bad" : "warn";
  const nbTone = !nb?.enabled ? "warn" : nb.state === "ready" ? "ok" : nb.state === "failed" || nb.state === "disconnected" || nb.state === "unavailable" ? "bad" : "warn";
  return (
    <div class="mb-10" data-testid="st-wa">
      <h4 class="m-0 mb-4 text-12 font-semibold">WhatsApp (main) · your own WhatsApp account</h4>
      <p class="m-0 mb-4 text-11" data-testid="st-wa-state" data-state={w.state}>
        <span class={`status-dot mr-6 inline-block h-8 w-8 rounded-full ${tone === "ok" ? "bg-ok text-ok" : tone === "bad" ? "bg-bad text-bad" : "bg-hold text-hold"}`} />
        <b>{LINK_TEXT[w.state]}</b>{w.linked_number && w.state === "ready" ? ` as ${w.linked_number}` : ""}
        {" · "}{STATE_TEXT[cfg.status.whatsapp_state]}{w.test_double && " · TEST DOUBLE (not WhatsApp)"}
        {w.error && w.state !== "ready" && <span class="block text-10 am-warn-text" data-testid="st-wa-error">{w.error}</span>}
      </p>
      {nb && (
        <div class="mb-6" data-testid="st-wa-native-buttons" data-state={nb.state}>
          <p class="m-0 mb-4 text-11">
            <span class={`status-dot mr-6 inline-block h-8 w-8 rounded-full ${nbTone === "ok" ? "bg-ok text-ok" : nbTone === "bad" ? "bg-bad text-bad" : "bg-hold text-hold"}`} />
            <b>Native APPROVE / DENY buttons ({nb.provider === "meta_cloud_api" ? "Cloud API" : "Baileys"}):</b>{" "}
            {!nb.enabled ? "Disabled (SHS_WHATSAPP_BUTTONS=0)" :
              nb.state === "ready" ? `Connected${nb.linked_number ? ` as ${nb.linked_number}` : ""}` :
              nb.state === "qr" ? "Waiting for QR scan" :
              nb.state === "starting" ? "Starting…" :
              nb.state === "off" ? "Not started" :
              nb.state === "disconnected" ? "Disconnected" :
              nb.state === "failed" ? "Failed" : nb.state}
            {nb.test_double && " · TEST DOUBLE"}
            {nb.error && nb.state !== "ready" && <span class="block text-10 am-warn-text">{nb.error}</span>}
            {nb.recipient_is_linked_account && nb.enabled && (
              <span class="block text-10 am-warn-text">
                Sender and administrator recipient use the same number (Message yourself): native quick-reply buttons often do not appear or send replies in self-chat. Link a second WhatsApp number on the buttons QR code.
              </span>
            )}
          </p>
          {nb.enabled && w.enabled && nb.provider !== "meta_cloud_api" && (
            <div class="mb-4 flex flex-wrap items-center gap-8">
              {nb.state !== "ready" && (
                <button type="button" class="am-btn am-btn-sm am-btn-primary" disabled={!!busy} onClick={() => actButtons("reconnect")} data-testid="st-wa-buttons-reconnect">
                  {busy === "btn-reconnect" ? "Reconnecting…" : "Reconnect buttons bridge"}</button>
              )}
              {nb.state === "ready" && (
                <button type="button" class="am-btn am-btn-sm" disabled={!!busy} onClick={testNative} data-testid="st-wa-native-test">
                  {busy === "btn-test" ? "Sending…" : "Send native button test"}</button>
              )}
              {(nb.session || nb.state === "disconnected" || nb.state === "failed" || nb.state === "ready" || nb.state === "qr") && (
                <button type="button" class="am-btn am-btn-sm am-btn-quiet" disabled={!!busy} onClick={() => actButtons("disconnect")} data-testid="st-wa-buttons-disconnect">
                  {busy === "btn-disconnect" ? "Resetting…" : "Disconnect & reset buttons QR"}</button>
              )}
            </div>
          )}
        </div>
      )}
      {w.state === "qr" && w.qr && (
        <div class="my-6 flex flex-wrap items-center gap-10" data-testid="st-wa-qr">
          <img src={w.qr} alt="WhatsApp QR code" width={180} height={180} class="rounded-8 bg-white p-6" style={{ width: "180px", height: "180px" }} />
          <ol class="m-0 max-w-[22rem] pl-16 text-11 leading-snug">
            <li>Open WhatsApp on the phone that will <b>send</b> the alerts (a second number is best).</li>
            <li>Settings (iPhone) or the three-dot menu (Android) &gt; <b>Linked devices</b> &gt; <b>Link a device</b>.</li>
            <li>Point the phone at this QR code. It changes every few seconds; keep this page open.</li>
          </ol>
        </div>
      )}
      {w.native_buttons?.state === "qr" && w.native_buttons.qr && (
        <div class="my-6 flex flex-wrap items-center gap-10" data-testid="st-wa-native-qr">
          <img src={w.native_buttons.qr} alt="Native WhatsApp buttons QR code" width={180} height={180} class="rounded-8 bg-white p-6" style={{ width: "180px", height: "180px" }} />
          <p class="m-0 max-w-[22rem] text-11">
            Scan this second QR with the WhatsApp account that will send native visitor alerts. It uses a separate linked device.
          </p>
        </div>
      )}
      <div class="flex flex-wrap items-center gap-8">
        {(w.state === "off" || w.state === "failed" || w.state === "disconnected" || w.state === "unavailable") && !w.session &&
          <button type="button" class="am-btn am-btn-sm am-btn-primary" disabled={!!busy || !w.enabled} onClick={() => act("connect")} data-testid="st-wa-connect">
            {busy === "connect" ? "Starting…" : "Connect (show QR code)"}</button>}
        {w.session && w.state !== "ready" &&
          <button type="button" class="am-btn am-btn-sm am-btn-primary" disabled={!!busy} onClick={() => act("reconnect")} data-testid="st-wa-reconnect">
            {busy === "reconnect" ? "Reconnecting…" : "Reconnect"}</button>}
        {w.state === "ready" &&
          <button type="button" class="am-btn am-btn-sm" disabled={!!busy || !cfg.status.whatsapp_ready} onClick={test} data-testid="st-wa-test"
            title={!cfg.status.whatsapp_ready ? "Add your phone number in Notification details" : "Sends a test message to your phone number"}>
            {busy === "test" ? "Sending…" : "Send WhatsApp test"}</button>}
        {(w.session || w.state === "qr" || w.state === "ready") &&
          <button type="button" class="am-btn am-btn-sm am-btn-quiet" disabled={!!busy} onClick={() => act("disconnect")} data-testid="st-wa-disconnect">
            {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}</button>}
        {msg && <span class="text-11" data-testid="st-wa-msg">{msg}</span>}
      </div>
      <p class="m-0 mt-4 text-10 text-(color:--text-muted)">
        Unofficial: works like WhatsApp Web on this computer. WhatsApp may unlink it or restrict a number that sends automated messages.
        The login stays on this computer (backend\data\whatsapp-session).</p>
    </div>
  );
}

function SmsService({ ctx, cfg, save, onSaved, onTested }: {
  ctx: Ctx; cfg: NotifyConfigDto; save: Save; onSaved: (c: NotifyConfigDto) => void; onTested: () => void;
}) {
  const [f, setF] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<TextBeeCheckDto | null>(null);
  const [checkErr, setCheckErr] = useState<string | null>(null);
  const input = (k: string, label: string, placeholder: string, type: "text" | "password" = "text") => (
    <Field label={label} htmlFor={`st-c-${k}`}>
      <input id={`st-c-${k}`} class={fieldClass(false)} type={type as "text"} autoComplete="off" spellcheck={false} maxLength={200} placeholder={placeholder}
        value={f[k] ?? ""} data-testid={`st-c-${k}`} onInput={(e) => setF((x) => ({ ...x, [k]: (e.target as HTMLInputElement).value }))} />
    </Field>
  );
  const st = cfg.status, tb = cfg.textbee;
  const dirty = Object.values(f).some((v) => v !== "");
  const submit = () => save("connect", "TextBee SMS service", () => {
    const body: Record<string, string | boolean> = {};
    for (const [k, v] of Object.entries(f)) if (v !== "") body[k] = v.trim();
    if (body.textbee_api_key && !tb.enabled) body.textbee_enabled = true;
    return api.setNotifyConfig(body as Parameters<typeof api.setNotifyConfig>[0]);
  }, (c) => { setF({}); setCheck(null); setCheckErr(null); setMsg(null); onSaved(c); });
  const disconnect = () => {
    if (!confirm("Disconnect TextBee SMS backup? This removes the saved API key and Device ID from backend/.env.")) return;
    return save("disconnect_sms", "TextBee disconnected", () =>
      api.setNotifyConfig({ textbee_api_key: "", textbee_device_id: "", textbee_enabled: false }),
    (c) => { setF({}); setCheck(null); setCheckErr(null); setMsg(null); onSaved(c); });
  };
  const test = async () => {
    setMsg("Sending test SMS…");
    try { setMsg(testText((await api.notifyTest("sms")).results[0])[0]); onTested(); } catch (e) { setMsg(errText(e)); }
  };
  const checkNow = async () => {
    setChecking(true);
    setCheckErr(null);
    try {
      const r = await api.textbeeCheck();
      setCheck(r);
      onTested();
    } catch (e) {
      setCheckErr(errText(e));
    }
    setChecking(false);
  };
  const liveCheck = check ?? tb.check;
  const connStatus: "CONNECTED" | "DISCONNECTED" | "ERROR" =
    !tb.enabled || !tb.api_key_set ? "DISCONNECTED"
      : checkErr || liveCheck?.ok === false || st.sms_state === "error" ? "ERROR"
      : liveCheck?.ok === true || st.sms_state === "ok" ? "CONNECTED"
      : "DISCONNECTED";
  const lastText = checkErr ? `Error: ${checkErr}` : liveCheck ? `${liveCheck.ok ? "OK" : "Problem"}: ${liveCheck.detail}` : null;
  const devices = liveCheck?.device_list ?? [];
  return (
    <div data-testid="st-sms">
      <div class="mb-4 flex flex-wrap items-center gap-8">
        <h4 class="m-0 text-12 font-semibold">SMS backup (TextBee · your Android phone)</h4>
        <State ok={connStatus === "CONNECTED" ? true : connStatus === "ERROR" ? false : null}>{connStatus}</State>
        <span class="ml-auto"><Toggle label="TextBee SMS enabled" checked={tb.enabled} busy={ctx.busy === "textbee_enabled"}
          onChange={(v) => save("textbee_enabled", `TextBee SMS ${v ? "on" : "off"}`, () => api.setNotifyConfig({ textbee_enabled: v }), onSaved)} /></span>
      </div>
      <p class="m-0 mb-6 text-11" data-testid="st-c-state">
        SMS: <b>{!tb.enabled ? "Turned off" : STATE_TEXT[st.sms_state]}</b>
        {tb.enabled && !st.sms_on && " · SMS backup switched off in Notification details"}
        {tb.enabled && !tb.api_key_set && <span class="block text-10 am-warn-text" data-testid="st-c-missing">Needs the TextBee API key (TextBee dashboard → API keys).</span>}
        {tb.queued > 0 && <span class="block text-10" data-testid="st-c-queued">{tb.queued} alert(s) waiting to be sent (no internet or WhatsApp not connected); they are retried automatically.</span>}
      </p>
      <div class="st2-cfg grid gap-8">
        {input("textbee_api_key", `TextBee API key${tb.api_key_set ? " (saved)" : ""}`, tb.api_key_set ? "Saved · type to replace" : "From the TextBee dashboard (API keys)", "password")}
        {input("textbee_device_id", `Device ID (optional)${tb.device_id_set ? ` (saved, …${tb.device_id_tail ?? ""})` : ""}`,
          tb.device_id_set ? "Saved · type to replace" : "TextBee dashboard → Devices; empty = default phone", "password")}
      </div>
      <div class="mt-8 flex flex-wrap items-center gap-8">
        <button type="button" class="am-btn am-btn-sm am-btn-primary" disabled={!dirty || !!ctx.busy} onClick={submit} data-testid="st-c-save">
          {ctx.busy === "connect" ? "Saving…" : "Save"}</button>
        <button type="button" class="am-btn am-btn-sm" disabled={!tb.api_key_set || checking} onClick={checkNow} data-testid="st-c-check-textbee"
          title="Verifies the API key and lists registered Android phones (sends nothing)">
          {checking ? "Testing…" : "Test Connection"}</button>
        <button type="button" class="am-btn am-btn-sm" disabled={!st.sms} onClick={test} data-testid="st-c-test-sms"
          title={!st.sms_service ? "Save the TextBee API key first" : !st.phone ? "Add your phone number in Notification details" : undefined}>
          Send Test SMS</button>
        {(tb.api_key_set || tb.device_id_set) && (
          <button type="button" class="am-btn am-btn-sm am-btn-quiet" disabled={!!ctx.busy} onClick={disconnect} data-testid="st-c-disconnect-sms">
            {ctx.busy === "disconnect_sms" ? "Disconnecting…" : "Disconnect"}</button>
        )}
      </div>
      {lastText && <p class="m-0 mt-4 text-11" data-testid="st-c-textbee-check">Device: {lastText}</p>}
      {devices.length > 0 && (
        <ul class="m-0 mt-4 grid list-none gap-2 p-0 text-10 text-(color:--text-muted)" data-testid="st-c-textbee-devices">
          {devices.map((d, i) => (
            <li key={`${d.name}-${i}`}>
              • {d.name}{d.id_tail ? ` (…${d.id_tail})` : ""} · {d.enabled === false ? "disabled" : "enabled"}{d.last_seen ? ` · last seen ${d.last_seen}` : ""}
            </li>
          ))}
        </ul>
      )}
      {msg && <p class="m-0 mt-4 text-11" data-testid="st-c-sms-test">{msg}</p>}
      <p class="m-0 mt-6 text-10 text-(color:--text-muted)" data-testid="st-c-webhook">
        Sends an SMS automatically only when WhatsApp fails or is disconnected (deduplicated per request). Leaves from the SIM of your Android phone running TextBee.
      </p>
    </div>
  );
}

function MoreAlerts({ ctx, onSave }: { ctx: Ctx; onSave: (key: string, label: string, c: Partial<AlertPrefsDto>) => void }) {
  const p = ctx.s?.alerts;
  const off = !p || ctx.locked;
  const sw = (key: "notify_hold" | "notify_manual_override" | "notify_guests" | "notify_access_granted", title: string) => (
    <Row title={<span class="text-11">{title}</span>} testid={`st-${key}`}>
      <Toggle label={`Alert: ${title}`} checked={!!p?.[key]} disabled={off} busy={ctx.busy === key} onChange={(v) => onSave(key, `${title} alerts ${v ? "on" : "off"}`, { [key]: v })} />
    </Row>
  );
  return (
    <div class="st2-sub">
      <h3 class="st2-h3">More alert types</h3>
      {!p ? <Unknown ctx={ctx} /> : <>
        {sw("notify_hold", "Access on HOLD (approval needed)")}
        {sw("notify_manual_override", "Manual override unlock")}
        {sw("notify_guests", "Visitors and guests")}
        {sw("notify_access_granted", "Every entry granted")}
        <Row title={<span class="text-11">Other analysis alerts</span>} testid="st-security_alert_level">
          <Select label="Analysis alerts" testid="st-alert-level-select" value={p.security_alert_level} disabled={off}
            options={(p.levels as AlertLevel[]).map((l) => ({ value: l, label: ALERT_LEVEL_TEXT[l].label }))}
            onChange={(v) => onSave("level", `analysis alerts ${ALERT_LEVEL_TEXT[v as AlertLevel].label}`, { security_alert_level: v as AlertLevel })} />
        </Row>
        <Row title={<span class="text-11">Repeat limit (same alert once per)</span>} testid="st-cooldown">
          <Select label="Repeat limit" testid="st-cooldown-select" value={String(p.cooldown_seconds)} disabled={off}
            options={choices(COOLDOWN_CHOICES, p.cooldown_seconds).map((n) => ({ value: String(n), label: durationText(n) }))}
            onChange={(v) => onSave("cooldown", `repeat limit ${durationText(Number(v))}`, { cooldown_seconds: Number(v) })} />
        </Row>
      </>}
    </div>
  );
}

function AdminToken({ ctx }: { ctx: Ctx }) {
  const [hasToken, setHasToken] = useState(!!getAdminToken());
  if (ctx.local) return null;
  return (
    <Row title="Admin token in this browser" testid="st-tab-token" sub={hasToken ? "Kept until the tab closes" : "Asked for on the first change"}>
      {hasToken && <button type="button" class="am-btn am-btn-sm am-btn-quiet" onClick={() => { setAdminToken(null); setHasToken(false); }}>Forget</button>}
      {!hasToken && <button type="button" class="am-btn am-btn-sm" disabled={ctx.locked} onClick={() => api.adminCheck().then(() => setHasToken(!!getAdminToken()), () => undefined)}>Enter token…</button>}
    </Row>
  );
}

function StatusRows({ ctx }: { ctx: Ctx }) {
  const [aiOpen, setAiOpen] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const runTest = async () => {
    setTesting(true);
    try {
      const r = await api.intelTest();
      const parts = [r.chat.ok ? `answered in ${r.chat.ms} ms` : `failed: ${r.chat.error}`];
      if (r.embeddings) parts.push(r.embeddings.ok ? `embeddings OK (${r.embeddings.dim} dims)` : `embeddings failed: ${r.embeddings.error}`);
      setTestMsg(`Test: ${parts.join(" · ")}`);
      api.intelStatus().then(setAi, () => undefined);
    } catch (e) {
      setTestMsg(`Test not run: ${errText(e)}`);
    }
    setTesting(false);
  };
  const [ai, setAi] = useState<IntelStatusDto | null>(null);
  const reloadAi = () => api.intelStatus().then(setAi, () => setAi(null));
  const [health, setHealth] = useState<SystemHealthDto | null>(null);
  const [logs, setLogs] = useState<SystemLogsDto | null | "open">(null);
  const [logErr, setLogErr] = useState<string | null>(null);
  useEffect(() => {
    if (ctx.error) return;
    const load = () => {
      api.intelStatus().then(setAi, () => setAi(null));
      api.systemHealth().then(setHealth, () => setHealth(null));
    };
    load();
    const t = window.setInterval(load, 15000);
    return () => window.clearInterval(t);
  }, [ctx.error, ctx.s]);
  const openLogs = async () => {
    setLogs("open");
    setLogErr(null);
    try {
      setLogs(await api.systemLogs());
    } catch (e) {
      setLogErr(errText(e));
    }
  };
  if (ctx.error) return null;
  const llm = ai?.llm;
  const kb = ai?.knowledge_base;
  const net = health?.network;
  return (
    <>
      {aiOpen && <AiSettingsDialog onClose={() => { setAiOpen(false); reloadAi(); }} onSaved={(t) => ctx.toast?.(t)} />}
      <Row title="AI model" testid="st-ai-model"
        sub={!ai ? "Loading…" : llm?.configured
          ? <>{llm.model} · {llm.kind}{llm.sends_names ? "" : " · names replaced by labels"}
            {llm.last_error ? <span class="am-warn-text"> · last call failed: {llm.last_error}. Rule-based summaries are used.</span>
              : llm.last_ok ? " · last call OK" : " · not called yet"}
            {testMsg && <span class="block" data-testid="st-ai-test">{testMsg}</span>}</>
          : "Off: rule-based summaries. Use Configure to connect an AI model."}>
        {ai && llm?.configured && <button type="button" class="am-btn am-btn-sm shrink-0" disabled={testing || ctx.locked} onClick={runTest}
          title="Sends one fixed test sentence (no recorded data) to the provider">{testing ? "Testing…" : "Test"}</button>}
        {ai && !llm?.configured && <State ok={null}>Off</State>}
        <button type="button" class="am-btn am-btn-sm shrink-0" disabled={ctx.locked} onClick={() => setAiOpen(true)} data-testid="st-ai-configure">Configure…</button>
      </Row>
      <Row title="Knowledge base (RAG)" testid="st-kb"
        sub={!kb ? "Loading…" : <>{`${kb.documents} documents · ${kb.chunks} chunks · ${kb.embedder ?? "not indexed"}${ai?.retrieval_eval ? ` · retrieval hit@3 ${Math.round(ai.retrieval_eval.hit_at_3 * 100)}%` : ""}`}
          {kb.embed_error && <span class="am-warn-text"> · neural embeddings failed ({kb.embed_error}); local index in use</span>}</>}>
        {kb && <State ok={kb.chunks > 0}>{kb.chunks > 0 ? "Indexed" : "Empty"}</State>}
      </Row>
      <Row title="Network" testid="st-network"
        sub={!net ? "Loading…" : `${net.scheme.toUpperCase()} · ${net.lan_ready ? `LAN access on: ${net.allowed_hosts.filter((h) => !["127.0.0.1", "localhost", "::1"].includes(h)).join(", ")}` : "this computer only"}${net.lan_addresses.length ? ` · laptop IP ${net.lan_addresses.join(", ")}` : ""} · other devices need the token`}>
        {net && <State ok={net.scheme === "https" ? true : null}>{net.scheme === "https" ? "HTTPS" : "HTTP"}</State>}
      </Row>
      <Row title="System health" testid="st-health"
        sub={!health ? "Loading…" : `Database ${health.database ? "OK" : "ERROR"} · face recognition ${health.face_recognition ? "running" : "not running"} · up ${durationText(health.uptime_s)}`}>
        <button type="button" class="am-btn am-btn-sm shrink-0" onClick={openLogs}>Logs</button>
      </Row>
      {logs !== null && (
        <Modal title="System logs" icon="fileChartColumn" wide onClose={() => setLogs(null)}>
          {logErr ? <p class="am-error m-0 rounded-8 px-10 py-6 text-12" role="alert">{logErr}</p>
            : logs === "open" ? <p class="m-0 text-12 text-(color:--text-muted)">Loading…</p>
            : (
              <div class="flex max-h-[65vh] flex-col gap-12 overflow-y-auto pr-4 text-11" data-testid="st-logs">
                <section>
                  <div class="text-12 font-semibold">Audit trail</div>
                  <p class="m-0 mt-2 text-10 text-(color:--text-muted)">Admin changes and every AI agent tool call. Refused calls are attempts outside the agent's allow-list.</p>
                  <ul class="m-0 mt-6 flex list-none flex-col gap-3 p-0">
                    {logs.audit.length === 0 && <li class="text-(color:--text-muted)">No entries yet.</li>}
                    {logs.audit.map((a) => (
                      <li key={a.id} class="flex gap-8">
                        <span class="shrink-0 tabular-nums text-(color:--text-muted)">{fmtFull(a.created_at * 1000)}</span>
                        <span class={a.outcome === "ok" ? "" : "text-[#ffc53d]"}>{a.actor} · {a.action}{a.target ? ` · ${a.target}` : ""} · {a.outcome}{a.detail ? ` · ${a.detail}` : ""}</span>
                      </li>
                    ))}
                  </ul>
                </section>
                <section>
                  <div class="text-12 font-semibold">System warnings</div>
                  <ul class="m-0 mt-6 flex list-none flex-col gap-3 p-0">
                    {logs.system.length === 0 && <li class="text-(color:--text-muted)">No warnings.</li>}
                    {logs.system.map((e) => (
                      <li key={e.id} class="flex gap-8">
                        <span class="shrink-0 tabular-nums text-(color:--text-muted)">{fmtFull(e.created_at * 1000)}</span>
                        <span>{e.message}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}
        </Modal>
      )}
    </>
  );
}
