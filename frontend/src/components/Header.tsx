import { useCallback, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "./Icon";
import { formatClock, useClock, useDismiss, type Theme } from "../lib/hooks";
import { formatAgo, type PreviewNotification } from "../data/preview";

interface HeaderProps {
  title: string;
  theme: Theme;
  onThemeChange: (t: Theme) => void;
  notifications: PreviewNotification[];
  /** Pages showing real backend data hide the page-level "Preview data" chip. */
  showPreviewChip?: boolean;
  /** Optional icon inside the title pill (Access Management). Dashboard and Live Monitoring pass none. */
  titleIcon?: IconName;
}

export function Header({ title, theme, onThemeChange, notifications, showPreviewChip = true, titleIcon }: HeaderProps) {
  const now = useClock();
  return (
    <header class="header-area relative col-span-3 flex items-start justify-between">
      <div class="pt-4">
        <h1 class="title-pill rise-in m-0 inline-flex h-36 items-center rounded-10 px-14 text-24 font-bold tracking-[-0.01em]">
          {titleIcon && <Icon name={titleIcon} size="1.375rem" strokeWidth={2.3} class="mr-10" />}
          {title}
        </h1>
        {showPreviewChip && (
        <span class="preview-chip ml-10 rounded-full px-6 py-1 align-middle text-9 font-semibold uppercase" title="Statistics on this page are placeholder data until the backend is connected">
          Preview data
        </span>
        )}
        <div class="mt-12 flex items-center gap-6 pl-8 text-11 font-medium" aria-live="off">
          <span class="status-dot blink inline-block h-9 w-9 rounded-full bg-ok text-ok" aria-hidden="true" />
          <span>System Online</span>
          <span class="text-(color:--text-muted)" aria-hidden="true">
            ·
          </span>
          <time dateTime={now.toISOString()} class="tabular-nums">
            {formatClock(now)}
          </time>
        </div>
      </div>

      <div class="flex items-center gap-26 pt-20 pr-13">
        <Notifications items={notifications} />
        <ThemeSelector theme={theme} onChange={onThemeChange} />
      </div>
    </header>
  );
}

function Notifications({ items }: { items: PreviewNotification[] }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(() => new Set(items.map((n) => n.id)));
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, close);

  const toneColor = { ok: "bg-ok", bad: "bg-bad", hold: "bg-hold" } as const;

  return (
    <div class="relative" ref={ref}>
      <button
        type="button"
        class="relative grid h-30 w-30 cursor-pointer place-items-center rounded-full border-0 bg-transparent transition-transform hover:scale-110"
        aria-label={`Notifications, ${unread.size} unread`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" size="1.375rem" class="glow-icon" strokeWidth={2.2} />
        {unread.size > 0 && (
          <span class="absolute -top-3 -right-2 grid h-14 min-w-14 place-items-center rounded-full bg-bad px-3 text-9 leading-none font-bold text-white shadow-[0_0_0.5rem_rgba(255,61,94,0.9)]">
            {unread.size}
          </span>
        )}
      </button>

      {open && (
        <div role="dialog" aria-label="Notifications" class="menu pop absolute top-38 right-0 z-30 w-260 rounded-12 p-10">
          <div class="mb-8 flex items-center justify-between px-4">
            <span class="text-13 font-semibold">Notifications</span>
            <span class="preview-chip rounded-full px-6 py-1 text-9 font-semibold uppercase">Preview</span>
          </div>
          <ul class="m-0 flex list-none flex-col gap-4 p-0">
            {items.map((n) => {
              const isUnread = unread.has(n.id);
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    class="flex w-full cursor-pointer items-start gap-8 rounded-8 border-0 bg-transparent px-6 py-6 text-left hover:bg-[rgba(70,140,255,0.15)]"
                    onClick={() =>
                      setUnread((s) => {
                        const next = new Set(s);
                        next.delete(n.id);
                        return next;
                      })
                    }
                  >
                    <span class={`status-dot mt-4 h-7 w-7 shrink-0 rounded-full ${toneColor[n.tone]}`} />
                    <span class="flex-1">
                      <span class={`block text-12 ${isUnread ? "font-semibold" : "font-normal opacity-70"}`}>{n.title}</span>
                      <span class="block text-10 text-(color:--text-muted)">
                        {n.detail} · {formatAgo(n.minutesAgo)}
                      </span>
                    </span>
                    {isUnread && <span class="mt-4 h-6 w-6 rounded-full bg-cyan" aria-label="unread" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            class="mt-8 w-full cursor-pointer rounded-8 border border-(color:--card-border) bg-transparent py-6 text-11 font-medium hover:bg-[rgba(70,140,255,0.15)] disabled:cursor-default disabled:opacity-50"
            disabled={unread.size === 0}
            onClick={() => setUnread(new Set())}
          >
            Mark all as read
          </button>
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
