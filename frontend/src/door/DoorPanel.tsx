/**
 * The virtual door (Live Monitoring): an animated door that follows the backend's door state and the status line.
 * While an approval request waits it shows the request and "WAITING FOR ADMIN APPROVAL VIA WHATSAPP": the
 * administrator answers only with the APPROVE / REJECT link in the WhatsApp alert (there is no local Approve / Reject).
 * This component never opens anything and shows "DOOR OPEN" only when the backend reports the door unlocked.
 */
import { WAITING_WHATSAPP } from "./logic";
import type { DoorStatus } from "./useDoorStatus";

export function DoorPanel({ status, compact = false }: { status: DoorStatus; compact?: boolean }) {
  const { view } = status;
  const at = view.holdAt ? new Date(view.holdAt * 1000) : null;
  return (
    <div class={`door-panel door-${view.tone} ${compact ? "door-compact" : ""} pointer-events-auto flex items-center gap-12 rounded-10 px-12 py-8`}
      role="status" aria-live="polite" data-testid="door-panel" data-door={view.tone}>
      <DoorGlyph open={view.tone === "open"} />
      <div class="min-w-0 flex-1">
        <div class="door-title text-13 leading-tight font-bold" data-testid="door-title">{view.title}</div>
        {view.detail && <div class="mt-2 text-11 leading-snug text-(color:--text-muted) [overflow-wrap:anywhere]" data-testid="door-detail">{view.detail}</div>}
        {view.holdId !== null && (
          <div class="mt-1 truncate text-10 font-semibold leading-snug" data-testid="door-waiting"
            title={`Request #${view.holdId}${at ? ` · ${at.toLocaleString()}` : ""} · ${WAITING_WHATSAPP}`}>
            Request #{view.holdId}{at ? ` · ${shortStamp(at)}` : ""} · {WAITING_WHATSAPP}
          </div>
        )}
      </div>
    </div>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");
/** "06 Dec 07:53:08": date and time in one short piece */
function shortStamp(d: Date): string {
  return `${two(d.getDate())} ${MONTHS[d.getMonth()]} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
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
