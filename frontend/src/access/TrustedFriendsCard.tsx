/**
 * Trusted Friends management section on Access Management.
 * Styled to match the dark-blue security theme and reference card layout.
 * Displays real backend records only (photo, name, registration date, active/inactive/revoked status,
 * last visit, total visits) with neat aligned actions (View Details, Disable/Enable, Revoke, Re-enroll, Delete).
 */
import { useCallback, useEffect, useState } from "preact/hooks";
import { Icon } from "../components/Icon";
import { AuthedImg } from "../components/AuthedImg";
import { MemberAvatar } from "../components/Avatar";
import { api, subscribeEvents } from "../api/client";
import type { TrustedEnrollmentDto, TrustedFriendDto } from "../api/types";
import { navigate } from "../lib/hooks";
import { Card, CardTitle } from "./shared";
import { ConfirmDialog, Modal } from "./ui";

const fmtStamp = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const fmtShortDate = (t: number | null) =>
  t ? new Date(t * 1000).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—";
const fmtVisit = (t: number | null) => (t ? fmtStamp(t * 1000) : "Never");

export function TrustedFriendsCard({ onToast }: { onToast: (tone: "ok" | "warn" | "bad", text: string) => void }) {
  const [items, setItems] = useState<TrustedFriendDto[] | null>(null);
  const [active, setActive] = useState<TrustedEnrollmentDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<TrustedFriendDto | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; body: string; label: string; danger?: boolean; run: () => Promise<void> } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.trustedFriends();
      setItems(r.items);
      setActive(r.active_enrollment);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const unsub = subscribeEvents(
      (e) => { if (e.type === "guest" || e.type === "access_decision") load(); },
      (connected) => { if (connected) load(); },
    );
    return () => unsub();
  }, [load]);

  const openDetails = async (tf: TrustedFriendDto) => {
    try {
      setDetail(await api.trustedFriend(tf.id));
    } catch (e) {
      onToast("bad", (e as Error).message);
    }
  };

  const setStatus = async (tf: TrustedFriendDto, status: "active" | "deactivated" | "revoked") => {
    try {
      await api.updateTrustedFriend(tf.id, { status });
      const msg =
        status === "active"
          ? `${tf.name}: Trusted Friend access enabled.`
          : status === "deactivated"
            ? `${tf.name}: Trusted Friend access disabled. Future visits require approval.`
            : `${tf.name}: Trusted Friend access revoked. Future visits require approval.`;
      onToast(status === "active" ? "ok" : "warn", msg);
      await load();
      if (detail?.id === tf.id) setDetail(await api.trustedFriend(tf.id));
    } catch (e) {
      onToast("bad", (e as Error).message);
    }
  };

  const reEnroll = async (tf: TrustedFriendDto) => {
    try {
      await api.reEnrollTrustedFriend(tf.id);
      onToast("ok", `Face re-enrollment started for ${tf.name}. Open Live Monitoring to scan.`);
      await load();
      navigate("live-monitoring");
    } catch (e) {
      onToast("bad", (e as Error).message);
    }
  };

  const totalCount = items ? items.length : 0;

  return (
    <Card label="Trusted Friends" class="am-trusted-card flex flex-col px-16 pt-14 pb-14" delay={130}>
      {/* Header matching reference */}
      <div class="flex flex-wrap items-center justify-between gap-10 border-b border-[rgba(88,152,255,0.2)] pb-10">
        <div class="min-w-0">
          <CardTitle icon="users">Trusted Friends</CardTitle>
          <p class="m-0 mt-3 text-11 text-(color:--text-muted)">Registered friends who get automatic access</p>
        </div>
        <div class="flex flex-wrap items-center gap-8">
          {active && (
            <button
              type="button"
              class="am-btn am-btn-sm am-btn-primary inline-flex items-center gap-6"
              onClick={() => navigate("live-monitoring")}
              data-testid="tf-active-scan-btn"
            >
              <Icon name="scanFace" size="0.85rem" /> Face Scanning in Progress · Open Camera
            </button>
          )}
          <span
            class="inline-flex h-26 items-center rounded-full border border-[rgba(74,168,255,0.45)] bg-[rgba(22,62,130,0.4)] px-12 text-11 font-semibold tabular-nums text-[#bfdbfe]"
            data-testid="tf-total"
          >
            Total: {items === null ? "–" : totalCount}
          </span>
        </div>
      </div>

      {error && <p class="am-error mt-10 mb-0 rounded-8 px-10 py-6 text-12">{error}</p>}

      {items === null ? (
        <p class="mt-12 mb-0 text-12 text-(color:--text-muted)">Loading Trusted Friends…</p>
      ) : items.length === 0 ? (
        <div
          class="mt-12 flex flex-wrap items-center gap-12 rounded-12 border border-dashed border-[rgba(88,152,255,0.28)] bg-[rgba(8,20,44,0.4)] px-16 py-14"
          data-testid="tf-empty"
        >
          <span class="grid h-42 w-42 shrink-0 place-items-center rounded-full bg-[rgba(37,99,235,0.18)] text-[#60a5fa]">
            <Icon name="users" size="1.25rem" />
          </span>
          <div class="min-w-0 flex-1">
            <div class="text-13 font-semibold">No Trusted Friends registered yet</div>
            <p class="m-0 mt-2 text-11 text-(color:--text-muted)">
              When an unknown visitor arrives, choose <b>SAVE AS TRUSTED FRIEND</b> from the WhatsApp approval page.
            </p>
          </div>
        </div>
      ) : (
        <div class="mt-12 grid gap-10" role="list" data-testid="tf-list">
          {items.map((tf) => {
            const isActive = tf.status === "active";
            const statusLabel = isActive ? "Active" : tf.status === "revoked" ? "Revoked" : "Inactive";
            const faceReady = isActive && tf.face_registered;
            return (
              <div
                key={tf.id}
                role="listitem"
                data-testid={`tf-row-${tf.id}`}
                class="flex flex-wrap items-center gap-x-16 gap-y-12 rounded-12 border border-[rgba(74,168,255,0.26)] bg-[rgba(9,23,48,0.68)] px-14 py-12"
              >
                {/* Avatar + Identity */}
                <div class="flex min-w-200 flex-1 items-center gap-12">
                  <div class="relative h-56 w-56 shrink-0">
                    <div class="h-full w-full overflow-hidden rounded-full border-2 border-[rgba(74,168,255,0.55)] bg-[#061126]">
                      {tf.has_photo ? (
                        <AuthedImg
                          src={api.trustedPhotoUrl(tf.id, tf.photo_updated_at)}
                          alt={`Photo of ${tf.name}`}
                          class="h-full w-full object-cover"
                        />
                      ) : (
                        <MemberAvatar seed={tf.id + 50} class="h-full w-full" />
                      )}
                    </div>
                    <span
                      title={statusLabel}
                      class={`absolute -right-1 -bottom-1 grid h-18 w-18 place-items-center rounded-full border border-[#061126] ${
                        isActive ? "bg-[#16a34a] text-white" : "bg-[#b45309] text-white"
                      }`}
                    >
                      <Icon name={isActive ? "circleCheck" : "circleAlert"} size="0.72rem" strokeWidth={2.8} />
                    </span>
                  </div>

                  <div class="min-w-0">
                    <div class="truncate text-14 font-semibold leading-tight" title={tf.name}>{tf.name}</div>
                    <div class="mt-4 flex items-center gap-5 text-11 text-(color:--text-muted)">
                      <Icon name="clock" size="0.75rem" class="shrink-0 opacity-80" />
                      <span class="truncate">Registered: {fmtShortDate(tf.registered_at)}</span>
                    </div>
                    <div class="mt-3 flex items-center gap-6 text-11 font-medium">
                      <span class={`inline-block h-7 w-7 shrink-0 rounded-full ${isActive ? "bg-ok" : "bg-hold"}`} aria-hidden="true" />
                      <span class={isActive ? "text-ok" : "text-hold"}>{statusLabel}</span>
                    </div>
                  </div>
                </div>

                {/* Trusted badge + Last visit */}
                <div class="grid min-w-170 gap-5 border-l border-[rgba(88,152,255,0.2)] pl-14">
                  <span
                    class={`inline-flex w-fit items-center gap-5 rounded-full px-10 py-3 text-11 font-semibold ${
                      faceReady
                        ? "border border-[rgba(34,197,94,0.45)] bg-[rgba(22,163,74,0.2)] text-[#86efac]"
                        : "border border-[rgba(245,158,11,0.45)] bg-[rgba(180,83,9,0.2)] text-[#fde68a]"
                    }`}
                  >
                    <Icon name={faceReady ? "circleCheck" : "circleAlert"} size="0.78rem" strokeWidth={2.6} />
                    {tf.face_registered ? "Trusted Friend" : "No face data"}
                  </span>
                  <div class="flex items-center gap-5 text-11 text-(color:--text-muted)">
                    <Icon name="clock" size="0.75rem" class="shrink-0 opacity-80" />
                    <span class="truncate">Last Visit: {fmtVisit(tf.last_visit_at)}</span>
                  </div>
                  {tf.face_registered && (
                    <div class="text-10 text-(color:--text-muted)">{tf.face_count} angles enrolled</div>
                  )}
                </div>

                {/* Access history / Total visits */}
                <div class="grid min-w-110 gap-3 border-l border-[rgba(88,152,255,0.2)] pl-14">
                  <div class="flex items-center gap-5 text-12 font-semibold">
                    <Icon name="chartNoAxesColumn" size="0.85rem" class="text-[#60a5fa]" />
                    <span>Total Visits</span>
                  </div>
                  <div class="text-12 tabular-nums text-(color:--text-muted)">
                    {tf.uses} {tf.uses === 1 ? "visit" : "visits"}
                  </div>
                </div>

                {/* Actions */}
                <div class="ml-auto flex flex-wrap items-center justify-end gap-6">
                  <button
                    type="button"
                    class="am-btn am-btn-sm inline-flex items-center gap-5 whitespace-nowrap"
                    onClick={() => openDetails(tf)}
                    data-testid={`tf-view-${tf.id}`}
                  >
                    <Icon name="info" size="0.8rem" /> View Details
                  </button>
                  {isActive ? (
                    <button
                      type="button"
                      class="am-btn am-btn-sm whitespace-nowrap"
                      onClick={() => setStatus(tf, "deactivated")}
                      data-testid={`tf-disable-${tf.id}`}
                    >
                      Disable
                    </button>
                  ) : (
                    <button
                      type="button"
                      class="am-btn am-btn-sm am-btn-primary whitespace-nowrap"
                      onClick={() => setStatus(tf, "active")}
                      data-testid={`tf-enable-${tf.id}`}
                    >
                      Enable
                    </button>
                  )}
                  {tf.status !== "revoked" && (
                    <button
                      type="button"
                      class="am-btn am-btn-sm whitespace-nowrap"
                      data-testid={`tf-revoke-${tf.id}`}
                      onClick={() =>
                        setConfirm({
                          title: `Revoke ${tf.name}?`,
                          body: `Future visits from ${tf.name} will return to the normal WhatsApp approval workflow immediately.`,
                          label: "Revoke access",
                          run: () => setStatus(tf, "revoked"),
                        })
                      }
                    >
                      Revoke
                    </button>
                  )}
                  <button
                    type="button"
                    class="am-btn am-btn-sm inline-flex items-center gap-5 whitespace-nowrap"
                    onClick={() => reEnroll(tf)}
                    data-testid={`tf-reenroll-${tf.id}`}
                  >
                    <Icon name="refreshCw" size="0.78rem" /> Re-enroll
                  </button>
                  <button
                    type="button"
                    class="am-btn am-btn-sm inline-flex items-center gap-5 whitespace-nowrap border-[rgba(239,68,68,0.45)] text-bad hover:bg-[rgba(239,68,68,0.12)]"
                    data-testid={`tf-delete-${tf.id}`}
                    onClick={() =>
                      setConfirm({
                        title: `Delete ${tf.name}?`,
                        body: `This permanently deletes ${tf.name}'s Trusted Friend profile, photo, and face data.`,
                        label: "Delete",
                        danger: true,
                        run: async () => {
                          await api.deleteTrustedFriend(tf.id);
                          onToast("warn", `${tf.name} was deleted.`);
                          if (detail?.id === tf.id) setDetail(null);
                          await load();
                        },
                      })
                    }
                  >
                    <Icon name="trash" size="0.78rem" /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {detail && (
        <Modal title={detail.name} icon="users" wide onClose={() => setDetail(null)}>
          <div class="grid gap-12 text-12">
            <div class="flex flex-wrap items-center gap-12">
              <div class="h-72 w-72 overflow-hidden rounded-full border border-[#3b82f6]/50">
                {detail.has_photo ? (
                  <AuthedImg src={api.trustedPhotoUrl(detail.id, detail.photo_updated_at)} alt={detail.name} class="h-full w-full object-cover" />
                ) : (
                  <MemberAvatar seed={detail.id + 50} class="h-full w-full" />
                )}
              </div>
              <div class="grid gap-3">
                <div><b>Status:</b> {detail.status} ({detail.permission})</div>
                <div><b>Registered:</b> {fmtStamp(detail.registered_at * 1000)}{detail.registered_by ? ` by ${detail.registered_by}` : ""}</div>
                <div><b>Face enrollment:</b> {detail.face_registered ? `${detail.face_count} angles enrolled (${fmtVisit(detail.face_registered_at)})` : "Not enrolled"}</div>
                <div><b>Last visit:</b> {fmtVisit(detail.last_visit_at)} · {detail.uses} {detail.uses === 1 ? "visit" : "visits"}</div>
                {detail.source_hold_id && <div><b>Source request:</b> #{detail.source_hold_id}</div>}
              </div>
            </div>
            <div>
              <div class="mb-6 font-semibold">Access History</div>
              {!detail.visits?.length ? (
                <div class="text-(color:--text-muted)">No visits recorded yet.</div>
              ) : (
                <ul class="m-0 grid max-h-200 list-none gap-4 overflow-y-auto p-0">
                  {detail.visits.map((v) => (
                    <li key={v.id} class="flex items-center gap-8 text-11">
                      <span class={`am-outcome am-outcome-${v.outcome.toLowerCase()} rounded-4 px-5 font-bold`}>{v.outcome}</span>
                      <span class="tabular-nums text-(color:--text-muted)">{fmtStamp(v.created_at * 1000)}</span>
                      <span class="truncate" title={v.reason}>{v.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          danger={confirm.danger}
          confirmLabel={confirm.label}
          body={confirm.body}
          onClose={() => setConfirm(null)}
          onConfirm={confirm.run}
        />
      )}
    </Card>
  );
}
