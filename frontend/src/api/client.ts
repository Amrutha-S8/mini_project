import type {
  AccessDecisionRow,
  HoldResolutionDto,
  AnalyticsFilters,
  LlmConfigDto,
  ProfileDto,
  SystemSettingKey,
  MemberSchedule,
  DashboardRange,
  DashboardSummaryDto,
  FaceScanAngles,
  ScanCheckDto,
  AccessSettingsDto,
  DoorDto,
  EventDto,
  MemberDto,
  MemberPhotoResult,
  AnalyticsDto,
  SecurityAnalysisDto,
  SecurityCategory,
  SecurityEventDetail,
  SecurityEventsPage,
  SecurityRange,
  EventKind,
  EventSeverity,
  SecuritySummaryDto,
  SettingsDto,
  AlertPrefsDto,
  CameraPrefsDto,
  SystemStatusDto,
  AiInvestigation,
  AiReport,
  IntelStatusDto,
  SystemLogsDto,
  SystemHealthDto,
  VisitorRequestDto,
  GuestDto,
  GuestPermissionInput,
  ApproveResult,
  NotifyConfigDto,
  WhatsAppDto,
  TextBeeCheckDto,
  ApprovalDto,
  TrustedEnrollmentDto,
  TrustedFriendDto,
  NotifyTestDto,
  NotifyHistoryItem,
  NotifyRecord,
} from "./types";
import { declineReadPrompt, getAdminToken, readPromptDeclined, requestAdminToken, setAdminToken } from "./admin";

/**
 * Backend base URL.
 * - Served by the backend itself (http://127.0.0.1:8000): same origin.
 * - Otherwise: localStorage "shs-api-base", or http://127.0.0.1:8000.
 */
export function apiBase(): string {
  const w = window as unknown as { SHS_API_BASE?: string };
  if (w.SHS_API_BASE) return w.SHS_API_BASE.replace(/\/$/, "");
  try {
    const saved = localStorage.getItem("shs-api-base");
    if (saved) return saved.replace(/\/$/, "");
  } catch {
    /* storage unavailable */
  }
  // Served by the backend itself (the normal way): same address, whatever port or http/https it runs on.
  // Only the frontend dev server (bun run dev, port 5173) and a page opened from a file use the default backend.
  if (location.protocol.startsWith("http") && location.port !== DEV_SERVER_PORT) return location.origin;
  return DEFAULT_API_BASE;
}

export const DEFAULT_API_BASE = "http://127.0.0.1:8000";
const DEV_SERVER_PORT = "5173";

/** True only for this backend's GET /api/health answer. */
export function isHealth(body: unknown): boolean {
  const b = body as { ok?: unknown; version?: unknown } | null;
  return !!b && b.ok === true && typeof b.version === "string";
}

/** Why the page may not reach the backend, in words the homeowner can act on. */
export function offlineHelp(): string {
  if (typeof location === "undefined") return `No answer from the backend.`;
  const base = apiBase();
  const here = location.protocol.startsWith("http") ? location.origin : location.protocol === "file:" ? "a file on disk" : location.origin;
  if (location.protocol === "file:")
    return `This page was opened from a file. Start the backend and open ${DEFAULT_API_BASE} instead.`;
  if (here === base && base !== DEFAULT_API_BASE && !/^https?:\/\/(localhost|127\.0\.0\.1):8000$/.test(base))
    return `The Smart Home Security backend does not answer at ${base}. If these files are served by another web server, start the backend and open ${DEFAULT_API_BASE} instead.`;
  return `No answer from ${base}. Start the backend (from backend: python scripts\\serve.py) and check its window for errors.`;
}

/* Live updates (/ws/events) separately from the API: the API can work while the socket cannot. */
let liveOk: boolean | null = null;
const liveListeners = new Set<(ok: boolean | null) => void>();
function setLive(ok: boolean) {
  if (ok === liveOk) return;
  liveOk = ok;
  liveListeners.forEach((l) => l(ok));
}
export const liveUpdatesOk = () => liveOk;
export function onLiveUpdates(l: (ok: boolean | null) => void): () => void {
  liveListeners.add(l);
  return () => liveListeners.delete(l);
}

/** WebSocket URL. Browsers cannot set headers on WebSockets, so a stored admin token goes in the query
 * (other devices need it; the backend removes `token=` from its log). */
export function wsUrl(path: string): string {
  const t = getAdminToken();
  return apiBase().replace(/^http/, "ws") + path + (t ? `${path.includes("?") ? "&" : "?"}token=${encodeURIComponent(t)}` : "");
}

/** Headers for reads: the stored admin token, when there is one (needed on other devices). */
function readHeaders(accept = "application/json"): Record<string, string> {
  const t = getAdminToken();
  return t ? { Accept: accept, Authorization: `Bearer ${t}` } : { Accept: accept };
}

/** Fetch a read endpoint; sends HttpOnly admin cookie when same-origin. On 401 ask for the token once and retry. */
async function readFetch(path: string, accept: string, signal?: AbortSignal): Promise<Response> {
  let res = await fetch(apiBase() + path, { signal, credentials: "same-origin", headers: readHeaders(accept) });
  if (res.status === 401 && !signal?.aborted) {
    setAdminToken(null);
    const t = await requestReadToken();
    if (t) res = await fetch(apiBase() + path, { signal, credentials: "same-origin", headers: readHeaders(accept) });
  }
  return res;
}

async function requestReadToken(): Promise<string | null> {
  // many reads fail at once on a phone: requestAdminToken shares one dialog. After Cancel, background polls
  // must not open it again every few seconds.
  if (readPromptDeclined()) return null;
  const t = await requestAdminToken("missing");
  if (!t) declineReadPrompt();
  return t;
}

/** Image endpoints (snapshots, member photos) as a URL an <img> can show: a blob URL when a token must be sent. */
export async function authedImageUrl(url: string, signal?: AbortSignal): Promise<string> {
  if (!getAdminToken()) return url; // this computer: plain URL (browser cache works)
  const res = await readFetch(url.startsWith(apiBase()) ? url.slice(apiBase().length) : url, "image/*", signal);
  if (!res.ok) throw new ApiError(res.status, "image unavailable");
  return URL.createObjectURL(await res.blob());
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await readFetch(path, "application/json", signal);
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "backend unreachable");
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* not json */
    }
    throw new ApiError(res.status, String(detail));
  }
  try {
    return (await res.json()) as T;
  } catch {
    throw new ApiError(0, "backend unreachable"); // an HTML page from another web server, not the backend's JSON
  }
}

async function errorDetail(res: Response): Promise<string> {
  try {
    const body = await res.json();
    const d = body.detail;
    if (Array.isArray(d)) return d.map((x: { msg?: string }) => x.msg ?? String(x)).join("; ");
    if (d && typeof d === "object" && typeof d.message === "string") return d.message; // {message, ...details}
    return String(d ?? res.statusText);
  } catch {
    return res.statusText;
  }
}

/**
 * Change request with the admin token. Asks for the token when it is missing or rejected (401), then retries.
 * Throws ApiError(401, "cancelled") if the user cancels the prompt.
 */
async function admin<T>(method: string, path: string, body?: unknown, extra?: Record<string, string>): Promise<T> {
  // On the laptop running the backend no token is needed: send the change without one and ask only when the
  // backend answers 401 (another device, or SHS_LOOPBACK_TRUSTED=0). A 401 is returned before anything changes.
  let token = getAdminToken();
  for (let attempt = 0; attempt < 4; attempt++) {
    const headers: Record<string, string> = { ...(token ? { Accept: "application/json", Authorization: `Bearer ${token}` } : { Accept: "application/json" }), ...extra };
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    let res: Response;
    try {
      res = await fetch(apiBase() + path, { method, credentials: "same-origin", headers, body: payload });
    } catch {
      throw new ApiError(0, "Backend unreachable. Is it running at " + apiBase() + "?");
    }
    if (res.status === 401) {
      const sent = token !== null;
      setAdminToken(null);
      token = await requestAdminToken(sent ? "rejected" : "missing");
      if (!token) throw new ApiError(401, "Admin token required. The change was not made.");
      continue;
    }
    if (!res.ok) throw new ApiError(res.status, await errorDetail(res));
    return (res.status === 204 ? undefined : await res.json()) as T;
  }
  throw new ApiError(401, "Admin token rejected. The change was not made.");
}

export const api = {
  status: (signal?: AbortSignal) => get<SystemStatusDto>("/api/system/status", signal),
  /* ---- Page 3: members ---- */
  members: (signal?: AbortSignal) => get<{ items: MemberDto[] }>("/api/members", signal).then((r) => r.items),
  /** `scan`: the four other angles of a guided face scan; `photo` is then its front view. */
  registerMember: (name: string, relation: string, photo: Blob | null, scan?: FaceScanAngles | null) => {
    const fd = new FormData();
    fd.append("name", name);
    fd.append("relation", relation);
    if (photo) fd.append("photo", photo, "photo.jpg");
    if (scan) for (const [a, b] of Object.entries(scan)) fd.append(`scan_${a}`, b, `${a}.jpg`);
    return admin<MemberPhotoResult>("POST", "/api/members/register", fd);
  },
  /** Replace a member's photo and face data with a guided face scan (front, left, right; up and down optional). */
  setFaceScan: (id: number, front: Blob, scan: FaceScanAngles) => {
    const fd = new FormData();
    fd.append("front", front, "front.jpg");
    for (const [a, b] of Object.entries(scan)) fd.append(a, b, `${a}.jpg`);
    return admin<MemberPhotoResult>("PUT", `/api/members/${id}/face-scan`, fd);
  },
  /** One camera frame during the scan: is the head turned towards `target`? Stores nothing. */
  scanCheck: (frame: Blob, target: string, frontPitch: number | null) => {
    const fd = new FormData();
    fd.append("frame", frame, "frame.jpg");
    fd.append("target", target);
    if (frontPitch !== null) fd.append("front_pitch", String(frontPitch));
    return admin<ScanCheckDto>("POST", "/api/enroll/scan-check", fd);
  },
  updateMember: (id: number, fields: { name?: string; relation?: string; active?: boolean; schedule?: MemberSchedule | null }) => admin<MemberDto>("PATCH", `/api/members/${id}`, fields),
  setMemberPhoto: (id: number, photo: Blob) => {
    const fd = new FormData();
    fd.append("photo", photo, "photo.jpg");
    return admin<MemberPhotoResult>("PUT", `/api/members/${id}/photo`, fd);
  },
  removeMemberPhoto: (id: number) => admin<MemberDto>("DELETE", `/api/members/${id}/photo`),
  retryEnrollment: (id: number) => admin<MemberPhotoResult>("POST", `/api/members/${id}/enroll`),
  deleteMember: (id: number) => admin<void>("DELETE", `/api/members/${id}`),
  /** `v` busts the browser cache when the photo changes. */
  memberPhotoUrl: (id: number, v: number | null) => `${apiBase()}/api/members/${id}/photo?v=${v ?? 0}`,
  /* ---- Page 3: access ---- */
  decisions: (params: { limit?: number; beforeId?: number; outcome?: string; memberId?: number; pendingHolds?: boolean } = {}, signal?: AbortSignal) => {
    const q = new URLSearchParams({ limit: String(params.limit ?? 20) });
    if (params.memberId) q.set("member_id", String(params.memberId));
    if (params.pendingHolds) q.set("pending_holds", "true");
    if (params.beforeId) q.set("before_id", String(params.beforeId));
    if (params.outcome) q.set("outcome", params.outcome);
    return get<{ items: AccessDecisionRow[] }>(`/api/access/decisions?${q}`, signal).then((r) => r.items);
  },
  accessSettings: (signal?: AbortSignal) => get<AccessSettingsDto>("/api/access/settings", signal),
  /** Resolve one pending HOLD through the authoritative AccessEngine. */
  resolveHold: (id: number, action: "approve" | "reject") =>
    admin<HoldResolutionDto>("POST", `/api/access/holds/${id}/resolve`, { action }),
  updateAccessSettings: (changes: Partial<Omit<AccessSettingsDto, "relock_seconds_range">>) => admin<AccessSettingsDto>("PATCH", "/api/access/settings", changes),
  /** Manual override: the backend's AccessEngine records the decision and decides; this only asks. */
  manualOverride: (note: string) => admin<{ door: DoorDto }>("POST", "/api/access/manual-unlock", { note }),
  events: (params: { limit?: number; types?: string[] } = {}, signal?: AbortSignal) => {
    const q = new URLSearchParams({ limit: String(params.limit ?? 30) });
    for (const t of params.types ?? []) q.append("type", t);
    return get<{ items: EventDto[] }>(`/api/events?${q}`, signal).then((r) => r.items);
  },
  snapshotUrl: (eventId: number) => `${apiBase()}/api/events/${eventId}/snapshot`,

  // Page 4: Security Events is read-only; pending HOLDs are resolved from Access Management or a signed WhatsApp link.
  securityEvents: (q: SecurityQuery & { page?: number; pageSize?: number }, signal?: AbortSignal) =>
    get<SecurityEventsPage>(`/api/security/events?${securityParams(q, { page: String(q.page ?? 1), page_size: String(q.pageSize ?? 7) })}`, signal),
  securitySummary: (range: SecurityRange, signal?: AbortSignal, w?: TimeWindow | null) => get<SecuritySummaryDto>(`/api/security/summary?${windowParams(range, w)}`, signal),
  securityAnalysis: (range: SecurityRange, signal?: AbortSignal, w?: TimeWindow | null) => get<SecurityAnalysisDto>(`/api/security/analysis?${windowParams(range, w)}`, signal),
  securityEvent: (id: number, signal?: AbortSignal) => get<SecurityEventDetail>(`/api/security/events/${id}`, signal),
  securityExport: (q: SecurityQuery) => download(`/api/security/export.csv?${securityParams(q)}`, "security-events.csv"),

  // Page 5: Analytics (read-only)
  dashboardSummary: (range: DashboardRange, signal?: AbortSignal) => get<DashboardSummaryDto>(`/api/dashboard/summary?range=${range}`, signal),
  analytics: (range: SecurityRange, signal?: AbortSignal, win?: TimeWindow | null, f?: AnalyticsFilters) =>
    get<AnalyticsDto>(`/api/analytics?${windowParams(range, win)}${filterParams(f)}`, signal),
  analyticsPdf: (range: SecurityRange, win?: TimeWindow | null, f?: AnalyticsFilters) => download(`/api/analytics/report.pdf?${windowParams(range, win)}${filterParams(f)}`, "analytics.pdf"),
  profile: (signal?: AbortSignal) => get<ProfileDto>("/api/profile", signal),
  updateProfile: (p: Partial<ProfileDto>) => admin<ProfileDto>("PATCH", "/api/profile", p),
  llmConfig: () => admin<LlmConfigDto>("GET", "/api/intel/config"),
  /** api_key: undefined = keep the saved key, "" = remove it */
  setLlmConfig: (c: { base_url?: string; model?: string; embed_model?: string; api_key?: string }) => admin<LlmConfigDto>("PUT", "/api/intel/config", c),
  incidentPdf: (eventId: number) => download(`/api/security/events/${eventId}/report.pdf`, `incident-${eventId}.pdf`),
  analyticsExport: (range: SecurityRange, win?: TimeWindow | null, f?: AnalyticsFilters) => download(`/api/analytics/export.csv?${windowParams(range, win)}${filterParams(f)}`, "analytics.csv"),

  // Page 6: Settings. Every change goes through admin() (admin token) and returns the saved values.
  settings: (signal?: AbortSignal) => get<SettingsDto>("/api/settings", signal),
  updateAlertPrefs: (changes: Partial<Omit<AlertPrefsDto, "levels" | "cooldown_seconds_range">>) => admin<AlertPrefsDto>("PATCH", "/api/settings/alerts", changes),
  updateCameraPrefs: (changes: { frame_rate: number }) => admin<CameraPrefsDto>("PATCH", "/api/settings/camera", changes),
  adminCheck: () => admin<{ ok: true }>("GET", "/api/settings/admin-check"),
  adminLogin: async (token: string) => {
    let res: Response;
    try {
      res = await fetch(apiBase() + "/api/admin/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
    } catch {
      throw new ApiError(0, "Backend unreachable. Is it running at " + apiBase() + "?");
    }
    if (!res.ok) throw new ApiError(res.status, await errorDetail(res));
    return (await res.json()) as { ok: true; expires_in_s: number };
  },
  adminLogout: () => admin<{ ok: true }>("POST", "/api/admin/logout"),
  adminSessions: () => admin<{
    items: { id: string; label: string; created_at: number; expires_at: number; remaining_s: number }[];
    ttl_s: number;
    pair_ttl_s: number;
    session_ttl_s: number;
    qr_state: "none" | "waiting" | "expired" | "revoked";
    session_state: "none" | "active" | "expired" | "revoked";
    pending_qr: { created_at: number; expires_at: number; remaining_s: number } | null;
  }>("GET", "/api/admin/sessions"),
  revokeAdminSessions: () => admin<{ ok: true; revoked: number }>("POST", "/api/admin/sessions/revoke"),
  createPairCode: () => admin<{
    url: string;
    qr: string | null;
    expires_in_s: number;
    created_at: number;
    expires_at: number;
    session_ttl_s: number;
    public: boolean;
  }>("POST", "/api/admin/pair-code"),
  checkPairCode: async (code: string) => {
    let res: Response;
    try {
      res = await fetch(apiBase() + `/api/admin/pair/${encodeURIComponent(code)}`, {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
    } catch {
      throw new ApiError(0, "Backend unreachable. Check your internet connection and try again.");
    }
    if (!res.ok) throw new ApiError(res.status, await errorDetail(res));
    return (await res.json()) as {
      valid: true;
      created_at: number;
      expires_at: number;
      remaining_s: number;
      session_ttl_s: number;
    };
  },
  redeemPairCode: async (code: string) => {
    let res: Response;
    try {
      res = await fetch(apiBase() + `/api/admin/pair/${encodeURIComponent(code)}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
    } catch {
      throw new ApiError(0, "Backend unreachable. Check your internet connection and try again.");
    }
    if (!res.ok) throw new ApiError(res.status, await errorDetail(res));
    return (await res.json()) as { paired: true; expires_in_s: number };
  },
  updateSystemSettings: (changes: Partial<Record<SystemSettingKey, number>>) => admin<SettingsDto["system"]>("PATCH", "/api/settings/system", changes),
  /** admin() is JSON; the backup is a file, so it is fetched with the same token rules here */
  backup: async () => {
    const t = getAdminToken();
    const res = await fetch(apiBase() + "/api/system/backup", { credentials: "same-origin", headers: t ? { Authorization: `Bearer ${t}` } : {} });
    if (res.status === 401) throw new ApiError(401, "Admin token required on this device");
    if (!res.ok) throw new ApiError(res.status, await errorDetail(res));
    const cd = res.headers.get("content-disposition") ?? "";
    return { blob: await res.blob(), filename: /filename="([^"]+)"/.exec(cd)?.[1] ?? "backup.db" };
  },
  restore: (file: File) => {
    const fd = new FormData();
    fd.append("backup", file, file.name);
    return admin<{ staged: boolean; restart_required: boolean; members: number; decisions: number; events: number }>("POST", "/api/system/restore", fd);
  },
  cancelRestore: () => admin<{ staged: boolean }>("DELETE", "/api/system/restore"),
  door: (signal?: AbortSignal) => get<DoorDto>("/api/door", signal),
  /** Short-lived ticket for the read-only MJPEG camera view (admin token required, also on this computer). */
  streamTicket: (cameraId = "front-door") => admin<{ ticket: string; expires_at: number; url: string; live: boolean }>("POST", `/api/camera/stream-ticket?camera_id=${encodeURIComponent(cameraId)}`),
  lockDoor: () => admin<DoorDto>("POST", "/api/door/lock", { reason: "from Settings" }),
  notifyConfig: () => admin<NotifyConfigDto>("GET", "/api/notifications/config"),
  /** SMS backup (TextBee) set-up (administrator). Omitted = keep, "" = clear. The API key and device id are write-only. */
  setNotifyConfig: (c: Partial<Record<"textbee_api_key" | "textbee_device_id", string>> & { textbee_enabled?: boolean }) =>
    admin<NotifyConfigDto>("PUT", "/api/notifications/config", c),
  /** Send test: one message on each channel that is on, or only `channel`. */
  notifyTest: (channel?: "whatsapp" | "sms") => admin<NotifyTestDto>("POST", `/api/notifications/test${channel ? `?channel=${channel}` : ""}`),
  notifyHistory: () => admin<{ items: NotifyHistoryItem[]; latest_error: NotifyRecord | null }>("GET", "/api/notifications/history?limit=30"),
  /** Ask TextBee whether the API key works and the Android phone is registered (nothing is sent). */
  textbeeCheck: () => admin<TextBeeCheckDto & { checked_at: number }>("POST", "/api/notifications/textbee/check"),
  /** WhatsApp through your own account (linked device): status with the QR code while it waits to be scanned */
  whatsapp: () => admin<WhatsAppDto>("GET", "/api/notifications/whatsapp"),
  whatsappAction: (action: "connect" | "disconnect" | "reconnect") => admin<WhatsAppDto>("POST", `/api/notifications/whatsapp/${action}`),
  whatsappButtonsAction: (action: "reconnect" | "disconnect") =>
    admin<WhatsAppDto>("POST", `/api/notifications/whatsapp/buttons/${action}`),
  whatsappNativeTest: () =>
    admin<{ status: string; reference?: string; door: string; note?: string }>("POST", "/api/notifications/whatsapp/native-test"),
  /** Approval page (from the WhatsApp alert's link). The admin token is required on other devices. */
  approval: (token: string) => admin<ApprovalDto>("GET", `/api/approvals/${encodeURIComponent(token)}`),
  decideApproval: (token: string, action: "approve" | "reject") => admin<ApprovalDto>("POST", `/api/approvals/${encodeURIComponent(token)}`, { action }),
  startTrustedFromApproval: (token: string, name?: string) =>
    admin<{ enrollment: TrustedEnrollmentDto; hold_id: number; door: DoorDto }>("POST", `/api/approvals/${encodeURIComponent(token)}/trust`, name ? { name } : {}),
  startTrustedFromHold: (holdId: number, name?: string) =>
    admin<{ enrollment: TrustedEnrollmentDto; hold_id: number; door: DoorDto }>("POST", `/api/access/holds/${holdId}/trust`, name ? { name } : {}),
  approvalPhotoPath: (token: string) => `/api/approvals/${encodeURIComponent(token)}/photo`,
  /* ---- Trusted Friends (WhatsApp-based) ---- */
  trustedFriends: (signal?: AbortSignal) =>
    get<{ items: TrustedFriendDto[]; active_enrollment: TrustedEnrollmentDto | null }>("/api/trusted-friends", signal),
  trustedFriend: (id: number, signal?: AbortSignal) => get<TrustedFriendDto>(`/api/trusted-friends/${id}`, signal),
  trustedPhotoUrl: (id: number, v: number | null) => `${apiBase()}/api/trusted-friends/${id}/photo?v=${v ?? 0}`,
  activeTrustedEnrollment: (signal?: AbortSignal) =>
    get<{ enrollment: TrustedEnrollmentDto | null }>("/api/trusted-friends/enrollments/active", signal).then((r) => r.enrollment),
  cancelTrustedEnrollment: (eid: number, reason?: string) =>
    admin<{ enrollment: TrustedEnrollmentDto }>("POST", `/api/trusted-friends/enrollments/${eid}/cancel`, reason ? { reason } : {}),
  retryTrustedEnrollment: (eid: number, name?: string) =>
    admin<{ enrollment: TrustedEnrollmentDto }>("POST", `/api/trusted-friends/enrollments/${eid}/retry`, name ? { name } : {}),
  failTrustedEnrollment: (eid: number, reason: string) =>
    admin<{ enrollment: TrustedEnrollmentDto }>("POST", `/api/trusted-friends/enrollments/${eid}/fail`, { reason }),
  completeTrustedFaceScan: (
    eid: number,
    frames: { front: Blob; extraFrames?: Blob[]; left?: Blob; right?: Blob; front_return?: Blob; up?: Blob; down?: Blob },
    name?: string,
  ) => {
    const fd = new FormData();
    fd.append("front", frames.front, "front.jpg");
    for (const [idx, b] of (frames.extraFrames ?? []).entries()) {
      fd.append("extra_frames", b, `front-${idx + 2}.jpg`);
    }
    if (frames.left) fd.append("left", frames.left, "left.jpg");
    if (frames.right) fd.append("right", frames.right, "right.jpg");
    if (frames.front_return) fd.append("front_return", frames.front_return, "front_return.jpg");
    if (frames.up) fd.append("up", frames.up, "up.jpg");
    if (frames.down) fd.append("down", frames.down, "down.jpg");
    if (name?.trim()) fd.append("name", name.trim());
    return admin<{ trusted_friend: TrustedFriendDto; enrollment: TrustedEnrollmentDto }>("PUT", `/api/trusted-friends/enrollments/${eid}/face-scan`, fd);
  },
  updateTrustedFriend: (id: number, changes: { name?: string; status?: "active" | "deactivated" | "revoked"; reason?: string }) =>
    admin<TrustedFriendDto>("PATCH", `/api/trusted-friends/${id}`, changes),
  reEnrollTrustedFriend: (id: number) =>
    admin<{ enrollment: TrustedEnrollmentDto }>("POST", `/api/trusted-friends/${id}/re-enroll`),
  deleteTrustedFriend: (id: number) => admin<void>("DELETE", `/api/trusted-friends/${id}`),
  systemHealth: (signal?: AbortSignal) => get<SystemHealthDto>("/api/system/health", signal),
  systemLogs: () => admin<SystemLogsDto>("GET", "/api/system/logs?limit=100"),

  // AI Security Intelligence (advisory: explains findings, never decides access)
  intelTest: () => admin<{ provider: string; model: string; chat: { ok: boolean; ms: number; reply?: string; error?: string }; embeddings?: { ok: boolean; dim?: number; error?: string } }>("POST", "/api/intel/test"),
  intelStatus: (signal?: AbortSignal) => get<IntelStatusDto>("/api/intel/status", signal),
  investigations: (q: { eventId?: number; limit?: number } = {}, signal?: AbortSignal) =>
    get<{ items: AiInvestigation[] }>(`/api/intel/investigations?limit=${q.limit ?? 50}${q.eventId ? `&event_id=${q.eventId}` : ""}`, signal).then((r) => r.items),
  investigate: (target: { fingerprint?: string; event_id?: number }) => admin<AiInvestigation>("POST", "/api/intel/investigations", target),
  reviewInvestigation: (id: number, review_state: AiInvestigation["review_state"]) => admin<AiInvestigation>("PATCH", `/api/intel/investigations/${id}`, { review_state }),
  reports: (signal?: AbortSignal) => get<{ items: AiReport[] }>("/api/intel/reports?limit=10", signal).then((r) => r.items),
  makeReport: (period: AiReport["period"]) => admin<AiReport>("POST", "/api/intel/reports", { period }),

  /* ---- Visitors at the door. The token comes back once from visitorStart and is sent as X-Visitor-Token.
     The request waits for the homeowner's approval; nothing is sent to the visitor. ---- */
  visitorStart: (b: { name: string; phone: string; purpose: string; camera_id?: string }) =>
    admin<{ request: VisitorRequestDto; token: string }>("POST", "/api/visitors", b),
  visitorStatus: (id: number, token: string) => admin<VisitorRequestDto>("GET", `/api/visitors/${id}`, undefined, { "X-Visitor-Token": token }),
  visitorCancel: (id: number, token: string) => admin<VisitorRequestDto>("POST", `/api/visitors/${id}/cancel`, undefined, { "X-Visitor-Token": token }),
  visitorConsent: (id: number, token: string, consent: boolean) => admin<VisitorRequestDto>("POST", `/api/visitors/${id}/consent`, { consent }, { "X-Visitor-Token": token }),
  visitorFaceScan: (id: number, token: string, front: Blob, scan: FaceScanAngles) => {
    const fd = new FormData();
    fd.append("front", front, "front.jpg");
    for (const [a, b] of Object.entries(scan)) fd.append(a, b, `${a}.jpg`);
    return admin<VisitorRequestDto>("PUT", `/api/visitors/${id}/face-scan`, fd, { "X-Visitor-Token": token });
  },
  /* ---- Guests (homeowner) ---- */
  guests: (signal?: AbortSignal) => get<{ items: GuestDto[] }>("/api/guests", signal).then((r) => r.items),
  guest: (id: number, signal?: AbortSignal) => get<GuestDto>(`/api/guests/${id}`, signal),
  visitorRequests: (state: "pending" | "open" | "all" = "pending", signal?: AbortSignal) =>
    get<{ items: VisitorRequestDto[] }>(`/api/guests/requests?state=${state}`, signal).then((r) => r.items),
  approveVisitor: (id: number, p: GuestPermissionInput & { note?: string }) => admin<ApproveResult>("POST", `/api/guests/requests/${id}/approve`, p),
  rejectVisitor: (id: number, note?: string) => admin<VisitorRequestDto>("POST", `/api/guests/requests/${id}/reject`, { note: note ?? "" }),
  updateGuest: (id: number, p: Partial<GuestPermissionInput> & { name?: string; purpose?: string }) => admin<GuestDto>("PATCH", `/api/guests/${id}`, p),
  guestAction: (id: number, action: "deactivate" | "reactivate" | "revoke", reason?: string) => admin<GuestDto>("POST", `/api/guests/${id}/${action}`, { reason: reason ?? "" }),
  deleteGuestFaces: (id: number) => admin<GuestDto>("DELETE", `/api/guests/${id}/faces`),
};

/**
 * Can this page use the backend? A normal (CORS) request to GET /api/health, so the answer matches what the
 * pages can actually load: a page opened from a file, which the backend does not allow, counts as offline.
 */
export async function pingBackend(timeoutMs = 4000): Promise<boolean> {
  return (await checkHealth(timeoutMs)) !== null;
}

export interface HealthDto {
  ok: true;
  version: string;
  time: number;
  /** false when the backend runs but its database query failed */
  database?: boolean;
  /** false: this client may not read without a (valid) admin token */
  read_ok?: boolean;
  /** true: changes from this client need the admin token */
  token_for_changes?: boolean;
  /** true: this browser holds a valid signed HttpOnly admin session cookie */
  paired?: boolean;
  paired_expires_at?: number | null;
  paired_remaining_s?: number;
  pair_ttl_s?: number;
  session_ttl_s?: number;
  /** face recognition service (a dependent service: never makes the backend "offline") */
  recognition?: { ready: boolean; reason: string | null };
}

/** GET /api/health with a timeout: this backend's answer, or null (unreachable, timed out, or not this backend). */
export async function checkHealth(timeoutMs = 4000): Promise<HealthDto | null> {
  const ctl = new AbortController();
  const t = window.setTimeout(() => ctl.abort(), timeoutMs);
  try {
    // the stored token goes along, so the answer says whether THIS tab can read (another device needs it)
    const res = await fetch(apiBase() + "/api/health", { cache: "no-store", credentials: "same-origin", signal: ctl.signal, headers: readHeaders() });
    if (!res.ok) return null;
    // another web server (e.g. one serving the frontend files) may answer 200 with its own page: not the backend
    const body = await res.json().catch(() => null);
    return isHealth(body) ? (body as HealthDto) : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(t);
  }
}

/* Several components subscribe to /ws/events; when the backend stops, all their sockets close and retry. One shared
   health answer (reused for 15 s while it says "down") keeps them from each polling /api/health. */
let pingMemo: { at: number; up: boolean; p: Promise<boolean> | null } = { at: 0, up: false, p: null };
function sharedPing(): Promise<boolean> {
  if (pingMemo.p) return pingMemo.p;
  if (Date.now() - pingMemo.at < (pingMemo.up ? 2000 : 15000)) return Promise.resolve(pingMemo.up);
  pingMemo.p = pingBackend(3000).then((up) => {
    pingMemo = { at: Date.now(), up, p: null };
    return up;
  });
  return pingMemo.p;
}

/* Every open /ws/events subscription, so a recovered backend can be reconnected at once instead of after the backoff. */
const reconnectors = new Set<() => void>();
/** Reconnect every live-update socket that is waiting to retry (called when the backend answers again). */
export function reconnectLiveUpdates() {
  pingMemo = { at: 0, up: true, p: null }; // the backend answered: do not reuse a stale "down"
  reconnectors.forEach((r) => r());
}

/** Subscribes to /ws/events with automatic reconnect. Returns an unsubscribe function. */
export function subscribeEvents(onEvent: (e: EventDto) => void, onState: (connected: boolean) => void): () => void {
  let ws: WebSocket | null = null;
  let closed = false;
  let retry = 0;
  let timer = 0;
  let reported: boolean | null = null;
  const report = (connected: boolean) => {
    if (connected === reported && connected) return; // a repeated "connected" would reload the page data each retry
    reported = connected;
    onState(connected);
  };
  const connect = () => {
    if (closed) return;
    ws = new WebSocket(wsUrl("/ws/events"));
    ws.onopen = () => {
      retry = 0;
      setLive(true);
      report(true);
    };
    ws.onmessage = (m) => {
      try {
        const msg = JSON.parse(m.data);
        if (msg.type === "event") onEvent(msg.event as EventDto);
      } catch {
        /* ignore malformed */
      }
    };
    ws.onclose = async () => {
      // Socket closed: is the backend down, or only live updates (e.g. the websockets package missing)?
      // Only a backend that does not answer counts as offline; otherwise the pages keep loading over HTTP.
      const up = await sharedPing();
      if (closed) return;
      setLive(false);
      report(up);
      timer = window.setTimeout(connect, Math.min(10000, 1000 * 2 ** retry++));
    };
  };
  const now = () => {
    // waiting to retry (socket closed): connect immediately
    if (closed || (ws && ws.readyState !== WebSocket.CLOSED)) return;
    window.clearTimeout(timer);
    retry = 0;
    connect();
  };
  reconnectors.add(now);
  connect();
  return () => {
    closed = true;
    reconnectors.delete(now);
    window.clearTimeout(timer);
    if (ws) ws.onclose = ws.onmessage = ws.onopen = null; // no state changes from a socket this subscriber has dropped
    ws?.close();
  };
}

export interface SecurityQuery {
  range: SecurityRange;
  category: SecurityCategory;
  member?: string;
  /** free-text search (message, type, camera, member, reason; "#123" = event id) */
  q?: string;
  /** custom window in unix seconds; replaces `range` when set */
  window?: TimeWindow | null;
  kind?: EventKind | "";
  severity?: EventSeverity | "";
}

export interface TimeWindow {
  from: number;
  to?: number | null;
}

function filterParams(f?: AnalyticsFilters): string {
  if (!f) return "";
  const p = new URLSearchParams();
  if (f.member) p.set("member", f.member);
  if (f.outcome) p.set("outcome", f.outcome);
  if (f.q?.trim()) p.set("q", f.q.trim());
  const s = p.toString();
  return s ? `&${s}` : "";
}

function windowParams(range: SecurityRange, w?: TimeWindow | null): string {
  if (!w) return `range=${range}`;
  return `range=custom&from_ts=${Math.floor(w.from)}${w.to ? `&to_ts=${Math.floor(w.to)}` : ""}`;
}

function securityParams(q: SecurityQuery, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams({ category: q.category, ...extra });
  if (q.member) p.set("member", q.member);
  if (q.q && q.q.trim()) p.set("q", q.q.trim().slice(0, 100));
  if (q.kind) p.set("kind", q.kind);
  if (q.severity) p.set("severity", q.severity);
  return `${windowParams(q.range, q.window)}&${p}`;
}

async function download(path: string, fallback: string): Promise<{ blob: Blob; filename: string }> {
  let res: Response;
  try {
    res = await readFetch(path, "text/csv");
  } catch {
    throw new ApiError(0, "Backend offline");
  }
  if (!res.ok) throw new ApiError(res.status, await errorDetail(res));
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? fallback;
  return { blob: await res.blob(), filename: name };
}

/** Save a downloaded file in the browser. */
export function saveFile({ blob, filename }: { blob: Blob; filename: string }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
