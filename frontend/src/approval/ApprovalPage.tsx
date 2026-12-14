/**
 * Mobile approval page, opened from the WhatsApp / SMS alert links: #/approval/<token>?a=approve|reject.
 *
 * Visually matches the Smart Home Security HOME ACCESS REQUEST card with side-by-side green APPROVE
 * and red DENY pill buttons. Opening the page (GET) never triggers a decision; pressing APPROVE or DENY
 * posts through the existing authenticated backend approval / AccessEngine endpoints.
 */
import { useEffect, useState } from "preact/hooks";
import { api, apiBase, ApiError } from "../api/client";
import type { ApprovalDto } from "../api/types";
import { AdminTokenDialog } from "../access/ui";
import { AuthedImg } from "../components/AuthedImg";
import { errText } from "../access/shared";
import { useClock } from "../lib/hooks";

/** "#/approval/<token>" -> { token, action }; null for any other hash. The action shown is the one signed into the
 * token (from the backend); a "?a=" left in an old link is only read here for the tests and never decides anything. */
export function parseApprovalHash(hash: string): { token: string; action: "approve" | "reject" | null } | null {
  const m = /^#\/?approval\/([^?/#]{1,200})(?:\?(.*))?$/.exec(hash);
  if (!m) return null;
  const a = new URLSearchParams(m[2] ?? "").get("a");
  return { token: decodeURIComponent(m[1]), action: a === "approve" || a === "reject" ? a : null };
}

type Phase = { kind: "loading" } | { kind: "error"; status: number; text: string } | { kind: "ready"; data: ApprovalDto; at: number };

function visitorDescription(visitor: string): string {
  const clean = (visitor || "").trim();
  if (!clean || clean === "Unknown" || clean === "Unknown Visitor") {
    return "Unknown person detected at your entrance.";
  }
  if (clean.endsWith("(uncertain match)")) {
    const name = clean.slice(0, -"(uncertain match)".length).trim();
    return `${name || "Registered visitor"} detected (uncertain match) at your entrance.`;
  }
  return `Recognized visitor: ${clean} detected at your entrance.`;
}

export function ApprovalPage({ token }: { token: string }) {
  const now = useClock().getTime();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [busyAction, setBusyAction] = useState<"approve" | "reject" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const load = () =>
    api.approval(token).then(
      (data) => setPhase({ kind: "ready", data, at: Date.now() }),
      (e) => setPhase({ kind: "error", status: e instanceof ApiError ? e.status : 0, text: errText(e) }),
    );
  useEffect(() => {
    void load();
  }, [token]);

  const d = phase.kind === "ready" ? phase.data : null;
  const left = d && phase.kind === "ready" ? Math.max(0, Math.round(d.remaining_s - (now - phase.at) / 1000)) : 0;
  const open = !!d && d.state === "pending" && !d.used && left > 0;
  const outcome = d?.result?.outcome;

  const decide = async (choice: "approve" | "reject") => {
    if (!d || busyAction) return;
    setBusyAction(choice);
    setFailure(null);
    try {
      if (choice === d.action) {
        const updated = await api.decideApproval(token, choice);
        setPhase({ kind: "ready", data: updated, at: Date.now() });
      } else {
        await api.resolveHold(d.hold_id, choice);
        await load();
      }
    } catch (e) {
      setFailure(errText(e));
      await load();
    }
    setBusyAction(null);
  };

  return (
    <div
      class="min-h-screen w-full flex flex-col"
      style={{ background: "#efeae2", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}
      data-testid="approval-page"
    >
      {/* SMART HOME SECURITY brand bar */}
      <header
        class="w-full px-14 py-10 text-white shadow-sm"
        style={{ background: "#075e54" }}
      >
        <div class="mx-auto flex w-full max-w-[30rem] items-center gap-10">
          <span
            class="grid h-36 w-36 shrink-0 place-items-center rounded-full bg-white"
            aria-hidden="true"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9.5Z" fill="#0e4a8a" />
              <circle cx="17.5" cy="17.5" r="5" fill="#ffffff" />
              <path d="m15.5 17.5 1.3 1.3 2.7-2.8" stroke="#0e4a8a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </span>
          <div class="min-w-0">
            <h1 class="m-0 text-15 font-bold tracking-wide leading-tight text-white">SMART HOME SECURITY</h1>
            <p class="m-0 mt-1 text-11 text-[#c8efe4]">Secure visitor access approval</p>
          </div>
        </div>
      </header>

      <main class="mx-auto flex w-full max-w-[30rem] flex-1 flex-col gap-12 px-12 py-16" aria-label="Visitor approval">
        <section
          class="rounded-16 bg-white p-14 text-[#111827] shadow-md"
          style={{ border: "1px solid rgba(15, 23, 42, 0.08)" }}
        >
          {phase.kind === "loading" && <p class="m-0 py-16 text-center text-14 text-[#475569]">Loading access request…</p>}

          {phase.kind === "error" && (
            <div class="grid gap-8" role="alert" data-testid="approval-error" data-status={phase.status}>
              <div class="flex items-center gap-8">
                <span aria-hidden="true" class="text-18">🚨</span>
                <h2 class="m-0 text-16 font-bold text-[#0f172a]">
                  {phase.status === 410
                    ? "THIS REQUEST HAS EXPIRED"
                    : phase.status === 401
                    ? "ADMIN SIGN-IN REQUIRED"
                    : phase.status === 409
                    ? "REQUEST ALREADY ANSWERED"
                    : "INVALID APPROVAL LINK"}
                </h2>
              </div>
              <p class="m-0 text-13 text-[#475569]">{phase.text}</p>
              <p class="m-0 rounded-10 bg-[#f8fafc] px-10 py-8 text-12 text-[#334155]" style={{ border: "1px solid #e2e8f0" }}>
                The door stays <b>LOCKED</b>. Open Live Monitoring on your dashboard to review active visitors.
              </p>
              {phase.status === 401 && (
                <button
                  type="button"
                  class="mt-4 cursor-pointer rounded-10 border-0 px-14 py-10 text-14 font-bold text-white"
                  style={{ background: "#075e54" }}
                  onClick={() => {
                    setPhase({ kind: "loading" });
                    void load();
                  }}
                >
                  Sign in / pair phone
                </button>
              )}
            </div>
          )}

          {d && (
            <div class="grid gap-10">
              {/* Alert heading */}
              <div class="flex items-center gap-8">
                <span class="grid h-28 w-28 shrink-0 place-items-center rounded-full bg-[#fee2e2]" aria-hidden="true">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
                    <path d="M7 18h10l-1-8a4 4 0 1 0-8 0l-1 8Z" fill="#dc2626" />
                    <path d="M5 20h14" stroke="#991b1b" stroke-width="2" stroke-linecap="round" />
                    <path d="M12 2v2M4.5 6.5l1.4 1.4M19.5 6.5l-1.4 1.4" stroke="#dc2626" stroke-width="2" stroke-linecap="round" />
                  </svg>
                </span>
                <h2 class="m-0 text-16 font-extrabold tracking-tight text-[#0f172a]">HOME ACCESS REQUEST</h2>
              </div>

              {/* Visitor photograph */}
              {d.has_photo ? (
                <div class="overflow-hidden rounded-10 bg-[#f1f5f9]" style={{ border: "1px solid #e2e8f0" }}>
                  <AuthedImg
                    src={`${apiBase()}${api.approvalPhotoPath(token)}`}
                    alt="Visitor photograph"
                    class="block w-full object-cover"
                    style={{ maxHeight: "20rem" }}
                  />
                </div>
              ) : (
                <div
                  class="rounded-10 bg-[#f8fafc] px-12 py-16 text-center text-12 text-[#64748b]"
                  style={{ border: "1px dashed #cbd5e1" }}
                >
                  No visitor photograph was saved for this request.
                </div>
              )}

              {/* Visitor description */}
              <p class="m-0 text-15 font-medium leading-snug text-[#111827]">
                {visitorDescription(d.visitor)}
              </p>

              <hr class="my-2 border-0 border-t border-[#e2e8f0]" />

              {/* Request metadata matching reference card */}
              <div class="grid gap-4 text-14 text-[#1e293b]" data-testid="approval-details">
                <div class="flex flex-wrap items-baseline justify-between gap-6">
                  <span>
                    Access request ID: <b class="font-bold text-[#0f172a]">REQ-{d.hold_id}</b>
                  </span>
                  <span class="text-12 text-[#64748b]">
                    {new Date(d.created_at * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    {d.camera_id ? ` · ${d.camera_id}` : ""}
                  </span>
                </div>
                <div class="text-12 text-[#64748b]">
                  Date: {new Date(d.created_at * 1000).toLocaleDateString()} · {new Date(d.created_at * 1000).toLocaleTimeString()}
                </div>
                <div class="mt-2 flex flex-wrap items-center gap-6 text-13" data-testid="approval-status" data-state={open ? "pending" : outcome ?? d.state}>
                  <span class="text-[#1e293b]">Status:</span>
                  {open ? (
                    <span class="font-extrabold tracking-wide text-[#15803d]">
                      WAITING FOR ADMIN APPROVAL
                    </span>
                  ) : outcome === "ALLOW" ? (
                    <span class="font-extrabold text-[#15803d]">APPROVED — DOOR UNLOCKED</span>
                  ) : outcome === "DENY" ? (
                    <span class="font-extrabold text-[#dc2626]">
                      {d.state === "expired" ? "EXPIRED — DOOR LOCKED" : "DENIED — DOOR LOCKED"}
                    </span>
                  ) : (
                    <span class="font-extrabold text-[#dc2626]">
                      {d.state === "expired" || left <= 0 ? "EXPIRED — DOOR LOCKED" : "ALREADY ANSWERED"}
                    </span>
                  )}
                  {open && (
                    <span class="ml-auto rounded-full bg-[#f1f5f9] px-8 py-2 text-11 font-semibold tabular-nums text-[#334155]">
                      {left}s left
                    </span>
                  )}
                </div>
              </div>

              {d.result && (
                <p class="m-0 text-11 text-[#64748b]" data-testid="approval-result">
                  Recorded by {d.result.actor} · {new Date(d.result.created_at * 1000).toLocaleTimeString()}
                </p>
              )}

              {failure && (
                <p class="m-0 rounded-8 bg-[#fee2e2] px-10 py-6 text-12 font-medium text-[#b91c1c]" role="alert" data-testid="approval-failure">
                  {failure}
                </p>
              )}

              {/* Side-by-side green APPROVE and red DENY pill buttons */}
              {open && (
                <div class="mt-2 grid grid-cols-2 gap-10" data-testid="approval-confirm" data-action={d.action}>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => decide("approve")}
                    data-testid={d.action === "approve" ? "approval-confirm-yes" : "approval-approve-btn"}
                    class="flex cursor-pointer items-center justify-center gap-8 rounded-12 px-10 py-10 text-15 font-extrabold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-60"
                    style={{
                      background: "#dcfce7",
                      border: "1.5px solid #86efac",
                      color: "#15803d",
                    }}
                  >
                    <span class="grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{ background: "#16a34a" }} aria-hidden="true">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                        <path d="m5 12 5 5L20 7" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
                      </svg>
                    </span>
                    <span>{busyAction === "approve" ? "OPENING…" : "APPROVE"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => decide("reject")}
                    data-testid={d.action === "reject" ? "approval-confirm-yes" : "approval-deny-btn"}
                    class="flex cursor-pointer items-center justify-center gap-8 rounded-12 px-10 py-10 text-15 font-extrabold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-60"
                    style={{
                      background: "#fee2e2",
                      border: "1.5px solid #fca5a5",
                      color: "#dc2626",
                    }}
                  >
                    <span class="grid h-24 w-24 shrink-0 place-items-center rounded-full" style={{ background: "#dc2626" }} aria-hidden="true">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                        <path d="M6 6l12 12M18 6 6 18" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
                      </svg>
                    </span>
                    <span>{busyAction === "reject" ? "DENYING…" : "DENY"}</span>
                  </button>
                </div>
              )}

              <div class="flex items-center justify-end pt-2 text-11 text-[#64748b]">
                <span>{new Date(d.created_at * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            </div>
          )}
        </section>

        <p class="m-0 text-center text-11 text-[#475569]">
          Secured by AccessEngine · One-time approval unlocks the virtual door for 10 seconds then automatically relocks.
        </p>
      </main>
      <AdminTokenDialog />
    </div>
  );
}
