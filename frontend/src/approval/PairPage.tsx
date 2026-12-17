/**
 * One-time mobile pairing page: #/pair/<code>.
 *
 * Opening this URL never pairs the device (link previews / GET requests check metadata only).
 * The administrator explicitly presses "Pair this phone as administrator" to exchange the
 * single-use 24-hour code for a signed 24-hour HttpOnly session cookie. SHS_ADMIN_TOKEN
 * is never placed in the URL or sent to the browser.
 */
import { useEffect, useState } from "preact/hooks";
import { api } from "../api/client";
import { errText } from "../access/shared";
import { fmtFull } from "../events/logic";
import { durationText } from "../settings/logic";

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

type Info = { created_at: number; expires_at: number; remaining_s: number; session_ttl_s: number };
type State =
  | { kind: "checking" }
  | { kind: "idle"; info: Info | null }
  | { kind: "busy"; info: Info | null }
  | { kind: "ok"; hours: number; expiresAt: number }
  | { kind: "error"; text: string; expired?: boolean };

export function PairPage({ code }: { code: string }) {
  const [state, setState] = useState<State>({ kind: "checking" });

  useEffect(() => {
    let stop = false;
    setState({ kind: "checking" });
    api.checkPairCode(code).then(
      (info) => { if (!stop) setState({ kind: "idle", info }); },
      (e) => {
        if (stop) return;
        const text = errText(e);
        setState({ kind: "error", text, expired: /expir|used|invalid/i.test(text) });
      },
    );
    return () => { stop = true; };
  }, [code]);

  const pair = async () => {
    const info = state.kind === "idle" ? state.info : null;
    setState({ kind: "busy", info });
    try {
      const r = await api.redeemPairCode(code);
      const hours = Math.max(1, Math.round(r.expires_in_s / 3600));
      setState({ kind: "ok", hours, expiresAt: Math.round(Date.now() / 1000) + r.expires_in_s });
    } catch (e) {
      const text = errText(e);
      setState({ kind: "error", text, expired: /expir|used|invalid/i.test(text) });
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
          {state.kind === "checking" ? (
            <p class="m-0 text-12 text-(color:--text-muted)">Checking pairing link…</p>
          ) : state.kind === "idle" || state.kind === "busy" ? (
            <>
              <p class="m-0 text-13 leading-relaxed">
                Tap the button below to securely sign this phone in as administrator using an HttpOnly cookie. You will not need to type <code>SHS_ADMIN_TOKEN</code> when opening WhatsApp approval links for the next {state.info ? Math.max(1, Math.round(state.info.session_ttl_s / 3600)) : 24} hours.
              </p>
              {state.info && (
                <p class="m-0 text-11 text-(color:--text-muted)">
                  QR code expires: <b>{fmtFull(state.info.expires_at * 1000)}</b> · Remaining: <b>{durationText(state.info.remaining_s)}</b>
                </p>
              )}
              <button type="button" class="am-btn am-btn-primary py-10 text-14" disabled={state.kind === "busy"} onClick={pair} data-testid="pair-confirm">
                {state.kind === "busy" ? "Pairing…" : "Pair this phone as administrator"}
              </button>
              <p class="m-0 text-10 text-(color:--text-muted)">
                This single-use pairing code works once and stays valid for {state.info ? `${Math.max(1, Math.round(state.info.session_ttl_s / 3600))} hours` : "24 hours"}. Only pair a phone you own.
              </p>
            </>
          ) : state.kind === "ok" ? (
            <div class="grid gap-8" data-testid="pair-success">
              <p class="m-0 text-15 font-semibold text-ok">Administrator phone paired.</p>
              <p class="m-0 text-12 font-semibold text-ok">Session active – {state.hours} hours.</p>
              <p class="m-0 text-13 leading-relaxed">
                This browser is signed in until <b>{fmtFull(state.expiresAt * 1000)}</b> (HttpOnly cookie). Future WhatsApp approval links for this address will open directly with the visitor photo and Approve / Reject buttons.
              </p>
              <a href="#/" class="am-btn am-btn-primary text-center no-underline">Open dashboard</a>
            </div>
          ) : (
            <div class="grid gap-8" role="alert" data-testid="pair-error">
              <p class="m-0 text-15 font-semibold text-bad">{state.expired ? "Pairing QR expired or already used." : "Pairing failed"}</p>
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
