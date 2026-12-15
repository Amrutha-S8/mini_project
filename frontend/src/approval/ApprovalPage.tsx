/**
 * Mobile / web approval page (#/approval/<token>), opened from a WhatsApp visitor alert.
 *
 * Authentication is still required (Bearer SHS_ADMIN_TOKEN or paired HttpOnly session cookie).
 * GET previews never approve, deny, or register a visitor; explicit confirmation actions only.
 * Offers the three requested actions: APPROVE ONCE, DENY, and SAVE AS TRUSTED FRIEND.
 */
import { useCallback, useEffect, useState } from "preact/hooks";
import { Icon } from "../components/Icon";
import { AuthedImg } from "../components/AuthedImg";
import { api, ApiError } from "../api/client";
import type { ApprovalDto, TrustedEnrollmentDto } from "../api/types";

const fmtStamp = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export type ApprovalActionKind = "approve" | "reject";

export function parseApprovalHash(hash: string): { token: string; action: ApprovalActionKind | null } | null {
  const m = /^#\/?approval\/([^?]+)(?:\?(.*))?$/.exec(hash || "");
  if (!m) return null;
  let token = "";
  try {
    token = decodeURIComponent(m[1]).trim();
  } catch {
    return null;
  }
  if (!token) return null;
  const q = new URLSearchParams(m[2] ?? "");
  const a = q.get("a");
  const action: ApprovalActionKind | null = a === "approve" || a === "reject" ? a : null;
  return { token, action };
}

function cameraLabel(id: string | null): string {
  return id ? id.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "Front Entrance";
}

export function ApprovalPage({ token }: { token: string; suggestedAction?: ApprovalActionKind | null }) {
  const [data, setData] = useState<ApprovalDto | null>(null);
  const [enrollment, setEnrollment] = useState<TrustedEnrollmentDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | "trust" | "cancel" | null>(null);
  const [friendName, setFriendName] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "bad" | "info"; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const r = await api.approval(token);
      setData(r);
      setEnrollment(r.trusted_enrollment ?? null);
      setError(null);
    } catch (e) {
      const err = e as ApiError;
      setError(err.message || "Could not load this access request.");
    }
  }, [token]);

  useEffect(() => {
    load();
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [load]);

  const left = data ? Math.max(0, Math.round(data.created_at + data.timeout_s - now / 1000)) : 0;
  const open = !!data && data.state === "pending" && !data.used && left > 0;
  const wasAllowed = data?.result?.outcome === "ALLOW";
  const canTrust = !!data && !enrollment?.state?.match(/^(scanning|completed)$/) && (open || wasAllowed || enrollment?.state === "failed" || enrollment?.state === "cancelled");

  const decide = async (action: ApprovalActionKind) => {
    if (!data || busy) return;
    setBusy(action);
    setNotice(null);
    try {
      const res =
        data.action === action
          ? await api.decideApproval(token, action)
          : await api.resolveHold(data.hold_id, action).then((r) => ({
              ...data,
              state: "resolved" as const,
              used: true,
              door: r.door,
              decision: r.decision,
              result: { outcome: r.decision.outcome as "ALLOW" | "DENY", actor: r.decision.actor, created_at: r.decision.created_at },
            }));
      setData(res);
      setNotice({
        tone: action === "approve" ? "ok" : "bad",
        text:
          action === "approve"
            ? "Approved once! The door opened for 10 seconds and will relock automatically. This visitor was NOT saved as a Trusted Friend."
            : "Access denied. The door stays locked and the denial announcement has been triggered.",
      });
    } catch (e) {
      setNotice({ tone: "bad", text: (e as Error).message });
      await load();
    } finally {
      setBusy(null);
    }
  };

  const startTrusted = async () => {
    if (!data || busy) return;
    setBusy("trust");
    setNotice(null);
    try {
      const res = await api.startTrustedFromApproval(token, friendName.trim() || undefined);
      setEnrollment(res.enrollment);
      setNotice({
        tone: "info",
        text: "Face scanning started! Open Live Monitoring on the laptop to complete the guided face scan. The door stays locked until enrollment completes.",
      });
      await load();
    } catch (e) {
      setNotice({ tone: "bad", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const cancelTrusted = async () => {
    if (!enrollment || busy) return;
    setBusy("cancel");
    try {
      const r = await api.cancelTrustedEnrollment(enrollment.id);
      setEnrollment(r.enrollment);
      setNotice({ tone: "info", text: "Face scanning cancelled. The visitor was NOT saved as a Trusted Friend." });
    } catch (e) {
      setNotice({ tone: "bad", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const isUnknown = data?.visitor === "Unknown";
  const statusText =
    enrollment?.state === "scanning"
      ? "Face Scanning in Progress"
      : enrollment?.state === "completed"
        ? "Registered as Trusted Friend"
        : enrollment?.state === "failed"
          ? "Enrollment Failed"
          : open
            ? "Waiting for Approval"
            : data?.result?.outcome === "ALLOW"
              ? "Approved Once"
              : data?.result?.outcome === "DENY"
                ? "Denied"
                : data?.state === "expired" || (data?.state === "pending" && left <= 0)
                  ? "Expired"
                  : "Closed";

  return (
    <div class="flex min-h-screen items-center justify-center bg-[#060b16] p-16 text-white">
      <main
        class="w-full max-w-420 overflow-hidden rounded-20 border border-[rgba(120,165,255,0.28)] bg-[#131d2b] shadow-2xl"
        data-testid="approval-card"
      >
        {/* Header bar */}
        <header class="flex items-center gap-12 border-b border-white/10 bg-[#0d1624] px-18 py-14">
          <span class="grid h-40 w-40 shrink-0 place-items-center rounded-full bg-[#1d4ed8]/25 text-[#60a5fa]">
            <Icon name="shieldCheck" size="1.4rem" strokeWidth={2.2} />
          </span>
          <div class="min-w-0">
            <div class="text-11 font-bold tracking-[0.08em] text-[#60a5fa] uppercase">Smart Home Security</div>
            <h1 class="m-0 flex items-center gap-6 text-17 font-bold text-white">
              <Icon name="bell" size="1rem" class="text-[#f87171]" /> Visitor Detected!
            </h1>
          </div>
        </header>

        <div class="grid gap-14 p-18">
          {error && !data && (
            <div class="rounded-12 border border-[#ef4444]/40 bg-[#450a0a]/60 p-14 text-13 text-[#fecaca]" role="alert">
              <div class="font-semibold">Unable to open access request</div>
              <div class="mt-4 opacity-90">{error}</div>
            </div>
          )}

          {!data && !error && <div class="py-24 text-center text-13 text-[#94a3b8]">Loading visitor request…</div>}

          {data && (
            <>
              {/* Visitor photo */}
              <div class="overflow-hidden rounded-14 border border-white/10 bg-[#070d18]">
                {data.has_photo ? (
                  <AuthedImg
                    src={api.approvalPhotoPath(token)}
                    alt="Visitor snapshot"
                    class="block max-h-280 w-full object-cover"
                    data-testid="approval-photo"
                  />
                ) : (
                  <div class="grid h-180 place-items-center text-12 text-[#94a3b8]">No visitor snapshot saved</div>
                )}
              </div>

              {/* Request details */}
              <dl class="m-0 grid gap-8 rounded-12 border border-white/10 bg-[#0b1320] p-12 text-13">
                <div class="flex items-center gap-8">
                  <Icon name="users" size="1rem" class="shrink-0 text-[#60a5fa]" />
                  <dt class="text-[#94a3b8]">Face:</dt>
                  <dd class="m-0 font-semibold text-white">{isUnknown ? "Unknown Visitor" : data.visitor}</dd>
                </div>
                <div class="flex items-center gap-8">
                  <Icon name="clock" size="1rem" class="shrink-0 text-[#93c5fd]" />
                  <dt class="text-[#94a3b8]">Time:</dt>
                  <dd class="m-0 text-white">{fmtStamp(data.created_at * 1000)}</dd>
                </div>
                <div class="flex items-center gap-8">
                  <Icon name="info" size="1rem" class="shrink-0 text-[#60a5fa]" />
                  <dt class="text-[#94a3b8]">Request ID:</dt>
                  <dd class="m-0 font-semibold tabular-nums text-white">#SHS-{data.hold_id}</dd>
                </div>
                <div class="flex items-center gap-8">
                  <Icon name="circlePause" size="1rem" class="shrink-0 text-[#fbbf24]" />
                  <dt class="text-[#94a3b8]">Status:</dt>
                  <dd class="m-0 font-bold text-[#fbbf24]" data-testid="approval-status">
                    {statusText}
                    {open ? ` (${left}s left)` : ""}
                  </dd>
                </div>
                <div class="flex items-center gap-8">
                  <Icon name="camera" size="1rem" class="shrink-0 text-[#94a3b8]" />
                  <dt class="text-[#94a3b8]">Camera:</dt>
                  <dd class="m-0 text-[#cbd5e1]">{cameraLabel(data.camera_id)}</dd>
                </div>
              </dl>

              {notice && (
                <div
                  role="status"
                  class={`rounded-12 border px-12 py-10 text-12 leading-snug ${
                    notice.tone === "ok"
                      ? "border-[#22c55e]/40 bg-[#052e16]/70 text-[#bbf7d0]"
                      : notice.tone === "bad"
                        ? "border-[#ef4444]/40 bg-[#450a0a]/70 text-[#fecaca]"
                        : "border-[#3b82f6]/40 bg-[#172554]/70 text-[#bfdbfe]"
                  }`}
                >
                  {notice.text}
                </div>
              )}

              {/* Active / completed / failed enrollment card */}
              {enrollment?.state === "scanning" && (
                <div class="grid gap-10 rounded-12 border border-[#3b82f6]/50 bg-[#172554]/60 p-12 text-12" data-testid="approval-scanning">
                  <div class="flex items-center gap-8 font-bold text-[#93c5fd]">
                    <Icon name="scanFace" size="1.1rem" /> Trusted Friend Registration – Face Scanning in Progress
                  </div>
                  <p class="m-0 text-[#dbeafe]">
                    Ask the visitor to face the door camera in <b>Live Monitoring</b> and follow the on-screen head turn prompts.
                    The door stays locked until enrollment completes.
                  </p>
                  <div class="flex flex-wrap gap-8">
                    <a
                      href="#/live-monitoring"
                      class="inline-flex h-34 items-center gap-6 rounded-full bg-[#2563eb] px-14 text-12 font-semibold text-white no-underline"
                    >
                      <Icon name="camera" size="0.95rem" /> Open Live Monitoring
                    </a>
                    <button
                      type="button"
                      class="h-34 cursor-pointer rounded-full border border-white/25 bg-transparent px-14 text-12 font-semibold text-white"
                      disabled={busy !== null}
                      onClick={cancelTrusted}
                    >
                      {busy === "cancel" ? "Cancelling…" : "Cancel Scan"}
                    </button>
                  </div>
                </div>
              )}

              {enrollment?.state === "completed" && (
                <div class="rounded-12 border border-[#22c55e]/50 bg-[#052e16]/70 p-12 text-12 text-[#bbf7d0]" data-testid="approval-trusted-done">
                  <div class="font-bold">Trusted Friend Registered Successfully!</div>
                  <p class="mt-4 mb-0">
                    {enrollment.visitor_name ?? "This visitor"} is now registered as a Trusted Friend. Future visits can be
                    automatically authorized while their permission remains active.
                  </p>
                </div>
              )}

              {(enrollment?.state === "failed" || enrollment?.state === "cancelled") && (
                <div class="rounded-12 border border-[#f59e0b]/45 bg-[#451a03]/60 p-12 text-12 text-[#fde68a]" data-testid="approval-trusted-failed">
                  <div class="font-bold">Trusted Friend enrollment did not complete</div>
                  <p class="mt-4 mb-0">{enrollment.reason || "No face record was saved. The door remains locked."}</p>
                </div>
              )}

              {/* Primary actions (stacked pill buttons matching reference design) */}
              {(open || canTrust) && (
                <div class="grid gap-10">
                  <div class="text-center text-14 font-semibold text-white">
                    {open ? "Allow this visitor to enter?" : "Trusted Friend registration"}
                  </div>

                  {open && (
                    <>
                      <button
                        type="button"
                        data-testid="approval-approve-once"
                        disabled={busy !== null}
                        onClick={() => decide("approve")}
                        class="flex h-44 w-full cursor-pointer items-center justify-center gap-8 rounded-full border-0 bg-[#22c55e] text-14 font-bold tracking-[0.02em] text-white shadow-md hover:bg-[#16a34a] disabled:opacity-60"
                      >
                        <Icon name="check" size="1.15rem" strokeWidth={2.8} />
                        {busy === "approve" ? "Approving…" : "APPROVE ONCE"}
                      </button>
                      <button
                        type="button"
                        data-testid="approval-deny"
                        disabled={busy !== null}
                        onClick={() => decide("reject")}
                        class="flex h-44 w-full cursor-pointer items-center justify-center gap-8 rounded-full border-0 bg-[#e11d48] text-14 font-bold tracking-[0.02em] text-white shadow-md hover:bg-[#be123c] disabled:opacity-60"
                      >
                        <Icon name="x" size="1.15rem" strokeWidth={2.8} />
                        {busy === "reject" ? "Denying…" : "DENY"}
                      </button>
                    </>
                  )}

                  {canTrust && (
                    <div class="grid gap-8 pt-2">
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="Friend's name (optional, e.g. Priya)"
                        aria-label="Trusted Friend name"
                        value={friendName}
                        onInput={(e) => setFriendName((e.target as HTMLInputElement).value)}
                        class="h-38 w-full rounded-10 border border-[#3b82f6]/40 bg-[#0b1320] px-12 text-13 text-white placeholder-[#64748b]"
                      />
                      <button
                        type="button"
                        data-testid="approval-save-trusted"
                        disabled={busy !== null}
                        onClick={startTrusted}
                        class="flex h-44 w-full cursor-pointer items-center justify-center gap-8 rounded-full border-0 bg-[#2563eb] text-14 font-bold tracking-[0.02em] text-white shadow-md hover:bg-[#1d4ed8] disabled:opacity-60"
                      >
                        <Icon name="users" size="1.15rem" strokeWidth={2.4} />
                        {busy === "trust"
                          ? "Starting Face Scan…"
                          : enrollment?.state === "failed" || enrollment?.state === "cancelled"
                            ? "RETRY SAVE AS TRUSTED FRIEND"
                            : "SAVE AS TRUSTED FRIEND"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <p class="m-0 text-center text-11 text-[#94a3b8]">
                Every action requires administrator authorization and goes through AccessEngine. Opening this page never unlocks the door.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
