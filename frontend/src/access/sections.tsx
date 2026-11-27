/**
 * Manual override dialog (used by Settings). The backend's AccessEngine records and decides the unlock;
 * this only sends the homeowner's request with the admin token.
 */
import { useState } from "preact/hooks";
import { api } from "../api/client";
import { Modal } from "./ui";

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
