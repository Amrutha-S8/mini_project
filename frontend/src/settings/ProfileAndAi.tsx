/** Page 6 dialogs: homeowner profile and AI model settings. Both save through the backend (admin rules apply). */
import { useEffect, useState } from "preact/hooks";
import { api } from "../api/client";
import type { LlmConfigDto, ProfileDto } from "../api/types";
import { Modal } from "../access/ui";
import { errText } from "../access/shared";

/** Shared homeowner profile (sidebar + Settings). Reloads when a page saves it. */
let cached: ProfileDto | null = null;
const listeners = new Set<(p: ProfileDto | null) => void>();
export function publishProfile(p: ProfileDto) {
  cached = p;
  listeners.forEach((l) => l(p));
}
export function useProfile(): ProfileDto | null {
  const [p, setP] = useState(cached);
  useEffect(() => {
    listeners.add(setP);
    api.profile().then(publishProfile, () => {});
    return () => void listeners.delete(setP);
  }, []);
  return p;
}

export function ProfileDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (text: string) => void }) {
  const [p, setP] = useState<ProfileDto | null>(cached);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { api.profile().then(setP, (e) => setErr(errText(e))); }, []);
  const field = (k: keyof ProfileDto, label: string, max: number, mode: "text" | "email" | "tel" = "text") => (
    <div>
      <label class="am-label" for={`pf-${k}`}>{label}</label>
      <input id={`pf-${k}`} type="text" inputMode={mode} autoComplete={mode === "email" ? "email" : "off"} class="am-input" maxLength={max} value={p?.[k] ?? ""} disabled={!p}
        onInput={(e) => setP((x) => (x ? { ...x, [k]: (e.target as HTMLInputElement).value } : x))} />
    </div>
  );
  const save = async () => {
    if (!p) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api.updateProfile(p);
      publishProfile(r);
      onSaved("Homeowner profile saved.");
      onClose();
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  };
  return (
    <Modal title="Homeowner profile" icon="users" onClose={onClose} busy={busy}>
      <div class="grid gap-10 text-12" data-testid="profile-dialog">
        {field("name", "Your name (shown in the sidebar)", 80)}
        {field("home", "Home name or address", 80)}
        {field("email", "Email (receives email alerts)", 120, "email")}
        {field("phone", "Phone with country code (receives SMS alerts)", 20, "tel")}
        {field("note", "Note (optional)", 200)}
        <p class="m-0 text-11 text-(color:--text-muted)">Stored in this laptop's database. Alerts go to this phone and email (Settings &gt; Notifications).</p>
        {err && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert">{err}</p>}
        <div class="flex justify-end gap-10">
          <button type="button" class="am-btn" disabled={busy} onClick={onClose}>Cancel</button>
          <button type="button" class="am-btn am-btn-primary" disabled={busy || !p} onClick={save}>{busy ? "Saving…" : "Save profile"}</button>
        </div>
      </div>
    </Modal>
  );
}

export function AiSettingsDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (text: string) => void }) {
  const [cfg, setCfg] = useState<LlmConfigDto | null>(null);
  const [url, setUrl] = useState("");
  const [model, setModel] = useState("");
  const [embed, setEmbed] = useState("");
  const [key, setKey] = useState("");
  const [removeKey, setRemoveKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [test, setTest] = useState<string | null>(null);
  useEffect(() => {
    api.llmConfig().then((c) => { setCfg(c); setUrl(c.base_url ?? ""); setModel(c.model ?? ""); setEmbed(c.embed_model ?? ""); }, (e) => setErr(errText(e)));
  }, []);
  const local = /^http:\/\/(127\.0\.0\.1|localhost)/.test(url);
  const save = async (off = false) => {
    setBusy(true);
    setErr(null);
    setTest(null);
    try {
      const c = await api.setLlmConfig(off ? { base_url: "" } : { base_url: url, model, embed_model: embed, ...(removeKey ? { api_key: "" } : key ? { api_key: key } : {}) });
      setCfg(c);
      setKey("");
      setRemoveKey(false);
      if (!off) {
        const t = await api.intelTest();
        setTest(t.chat.ok ? `Connection OK (${t.chat.ms} ms).` : `Saved, but the test failed: ${t.chat.error}`);
        onSaved(t.chat.ok ? `AI model saved: ${c.model}. Connection test OK.` : `AI model saved, but the connection test failed.`);
      } else {
        onSaved("AI model turned off: reports use rule-based summaries.");
        onClose();
      }
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(false);
  };
  return (
    <Modal title="AI model" icon="bot" onClose={onClose} busy={busy} wide>
      <div class="grid gap-10 text-12" data-testid="ai-dialog">
        <p class="m-0 text-11 text-(color:--text-muted)">Optional. Used only for investigations and reports; AccessEngine never uses it, so the door works the same with AI off.
          Any OpenAI-compatible endpoint: Ollama on this laptop (<code>http://127.0.0.1:11434/v1</code>) or a cloud provider.</p>
        <div><label class="am-label" for="ai-url">Address (base URL)</label>
          <input id="ai-url" class="am-input" placeholder="http://127.0.0.1:11434/v1" value={url} onInput={(e) => setUrl((e.target as HTMLInputElement).value)} /></div>
        <div class="grid grid-cols-2 gap-10">
          <div><label class="am-label" for="ai-model">Model</label>
            <input id="ai-model" class="am-input" placeholder="llama3.1" value={model} onInput={(e) => setModel((e.target as HTMLInputElement).value)} /></div>
          <div><label class="am-label" for="ai-embed">Embedding model (optional, for the knowledge base)</label>
            <input id="ai-embed" class="am-input" value={embed} onInput={(e) => setEmbed((e.target as HTMLInputElement).value)} /></div>
        </div>
        <div><label class="am-label" for="ai-key">API key {local ? "(not needed for a model on this laptop)" : ""}</label>
          <input id="ai-key" type="password" autoComplete="off" class="am-input" placeholder={cfg?.api_key_set ? "Saved · type a new key to replace it" : "Not set"}
            value={key} disabled={removeKey} onInput={(e) => setKey((e.target as HTMLInputElement).value)} />
          {cfg?.api_key_set && <label class="mt-4 flex items-center gap-6 text-11"><input type="checkbox" checked={removeKey} onChange={(e) => setRemoveKey((e.target as HTMLInputElement).checked)} /> Remove the saved key</label>}
        </div>
        <p class="m-0 text-11 text-(color:--text-muted)" data-testid="ai-status">
          Now: {cfg ? (cfg.status.configured ? `${cfg.model} · key ${cfg.api_key_set ? "saved" : "none"}` : "off (rule-based summaries)") : "loading…"}
          {cfg && (cfg.persisted_to ? ` · saved in backend\\${cfg.persisted_to}, never shown again` : " · not saved to a file (kept until restart)")}
        </p>
        {test && <p class="m-0 text-11" role="status" data-testid="ai-test-result">{test}</p>}
        {err && <p class="am-error m-0 rounded-8 px-10 py-6" role="alert">{err}</p>}
        <div class="flex justify-end gap-10">
          {cfg?.status.configured && <button type="button" class="am-btn am-btn-quiet" disabled={busy} onClick={() => save(true)}>Turn AI off</button>}
          <button type="button" class="am-btn" disabled={busy} onClick={onClose}>Close</button>
          <button type="button" class="am-btn am-btn-primary" disabled={busy || !url.trim() || !model.trim()} onClick={() => save()}>{busy ? "Saving…" : "Save and test"}</button>
        </div>
      </div>
    </Modal>
  );
}
