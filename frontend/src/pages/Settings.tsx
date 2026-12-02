/**
 * Page 6 - Settings: six simple sections and one collapsed Advanced Settings area.
 *
 *   Access Control · Camera · Notifications (SMS by MSG91, Email) · Alert Preferences · Admin & Security · System
 *
 * Every control saves through the backend and shows the value the backend returned (nothing is assumed). Technical
 * values (thresholds, backup, MSG91 / SMTP connection, webhook, AI model, logs) are only inside Advanced Settings.
 * No control here decides access: AccessEngine alone decides ALLOW / DENY / HOLD, and only it unlocks the virtual door.
 * MSG91 / SMTP credentials stay in backend/.env: the page can replace them but never reads them back.
 */
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { api, checkHealth, offlineHelp, saveFile, subscribeEvents, type HealthDto } from "../api/client";
import { getAdminToken, setAdminToken } from "../api/admin";
import type { AlertLevel, AlertPrefsDto, IntelStatusDto, NotifyConfigDto, NotifyHistoryItem, NotifyMethod, SettingsDto, SystemHealthDto,
  SystemLogsDto, SystemSettingKey } from "../api/types";
import { Card, errText } from "../access/shared";
import { Modal, Toasts, Toggle, useToasts } from "../access/ui";
import { OverrideDialog } from "../access/sections";
import { AiSettingsDialog, ProfileDialog, publishProfile, useProfile } from "../settings/ProfileAndAi";
import { Field, fieldClass } from "../settings/Field";
import { fmtFull } from "../events/logic";
import { useClock, type Theme } from "../lib/hooks";
import { getCameraDevice, setCameraDevice } from "../live/cameraDevice";
import { ALERT_LEVEL_TEXT, choices, COOLDOWN_CHOICES, deliveryText, durationText, emailError, normalizePhone, phoneError, RELOCK_CHOICES,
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

  return (
    <>
      {d.error && (
        <p class="st2-offline am-error m-0 rounded-8 px-10 py-6 text-11" role="alert" data-testid="st-basis">
          Backend offline: settings can't be loaded or changed. <span data-testid="st-offline-help">{d.error === "Backend offline" ? offlineHelp() : d.error}</span>
        </p>
      )}
      <AccessCard ctx={ctx} onSave={(key, label, c) => save(key, label, () => api.updateAccessSettings(c), (r) => { d.setData((x) => (x ? { ...x, access: r } : x)); d.load(); })}
        onOverride={() => setOverride(true)}
        onLock={() => save("lock", "virtual door locked", () => api.lockDoor(), (door) => d.setData((x) => (x ? { ...x, door } : x)))} />
      {override && (
        <OverrideDialog seconds={s?.access.auto_relock_enabled ? s.access.relock_seconds : null} onClose={() => setOverride(false)}
          onDone={(msg) => { toasts.push("ok", msg, 9000); d.load(); }} />
      )}
      <CameraCard ctx={ctx} onDevice={(label) => toasts.push("ok", `Saved in this browser: ${label}. Live Monitoring uses it the next time the camera starts.`)} />
      <NotifyCard ctx={ctx} save={save} onConnect={openConnect} onTested={(text, tone) => toasts.push(tone, text, 12000)} />
      <AlertsCard ctx={ctx} onSave={saveAlerts} />
      <AdminCard ctx={ctx} />
      <SystemCard ctx={ctx} theme={theme} onThemeChange={(t) => { onThemeChange(t); toasts.push("ok", `Saved in this browser: ${t === "dark" ? "Dark" : "Light"} theme`); }} />
      <Advanced ctx={ctx} open={advanced} onToggle={() => setAdvanced((x) => !x)} focusConnect={focusConnect} save={save} onSaveAlerts={saveAlerts}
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
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}

/* ------------------------------------------------------------------ building blocks */

function SCard({ cls, icon, title, sub, delay, ctx, right, children }: {
  cls: string; icon: IconName; title: string; sub: string; delay: number; ctx: Ctx; right?: ComponentChildren; children: ComponentChildren;
}) {
  return (
    <Card label={title} class={`${cls} st2-card flex flex-col px-16 pt-7 pb-6`} delay={delay}>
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

function AccessCard({ ctx, onSave, onOverride, onLock }: {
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
    <SCard cls="st2-access" icon="shieldCheck" title="Access Control" sub="Face recognition and door access" delay={60} ctx={ctx}>
      <Row title={<span class="flex items-center gap-8 whitespace-nowrap"><Icon name="scanFace" size="1rem" class="text-(color:--text-muted)" />Face Recognition</span>} testid="st-face"
        sub={a && !a.face_access_enabled ? "Off: recognised people wait for your approval" : undefined}>
        <Toggle label="Face Recognition access" checked={!!a?.face_access_enabled} disabled={off} busy={ctx.busy === "face"}
          onChange={(v) => onSave("face", `Face Recognition ${v ? "on" : "off"}`, { face_access_enabled: v })} />
      </Row>
      <Row title={<span class="flex items-center gap-8 whitespace-nowrap"><Icon name="lock" size="1rem" class="text-(color:--text-muted)" />Manual Override</span>} testid="st-override"
        sub={a && !a.manual_override_enabled ? "Off: nobody can open the door by hand" : undefined}>
        {doorChip}
        <Toggle label="Manual Override" checked={!!a?.manual_override_enabled} disabled={off} busy={ctx.busy === "manual"}
          onChange={(v) => onSave("manual", `Manual Override ${v ? "on" : "off"}`, { manual_override_enabled: v })} />
      </Row>
      <Row title={<span class="flex items-center gap-8 whitespace-nowrap"><Icon name="refreshCw" size="1rem" class="text-(color:--text-muted)" />Automatic Relock</span>} testid="st-relock"
        sub={a && !a.auto_relock_enabled ? <span class="am-warn-text">Off: the door stays open until locked</span> : undefined}>
        {a?.auto_relock_enabled && (
          <Select label="Relock duration" testid="st-relock-seconds" value={String(a.relock_seconds)} disabled={off || ctx.busy === "secs"}
            options={choices(RELOCK_CHOICES, a.relock_seconds).map((n) => ({ value: String(n), label: `${n} sec` }))}
            onChange={(v) => onSave("secs", `relock after ${v} sec`, { relock_seconds: Number(v) })} />
        )}
        <Toggle label="Automatic Relock" checked={!!a?.auto_relock_enabled} disabled={off} busy={ctx.busy === "relock"}
          onChange={(v) => onSave("relock", `Automatic Relock ${v ? "on" : "off"}`, { auto_relock_enabled: v })} />
      </Row>
    </SCard>
  );
}

/* ------------------------------------------------------------------ B. Camera */

function CameraCard({ ctx, onDevice }: { ctx: Ctx; onDevice: (label: string) => void }) {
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
    <SCard cls="st2-camera" icon="camera" title="Camera" sub="Select your camera" delay={90} ctx={ctx}>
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
      <div class="mt-10 flex items-center gap-8 text-12" data-testid="st-camera-live">
        <span class={`status-dot inline-block h-9 w-9 rounded-full ${!c ? "bg-hold text-hold" : connected ? "bg-ok text-ok" : "bg-bad text-bad"}`} />
        {!c ? <Unknown ctx={ctx} /> : connected ? "Camera Connected" : "Camera Disconnected"}
        {c && !connected && <span class="text-10 text-(color:--text-muted)">· Live Monitoring connects it</span>}
      </div>
    </SCard>
  );
}

/* ------------------------------------------------------------------ C. Notifications */

function NotifyCard({ ctx, save, onConnect, onTested }: {
  ctx: Ctx; save: Save; onConnect: () => void; onTested: (text: string, tone: "ok" | "warn" | "bad") => void;
}) {
  const now = useClock().getTime();
  const profile = useProfile();
  const n = ctx.s?.notifications;
  const saved = ctx.s?.alerts.method;
  const [name, setName] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [method, setMethod] = useState<NotifyMethod | null>(null);
  const [testing, setTesting] = useState(false);
  // shown values: what the user is typing, else what the backend saved
  const vName = name ?? profile?.name ?? "";
  const vPhone = phone ?? (profile ? profile.phone || "+91 " : "");
  const vEmail = email ?? profile?.email ?? "";
  const vMethod = method ?? saved ?? "sms";
  const pErr = phoneError(vPhone.trim() === "+91" ? "" : vPhone);
  const eErr = emailError(vEmail);
  const needPhone = vMethod !== "email" && !normalizePhone(vPhone);
  const needEmail = vMethod !== "sms" && !vEmail.trim();
  const dirty = name !== null || phone !== null || email !== null || (method !== null && method !== saved);
  const invalid = !!pErr || !!eErr || vName.trim().length > 80 || needPhone || needEmail;
  const svc = serviceText(n?.status);

  const saveAll = () => save("notify", "your notification details", async () => {
    const p = await api.updateProfile({ name: vName.trim(), phone: normalizePhone(vPhone) ?? "", email: vEmail.trim() });
    publishProfile(p);
    const a = vMethod !== saved ? await api.updateAlertPrefs({ method: vMethod }) : null;
    return a;
  }, () => {
    setName(null); setPhone(null); setEmail(null); setMethod(null);
    ctx.reload?.();
  });
  const test = async () => {
    if (testing) return;
    setTesting(true);
    try {
      const r = await api.notifyTest();
      for (const x of r.results) {
        const ch = x.channel === "email" ? "Email" : "SMS";
        if (x.status === "submitted") onTested(`Test ${ch} submitted${x.channel === "sms" ? " to MSG91" : " to the mail server"}. Not confirmed as delivered yet.`, "ok");
        else if (x.status === "delivered") onTested(`Test ${ch} delivered.`, "ok");
        else if (x.status === "not_configured") onTested(`Test ${ch} not sent: notification service needs to be connected.`, "warn");
        else onTested(`Test ${ch} failed: ${x.errors?.join(" · ") ?? "not sent"}`, "bad");
      }
      ctx.reload?.();
    } catch (e) {
      onTested(`Test not sent: ${errText(e)}`, "bad");
    }
    setTesting(false);
  };
  const off = !n || ctx.locked;
  return (
    <SCard cls="st2-notify" icon="bell" title="Notifications" sub="Alerts by SMS and email" delay={120} ctx={ctx}
      right={<Seg label="Notification method" testid="st-n-method" value={vMethod} disabled={off}
        options={[["sms", "SMS"], ["email", "Email"], ["both", "SMS + Email"]]} onChange={(v) => setMethod(v)} />}>
      <div class="st2-details grid gap-8" data-testid="st-notify-form">
        <Field label="Your name" htmlFor="st-n-name">
          <input id="st-n-name" data-testid="st-n-name" class={fieldClass(false)} maxLength={80} placeholder="Homeowner name" autoComplete="name" value={vName} disabled={off}
            onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        </Field>
        <Field label="Phone number" htmlFor="st-n-phone" error={pErr}>
          <input id="st-n-phone" data-testid="st-n-phone" class={fieldClass(false)} type="tel" inputMode="tel" maxLength={20} placeholder="+91 98123 45678" autoComplete="tel"
            value={vPhone} disabled={off} onInput={(e) => setPhone((e.target as HTMLInputElement).value)} />
        </Field>
        <Field label="Email address" htmlFor="st-n-email" error={eErr}>
          <input id="st-n-email" data-testid="st-n-email" class={fieldClass(false)} type="email" maxLength={120} placeholder="you@example.com" autoComplete="email"
            value={vEmail} disabled={off} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
        </Field>
      </div>
      <div class="mt-8 flex flex-wrap items-center gap-8">
        <button type="button" class="am-btn am-btn-sm am-btn-primary" data-testid="st-n-save" disabled={off || !dirty || invalid || ctx.busy === "notify"}
          title={needPhone ? "SMS needs your phone number" : needEmail ? "Email needs your email address" : undefined} onClick={saveAll}>
          {ctx.busy === "notify" ? "Saving…" : "Save & Connect"}</button>
        <button type="button" class="am-btn am-btn-sm" data-testid="st-n-test" disabled={off || testing || dirty || !n?.status.ready} onClick={test}
          title={dirty ? "Save first" : !n?.status.ready ? "Notification service needs to be connected" : "Sends one test message by the chosen method"}>
          <Icon name="arrowRight" size="0.8rem" /> {testing ? "Sending…" : "Send Test Message"}</button>
      </div>
      <div class="mt-auto flex min-w-0 flex-wrap items-center gap-x-6 pt-6 text-11" data-testid="st-n-status">
        <span class={`status-dot inline-block h-8 w-8 shrink-0 rounded-full ${svc.tone === "ok" ? "bg-ok text-ok" : svc.tone === "bad" ? "bg-bad text-bad" : "bg-hold text-hold"}`} />
        <span class="shrink-0">{svc.text}</span>
        {n && svc.connect && (
          <button type="button" class="am-link shrink-0 cursor-pointer border-0 bg-transparent p-0 text-11 font-semibold" data-testid="st-n-connect"
            disabled={ctx.locked} onClick={onConnect}>Connect Service</button>
        )}
        {n && !svc.connect && <span class="ml-auto min-w-0 truncate text-10 text-(color:--text-muted)" data-testid="st-last-delivery">{deliveryText(n.last_delivery, now)}</span>}
      </div>
    </SCard>
  );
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
  const [open, setOpen] = useState(false);
  const off = !p || ctx.locked;
  const on = CATEGORIES.filter(([k]) => p?.[k]).length;
  return (
    <SCard cls="st2-alerts" icon="shieldAlert" title="Alert Preferences" sub="Choose what alerts you want" delay={150} ctx={ctx}>
      <Row title={<span class="flex items-center gap-8"><Icon name="bell" size="1rem" class="text-(color:--text-muted)" />Security Alerts</span>} testid="st-alerts-main"
        sub={!p ? <Unknown ctx={ctx} /> : p.alerts_enabled ? `${on} of ${CATEGORIES.length} alert types on` : "Off: events are still recorded in the app"}>
        <button type="button" class="am-btn am-btn-sm shrink-0" aria-expanded={open} aria-controls="st-alert-types" data-testid="st-alerts-expand"
          disabled={!p} onClick={() => setOpen((x) => !x)}>{open ? "Hide types" : "Alert types"}
          <Icon name="chevronDown" size="0.75rem" class={`ml-4 transition-transform ${open ? "rotate-180" : ""}`} /></button>
        <Toggle label="Security Alerts" checked={!!p?.alerts_enabled} disabled={off} busy={ctx.busy === "alerts_enabled"}
          onChange={(v) => onSave("alerts_enabled", `Security Alerts ${v ? "on" : "off"}`, { alerts_enabled: v })} />
      </Row>
      {open && p ? (
        <div id="st-alert-types" class="st2-types grid" data-testid="st-alert-types">
          {CATEGORIES.map(([k, label]) => (
            <Row key={k} title={<span class="whitespace-nowrap text-11">{label}</span>} testid={`st-${k}`}>
              <Toggle label={`Alert: ${label}`} checked={!!p[k]} disabled={off || !p.alerts_enabled} busy={ctx.busy === k}
                onChange={(v) => onSave(k, `${label} alerts ${v ? "on" : "off"}`, { [k]: v })} />
            </Row>
          ))}
        </div>
      ) : (
        <p class="m-0 mt-2 text-11 text-(color:--text-muted)">Includes unknown faces, denied entries, repeated failed attempts, camera and system alerts.</p>
      )}
    </SCard>
  );
}

/* ------------------------------------------------------------------ E. Admin & Security */

function AdminCard({ ctx }: { ctx: Ctx }) {
  const p = useProfile();
  const [open, setOpen] = useState(false);
  const a = ctx.s?.admin;
  const token = !!getAdminToken();
  return (
    <SCard cls="st2-admin" icon="users" title="Admin & Security" sub="Manage your profile and access" delay={180} ctx={ctx}>
      <Row title={<span class="flex items-center gap-8"><Icon name="users" size="1rem" class="text-(color:--text-muted)" />Homeowner Profile</span>} testid="st-profile"
        sub={!p ? <Unknown ctx={ctx} /> : p.name ? `${p.name}${p.home ? ` · ${p.home}` : ""}` : "Not set yet"}>
        <button type="button" class="am-btn am-btn-sm shrink-0" disabled={!p || ctx.locked} onClick={() => setOpen(true)} data-testid="st-profile-edit">
          <Icon name="pencil" size="0.8rem" /> Edit</button>
      </Row>
      <Row title={<span class="flex items-center gap-8"><Icon name="keyRound" size="1rem" class="text-(color:--text-muted)" />Admin Access</span>} testid="st-local"
        sub={!a ? <Unknown ctx={ctx} /> : ctx.local ? "This laptop has full access" : ctx.locked ? "Changes are not possible from this device" : "This device needs the admin token for changes"}>
        {a && <State ok={ctx.local || token ? true : ctx.locked ? false : null}>{ctx.local ? "Full access" : token ? "Token entered" : ctx.locked ? "Locked" : "Token needed"}</State>}
      </Row>
      {open && <ProfileDialog onClose={() => { setOpen(false); ctx.reload?.(); }} onSaved={(t) => ctx.toast?.(t)} />}
    </SCard>
  );
}

/* ------------------------------------------------------------------ F. System */

function SystemCard({ ctx, theme, onThemeChange }: { ctx: Ctx; theme: Theme; onThemeChange: (t: Theme) => void }) {
  const [h, setH] = useState<HealthDto | null | undefined>(undefined);
  const offline = !!ctx.error;
  useEffect(() => {
    // while the page already knows the backend is offline, the header's back-off does the checking
    if (offline) { setH(null); return; }
    const load = () => checkHealth(4000).then(setH);
    load();
    const t = window.setInterval(load, 10000);
    return () => window.clearInterval(t);
  }, [offline]);
  const backend = h === undefined ? null : !!h;
  const database = h ? h.database !== false : h === null ? false : null;
  const allOk = backend && database && h?.recognition?.ready;
  const overall = backend === null ? "Checking…" : !backend ? "Backend offline" : !database ? "Database problem" : allOk ? "All Systems OK"
    : "Face recognition not running";
  return (
    <SCard cls="st2-system" icon="settings" title="System" sub="Theme and status" delay={210} ctx={{ ...ctx, error: null }}
      right={<span class={`flex shrink-0 items-center gap-6 text-12 font-semibold ${allOk ? "text-ok" : backend === false || database === false ? "text-bad" : "am-warn-text"}`}
        data-testid="st-overall"><Icon name={allOk ? "circleCheck" : "circleAlert"} size="1rem" /> {overall}</span>}>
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

function Advanced({ ctx, open, onToggle, focusConnect, save, onSaveAlerts, onSystem, onBackup, onRestore }: {
  ctx: Ctx; open: boolean; onToggle: () => void; focusConnect: number; save: Save;
  onSaveAlerts: (key: string, label: string, c: Partial<AlertPrefsDto>) => void;
  onSystem: (key: string, label: string, changes: Partial<Record<SystemSettingKey, number>>) => void;
  onBackup: () => void; onRestore: (file: File | null) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (open && focusConnect) setTimeout(() => ref.current?.querySelector("#st-connect")?.scrollIntoView({ block: "start", behavior: "smooth" }), 50);
  }, [focusConnect, open]);
  return (
    <section aria-label="Advanced Settings" class={`st2-advanced glass-card rise-in ${open ? "st2-advanced-open" : ""}`} style={{ "--d": "240ms" }} ref={ref}>
      <button type="button" class="st2-adv-toggle flex w-full cursor-pointer items-center gap-10 border-0 bg-transparent px-16 py-7 text-left text-13 font-semibold"
        aria-expanded={open} aria-controls="st-advanced-body" data-testid="st-advanced-toggle" onClick={onToggle}>
        <Icon name="chevronDown" size="1rem" class={`transition-transform ${open ? "rotate-180" : ""}`} /> Advanced Settings
        {!open && <span class="st2-adv-hint truncate text-11 font-normal text-(color:--text-muted)">Recognition, HOLD, snapshots, backup, notification service, AI</span>}
      </button>
      {open && (
        <div id="st-advanced-body" class="st2-adv-grid grid gap-12 px-16 pb-14" data-testid="st-advanced">
          <div class="grid min-w-0 content-start gap-12">
            <AdvSystem ctx={ctx} onSystem={onSystem} onBackup={onBackup} onRestore={onRestore} />
            <MoreAlerts ctx={ctx} onSave={onSaveAlerts} />
          </div>
          <div class="grid min-w-0 content-start gap-12">
            <ConnectService ctx={ctx} save={save} />
            <div class="st2-sub"><h3 class="st2-h3">AI, network and health</h3><AdminToken ctx={ctx} /><StatusRows ctx={ctx} /></div>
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

const STATE_TEXT = { not_connected: "Not connected", ready: "Saved, not tested yet", ok: "Connected", error: "Last message refused" } as const;

function ConnectService({ ctx, save }: { ctx: Ctx; save: Save }) {
  const [cfg, setCfg] = useState<NotifyConfigDto | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [hist, setHist] = useState<NotifyHistoryItem[] | null>(null);
  const [check, setCheck] = useState<string | null>(null);
  const load = () => {
    api.notifyConfig().then((c) => { setCfg(c); setErr(null); }, (e) => setErr(errText(e)));
    api.notifyHistory().then((h) => setHist(h.items), () => setHist(null));
  };
  useEffect(() => { if (!ctx.locked) load(); }, [ctx.locked, ctx.s?.notifications.last_delivery?.created_at]);
  const input = (k: string, label: string, placeholder: string, type: "text" | "password" | "number" = "text") => (
    <Field label={label} htmlFor={`st-c-${k}`}>
      <input id={`st-c-${k}`} class={fieldClass(false)} type={type as "text"} autoComplete="off" spellcheck={false} maxLength={200} placeholder={placeholder}
        value={f[k] ?? ""} data-testid={`st-c-${k}`} onInput={(e) => setF((x) => ({ ...x, [k]: (e.target as HTMLInputElement).value }))} />
    </Field>
  );
  const dirty = Object.values(f).some((v) => v !== "");
  const submit = () => save("connect", "notification service", () => {
    const body: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(f)) if (v !== "") body[k] = k === "smtp_port" ? Number(v) : v.trim();
    return api.setNotifyConfig(body as Parameters<typeof api.setNotifyConfig>[0]);
  }, (c) => { setCfg(c); setF({}); ctx.reload?.(); });
  const st = cfg?.status;
  return (
    <div class="st2-sub" id="st-connect" data-testid="st-connect">
      <h3 class="st2-h3">Notification service (administrator)</h3>
      {ctx.locked ? <p class="m-0 text-11 text-(color:--text-muted)">Only the laptop running the backend, or a device with the admin token, can connect the service.</p>
        : err ? <p class="am-error m-0 rounded-8 px-10 py-6 text-11" role="alert">{err}</p> : !cfg || !st ? <p class="m-0 text-11">Loading…</p> : <>
        <p class="m-0 mb-6 text-11" data-testid="st-c-state">
          SMS (MSG91): <b>{STATE_TEXT[st.sms_state]}</b> · Email: <b>{STATE_TEXT[st.email_state]}</b>
          {cfg.latest_error && <span class="block text-10 text-(color:--text-muted)" data-testid="st-c-error">Latest problem: {cfg.latest_error.detail ?? cfg.latest_error.status}</span>}
        </p>
        <div class="st2-cfg grid gap-8">
          {input("msg91_authkey", `MSG91 auth key${cfg.msg91.authkey_set ? " (saved)" : ""}`, cfg.msg91.authkey_set ? "Saved · type to replace" : "From the MSG91 panel (Authkey)", "password")}
          {input("msg91_template_id", "MSG91 alert template ID", cfg.msg91.template_id ?? "Template with ##name## ##alert## ##time##")}
          {input("msg91_otp_template_id", "Visitor code template ID (optional)", cfg.msg91.otp_template_id ?? "Template with ##otp##")}
          {input("msg91_sender", "Sender ID (optional)", cfg.msg91.sender ?? "6 letters, e.g. SHSALR")}
          {input("smtp_host", "Email (SMTP) server", cfg.smtp.host ?? "smtp.gmail.com")}
          {input("smtp_port", "SMTP port", String(cfg.smtp.port), "number")}
          {input("smtp_user", "SMTP user name", cfg.smtp.user ?? "you@gmail.com")}
          {input("smtp_password", `SMTP password${cfg.smtp.password_set ? " (saved)" : ""}`, cfg.smtp.password_set ? "Saved · type to replace" : "App password", "password")}
          {input("smtp_from", "Sender email", cfg.smtp.from ?? "alerts@example.com")}
          <Field label="SMTP security" htmlFor="st-c-smtp_security">
            <select id="st-c-smtp_security" data-testid="st-c-smtp_security" class="st-select st2-wide w-full" value={f.smtp_security ?? cfg.smtp.security}
              onChange={(e) => setF((x) => ({ ...x, smtp_security: (e.target as HTMLSelectElement).value }))}>
              <option value="starttls">STARTTLS (port 587)</option><option value="ssl">SSL (port 465)</option><option value="none">None (local relay)</option>
            </select>
          </Field>
        </div>
        <div class="mt-8 flex flex-wrap items-center gap-8">
          <button type="button" class="am-btn am-btn-sm am-btn-primary" disabled={!dirty || ctx.busy === "connect"} onClick={submit} data-testid="st-c-save">
            {ctx.busy === "connect" ? "Saving…" : "Save service"}</button>
          <button type="button" class="am-btn am-btn-sm" disabled={!st.email_service} data-testid="st-c-check-email"
            onClick={async () => { setCheck("Checking…"); try { const r = await api.checkEmail(); setCheck(`${r.ok ? "Email server OK" : "Email server problem"}: ${r.detail}`); } catch (e) { setCheck(errText(e)); } }}>
            Check email server</button>
          {check && <span class="text-11" data-testid="st-c-check">{check}</span>}
        </div>
        <p class="m-0 mt-8 text-11" data-testid="st-c-webhook">
          <b>Delivery reports:</b>{" "}
          {cfg.webhook.url ? <>add this URL as the MSG91 delivery webhook: <code class="[overflow-wrap:anywhere]">{cfg.webhook.url}</code></>
            : cfg.webhook.public_base_url_set ? "save the MSG91 auth key to create the webhook URL."
            : "off. MSG91 can only report delivery to a public https address of this app (see the setup guide); until then SMS stay \"Submitted\"."}
        </p>
        {hist && hist.length > 0 && (
          <ul class="m-0 mt-8 grid list-none gap-3 p-0" data-testid="st-c-history">
            {hist.slice(0, 8).map((h) => (
              <li key={h.id} class="flex min-w-0 items-center gap-8 text-10" data-status={h.status} title={h.label}>
                <span class={`am-outcome shrink-0 rounded-4 px-5 font-bold ${h.status === "delivered" ? "am-outcome-allow" : h.status === "failed" ? "am-outcome-deny" : "am-outcome-hold"}`}>
                  {h.status === "submitted" ? "Submitted" : h.status === "delivered" ? "Delivered" : h.status === "failed" ? "Failed" : "Pending"}</span>
                <span class="shrink-0 tabular-nums text-(color:--text-muted)">{fmtFull(h.created_at * 1000)}</span>
                <span class="shrink-0">{h.channel === "email" ? "Email" : "SMS"}</span>
                <span class="truncate">{h.event_type === "test" ? "Test message" : h.text}{h.error ? ` · ${h.error}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </>}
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
