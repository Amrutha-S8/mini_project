/**
 * Approval page, opened from the WhatsApp alert's APPROVE / REJECT link: #/approval/<token>?a=approve|reject.
 *
 * The link only opens this page. Nothing happens until the administrator confirms here, and every request needs the
 * admin token (asked once by the usual token dialog, kept for this tab only). AccessEngine makes the decision, exactly
 * as for Approve / Reject in Live Monitoring; the link works once and only until the request expires.
 */
import { useEffect, useState } from "preact/hooks";
import { api, apiBase, ApiError } from "../api/client";
import type { ApprovalDto } from "../api/types";
import { AdminTokenDialog } from "../access/ui";
import { AuthedImg } from "../components/AuthedImg";
import { errText } from "../access/shared";
import { useClock } from "../lib/hooks";

/** "#/approval/<token>?a=approve" -> { token, action }; null for any other hash. */
export function parseApprovalHash(hash: string): { token: string; action: "approve" | "reject" | null } | null {
  const m = /^#\/?approval\/([^?/#]{1,200})(?:\?(.*))?$/.exec(hash);
  if (!m) return null;
  const a = new URLSearchParams(m[2] ?? "").get("a");
  return { token: decodeURIComponent(m[1]), action: a === "approve" || a === "reject" ? a : null };
}

type Phase = { kind: "loading" } | { kind: "error"; status: number; text: string } | { kind: "ready"; data: ApprovalDto; at: number };

export function ApprovalPage({ token, action }: { token: string; action: "approve" | "reject" | null }) {
  const now = useClock().getTime();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [confirm, setConfirm] = useState<"approve" | "reject" | null>(action);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const load = () => api.approval(token).then(
    (data) => setPhase({ kind: "ready", data, at: Date.now() }),
    (e) => setPhase({ kind: "error", status: e instanceof ApiError ? e.status : 0, text: errText(e) }),
  );
  useEffect(() => { void load(); }, [token]);

  const decide = async (a: "approve" | "reject") => {
    setBusy(true);
    setFailure(null);
    try {
      const data = await api.decideApproval(token, a);
      setPhase({ kind: "ready", data, at: Date.now() });
    } catch (e) {
      setFailure(errText(e));
      void load();
    }
    setBusy(false);
    setConfirm(null);
  };

  const d = phase.kind === "ready" ? phase.data : null;
  const left = d && phase.kind === "ready" ? Math.max(0, Math.round(d.remaining_s - (now - phase.at) / 1000)) : 0;
  const open = !!d && d.state === "pending" && !d.used && left > 0;
  const outcome = d?.result?.outcome;
  return (
    <div class="app-shell" data-testid="approval-page">
      <main class="mx-auto flex w-full max-w-[30rem] flex-col gap-12 px-12 py-16" aria-label="Visitor approval">
        <header class="text-center">
          <p class="m-0 text-11 font-semibold tracking-wide text-(color:--text-muted)">SMART HOME SECURITY</p>
          <h1 class="m-0 mt-2 text-20 font-bold">Visitor approval</h1>
        </header>
        <section class="glass-card grid gap-10 p-14">
          {phase.kind === "loading" && <p class="m-0 text-13">Loading…</p>}
          {phase.kind === "error" && (
            <div role="alert" data-testid="approval-error" data-status={phase.status}>
              <p class="m-0 text-15 font-semibold">{phase.status === 410 ? "This link has expired" : phase.status === 401 ? "Admin token needed"
                : phase.status === 409 ? "This link was already used" : "This link cannot be used"}</p>
              <p class="m-0 mt-4 text-12 text-(color:--text-muted)">{phase.text}</p>
              <p class="m-0 mt-8 text-12">The door stays closed. Open the app's Live Monitoring page to see waiting visitors.</p>
              {phase.status === 401 && <button type="button" class="am-btn am-btn-primary mt-10" onClick={() => { setPhase({ kind: "loading" }); void load(); }}>Enter admin token</button>}
            </div>
          )}
          {d && <>
            {d.has_photo
              ? <AuthedImg src={`${apiBase()}${api.approvalPhotoPath(token)}`} alt="Photo of the visitor" class="w-full rounded-8 object-cover"
                  style={{ maxHeight: "22rem" }} />
              : <p class="m-0 rounded-8 p-10 text-12 text-(color:--text-muted)">No photo was saved for this visitor.</p>}
            <dl class="m-0 grid grid-cols-[auto_1fr] gap-x-10 gap-y-3 text-13" data-testid="approval-details">
              <dt class="text-(color:--text-muted)">Visitor</dt><dd class="m-0 font-semibold">{d.visitor}</dd>
              <dt class="text-(color:--text-muted)">Request</dt><dd class="m-0">#{d.hold_id}</dd>
              <dt class="text-(color:--text-muted)">Date</dt><dd class="m-0">{new Date(d.created_at * 1000).toLocaleDateString()}</dd>
              <dt class="text-(color:--text-muted)">Time</dt><dd class="m-0">{new Date(d.created_at * 1000).toLocaleTimeString()}</dd>
              {d.camera_id && <><dt class="text-(color:--text-muted)">Camera</dt><dd class="m-0">{d.camera_id}</dd></>}
              <dt class="text-(color:--text-muted)">Status</dt>
              <dd class="m-0 font-semibold" data-testid="approval-status" data-state={open ? "pending" : outcome ?? d.state}>
                {open ? `Waiting for administrator approval (${left} s left)`
                  : outcome === "ALLOW" ? "Approved: the door was unlocked"
                  : outcome === "DENY" ? (d.state === "expired" ? "Expired: nobody answered in time, the door stayed closed" : "Rejected: the door stayed closed")
                  : d.state === "expired" || left <= 0 ? "Expired: the door stays closed" : "Already answered"}
              </dd>
            </dl>
            {d.result && <p class="m-0 text-11 text-(color:--text-muted)" data-testid="approval-result">
              {d.result.actor} · {new Date(d.result.created_at * 1000).toLocaleTimeString()}</p>}
            {failure && <p class="am-error m-0 rounded-8 px-10 py-6 text-12" role="alert" data-testid="approval-failure">{failure}</p>}
            {open && !confirm && (
              <div class="grid grid-cols-2 gap-10">
                <button type="button" class="am-btn am-btn-primary py-10 text-14" data-testid="approval-approve" disabled={busy} onClick={() => setConfirm("approve")}>Approve access</button>
                <button type="button" class="am-btn am-btn-danger py-10 text-14" data-testid="approval-reject" disabled={busy} onClick={() => setConfirm("reject")}>Reject access</button>
              </div>
            )}
            {open && confirm && (
              <div class="grid gap-8 rounded-8 p-10" data-testid="approval-confirm" data-action={confirm}>
                <p class="m-0 text-13 font-semibold">{confirm === "approve" ? "Open the door for this visitor?" : "Reject this visitor? The door stays closed."}</p>
                <div class="grid grid-cols-2 gap-10">
                  <button type="button" class={`am-btn py-10 text-14 ${confirm === "approve" ? "am-btn-primary" : "am-btn-danger"}`} disabled={busy}
                    data-testid="approval-confirm-yes" onClick={() => decide(confirm)}>
                    {busy ? "Sending…" : confirm === "approve" ? "Yes, approve" : "Yes, reject"}</button>
                  <button type="button" class="am-btn py-10 text-14" disabled={busy} data-testid="approval-confirm-no" onClick={() => setConfirm(null)}>Back</button>
                </div>
              </div>
            )}
          </>}
        </section>
        <p class="m-0 text-center text-10 text-(color:--text-muted)">Only AccessEngine opens the door. This link works once, until the request expires.</p>
      </main>
      <AdminTokenDialog />
    </div>
  );
}
