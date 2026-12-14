/** Small UI building blocks for Access Management (modal, toggle switch, toasts, admin token prompt). */
import { render, type ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { Icon, type IconName } from "../components/Icon";
import { api } from "../api/client";
import { onTokenRequest, type TokenRequest } from "../api/admin";

export function Modal({ title, icon, onClose, children, wide = false, busy = false }: {
  title: string;
  icon?: IconName;
  onClose: () => void;
  children: ComponentChildren;
  wide?: boolean;
  busy?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const live = useRef({ busy, onClose });
  live.current = { busy, onClose };
  // once per dialog: focus the first field, and give focus back to the opener when it closes
  // (was re-run whenever `busy` changed, which lost the opener and kept a stale onClose)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-close])");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !live.current.busy) live.current.onClose();
      if (e.key === "Tab" && ref.current) {
        const items = [...ref.current.querySelectorAll<HTMLElement>("button, input, select, textarea, [tabindex='0']")].filter((x) => !x.hasAttribute("disabled"));
        if (!items.length) return;
        const [a, z] = [items[0], items[items.length - 1]];
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault();
          z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault();
          a.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (prev?.isConnected) prev.focus?.();
    };
  }, []);
  return (
    <BodyPortal>
    <div class="am-overlay fixed inset-0 z-50 grid place-items-center p-16" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} class={`am-dialog pop glass-card w-full rounded-14 p-18 ${wide ? "max-w-640" : "max-w-460"}`}>
        <div class="mb-14 flex items-center justify-between">
          <h2 class="m-0 flex items-center gap-10 text-16 font-semibold">
            {icon && <Icon name={icon} size="1.25rem" class="glow-icon text-[#9fd0ff]" strokeWidth={2.2} />}
            {title}
          </h2>
          <button type="button" data-close class="am-icon-btn grid h-26 w-26 cursor-pointer place-items-center rounded-6" aria-label="Close" disabled={busy} onClick={onClose}>
            <Icon name="x" size="1rem" />
          </button>
        </div>
        {children}
      </div>
    </div>
    </BodyPortal>
  );
}

/** Renders its children in a <div> on <body>. Cards use the `rise-in` animation, whose kept transform makes
 * `position: fixed` relative to the card; a dialog opened inside a card was squeezed into it (Settings). */
function BodyPortal({ children }: { children: ComponentChildren }) {
  const host = useRef<HTMLDivElement | null>(null);
  if (!host.current && typeof document !== "undefined") host.current = document.createElement("div");
  useLayoutEffect(() => {
    const h = host.current!;
    document.body.appendChild(h);
    return () => { render(null, h); h.remove(); };
  }, []);
  useLayoutEffect(() => { render(<>{children}</>, host.current!); });
  return null;
}

export function Toggle({ checked, onChange, label, disabled, busy }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-busy={busy}
      disabled={disabled || busy}
      class={`am-switch relative h-22 w-40 shrink-0 cursor-pointer rounded-full ${checked ? "am-switch-on" : ""} ${busy ? "opacity-60" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span class="am-knob absolute top-3 h-16 w-16 rounded-full" />
    </button>
  );
}

export interface ToastMsg {
  id: number;
  tone: "ok" | "bad" | "warn";
  text: string;
}

let toastId = 0;
export function useToasts() {
  const [items, setItems] = useState<ToastMsg[]>([]);
  const push = (tone: ToastMsg["tone"], text: string, ms = 6000) => {
    const id = ++toastId;
    setItems((xs) => [...xs.slice(-2), { id, tone, text }]);
    window.setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), ms);
  };
  const dismiss = (id: number) => setItems((xs) => xs.filter((x) => x.id !== id));
  return { items, push, dismiss };
}

export function Toasts({ items, dismiss }: { items: ToastMsg[]; dismiss: (id: number) => void }) {
  const icon: Record<ToastMsg["tone"], IconName> = { ok: "circleCheck", bad: "circleAlert", warn: "triangleAlert" };
  return (
    <div class="pointer-events-none fixed right-16 bottom-16 z-[60] flex max-w-360 flex-col gap-8" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} role={t.tone === "bad" ? "alert" : "status"} class={`am-toast am-toast-${t.tone} pop pointer-events-auto flex items-start gap-8 rounded-10 px-12 py-10 text-12`}>
          <Icon name={icon[t.tone]} size="1rem" class="mt-1 shrink-0" strokeWidth={2.3} />
          <span class="flex-1 leading-snug">{t.text}</span>
          <button type="button" class="am-icon-btn -mt-2 -mr-4 grid h-20 w-20 shrink-0 cursor-pointer place-items-center rounded-4" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
            <Icon name="x" size="0.75rem" />
          </button>
        </div>
      ))}
    </div>
  );
}

/** Answers requestAdminToken(): asks for SHS_ADMIN_TOKEN from backend\.env and exchanges it for an HttpOnly session cookie. */
export function AdminTokenDialog() {
  const [req, setReq] = useState<TokenRequest | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => onTokenRequest((r) => {
    setReq(r);
    setValue("");
    setErr(null);
    setBusy(false);
  }), []);
  if (!req) return null;
  const submit = async (e: Event) => {
    e.preventDefault();
    const token = value.trim();
    if (!token || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api.adminLogin(token);
      req.resolve(token);
    } catch (ex) {
      setErr((ex as Error).message || "The backend rejected that token. Check it and try again.");
      setBusy(false);
    }
  };
  return (
    <Modal title="Admin sign-in required" icon="keyRound" onClose={() => req.resolve(null)} busy={busy}>
      <form onSubmit={submit}>
        {(err || req.reason === "rejected") && (
          <p class="am-error mb-10 rounded-8 px-10 py-6 text-12">{err ?? "The backend rejected that token. Check it and try again."}</p>
        )}
        <p class="mt-0 mb-12 text-12 leading-relaxed text-(color:--text-muted)">
          <b>Easiest option on a phone:</b> open <b>Settings &gt; More settings &gt; Admin &amp; Security</b> on your laptop, click <b>Pair phone (QR code)</b>, and scan it once. No token typing is needed.
        </p>
        <p class="mt-0 mb-12 text-12 leading-relaxed text-(color:--text-muted)">
          Or paste <code>SHS_ADMIN_TOKEN</code> from <code>backend\.env</code> once here. This browser remembers your session securely with an HttpOnly cookie.
        </p>
        <label class="am-label" for="am-token">Admin token</label>
        <input id="am-token" type="password" autoComplete="off" spellcheck={false} class="am-input" value={value} onInput={(e) => setValue((e.target as HTMLInputElement).value)} />
        <div class="mt-16 flex justify-end gap-10">
          <button type="button" class="am-btn" disabled={busy} onClick={() => req.resolve(null)}>Cancel</button>
          <button type="submit" class="am-btn am-btn-primary" disabled={!value.trim() || busy}>{busy ? "Signing in…" : "Continue"}</button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmDialog({ title, body, confirmLabel, danger, onConfirm, onClose }: {
  title: string;
  body: ComponentChildren;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal title={title} icon={danger ? "triangleAlert" : "circleAlert"} onClose={onClose} busy={busy}>
      <div class="text-13 leading-relaxed">{body}</div>
      {err && <p class="am-error mt-12 mb-0 rounded-8 px-10 py-6 text-12" role="alert">{err}</p>}
      <div class="mt-18 flex justify-end gap-10">
        <button type="button" class="am-btn" disabled={busy} onClick={onClose}>Cancel</button>
        <button
          type="button"
          class={`am-btn ${danger ? "am-btn-danger" : "am-btn-primary"}`}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              await onConfirm();
              onClose();
            } catch (e) {
              setErr((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
