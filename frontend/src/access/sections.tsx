/**
 * Access control settings card. It used to live on Access Management; until Settings is built it is shown on
 * that route so it keeps working.
 */
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { api } from "../api/client";
import type { AccessSettingsDto, SystemStatusDto } from "../api/types";
import { Modal, Toggle } from "./ui";
import { Card, CardTitle } from "./shared";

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
