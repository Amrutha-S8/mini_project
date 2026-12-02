/**
 * Settings > WhatsApp / SMS > Configure: Twilio values, channel, which events send a message, a set-up check against the
 * real Twilio API, separate Test SMS / Test WhatsApp buttons, and the delivery history.
 *
 * Statuses are what Twilio has reported, never assumed: "Sent to Twilio" (accepted, queued) is not "Delivered".
 * The Auth Token can be typed in but is never shown again (the backend does not return it).
 */
import { useEffect, useState } from "preact/hooks";
import { api } from "../api/client";
import type { AlertPrefsDto, ChannelTestResult, NotifyCheck, NotifyConfigDto, NotifyHistoryItem, NotifyRecord } from "../api/types";
import { errText } from "../access/shared";
import { Modal, Toggle } from "../access/ui";

const fmt = (t: number) => new Date(t * 1000).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const TONE: Record<string, string> = { delivered: "am-outcome-allow", failed: "am-outcome-deny", interrupted: "am-outcome-deny", retrying: "am-outcome-hold",
  pending: "am-outcome-hold", sending: "am-outcome-hold", queued: "am-outcome-hold", sent: "am-outcome-hold" };
const SHORT: Record<string, string> = { pending: "Pending", retrying: "Retrying", sending: "Sending", queued: "Sent to Twilio", sent: "Sent (carrier)",
  delivered: "Delivered", failed: "Failed", interrupted: "Not confirmed" };
const LEVEL: Record<NotifyCheck["level"], string> = { OK: "text-ok", PROBLEM: "text-bad", WARN: "am-warn-text", INFO: "text-(color:--text-muted)" };

type Field = "account_sid" | "auth_token" | "sms_from" | "whatsapp_from" | "homeowner_phone" | "whatsapp_content_sid";
type EventKey = "notify_guests" | "notify_access_granted" | "notify_access_denied" | "notify_tampering" | "notify_system";
const EVENTS: [EventKey, string][] = [
  ["notify_guests", "Visitors and guests: new request, phone verified (approval needed), approved / rejected, code not delivered"],
  ["notify_access_granted", "Access granted (member or guest)"],
  ["notify_access_denied", "Access denied to a known member or guest (deactivated, outside hours, expired, revoked)"],
  ["notify_tampering", "Camera tampering (covered, frozen, interrupted, untrusted text in view)"],
  ["notify_system", "Important system failures (recognition unavailable, repeated wrong admin tokens)"],
];

export function NotifyDialog({ onClose, onChanged }: { onClose: () => void; onChanged: (text: string) => void }) {
  const [cfg, setCfg] = useState<NotifyConfigDto | null>(null);
  const [form, setForm] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [checks, setChecks] = useState<NotifyCheck[] | null>(null);
  const [tests, setTests] = useState<Partial<Record<"sms" | "whatsapp", ChannelTestResult>>>({});
  const [hist, setHist] = useState<{ items: NotifyHistoryItem[]; latest_error: NotifyRecord | null } | null>(null);
  const load = () => api.notifyConfig().then(setCfg, (e) => setErr(errText(e)));
  const loadHist = () => api.notifyHistory().then(setHist, () => undefined);
  useEffect(() => {
    load();
    loadHist();
    const t = window.setInterval(loadHist, 3000); // statuses change as Twilio reports them
    return () => window.clearInterval(t);
  }, []);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(null);
  };
  const save = () => run("save", async () => {
    const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== undefined && v !== "")) as Partial<Record<Field, string>>;
    const c = await api.setNotifyConfig(body);
    setCfg(c);
    setForm({});
    onChanged("WhatsApp/SMS settings saved.");
  });
  const setChannel = (channel: NotifyConfigDto["channel"]) => run("channel", async () => setCfg(await api.setNotifyConfig({ channel })));
  const test = (ch: "sms" | "whatsapp") => run(`test-${ch}`, async () => {
    const r = await api.notifyTest(ch);
    setTests((t) => ({ ...t, [ch]: r }));
    loadHist();
  });
  const toggle = (key: EventKey, v: boolean) => run(key, async () => {
    const r = await api.updateAlertPrefs({ [key]: v } as Partial<AlertPrefsDto>);
    setCfg((c) => (c ? { ...c, alerts: { ...c.alerts, ...r } } : c));
  });
  const input = (k: Field, label: string, placeholder: string, type: "text" | "password" = "text") => (
    <div>
      <label class="am-label" for={`n-${k}`}>{label}</label>
      <input id={`n-${k}`} class="am-input" type={type as "text"} autoComplete="off" spellcheck={false} maxLength={80} placeholder={placeholder}
        value={form[k] ?? ""} onInput={(e) => setForm((f) => ({ ...f, [k]: (e.target as HTMLInputElement).value }))} data-testid={`n-${k}`} />
    </div>
  );
  const testLine = (ch: "sms" | "whatsapp") => {
    const r = tests[ch];
    if (!r) return null;
    const live = r.job_id ? hist?.items.find((h) => h.id === r.job_id) : undefined;
    const text = r.status === "not_configured" ? `Not sent: missing ${r.missing?.join(", ")}`
      : live ? `${live.label}${live.error ? ` · ${live.error}` : ""}`
      : r.status === "failed" ? `Failed: ${r.errors?.join(" · ")}` : r.status;
    const st = live?.status ?? (r.status === "not_configured" || r.status === "failed" ? "failed" : "queued");
    return <span class={`am-outcome min-w-0 flex-1 rounded-4 px-6 py-1 text-10 font-semibold whitespace-normal [overflow-wrap:anywhere] ${TONE[st] ?? ""}`}
      data-testid={`n-test-${ch}-status`} data-status={st}>{text}</span>;
  };

  return (
    <Modal title="WhatsApp / SMS" icon="mail" onClose={onClose} busy={busy === "save"} wide>
      <div class="notify-dialog grid min-w-0 gap-12 text-12 [&>*]:min-w-0" data-testid="notify-dialog">
        <p class="m-0 text-11 text-(color:--text-muted)">Messages go through your Twilio account. Values are saved in backend\.env on this laptop; the Auth Token is
          never shown again. A message counts as delivered only when Twilio reports it.</p>
        {cfg?.status && (
          <div class="flex flex-wrap gap-6 text-11" data-testid="n-status">
            {([["account", "Twilio account"], ["whatsapp", "WhatsApp"], ["sms", "SMS"], ["homeowner", "Homeowner number"]] as const).map(([k, label]) => (
              <span key={k} class={`am-outcome rounded-4 px-6 py-1 font-semibold ${cfg.status[k] ? "am-outcome-allow" : "am-outcome-deny"}`} data-part={k}>
                {label}: {cfg.status[k] ? "Configured" : "Missing"}</span>
            ))}
          </div>
        )}
        <div class="grid grid-cols-2 gap-10 [&>div]:min-w-0">
          {input("account_sid", `Account SID${cfg?.account_sid ? ` (saved: ${cfg.account_sid})` : ""}`, cfg?.account_sid ? "Saved · type to replace" : "AC…")}
          {input("auth_token", "Auth Token", cfg?.auth_token_set ? "Saved · type to replace" : "Not set", "password")}
          {input("sms_from", "SMS sender (your Twilio number)", cfg?.sms_from ?? "+1…")}
          {input("whatsapp_from", "WhatsApp sender", cfg?.whatsapp_from ?? "+14155238886 (sandbox)")}
          {input("homeowner_phone", "Homeowner phone (receives alerts)", cfg?.homeowner_phone ? `Saved: ${cfg.homeowner_phone}` : "+91…")}
          {input("whatsapp_content_sid", "WhatsApp template Content SID (optional)", cfg?.whatsapp_content_sid ?? "HX…")}
        </div>
        <div class="flex flex-wrap items-center gap-10">
          <button type="button" class="am-btn am-btn-primary" disabled={!!busy || !Object.values(form).some(Boolean)} onClick={save} data-testid="n-save">
            {busy === "save" ? "Saving…" : "Save"}</button>
          <label class="flex items-center gap-6">Send alerts by
            <select class="st-select max-w-220" aria-label="Alert channel" value={cfg?.channel ?? "whatsapp_then_sms"} disabled={!cfg || !!busy} data-testid="n-channel"
              onChange={(e) => setChannel((e.target as HTMLSelectElement).value as NotifyConfigDto["channel"])}>
              <option value="whatsapp_then_sms">WhatsApp, SMS if WhatsApp fails</option>
              <option value="whatsapp">WhatsApp only</option>
              <option value="sms">SMS only</option>
            </select></label>
          <span class="text-11 text-(color:--text-muted)" data-testid="n-channels">
            {cfg ? `WhatsApp ${cfg.channels.whatsapp ? "ready" : `not ready (${cfg.missing.whatsapp.join(", ")})`} · SMS ${cfg.channels.sms ? "ready" : `not ready (${cfg.missing.sms.join(", ")})`}` : "Loading…"}
          </span>
        </div>

        <div class="am-photo-panel grid gap-8 rounded-10 p-10">
          <div class="flex items-center gap-8">
            <button type="button" class="am-btn am-btn-sm w-120 shrink-0" disabled={!!busy || !cfg} onClick={() => test("sms")} data-testid="n-test-sms">
              {busy === "test-sms" ? "Sending…" : "Test SMS"}</button>
            {testLine("sms") ?? <span class="text-11 text-(color:--text-muted)">Sends one SMS to the homeowner phone (no WhatsApp fallback).</span>}
          </div>
          <div class="flex items-center gap-8">
            <button type="button" class="am-btn am-btn-sm w-120 shrink-0" disabled={!!busy || !cfg} onClick={() => test("whatsapp")} data-testid="n-test-whatsapp">
              {busy === "test-whatsapp" ? "Sending…" : "Test WhatsApp"}</button>
            {testLine("whatsapp") ?? <span class="text-11 text-(color:--text-muted)">Sends one WhatsApp message (no SMS fallback).</span>}
          </div>
          <div class="flex items-center gap-8">
            <button type="button" class="am-btn am-btn-sm w-120 shrink-0" disabled={!!busy || !cfg} onClick={() => run("diag", async () => setChecks((await api.notifyDiagnose()).checks))} data-testid="n-diagnose">
              {busy === "diag" ? "Checking…" : "Check set-up"}</button>
            <span class="text-11 text-(color:--text-muted)">Asks Twilio about the account, numbers and recent errors. Sends nothing.</span>
          </div>
          {checks && (
            <ul class="m-0 grid list-none gap-3 p-0 text-11 [overflow-wrap:anywhere]" data-testid="n-checks">
              {checks.map((c, i) => <li key={i}><b class={LEVEL[c.level]}>{c.level}</b> <b>{c.name}:</b> {c.text}</li>)}
            </ul>
          )}
          <div class="text-11 [overflow-wrap:anywhere]" data-testid="n-latest-error">
            <b>Latest error:</b> {hist?.latest_error ? `${fmt(hist.latest_error.created_at)} · ${hist.latest_error.channel.toUpperCase()} · ${hist.latest_error.detail ?? hist.latest_error.status}` : "none recorded"}
          </div>
        </div>

        <div>
          <div class="mb-4 font-semibold">Also send a message for</div>
          <div class="grid gap-4">
            {EVENTS.map(([k, label]) => (
              <label key={k} class="flex items-center justify-between gap-10 text-11">
                <span class="min-w-0">{label}</span>
                <Toggle label={label} checked={!!cfg?.alerts[k]} disabled={!cfg || !!busy} busy={busy === k} onChange={(v) => toggle(k, v)} />
              </label>
            ))}
          </div>
          <p class="m-0 mt-4 text-10 text-(color:--text-muted)">Unknown faces, HOLDs, manual override and analysis alerts are set on the Alert Preferences card.
            The repeat limit there applies to every message.</p>
        </div>

        <div>
          <div class="mb-4 font-semibold">Delivery history</div>
          {!hist ? <div class="text-11">Loading…</div> : hist.items.length === 0 ? <div class="text-11 text-(color:--text-muted)" data-testid="n-history-empty">No messages yet.</div> : (
            <ul class="m-0 grid max-h-180 list-none gap-3 overflow-y-auto p-0" data-testid="n-history">
              {hist.items.map((h) => (
                <li key={h.id} class="flex min-w-0 items-center gap-8 text-11" data-status={h.status} title={h.label}>
                  <span class={`am-outcome shrink-0 rounded-4 px-5 font-bold ${TONE[h.status] ?? ""}`}>{SHORT[h.status] ?? h.status}</span>
                  <span class="shrink-0 tabular-nums text-(color:--text-muted)">{fmt(h.created_at)}</span>
                  <span class="shrink-0 text-(color:--text-muted)">{(h.channel ?? (h.tried || "–")).toUpperCase()}{h.attempt ? ` · retry ${h.attempt}` : ""}</span>
                  <span class="truncate">{h.event_type === "test" ? "Test message" : h.text}{h.error ? ` · ${h.error}` : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {err && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert" data-testid="n-error">{err}</p>}
        <div class="flex justify-end"><button type="button" class="am-btn" onClick={onClose}>Close</button></div>
      </div>
    </Modal>
  );
}
