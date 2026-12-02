/**
 * Page 6 - Settings.
 *
 * Every value shown comes from GET /api/settings, and every change is sent to the backend (on this laptop without a
 * token; other devices send the admin token) and shown only after the backend returns the saved value. Nothing here decides access: AccessEngine makes every
 * ALLOW / DENY / HOLD decision and is the only code that unlocks the virtual door.
 *
 * Saved in this browser, not the backend: the theme and which webcam Live Monitoring opens (browser device IDs
 * only mean something in this browser). WhatsApp/SMS credentials and the admin token live in backend/.env and are
 * never sent to the page; the backend only says whether each channel is configured and which variable names are missing.
 */
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { api, offlineHelp, saveFile, subscribeEvents } from "../api/client";
import { getAdminToken, setAdminToken } from "../api/admin";
import type { AlertLevel, AlertPrefsDto, IntelStatusDto, SettingsDto, SystemHealthDto, SystemLogsDto, SystemSettingKey } from "../api/types";
import { Card, CardTitle, errText } from "../access/shared";
import { Modal, Toasts, Toggle, useToasts } from "../access/ui";
import { OverrideDialog } from "../access/sections";
import { AiSettingsDialog, ProfileDialog, useProfile } from "../settings/ProfileAndAi";
import { NotifyDialog } from "../settings/NotifyDialog";
import { fmtEventTime, fmtFull } from "../events/logic";
import { formatClock, useClock, type Theme } from "../lib/hooks";
import { getCameraDevice, setCameraDevice } from "../live/cameraDevice";
import { ALERT_LEVEL_TEXT, choices, COOLDOWN_CHOICES, deliveryText, durationText, FRAME_RATE_CHOICES, RELOCK_CHOICES, splitMissing } from "../settings/logic";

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

export function Settings({ theme, onThemeChange }: { theme: Theme; onThemeChange: (t: Theme) => void }) {
  const d = useSettingsData();
  const toasts = useToasts();
  const [busy, setBusy] = useState<string | null>(null);
  const [override, setOverride] = useState(false);
  const s = d.data;
  const local = !!s && !s.admin.changes_need_token; // this laptop's browser: changes need no token
  const locked = !!s && !local && !s.admin.admin_token_set; // another device and no admin token: every change returns 503

  /** Send a change; show the saved value only after the backend confirms it. */
  const save = async <T,>(key: string, label: string, call: () => Promise<T>, apply: (r: T) => void) => {
    setBusy(key);
    try {
      apply(await call());
      toasts.push("ok", `Saved: ${label}`);
    } catch (e) {
      toasts.push("bad", `Not saved: ${errText(e)}`, 9000);
      d.load();
    } finally {
      setBusy(null);
    }
  };
  const saveAccess = (key: string, label: string, changes: Parameters<typeof api.updateAccessSettings>[0]) =>
    save(key, label, () => api.updateAccessSettings(changes), (r) => {
      d.setData((x) => (x ? { ...x, access: r } : x));
      d.load(); // door snapshot picks up the new relock settings
    });
  const saveAlerts = (key: string, label: string, changes: Partial<AlertPrefsDto>) =>
    save(key, label, () => api.updateAlertPrefs(changes), (r) => d.setData((x) => (x ? { ...x, alerts: r } : x)));

  const ctx: Ctx = { s, error: d.error, busy, locked, local, toast: (t) => toasts.push("ok", t, 8000), reload: () => d.load() };
  return (
    <>
      <div class="st-toolbar rise-in flex items-center justify-between gap-10" style={{ "--d": "40ms" }}>
        <p class="st-wrap m-0 text-11 text-(color:--text-muted)" data-testid="st-basis">
          {d.error ? <>Backend offline: settings can't be loaded or changed. Nothing below is a saved value. <span data-testid="st-offline-help">{d.error === "Backend offline" ? offlineHelp() : d.error}</span></>
            : !s ? "Loading settings from the backend…"
            : <>Saved settings loaded from the backend at {formatClock(new Date(d.loadedAt ?? Date.now()))}. {local ? "Changes" : "Changes need the admin token,"} save immediately and are logged in Security Events.</>}
        </p>
        {locked && <span class="am-chip-warn shrink-0 rounded-full px-8 py-2 text-10 font-semibold" data-testid="st-locked">Admin token not set: changes only on the laptop running the backend</span>}
      </div>

      <AccessCard ctx={ctx} onSave={saveAccess} onOverride={() => setOverride(true)}
        onLock={() => save("lock", "virtual door locked", () => api.lockDoor(), (door) => d.setData((x) => (x ? { ...x, door } : x)))} />
      <CameraCard ctx={ctx} onFrameRate={(fps) => save("fps", `recognition frame rate ${fps} fps`, () => api.updateCameraPrefs({ frame_rate: fps }),
        (r) => d.setData((x) => (x ? { ...x, camera: { ...x.camera, ...r } } : x)))} onDevice={(label) => toasts.push("ok", `Saved in this browser: ${label}. Live Monitoring uses it the next time the camera starts.`)} />
      <NotifyCard ctx={ctx} onTest={async (channel) => {
        setBusy(`test-${channel}`);
        const name = channel === "sms" ? "SMS" : "WhatsApp";
        try {
          const r = await api.notifyTest(channel);
          // what Twilio has said so far: accepted is not delivered. The history in Configure follows the status.
          if (r.status === "not_configured") toasts.push("warn", `${name} test not sent: not configured (missing ${r.missing?.join(", ")}). Click Set up / Configure.`, 10000);
          else if (r.status === "delivered") toasts.push("ok", `${name} test delivered (confirmed by Twilio).`);
          else if (r.status === "sent") toasts.push("ok", `${name} test sent by Twilio to the carrier; delivery not confirmed yet.`, 10000);
          else if (r.status === "accepted") toasts.push("ok", `${name} test accepted by Twilio. Delivery is not confirmed yet: see Configure > Delivery history.`, 10000);
          else toasts.push("bad", `${name} test failed: ${r.errors?.join(" · ") ?? "not sent"}`, 14000);
          d.load();
        } catch (e) {
          toasts.push("bad", `${name} test not sent: ${errText(e)}`, 9000);
        } finally {
          setBusy(null);
        }
      }} />
      <AlertsCard ctx={ctx} onSave={saveAlerts} />
      <AdminCard ctx={ctx} onVerify={() => save("verify", "admin token verified for this tab", () => api.adminCheck(), () => undefined)}
        onForget={() => {
          setAdminToken(null);
          toasts.push("ok", "Admin token removed from this tab.");
          d.load();
        }} />
      <SystemCard ctx={ctx} theme={theme}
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
        }}
        onThemeChange={(t) => {
        onThemeChange(t);
        toasts.push("ok", `Saved in this browser: ${t === "dark" ? "Dark" : "Light"} theme`);
      }} />

      {override && s && <OverrideDialog seconds={s.access.auto_relock_enabled ? s.access.relock_seconds : null} onClose={() => setOverride(false)}
        onDone={(msg) => {
          toasts.push("warn", msg, 9000);
          d.load();
        }} />}
      <Toasts items={toasts.items} dismiss={toasts.dismiss} />
    </>
  );
}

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

/* ------------------------------------------------------------------ building blocks */

function SCard({ cls, icon, title, delay, ctx, right, children }: {
  cls: string; icon: IconName; title: string; delay: number; ctx: Ctx; right?: ComponentChildren; children: ComponentChildren;
}) {
  return (
    <Card label={title} class={`${cls} st-card flex min-h-0 flex-col px-14 pt-11 pb-8`} delay={delay}>
      <div class="flex min-h-22 items-center justify-between gap-8">
        <div class="whitespace-nowrap"><CardTitle icon={icon}>{title}</CardTitle></div>
        {ctx.error ? <span class="am-chip-warn shrink-0 rounded-full px-8 py-2 text-10 font-semibold" title="Backend offline">Offline</span> : right}
      </div>
      <div class="st-rows mt-4 flex min-h-0 flex-1 flex-col overflow-y-auto pr-2">{children}</div>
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

/* ------------------------------------------------------------------ 1-3. access control */

function AccessCard({ ctx, onSave, onOverride, onLock }: {
  ctx: Ctx; onSave: (key: string, label: string, c: Parameters<typeof api.updateAccessSettings>[0]) => void; onOverride: () => void; onLock: () => void;
}) {
  const now = useClock().getTime();
  const a = ctx.s?.access;
  const door = ctx.s?.door;
  const off = !a || ctx.locked;
  const visionDown = ctx.s && !ctx.s.camera.vision.ready;
  return (
    <SCard cls="st-access-card" icon="shieldCheck" title="Access Control" delay={70} ctx={ctx}>
      <Row title="Face Recognition" testid="st-face"
        sub={!a ? <Unknown ctx={ctx} /> : !a.face_access_enabled ? "Off: recognized members wait for your approval (HOLD)"
          : visionDown ? <span class="am-warn-text" title={ctx.s!.camera.vision.reason ?? ""}>On · recognition not running</span>
          : "On: recognized members are let in"}>
        <Toggle label="Face Recognition access" checked={!!a?.face_access_enabled} disabled={off} busy={ctx.busy === "face"}
          onChange={(v) => onSave("face", `Face Recognition ${v ? "on" : "off"}`, { face_access_enabled: v })} />
      </Row>
      <Row title="Manual Override" testid="st-override"
        sub={!a ? <Unknown ctx={ctx} /> : a.manual_override_enabled ? (
          <span>{ctx.local ? "On" : "Needs admin token"} ·{" "}
            <button type="button" class="am-link cursor-pointer border-0 bg-transparent p-0 text-10 font-semibold disabled:opacity-50" disabled={ctx.locked} onClick={onOverride}>Unlock now…</button>
          </span>) : "Off: nobody can grant access by hand"}>
        <Toggle label="Manual Override" checked={!!a?.manual_override_enabled} disabled={off} busy={ctx.busy === "manual"}
          onChange={(v) => onSave("manual", `Manual Override ${v ? "on" : "off"}`, { manual_override_enabled: v })} />
      </Row>
      <Row title="Automatic Relock" testid="st-relock"
        sub={!a ? <Unknown ctx={ctx} /> : a.auto_relock_enabled ? "After each unlock"
          : <span class="am-warn-text">Off: stays unlocked until locked</span>}>
        {a && a.auto_relock_enabled && (
          <Select label="Seconds before the door relocks" testid="st-relock-seconds" value={String(a.relock_seconds)} disabled={off || ctx.busy === "secs"}
            options={choices(RELOCK_CHOICES, a.relock_seconds).map((n) => ({ value: String(n), label: durationText(n) }))}
            onChange={(v) => onSave("secs", `relock after ${durationText(Number(v))}`, { relock_seconds: Number(v) })} />
        )}
        <Toggle label="Automatic Relock" checked={!!a?.auto_relock_enabled} disabled={off} busy={ctx.busy === "relock"}
          onChange={(v) => onSave("relock", `Automatic Relock ${v ? "on" : "off"}`, { auto_relock_enabled: v })} />
      </Row>
      <Row title={<>Door: {door ? <b class={door.state === "LOCKED" ? "text-ok" : "text-[#ffc53d]"} data-testid="st-door-state">{door.state}</b> : "–"}</>} testid="st-door"
        sub={!door ? <Unknown ctx={ctx} /> : door.state === "UNLOCKED" && door.unlocked_until ? `Relocks in ${Math.max(0, Math.ceil(door.unlocked_until - now / 1000))} s`
          : `Since ${fmtEventTime(door.since * 1000, now)}`}>
        <button type="button" class="am-btn am-btn-sm shrink-0" disabled={!door || ctx.locked || door.state === "LOCKED" || ctx.busy === "lock"} onClick={onLock}>
          <Icon name="lock" size="0.8rem" /> Lock now
        </button>
      </Row>
    </SCard>
  );
}

/* ------------------------------------------------------------------ 4. camera */

function CameraCard({ ctx, onFrameRate, onDevice }: { ctx: Ctx; onFrameRate: (fps: number) => void; onDevice: (label: string) => void }) {
  const now = useClock().getTime();
  const c = ctx.s?.camera;
  const sess = c?.status.active_sessions[0];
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
  useEffect(() => {
    listDevices();
  }, []);
  const askNames = async () => {
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      st.getTracks().forEach((t) => t.stop()); // only to read camera names; nothing is recorded or sent
    } catch {
      /* denied: names stay generic */
    }
    listDevices();
  };
  const unnamed = !!devices?.length && devices.every((x) => !x.label || /^Camera \d+$/.test(x.label));
  return (
    <SCard cls="st-camera-card" icon="camera" title="Camera" delay={100} ctx={ctx}
      right={c ? <State ok={c.vision.ready}>{c.vision.ready ? (c.vision.test_double ? "TEST DOUBLE" : "Recognition ready") : "Recognition unavailable"}</State> : null}>
      <Row title="Recognition engine" testid="st-vision"
        sub={!c ? <Unknown ctx={ctx} /> : c.vision.ready ? `Ready · ${c.enrolled_faces} enrolled face${c.enrolled_faces === 1 ? "" : "s"}`
          : <span class="am-warn-text" title={c.vision.reason ?? ""}>{c.vision.reason ?? "Not running"}</span>} />
      <Row title="Live camera" testid="st-camera-live"
        sub={!c ? <Unknown ctx={ctx} /> : sess
          ? `Connected: ${sess.label ?? "camera"}${sess.width ? ` ${sess.width}×${sess.height}` : ""} · ${sess.frames} frames${sess.last_frame_at ? ` · last ${fmtEventTime(sess.last_frame_at * 1000, now)}` : ""}`
          : "Not streaming. Live Monitoring starts it"}>
        {c && <State ok={sess ? true : null}>{sess ? "Streaming" : "Idle"}</State>}
      </Row>
      <Row title="Frame rate" testid="st-fps" sub={c ? "Applies on the next camera connect" : <Unknown ctx={ctx} />}>
        {c && (
          <Select label="Recognition frame rate" testid="st-fps-select" value={String(c.frame_rate)} disabled={ctx.locked || ctx.busy === "fps"}
            options={choices(FRAME_RATE_CHOICES, c.frame_rate).map((n) => ({ value: String(n), label: `${n} fps` }))}
            onChange={(v) => onFrameRate(Number(v))} />
        )}
      </Row>
      <Row title="Camera device" testid="st-device"
        sub={devices === null ? "Looking for cameras…" : devices.length === 0 ? "No camera found in this browser"
          : unnamed ? <span>This browser ·{" "}<button type="button" class="am-link cursor-pointer border-0 bg-transparent p-0 text-10 font-semibold" onClick={askNames}>Show names</button></span>
          : "Saved in this browser"}>
        {!!devices?.length && (
          <Select label="Camera device" testid="st-device-select" value={devices.some((x) => x.id === device) ? device : ""}
            options={[{ value: "", label: "Default camera" }, ...devices.map((x) => ({ value: x.id, label: x.label }))]}
            onChange={(v) => {
              setCameraDevice(v);
              setDevice(v);
              onDevice(v ? devices.find((x) => x.id === v)?.label ?? "camera" : "default camera");
            }} />
        )}
      </Row>
    </SCard>
  );
}

/* ------------------------------------------------------------------ 5. WhatsApp / SMS */

function NotifyCard({ ctx, onTest }: { ctx: Ctx; onTest: (channel: "sms" | "whatsapp") => void }) {
  const now = useClock().getTime();
  const [open, setOpen] = useState(false);
  const n = ctx.s?.notifications;
  const any = !!n && (n.channels.whatsapp || n.channels.sms);
  const { account, own } = n ? splitMissing(n.missing) : { account: [], own: { whatsapp: [], sms: [] } };
  // what the backend has loaded and uses right now; never assumed here
  const st = n?.status ?? (n ? { account: !account.length, whatsapp: n.channels.whatsapp, sms: n.channels.sms, homeowner: !!n.recipient } : null);
  const status = (ok: boolean | undefined) => n && <State ok={!!ok}>{ok ? "Configured" : "Missing"}</State>;
  const channel = (key: "whatsapp" | "sms", name: string) => (
    <Row title={name} testid={`st-${key}`}
      sub={!n ? <Unknown ctx={ctx} /> : n.channels[key] ? "Ready"
        : own[key].length ? `Missing sender (${own[key].join(", ")})`
        : `Sender saved; needs ${[!st?.account && "the account", !st?.homeowner && "the homeowner number"].filter(Boolean).join(" and ")}`}>
      {status(st?.[key])}
    </Row>
  );
  const testBtn = (key: "whatsapp" | "sms") => (
    <button type="button" class="am-btn am-btn-sm shrink-0" disabled={!n || ctx.locked || ctx.busy === `test-${key}`} onClick={() => onTest(key)}
      data-testid={`st-test-${key}`} title={`Send one test ${key === "sms" ? "SMS" : "WhatsApp message"} to the homeowner number (no fallback)`}>
      {ctx.busy === `test-${key}` ? "Sending…" : `Test ${key === "sms" ? "SMS" : "WhatsApp"}`}</button>
  );
  return (
    <SCard cls="st-notify-card" icon="mail" title="WhatsApp / SMS" delay={130} ctx={ctx}
      right={n ? (
        <button type="button" class={`am-btn am-btn-sm shrink-0 ${any ? "" : "am-btn-primary"}`} disabled={ctx.locked} onClick={() => setOpen(true)}
          data-testid="st-notify-configure" title={`${any ? "Alerts can be sent. " : "Alerts are not sent yet. "}Enter the Twilio account, senders and your phone number`}>
          {any ? "Configure…" : "Set up…"}</button>) : null}>
      <Row title="Twilio account" testid="st-twilio"
        sub={!n ? <Unknown ctx={ctx} /> : account.length ? `Missing ${account.join(", ")}` : "Saved, token never shown"}>
        {status(st?.account)}
      </Row>
      {channel("whatsapp", "WhatsApp")}
      {channel("sms", "SMS")}
      <Row title="Homeowner number" testid="st-recipient" sub={!n ? <Unknown ctx={ctx} /> : n.recipient ? `${n.recipient} (last digits only)` : "Missing (HOMEOWNER_PHONE)"}>
        {status(st?.homeowner)}
      </Row>
      <div class="st-notify-tests mt-auto flex min-w-0 shrink-0 items-center gap-6 pt-2">
        {testBtn("whatsapp")}
        {testBtn("sms")}
        <p class="m-0 min-w-0 flex-1 truncate text-10 text-(color:--text-muted)" data-testid="st-last-delivery"
          title={`Last message: ${n ? deliveryText(n.last_delivery, now) : "–"}${n?.last_delivery?.detail ? ` · ${n.last_delivery.detail}` : ""}`}>
          Last: {n ? deliveryText(n.last_delivery, now) : "–"}
        </p>
      </div>
      {open && <NotifyDialog onClose={() => { setOpen(false); ctx.reload?.(); }} onChanged={(t) => { ctx.toast?.(t); ctx.reload?.(); }} />}
    </SCard>
  );
}

/* ------------------------------------------------------------------ 6. alert preferences */

function AlertsCard({ ctx, onSave }: { ctx: Ctx; onSave: (key: string, label: string, c: Partial<AlertPrefsDto>) => void }) {
  const p = ctx.s?.alerts;
  const off = !p || ctx.locked;
  const sw = (key: "notify_unknown_person" | "notify_hold" | "notify_manual_override", title: string, what: string) => (
    <Row testid={`st-${key}`} title={<>{what}{(!p || !p[key]) && <span class="ml-6 text-10 font-normal text-(color:--text-muted)">{!p ? (ctx.error ? "not available" : "loading…") : "off, still logged"}</span>}</>}>
      <Toggle label={`Notify: ${title}`} checked={!!p?.[key]} disabled={off} busy={ctx.busy === key}
        onChange={(v) => onSave(key, `${title} alerts ${v ? "on" : "off"}`, { [key]: v })} />
    </Row>
  );
  return (
    <SCard cls="st-alerts-card" icon="bell" title="Alert Preferences" delay={160} ctx={ctx}
      right={<span class="text-(color:--text-muted)" title="These only control WhatsApp/SMS messages. Every event is still recorded and shown in Security Events."><Icon name="info" size="0.9rem" /></span>}>
      {sw("notify_unknown_person", "Unknown person", "Unknown face denied")}
      {sw("notify_hold", "HOLD request", "Decision on HOLD")}
      {sw("notify_manual_override", "Manual override", "Manual override unlock")}
      <Row title="Analysis alerts" testid="st-alert-level" sub={p ? ALERT_LEVEL_TEXT[p.security_alert_level].sub : <Unknown ctx={ctx} />}>
        {p && <Select label="Security analysis alerts" testid="st-alert-level-select" value={p.security_alert_level} disabled={off || ctx.busy === "level"}
          options={p.levels.map((l) => ({ value: l, label: ALERT_LEVEL_TEXT[l].label }))}
          onChange={(v) => onSave("level", `security analysis alerts: ${ALERT_LEVEL_TEXT[v as AlertLevel].label}`, { security_alert_level: v as AlertLevel })} />}
      </Row>
      <Row title="Repeat limit" testid="st-cooldown" sub={p ? "Same alert once per period" : <Unknown ctx={ctx} />}>
        {p && <Select label="Repeat limit" testid="st-cooldown-select" value={String(p.cooldown_seconds)} disabled={off || ctx.busy === "cooldown"}
          options={choices(COOLDOWN_CHOICES, p.cooldown_seconds).map((n) => ({ value: String(n), label: durationText(n) }))}
          onChange={(v) => onSave("cooldown", `repeat limit ${durationText(Number(v))}`, { cooldown_seconds: Number(v) })} />}
      </Row>
    </SCard>
  );
}

/* ------------------------------------------------------------------ 7. admin and security */

function AdminCard({ ctx, onVerify, onForget }: { ctx: Ctx; onVerify: () => void; onForget: () => void }) {
  const a = ctx.s?.admin;
  const [hasToken, setHasToken] = useState(!!getAdminToken());
  useEffect(() => {
    const t = window.setInterval(() => setHasToken(!!getAdminToken()), 1000); // the token dialog may add one at any time
    return () => window.clearInterval(t);
  }, []);
  return (
    <SCard cls="st-admin-card" icon="keyRound" title="Admin & Security" delay={190} ctx={ctx}>
      {ctx.local && (
        <Row title="This laptop" testid="st-local" sub="Changes allowed without a token">
          <State ok>No token needed</State>
        </Row>
      )}
      <Row title={ctx.local ? "Admin token for other devices" : "Backend admin token"} testid="st-admin-token"
        sub={!a ? <Unknown ctx={ctx} /> : a.admin_token_set ? "In backend/.env · never shown"
          : ctx.local ? "Not set: other devices are refused"
          : <span class="am-warn-text">Add SHS_ADMIN_TOKEN to backend/.env</span>}>
        {a && <State ok={a.admin_token_set || ctx.local}>{a.admin_token_set ? "Set" : ctx.local ? "Optional" : "Not set"}</State>}
      </Row>
      {!ctx.local && <Row title="This browser tab" testid="st-tab-token"
        sub={hasToken ? "Kept until the tab closes" : "Asked for on the first change"}>
        {hasToken ? (
          <span class="flex shrink-0 gap-6">
            <button type="button" class="am-btn am-btn-sm" disabled={!a || ctx.locked || ctx.busy === "verify"} onClick={onVerify}>Verify</button>
            <button type="button" class="am-btn am-btn-sm am-btn-quiet" onClick={() => {
              onForget();
              setHasToken(false);
            }}>Forget</button>
          </span>
        ) : (
          // enabled without loaded settings: after a cancelled prompt the reads fail (401) and this is the way back
          <button type="button" class="am-btn am-btn-sm shrink-0" disabled={ctx.locked || ctx.busy === "verify"} onClick={onVerify}>Enter token…</button>
        )}
      </Row>}
      <Row title="Other devices" testid="st-remote"
        sub={!a ? <Unknown ctx={ctx} /> : <span title={a.allowed_origins.join("\n")}>Need the token · {a.allowed_origins.length} web origin{a.allowed_origins.length === 1 ? "" : "s"} allowed</span>} />
      <ProfileRow ctx={ctx} />
      <Row title="Access decisions" testid="st-authority"
        sub={ctx.s ? `${ctx.s.system.decision_authority} only. AI and the ${ctx.s.system.security_analysis.split(",")[0]} analysis can't change them` : <Unknown ctx={ctx} />} />
    </SCard>
  );
}

/* ------------------------------------------------------------------ system values and 8. theme */

const MATCH_CHOICES = [0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7];
const UNCERTAIN_CHOICES = [0.25, 0.3, 0.35, 0.4, 0.45, 0.5];
const HOLD_CHOICES = [30, 60, 120, 300, 600, 1800];
const RETENTION_CHOICES = [7, 14, 30, 60, 90, 180, 365];

function SystemCard({ ctx, theme, onThemeChange, onSystem, onBackup, onRestore }: {
  ctx: Ctx; theme: Theme; onThemeChange: (t: Theme) => void;
  onSystem: (key: string, label: string, changes: Partial<Record<SystemSettingKey, number>>) => void;
  onBackup: () => void;
  onRestore: (file: File | null) => void;
}) {
  const y = ctx.s?.system;
  const off = !y || ctx.locked;
  const fileRef = useRef<HTMLInputElement>(null);
  const items: [string, string][] = y ? [
    ["Decision cooldown", durationText(y.decision_cooldown_s)],
    ["Liveness check", y.liveness?.mode === "hold" ? "On" : "Off"],
  ] : [];
  const sel = (key: SystemSettingKey, label: string, title: string, value: number, opts: number[], text: (n: number) => string) => (
    <Row title={title} testid={`st-sys-${key}`}>
      <Select label={label} testid={`st-sys-${key}-select`} value={String(value)} disabled={off || ctx.busy === key}
        options={choices(opts, value).map((n) => ({ value: String(n), label: text(n) }))}
        onChange={(v) => onSystem(key, `${label} ${text(Number(v))}`, { [key]: Number(v) })} />
    </Row>
  );
  return (
    <SCard cls="st-system-card" icon="settings" title="System & Appearance" delay={220} ctx={ctx}>
      {y && sel("recognized_at_similarity", "Recognized at similarity", "Recognized at", y.recognized_at_similarity, MATCH_CHOICES, (n) => `≥ ${n.toFixed(2)}`)}
      {y && sel("unknown_below_similarity", "Unknown below similarity", "Unknown below", y.unknown_below_similarity, UNCERTAIN_CHOICES, (n) => `< ${n.toFixed(2)}`)}
      {y && sel("hold_timeout_s", "HOLD expires after", "HOLD expires after", y.hold_timeout_s, HOLD_CHOICES, durationText)}
      {y && sel("snapshot_retention_days", "Snapshots kept", "Snapshots kept", y.snapshot_retention_days, RETENTION_CHOICES, (n) => `${n} days`)}
      {y && (
        <Row title="Database" testid="st-backup" sub={y.restore_pending ? <span class="am-warn-text">Restore staged: restart the backend to apply</span> : "Backup includes members, face data and history"}>
          <span class="flex shrink-0 gap-6">
            <button type="button" class="am-btn am-btn-sm" disabled={off} onClick={onBackup} data-testid="st-backup-btn">Backup</button>
            <input ref={fileRef} type="file" accept=".db,.sqlite,application/octet-stream" class="hidden" data-testid="st-restore-input"
              onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) onRestore(f); (e.target as HTMLInputElement).value = ""; }} />
            {y.restore_pending
              ? <button type="button" class="am-btn am-btn-sm am-btn-quiet" disabled={off} onClick={() => onRestore(null)}>Cancel restore</button>
              : <button type="button" class="am-btn am-btn-sm" disabled={off} onClick={() => fileRef.current?.click()} data-testid="st-restore-btn">Restore…</button>}
          </span>
        </Row>
      )}
      {y ? (
        <dl class="m-0 grid grid-cols-[1fr_auto] gap-x-10 gap-y-3 text-11" data-testid="st-system">
          {items.flatMap(([k, v]) => [
            <dt key={`${k}-k`} class="truncate text-(color:--text-muted)">{k}</dt>,
            <dd key={`${k}-v`} class="m-0 text-right font-semibold tabular-nums">{v}</dd>,
          ])}
        </dl>
      ) : (
        <p class="m-0 py-6 text-11"><Unknown ctx={ctx} /></p>
      )}
      <p class="m-0 mt-3 text-9 text-(color:--text-muted)">Thresholds apply to AccessEngine at once and are kept after a restart</p>
      <StatusRows ctx={ctx} />
      <Row title="Theme" testid="st-theme" sub="Saved in this browser">
        <div class="an-seg flex shrink-0 rounded-8 p-2" role="radiogroup" aria-label="Theme">
          {(["dark", "light"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={theme === t}
              class={`an-seg-btn h-22 cursor-pointer rounded-6 px-10 text-10 font-semibold ${theme === t ? "an-seg-on" : ""}`}
              onClick={() => theme !== t && onThemeChange(t)}>{t === "dark" ? "Dark" : "Light"}</button>
          ))}
        </div>
      </Row>
    </SCard>
  );
}

/* ------------------------------------------------------------------ AI, knowledge base, network, health, logs (read-only) */

function ProfileRow({ ctx }: { ctx: Ctx }) {
  const p = useProfile();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row title="Homeowner profile" testid="st-profile" sub={p ? (p.name ? `${p.name}${p.home ? ` · ${p.home}` : ""}` : "Not set: the sidebar shows the member registered as yourself") : <Unknown ctx={ctx} />}>
        <button type="button" class="am-btn am-btn-sm shrink-0" disabled={!p || ctx.locked} onClick={() => setOpen(true)} data-testid="st-profile-edit">Edit…</button>
      </Row>
      {open && <ProfileDialog onClose={() => setOpen(false)} onSaved={(t) => ctx.toast?.(t)} />}
    </>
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
          : "Off: rule-based summaries (set SHS_LLM_* in backend/.env)"}>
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
