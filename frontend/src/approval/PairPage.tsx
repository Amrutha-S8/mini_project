/**
 * One-time mobile pairing page: #/pair/<code>.
 *
 * Opening this URL never pairs the device (link previews / GET requests do nothing).
 * The administrator explicitly presses "Pair this phone as administrator" to exchange the
 * single-use 5-minute code for a signed 30-day HttpOnly session cookie. SHS_ADMIN_TOKEN
 * is never placed in the URL or sent to the browser.
 */
import { useState } from "preact/hooks";
import { api } from "../api/client";
import { errText } from "../access/shared";

/** "#/pair/<code>" -> { code }; null for any other hash. */
export function parsePairHash(hash: string): { code: string } | null {
  const m = /^#\/?pair\/([^?/#]{8,128})(?:\?.*)?$/.exec(hash);
  if (!m) return null;
  try {
    return { code: decodeURIComponent(m[1]) };
  } catch {
    return null;
  }
}

type State = { kind: "idle" } | { kind: "busy" } | { kind: "ok"; days: number } | { kind: "error"; text: string };

export function PairPage({ code }: { code: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  const pair = async () => {
    setState({ kind: "busy" });
    try {
      const r = await api.redeemPairCode(code);
      setState({ kind: "ok", days: Math.max(1, Math.round(r.expires_in_s / 86400)) });
    } catch (e) {
      setState({ kind: "error", text: errText(e) });
    }
  };

  return (
    <div class="app-shell" data-testid="pair-page">
      <main class="mx-auto flex w-full max-w-[30rem] flex-col gap-12 px-12 py-16" aria-label="Pair administrator phone">
        <header class="text-center">
          <p class="m-0 text-11 font-semibold tracking-wide text-(color:--text-muted)">SMART HOME SECURITY</p>
          <h1 class="m-0 mt-2 text-20 font-bold">Pair administrator phone</h1>
        </header>
        <section class="glass-card grid gap-10 p-14">
          {state.kind === "idle" || state.kind === "busy" ? (
            <>
              <p class="m-0 text-13 leading-relaxed">
                Tap the button below to securely sign this phone in as administrator using an HttpOnly cookie. You will not need to type <code>SHS_ADMIN_TOKEN</code> when opening WhatsApp approval links.
              </p>
              <button type="button" class="am-btn am-btn-primary py-10 text-14" disabled={state.kind === "busy"} onClick={pair} data-testid="pair-confirm">
                {state.kind === "busy" ? "Pairing…" : "Pair this phone as administrator"}
              </button>
              <p class="m-0 text-10 text-(color:--text-muted)">
                This pairing code works once and expires after 5 minutes. Only pair a phone you own.
              </p>
            </>
          ) : state.kind === "ok" ? (
            <div class="grid gap-8" data-testid="pair-success">
              <p class="m-0 text-15 font-semibold text-ok">Phone paired</p>
              <p class="m-0 text-13 leading-relaxed">
                This browser is now signed in for {state.days} days (HttpOnly cookie). Future WhatsApp approval links for this address will open directly with the visitor photo and Approve / Reject buttons.
              </p>
              <a href="#/" class="am-btn am-btn-primary text-center no-underline">Open dashboard</a>
            </div>
          ) : (
            <div class="grid gap-8" role="alert" data-testid="pair-error">
              <p class="m-0 text-15 font-semibold text-bad">Pairing failed</p>
              <p class="m-0 text-12 text-(color:--text-muted)">{state.text}</p>
              <p class="m-0 text-12">
                Generate a fresh QR code in <b>Settings &gt; More settings &gt; Admin &amp; Security</b> on your laptop and scan it again.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
