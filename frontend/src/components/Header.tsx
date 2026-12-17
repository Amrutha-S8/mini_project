import { useCallback, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "./Icon";
import { formatClock, navigate, useClock, useDismiss, type Theme } from "../lib/hooks";
import { useAlerts } from "../events/alerts";
import { backendLabel, retryNow, useBackendInfo, useLiveUpdates } from "../lib/backend";
import { BADGE_COLOR, eventRow, fmtEventTime, isUnread } from "../events/logic";
import { VoiceToggle } from "../voice/useVoice";

interface HeaderProps {
  title: string;
  theme: Theme;
  onThemeChange: (t: Theme) => void;
  /** Optional icon inside the title pill (Access Management). Dashboard and Live Monitoring pass none. */
  titleIcon?: IconName;
}

export function Header({ title, theme, onThemeChange, titleIcon }: HeaderProps) {
  const now = useClock();
  const bi = useBackendInfo();
  const backend = backendLabel(bi.state, useLiveUpdates(), bi.database, bi.readOk, bi.recognition);
  const [checking, setChecking] = useState(false);
  const lastOk = bi.lastOkAt ? ` Last successful contact: ${formatClock(new Date(bi.lastOkAt))}.` : "";
  return (
    <header class="header-area relative col-span-3 flex items-start justify-between">
      <div class="pt-4">
        <h1 class="title-pill rise-in m-0 inline-flex h-36 items-center rounded-10 px-14 text-24 font-bold tracking-[-0.01em]">
          {titleIcon && <Icon name={titleIcon} size="1.375rem" strokeWidth={2.3} class="mr-10" />}
          {title}
        </h1>
        <div class="mt-12 flex items-center gap-6 pl-8 text-11 font-medium" aria-live="off">
          {/* real backend reachability (GET /api/health), never a fixed "online" */}
          <span class={`status-dot inline-block h-9 w-9 rounded-full ${backend.tone === "ok" ? "blink bg-ok text-ok" : backend.tone === "warn" ? "bg-[#ffc53d] text-[#ffc53d]" : backend.tone === "bad" ? "bg-bad text-bad" : "bg-[#8ea4d2] text-[#8ea4d2]"}`} aria-hidden="true" />
          <span data-testid="backend-status" data-state={backend.tone} role="status" title={backend.help + lastOk}>{backend.text}</span>
          {(bi.state === "offline" || bi.database === false) && (
            // on every page: check now instead of waiting for the next automatic check
            <button type="button" class="hdr-retry cursor-pointer rounded-6 border-0 px-6 py-1 text-10 font-semibold" disabled={checking} data-testid="header-retry"
              onClick={async () => { setChecking(true); try { await retryNow(); } finally { setChecking(false); } }}
              title={(bi.lastOkAt ? `Last successful contact ${formatClock(new Date(bi.lastOkAt))}. ` : "No successful contact since this page opened. ") + backend.help}>
              {checking ? "Checking…" : "Retry now"}
            </button>
          )}
          <span class="text-(color:--text-muted)" aria-hidden="true">
            ·
          </span>
          <time dateTime={now.toISOString()} class="tabular-nums">
            {formatClock(now)}
          </time>
        </div>
      </div>

      <div class="flex items-center gap-26 pt-20 pr-13">
        <VoiceToggle />
        <Notifications />
        <ThemeSelector theme={theme} onChange={onThemeChange} />
      </div>
    </header>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const alerts = useAlerts();
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, close);
  const now = useClock().getTime();
  const rows = (alerts.items ?? []).map((e) => ({ e, v: eventRow(e) }));
  const unread = rows.filter(({ e }) => isUnread(e.id, alerts.read)).length;
  const go = (query: Record<string, string>) => {
    setOpen(false);
    navigate("security-events", { ...query, n: String(Date.now()) }); // n: reopen even if the same entry was opened before
  };

  return (
    <div class="relative" ref={ref}>
      <button
        type="button"
        class="relative grid h-30 w-30 cursor-pointer place-items-center rounded-full border-0 bg-transparent transition-transform hover:scale-110"
        aria-label={alerts.error ? "Notifications, backend offline" : `Notifications, ${unread} unread`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" size="1.375rem" class="glow-icon" strokeWidth={2.2} />
        {unread > 0 && (
          <span class="absolute -top-3 -right-2 grid h-14 min-w-14 place-items-center rounded-full bg-bad px-3 text-9 leading-none font-bold text-white shadow-[0_0_0.5rem_rgba(255,61,94,0.9)]" data-testid="bell-count">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Notifications" class="menu pop absolute top-38 right-0 z-30 w-280 rounded-12 p-10">
          <div class="mb-8 flex items-center justify-between px-4">
            <span class="text-13 font-semibold">Security Alerts</span>
            <span class="text-10 text-(color:--text-muted)">from the backend</span>
          </div>
          {alerts.error ? (
            <p class="m-0 px-6 py-8 text-11 leading-relaxed text-(color:--text-muted)" role="status">
              {alerts.error}: alerts can't be loaded. Real alerts appear here once the backend is running.
            </p>
          ) : alerts.items === null ? (
            <p class="m-0 px-6 py-8 text-11 text-(color:--text-muted)">Loading alerts…</p>
          ) : rows.length === 0 ? (
            <p class="m-0 px-6 py-8 text-11 text-(color:--text-muted)" role="status">No security alerts in the last 30 days.</p>
          ) : (
            <ul class="m-0 flex max-h-280 list-none flex-col gap-2 overflow-y-auto p-0">
              {rows.map(({ e, v }) => {
                const isNew = isUnread(e.id, alerts.read);
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      class="flex w-full cursor-pointer items-start gap-8 rounded-8 border-0 bg-transparent px-6 py-6 text-left hover:bg-[rgba(70,140,255,0.15)]"
                      data-alert-id={e.id}
                      onClick={() => {
                        alerts.markRead(e.id);
                        go({ event: String(e.id) });
                      }}
                    >
                      <span class="status-dot mt-4 h-7 w-7 shrink-0 rounded-full" style={{ background: BADGE_COLOR[v.badge], color: BADGE_COLOR[v.badge] }} />
                      <span class="min-w-0 flex-1">
                        <span class={`block truncate text-12 ${isNew ? "font-semibold" : "font-normal opacity-70"}`}>{v.title}</span>
                        <span class="block truncate text-10 text-(color:--text-muted)">
                          {v.who !== "–" ? `${v.who} · ` : ""}{fmtEventTime(v.at, now)}
                        </span>
                      </span>
                      {isNew && <span class="mt-4 h-6 w-6 shrink-0 rounded-full bg-cyan" aria-label="unread" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div class="mt-8 flex gap-6">
            <button
              type="button"
              class="flex-1 cursor-pointer rounded-8 border border-(color:--card-border) bg-transparent py-6 text-11 font-medium hover:bg-[rgba(70,140,255,0.15)] disabled:cursor-default disabled:opacity-50"
              disabled={unread === 0}
              onClick={() => alerts.markAllRead()}
            >
              Mark all as read
            </button>
            <button
              type="button"
              class="flex-1 cursor-pointer rounded-8 border border-(color:--card-border) bg-transparent py-6 text-11 font-medium hover:bg-[rgba(70,140,255,0.15)]"
              onClick={() => go({ tab: "alerts" })}
            >
              View all alerts
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ThemeSelector({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, close);

  // The trigger offers the theme you can switch to (as in the reference: "Light" while in dark mode).
  const other: Theme = theme === "dark" ? "light" : "dark";
  const options: { id: Theme; label: string; icon: "sun" | "moon" }[] = [
    { id: "dark", label: "Dark", icon: "moon" },
    { id: "light", label: "Light", icon: "sun" },
  ];

  return (
    <div class="relative" ref={ref}>
      <button
        type="button"
        class="flex cursor-pointer items-center gap-8 rounded-8 border-0 bg-transparent px-4 py-2 text-14 font-medium hover:bg-[rgba(70,140,255,0.12)]"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Theme: ${theme}. Change theme`}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name={other === "light" ? "sun" : "moon"} size="1.375rem" class="glow-icon" strokeWidth={2.2} />
        <span class="w-40 text-left">{other === "light" ? "Light" : "Dark"}</span>
        <Icon name="chevronDown" size="0.875rem" strokeWidth={2.4} class={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul role="listbox" aria-label="Theme" class="menu pop absolute top-34 right-0 z-30 m-0 w-150 list-none rounded-10 p-6">
          {options.map((o) => (
            <li key={o.id} role="option" aria-selected={theme === o.id}>
              <button
                type="button"
                class="flex w-full cursor-pointer items-center gap-8 rounded-6 border-0 bg-transparent px-8 py-7 text-12 hover:bg-[rgba(70,140,255,0.15)]"
                onClick={() => {
                  onChange(o.id);
                  setOpen(false);
                }}
              >
                <Icon name={o.icon} size="1rem" />
                <span class="flex-1 text-left">{o.label}</span>
                {theme === o.id && <Icon name="check" size="0.875rem" class="text-cyan" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
