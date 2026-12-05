/**
 * The virtual door (Dashboard and Live Monitoring): an animated door that follows the backend's door state, the
 * status line and, while an approval request waits, Approve / Reject for the administrator. Approve asks
 * AccessEngine to resolve the HOLD (it records a MANUAL ALLOW and opens the door itself); this component never opens
 * anything and shows "DOOR OPEN" only when the backend reports the door unlocked.
 */
import { useState } from "preact/hooks";
import { api } from "../api/client";
import { errText } from "../access/shared";
import type { DoorStatus } from "./useDoorStatus";

export function DoorPanel({ status, compact = false }: { status: DoorStatus; compact?: boolean }) {
  const { view } = status;
  const [busy, setBusy] = useState<"ALLOW" | "DENY" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const answer = async (action: "ALLOW" | "DENY") => {
    if (!view.holdId || busy) return;
    setBusy(action);
    setErr(null);
    try {
      await api.resolveHold(view.holdId, action);
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(null);
    status.reload();
  };
  return (
    <div class={`door-panel door-${view.tone} ${compact ? "door-compact" : ""} pointer-events-auto flex items-center gap-12 rounded-10 px-12 py-8`}
      role="status" aria-live="polite" data-testid="door-panel" data-door={view.tone}>
      <DoorGlyph open={view.tone === "open"} />
      <div class="min-w-0 flex-1">
        <div class="door-title text-13 leading-tight font-bold" data-testid="door-title">{view.title}</div>
        {view.detail && <div class="mt-2 text-11 leading-snug text-(color:--text-muted) [overflow-wrap:anywhere]" data-testid="door-detail">{view.detail}</div>}
        {err && <div class="mt-2 text-11 text-bad" role="alert" data-testid="door-error">{err}</div>}
      </div>
      {view.holdId !== null && (
        <div class="flex shrink-0 gap-6">
          <button type="button" class="am-btn am-btn-sm door-reject" disabled={busy !== null} data-testid="door-reject" onClick={() => answer("DENY")}>
            {busy === "DENY" ? "…" : "Reject"}</button>
          <button type="button" class="am-btn am-btn-sm am-btn-primary door-approve" disabled={busy !== null} data-testid="door-approve" onClick={() => answer("ALLOW")}>
            {busy === "ALLOW" ? "…" : "Approve"}</button>
        </div>
      )}
    </div>
  );
}

/** A door in its frame; the leaf swings open (CSS transition) only while the backend reports it unlocked. */
function DoorGlyph({ open }: { open: boolean }) {
  return (
    <span class="door-glyph relative block h-40 w-30 shrink-0" aria-hidden="true">
      <span class="door-frame absolute inset-0 rounded-3" />
      <span class={`door-leaf absolute inset-2 rounded-2 ${open ? "door-leaf-open" : ""}`}>
        <span class="door-knob absolute top-1/2 right-3 h-4 w-4 rounded-full" />
      </span>
    </span>
  );
}
