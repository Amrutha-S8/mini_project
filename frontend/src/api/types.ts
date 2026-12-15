/**
 * Types for the backend API contract (docs/api.md). The frontend only displays these values;
 * every access outcome comes from the backend AccessEngine.
 */

export type Outcome = "ALLOW" | "DENY" | "HOLD";
export type FaceStatus = "analyzing" | "recognized" | "uncertain" | "unknown";

export interface DecisionDto {
  id: number;
  created_at: number;
  outcome: Outcome;
  kind: "AUTO" | "MANUAL" | "TIMEOUT";
  reason: string;
  member_id: number | null;
  member_name: string | null;
  similarity: number | null;
  camera_id: string | null;
  track_id: number | null;
  parent_id: number | null;
  actor: string;
  /** registered guest (member_id is then null) */
  guest_id?: number | null;
  guest_name?: string | null;
  /** guests: how AccessEngine got the identity: face (camera), homeowner (approved a visitor); "otp" only in old records */
  evidence?: "face" | "otp" | "homeowner" | null;
}

export interface FaceDto {
  track_id: number;
  box: [number, number, number, number]; // x, y, w, h in the sent frame's pixels
  status: FaceStatus;
  reason: string;
  member: { id: number; name: string; relation: string } | null;
  /** a recognised registered guest (the decision says whether they may enter) */
  guest?: { id: number; name: string } | null;
  similarity: number | null;
  det_score: number;
  quality: { ok: boolean; reason: string | null };
  decision: DecisionDto | null;
  last_decision: DecisionDto | null;
}

export interface VisionInfo {
  ready: boolean;
  reason: string | null;
  test_double?: boolean;
}

export interface DetectionsMsg {
  type: "detections";
  seq: number;
  vision: VisionInfo;
  frame?: { w: number; h: number };
  faces: FaceDto[];
  enrolled_faces?: number;
  latency_ms: number;
}

export interface ReadyMsg {
  type: "ready";
  session: string;
  camera_id: string;
  vision: VisionInfo;
  /** frames per second to send, saved on the Settings page */
  frame_rate?: number;
  enrolled_faces: number;
}

export interface ErrorMsg {
  type: "error";
  seq?: number;
  error: string;
}

export type CameraServerMsg = DetectionsMsg | ReadyMsg | ErrorMsg;

export type EventType =
  | "visitor"
  | "guest"
  | "camera_connected"
  | "camera_disconnected"
  | "camera_error"
  | "face_detected"
  | "member_recognized"
  | "unknown_person"
  | "recognition_uncertain"
  | "access_decision"
  | "door_state"
  | "notification_sent"
  | "notification_failed"
  | "notification_not_configured"
  | "notification_accepted"
  | "notification_unconfirmed"
  | "notification_fallback"
  | "enrollment"
  | "settings"
  | "system"
  | "security_alert";

export interface EventDto {
  id: number;
  created_at: number; // unix seconds
  type: EventType;
  severity: "info" | "warning" | "critical";
  message: string;
  camera_id: string | null;
  member_id: number | null;
  decision_id: number | null;
  data: Record<string, unknown> | null;
  has_snapshot: boolean;
}

export interface DoorDto {
  state: "LOCKED" | "UNLOCKED";
  since: number;
  unlocked_until: number | null;
  last_decision_id: number | null;
  virtual: boolean;
  auto_relock?: boolean;
  relock_seconds?: number;
  /** backend clock when this snapshot was taken */
  server_time?: number;
}

export interface SystemStatusDto {
  version: string;
  time: number;
  vision: VisionInfo & { models_dir: string };
  enrolled_faces: number;
  members: number;
  door: DoorDto;
  notifications: { whatsapp: boolean; sms: boolean };
  admin_enabled: boolean;
}

/* ---------- Page 3: Access Management ---------- */

/** Allowed weekdays (Monday = 0) and HH:MM hours; end before start = overnight. Enforced by AccessEngine. */
export interface MemberSchedule {
  days?: number[];
  start?: string;
  end?: string;
}

export interface MemberDto {
  id: number;
  name: string;
  relation: string;
  active: boolean;
  schedule: MemberSchedule | null;
  created_at: number;
  updated_at: number;
  photo_updated_at: number | null;
  has_photo: boolean;
  /** true when at least one face embedding is stored (the member can be recognised) */
  enrolled: boolean;
  face_count: number;
  /** why the current photo is not enrolled, e.g. "face recognition unavailable: ..." */
  enroll_error: string | null;
}

export interface EnrollmentResult {
  enrolled: boolean;
  reason: string | null;
  det_score?: number;
  /** set after a guided face scan: the angles that were enrolled */
  angles?: string[];
}

/** The four non-front views of a guided face scan (JPEG blobs). */
/** Left and right are required; up and down are optional (the scan can be finished after front, left, right). */
export type FaceScanAngles = { left: Blob; right: Blob; up?: Blob; down?: Blob };

/** POST /api/enroll/scan-check: one frame during the guided scan. */
export interface ScanCheckDto {
  faces: number;
  ok: boolean;
  pose: "front" | "left" | "right" | "up" | "down" | null;
  yaw: number | null;
  pitch: number | null;
  hint: string;
  test_double: boolean;
}

export interface MemberPhotoResult {
  member: MemberDto;
  enrollment: EnrollmentResult;
}

export interface AccessDecisionRow extends DecisionDto {
  hold_state: "pending" | "resolved" | "expired" | null;
}

export interface HoldResolutionDto {
  decision: DecisionDto;
  door: DoorDto;
  message: string;
}

export type StatsRange = "today" | "week" | "month";

export interface AccessStatsDto {
  range: StatsRange;
  since: number;
  until: number;
  total: number;
  authorized: number;
  denied: number;
  suspicious: number;
  hold: number;
}

export interface AccessSettingsDto {
  face_access_enabled: boolean;
  manual_override_enabled: boolean;
  auto_relock_enabled: boolean;
  relock_seconds: number;
  relock_seconds_range: [number, number];
}

/* ---------- Page 4: Security Events ---------- */

export type SecurityRange = "today" | "24h" | "7d" | "30d" | "90d" | "all";
/** Security Events type filter (within any tab) */
export type EventKind = "granted" | "denied" | "unknown" | "hold" | "guest" | "manual" | "door" | "camera" | "system" | "notify_failed";
export type EventSeverity = "info" | "warning" | "critical";
export type SecurityCategory = "all" | "access" | "suspicious" | "alerts" | "notifications" | "guests";

/** An event from /api/security/events (an EventDto plus the decision's current HOLD state). */
export interface SecurityEventDto extends EventDto {
  hold_state?: "pending" | "resolved" | "expired" | null;
  /** notification events: the message of the alert they were sent for */
  for_message?: string;
}

export interface SecurityEventsPage {
  range: SecurityRange;
  category: SecurityCategory;
  items: SecurityEventDto[];
  total: number;
  page: number;
  page_size: number;
}

export interface SecuritySummaryDto {
  range: SecurityRange;
  total: number;
  authorized: number;
  denied: number;
  suspicious: number;
  hold: number;
  pending_holds: number;
}

export type FindingSeverity = "low" | "medium" | "high";

export interface SecurityFinding {
  fingerprint: string;
  kind: string;
  severity: FindingSeverity;
  title: string;
  explanation: string;
  recommendation: string;
  points: string[];
  first_at: number;
  last_at: number;
  count: number;
  member_id: number | null;
  member_name: string | null;
  decision_ids: number[];
  event_ids: number[];
  /** events in the feed that show this finding's evidence (decision events + linked events) */
  evidence_events?: number[];
}

export interface SecurityAnalysisDto {
  range: SecurityRange;
  generated_at: number;
  advisory_only: true;
  method: string;
  threat_level: FindingSeverity | "none";
  findings: SecurityFinding[];
  summary: SecuritySummaryDto & { findings: number; by_severity: Record<FindingSeverity, number> };
}

export interface SecurityEventDetail {
  event: SecurityEventDto;
  decision: AccessDecisionRow | null;
  chain: AccessDecisionRow[];
  evidence: { event_id: number; message: string; created_at: number } | null;
  notifications: EventDto[];
  door: EventDto[];
  findings: SecurityFinding[];
  /** plain-language reading of the similarity, written by the backend (the browser holds no thresholds) */
  similarity_note?: string;
  hold_timeout_s: number;
}

/* ---------- Page 5: Analytics ---------- */

export interface AttemptCounts {
  total: number;
  authorized: number;
  denied: number;
  suspicious: number;
  hold: number;
}

export interface AnalyticsBucket extends AttemptCounts {
  start: number;
  end: number;
  alerts: number;
  alerts_high: number;
  guests: number;
  manual: number;
}

export interface AnalyticsPerson extends AttemptCounts {
  key: string;
  kind: "member" | "guest" | "unknown" | "uncertain" | "manual";
  member_id: number | null;
  guest_id?: number | null;
  name: string;
  last_at: number | null;
}

export interface MonitoringStats {
  tamper: { total: number; camera: number; by_kind: Record<string, number>; liveness_failed: number; wrong_admin_tokens: number };
  camera: { sessions: number; disconnects: number; frames: number; online_s: number; offline_s: number; measured_from: number | null; unclosed_sessions: number };
  recognition: { decided_faces: number; recognized: number; uncertain: number; unknown: number; recognized_share: number | null;
    avg_match_similarity: number | null; min_match_similarity: number | null };
}

export interface ProfileDto { name: string; home: string; email: string; phone: string; note: string }

export interface LlmConfigDto {
  base_url: string | null;
  model: string | null;
  embed_model: string | null;
  api_key_set: boolean;
  /** ".env" when changes are saved there; null = only until the backend restarts */
  persisted_to: string | null;
  status: IntelStatusDto["llm"];
}

export interface AnalyticsFilters { member?: string; outcome?: "allowed" | "denied" | "suspicious" | "hold"; q?: string }

export interface AnalyticsDto extends MonitoringStats {
  filters: { member: string | null; outcome: string | null; q: string | null };
  unknown_visitors: { attempts: number; visits: number; visit_gap_s: number; largest_visit_attempts: number; by_bucket: { start: number; visits: number }[] };
  /** first-time visitors (requests) vs returning registered guests, and guest access attempts */
  guests: GuestAnalytics;
  range: SecurityRange | "custom";
  since: number;
  until: number;
  bucket: "hour" | "day" | "week" | "month";
  first_record_at: number | null;
  totals: AttemptCounts;
  previous: AttemptCounts | null;
  trend: AnalyticsBucket[];
  by_hour: (AttemptCounts & { hour: number })[];
  by_weekday: (AttemptCounts & { weekday: number; name: string })[];
  /** shares of the attempts (null without attempts); the denominator is every counted attempt */
  rates: { success_pct: number | null; denial_pct: number | null; hold_pct: number | null; denominator: number; definition: string };
  /** busiest hour / weekday, only when there are at least min_attempts attempts */
  peak: { sufficient: boolean; attempts: number; min_attempts: number; hour: { hour: number; total: number; share_pct: number } | null;
    weekday: { weekday: number; name: string; total: number; share_pct: number } | null };
  manual_overrides: number;
  repeated_failures: number;
  notifications: { submitted: number; delivered: number; failed: number; not_configured: number; retrying: number;
    by_channel: Record<string, Record<string, number>> };
  hold_outcomes: { raised: number; approved: number; denied: number; expired: number; superseded: number; pending: number };
  members: AnalyticsPerson[];
  pending_holds_now: number;
  alerts: { total: number; high: number; medium: number };
}

/* ---------- Page 6: Settings ---------- */

export type AlertLevel = "off" | "high" | "medium";

export interface AlertPrefsDto {
  alerts_enabled: boolean;
  method: NotifyMethod;
  whatsapp?: boolean;
  notify_repeated_failures: boolean;
  notify_unknown_person: boolean;
  notify_hold: boolean;
  notify_manual_override: boolean;
  notify_guests?: boolean;
  notify_access_granted?: boolean;
  notify_access_denied?: boolean;
  notify_tampering?: boolean;
  notify_system?: boolean;
  security_alert_level: AlertLevel;
  cooldown_seconds: number;
  levels: AlertLevel[];
  cooldown_seconds_range: [number, number];
}

export interface CameraSessionDto {
  session: string;
  camera_id: string;
  started: number;
  frames: number;
  last_frame_at: number | null;
  label: string | null;
  width: number | null;
  height: number | null;
}

export interface CameraPrefsDto {
  frame_rate: number;
  frame_rate_range: [number, number];
}

export interface DeliveryDto {
  created_at: number;
  event_id: number | null;
  channel: string;
  status: "submitted" | "accepted" | "sent" | "delivered" | "read" | "failed" | "not_configured" | "retrying" | "skipped";
  detail: string | null;
}

/** GET /api/settings. Never contains credentials, tokens or full phone numbers. */
export interface SettingsDto {
  access: AccessSettingsDto;
  door: DoorDto;
  alerts: AlertPrefsDto;
  camera: CameraPrefsDto & { status: { active_sessions: CameraSessionDto[] }; vision: VisionInfo; enrolled_faces: number };
  notifications: {
    channels: { whatsapp: boolean; sms: boolean };
    recipient: string | null;
    last_delivery: DeliveryDto | null;
    status: NotifyStatus;
  };
  admin: { admin_token_set: boolean; remote_reads_need_token: boolean; allowed_origins: string[]; /** false in this laptop's browser */ changes_need_token: boolean };
  system: {
    recognized_at_similarity: number;
    unknown_below_similarity: number;
    hold_timeout_s: number;
    decision_cooldown_s: number;
    snapshot_retention_days: number;
    decision_authority: string;
    liveness?: { mode: "off" | "hold"; min_score: number; tested_on_real_camera: boolean };
    security_analysis: string;
    /** editable values and their [min, max] */
    editable?: Record<SystemSettingKey, [number, number]>;
    /** a validated backup is staged and replaces the database at the next backend start */
    restore_pending?: boolean;
  };
}

export type SystemSettingKey = "recognized_at_similarity" | "unknown_below_similarity" | "hold_timeout_s" | "snapshot_retention_days";

/* ---------- AI Security Intelligence (advisory only) ---------- */
export type AiRisk = "low" | "medium" | "high";
export type AiStatus = "running" | "completed" | "fallback" | "failed";

export interface AiSource {
  n: number;
  source: string;
  title: string;
  heading: string;
  kind: string;
  score?: number;
}

export interface AiToolCall {
  tool: string;
  ok: boolean;
  ms: number;
  result: string;
}

export interface AiInvestigation {
  id: number;
  created_at: number;
  finished_at: number | null;
  trigger: "auto" | "manual";
  fingerprint: string | null;
  event_id: number | null;
  finding_kind: string | null;
  title: string;
  rule_severity: FindingSeverity | null;
  risk: AiRisk | null;
  status: AiStatus;
  summary: string | null;
  explanation: string | null;
  recommendation: string | null;
  evidence: { event_ids?: number[]; decision_ids?: number[]; cited_events?: number[] };
  sources: { items?: AiSource[]; cited?: number[] };
  tools: AiToolCall[];
  flags: { instruction_like_text?: string[]; instruction_like_text_in_sources?: string[] };
  model: string | null;
  error: string | null;
  review_state: "open" | "reviewed" | "dismissed";
}

export interface AiReport {
  id: number;
  created_at: number;
  period: "daily" | "weekly";
  since: number;
  until: number;
  trigger: "auto" | "manual";
  status: AiStatus;
  text: string | null;
  sources: AiSource[] | null;
  model: string | null;
  error: string | null;
}

export interface IntelStatusDto {
  advisory_only: true;
  llm: { configured: boolean; reason?: string; model?: string; provider?: string; kind?: string; local?: boolean; sends_names?: boolean; embedding_model?: string | null; last_ok?: number | null; last_error?: string | null };
  knowledge_base: { documents: number; chunks: number; indexed_at: number | null; embedder: string | null; embed_error: string | null; by_kind: Record<string, number> };
  retrieval_eval: { cases: number; hit_at_1: number; hit_at_3: number; mrr: number } | null;
  auto_investigate: boolean;
  daily_report_hour: number;
  investigations: { total: number; model: number; fallback: number; failed: number; last_at: number | null };
  queue: number;
}

export interface AuditRow {
  id: number;
  created_at: number;
  actor: string;
  action: string;
  target: string | null;
  outcome: "ok" | "refused" | "error";
  detail: string | null;
}

export interface SystemLogsDto {
  audit: AuditRow[];
  system: { id: number; created_at: number; type: string; severity: string; message: string }[];
}

export interface SystemHealthDto {
  uptime_s: number;
  database: boolean;
  face_recognition: boolean;
  face_recognition_reason: string | null;
  notifications: { whatsapp: boolean; sms: boolean };
  ai_queue: number;
  network: { scheme: string; client_is_local: boolean; allowed_hosts: string[]; allowed_origins: number; lan_addresses: string[]; lan_ready: boolean; websocket_clients_need_token: boolean };
}

/* ---------- Page 1: Dashboard ---------- */

export type DashboardRange = "today" | "7d" | "30d";

/** GET /api/dashboard/summary */
export interface DashboardSummaryDto {
  generated_at: number;
  range: DashboardRange;
  since: number;
  /** access attempts (same rules as Analytics): authorized = ALLOW, denied = registered member denied, suspicious = unknown face denied, hold = undecided */
  access: { total: number; authorized: number; denied: number; suspicious: number; hold: number };
  /** warning/critical security events in the range */
  alerts: number;
  /** liveness (photo or screen) failures and bursts of wrong admin tokens */
  tamper: { total: number; liveness_failed: number; wrong_admin_tokens: number };
  pending_holds: { count: number; oldest_at: number | null };
  members: { total: number; active: number; enrolled: number };
  guests: { total: number; active: number; with_face: number; attempts: number; allowed: number; by_face: number;
            last_at: number | null; awaiting_approval: number; new_requests: number };
  camera: { connected: boolean; sessions: number; streaming: boolean; last_frame_at: number | null; label: string | null };
  recognition: { ready: boolean; reason: string | null; test_double: boolean; enrolled_faces: number };
  door: DoorDto;
  /** alert service for the homeowner (no numbers or keys) */
  notifications?: NotifyStatus & { last: { created_at: number; channel: string; status: string } | null };
}

/* ---------------------------------------------------------------- guests and visitor requests */

export interface GuestAnalytics {
  first_time_visitors: number;
  approved: number;
  rejected: number;
  awaiting_approval: number;
  returning_guests: number;
  attempts: number;
  allowed: number;
  denied: number;
  hold: number;
  by_face: number;
}

export type GuestPermissionState = "active" | "scheduled" | "expired" | "used" | "revoked" | "deactivated" | "outside_hours";

export interface GuestDto {
  id: number;
  name: string;
  purpose: string | null;
  status: "active" | "deactivated" | "revoked";
  access_mode: "once" | "recurring";
  valid_from: number;
  valid_until: number | null;
  schedule: MemberSchedule | null;
  uses: number;
  face_consent: "pending" | "given" | "declined";
  face_registered: boolean;
  face_registered_at: number | null;
  face_count: number;
  approved_by: string | null;
  approved_at: number | null;
  revoked_at: number | null;
  revoke_reason: string | null;
  last_visit_at: number | null;
  created_at: number;
  phone_masked: string;
  permission: GuestPermissionState;
  describe: string;
  visits?: { id: number; created_at: number; outcome: Outcome; kind: string; reason: string; evidence: string | null; similarity: number | null }[];
}

/** "verified" = waiting for the homeowner (no one-time codes) */
export type VisitorState = "verified" | "approved" | "rejected" | "expired" | "cancelled" | "admitted" | "denied";

export interface VisitorRequestDto {
  id: number;
  created_at: number;
  updated_at: number;
  kind: "register" | "access";
  name: string | null;
  purpose: string | null;
  state: VisitorState;
  camera_id: string | null;
  guest_id: number | null;
  verified_at: number | null;
  decided_at: number | null;
  decided_by: string | null;
  decision_note: string | null;
  entry_decision_id: number | null;
  phone_masked: string;
  /** while waiting: when the request expires (unix seconds) */
  expires_at: number | null;
  guest: GuestDto | null;
  face_registration: { available: boolean; consent?: GuestDto["face_consent"]; reason: string | null };
  entry: { id: number; outcome: Outcome; reason: string; created_at: number } | null;
}

export interface GuestPermissionInput {
  access_mode: "once" | "recurring";
  valid_from: number;
  valid_until: number | null;
  schedule: MemberSchedule | null;
}

export interface ApproveResult {
  request: VisitorRequestDto;
  guest: GuestDto;
  entry: DecisionDto | null;
  entry_error: string | null;
}

/* ---------------------------------------------------------------- Notifications: WhatsApp (own account, linked device) + TextBee SMS backup */

/** the SMS backup switch: "sms" on, "none" off (WhatsApp has its own switch, AlertPrefsDto.whatsapp) */
export type NotifyMethod = "sms" | "none";
export type ProviderState = "not_connected" | "ready" | "ok" | "error";
/** the WhatsApp link: off (not started) | unavailable (Node.js / packages missing) | starting | qr | authenticating | ready | disconnected | failed */
export type WhatsAppLinkState = "off" | "unavailable" | "starting" | "qr" | "authenticating" | "ready" | "disconnected" | "failed";

export interface NotifyStatus {
  phone: boolean;
  method: NotifyMethod;
  ready: boolean;
  sms_service: boolean;
  sms: boolean;
  sms_on: boolean;
  sms_state: ProviderState;
  whatsapp_service: boolean;
  whatsapp_ready: boolean;
  whatsapp_on: boolean;
  whatsapp_state: ProviderState;
  whatsapp_link: WhatsAppLinkState;
}

export interface NotifyRecord { created_at: number; channel: string; status: string; detail: string | null }

export interface WhatsAppDto {
  state: WhatsAppLinkState;
  /** QR code image (data URL) while waiting to be scanned; null otherwise */
  qr: string | null;
  /** the linked WhatsApp number, partly hidden */
  linked_number: string | null;
  error: string | null;
  since: number | null;
  session: boolean;
  test_double: boolean;
  enabled: boolean;
  native_buttons: {
    enabled: boolean;
    provider?: string;
    state: string;
    qr: string | null;
    linked_number: string | null;
    recipient_is_linked_account?: boolean;
    error: string | null;
    note?: string | null;
    session?: boolean;
    test_double: boolean;
  };
}

export interface TextBeeDeviceDto {
  name: string;
  enabled?: boolean | null;
  id_tail?: string | null;
  last_seen?: string | null;
}

export interface TextBeeCheckDto {
  ok: boolean;
  status?: "CONNECTED" | "DISCONNECTED" | "ERROR";
  detail: string;
  devices?: number;
  device_list?: TextBeeDeviceDto[];
  device?: string;
  enabled?: boolean | null;
  last_seen?: string | null;
}

export interface PublicAddressDto { mode: "off" | "quick" | "fixed"; url: string | null; problem: string | null; running: boolean }

export interface NotifyConfigDto {
  status: NotifyStatus;
  missing: { whatsapp: string[]; sms: string[] };
  whatsapp: WhatsAppDto;
  /** the API key and device id are write-only: only whether they are set */
  textbee: { enabled: boolean; api_key_set: boolean; device_id_set: boolean; device_id_tail: string | null;
    check: TextBeeCheckDto | null; checked_at: number | null; queued: number };
  public: PublicAddressDto;
  hold_timeout_s: number;
  persisted_to: string | null;
  latest_error: NotifyRecord | null;
  last_delivery: (NotifyRecord & { event_id: number | null }) | null;
  last_button_event?: { created_at: number; kind: string; action: string | null; hold_id: number | null; message: string } | null;
}

/** Trusted Friend enrollment session (Live Monitoring guided face scan). */
export interface TrustedEnrollmentDto {
  id: number;
  hold_id: number | null;
  guest_id: number | null;
  mode: "register" | "re_enroll";
  visitor_name: string | null;
  state: "scanning" | "completed" | "failed" | "cancelled";
  step: string;
  completed_steps: string[];
  progress: number;
  total: number;
  reason: string | null;
  has_photo: boolean;
  approved_by: string | null;
  created_at: number;
  updated_at: number;
  expires_at: number;
}

/** Registered Trusted Friend (Access Management). */
export interface TrustedFriendDto {
  id: number;
  name: string;
  is_trusted: boolean;
  status: "active" | "deactivated" | "revoked";
  permission: string;
  describe: string;
  access_mode: "once" | "recurring";
  valid_from: number;
  valid_until: number | null;
  face_registered: boolean;
  face_count: number;
  face_registered_at: number | null;
  has_photo: boolean;
  photo_updated_at: number | null;
  registered_at: number;
  registered_by: string | null;
  last_visit_at: number | null;
  uses: number;
  revoked_at: number | null;
  revoke_reason: string | null;
  source_hold_id: number | null;
  created_at: number;
  updated_at: number;
  visits?: { id: number; created_at: number; outcome: string; kind: string; reason: string; evidence: string | null }[];
}

/** Approval page (#/approval/<token>): one waiting visitor, opened from the WhatsApp alert */
export interface ApprovalDto {
  hold_id: number;
  created_at: number;
  camera_id: string | null;
  visitor: string;
  state: "pending" | "resolved" | "expired";
  remaining_s: number;
  timeout_s: number;
  result: { outcome: "ALLOW" | "DENY"; actor: string; created_at: number } | null;
  has_photo: boolean;
  used: boolean;
  /** the one action this link can take (signed into the link) */
  action: "approve" | "reject";
  trusted_enrollment?: TrustedEnrollmentDto | null;
  detail?: string;
  decision?: DecisionDto;
}

export type DeliveryStatus = "pending" | "retrying" | "sending" | "submitted" | "sent" | "delivered" | "failed" | "expired" | "skipped" | "interrupted";

export interface NotifyHistoryItem {
  id: number;
  created_at: number;
  updated_at: number;
  event_id: number | null;
  event_type: string | null;
  text: string;
  status: DeliveryStatus;
  label: string;
  channel: string | null;
  tried: string;
  attempt: number;
  next_at: number | null;
  error: string | null;
  /** WhatsApp reported the message read (blue ticks) */
  read?: boolean;
  ref_tail: string | null;
}

export interface ChannelTestResult {
  status: "submitted" | "delivered" | "failed" | "not_configured" | "retrying" | "skipped";
  channel: string | null;
  job_id?: number;
  state?: DeliveryStatus | null;
  errors?: string[];
  missing?: string[];
}

export interface NotifyTestDto { results: ChannelTestResult[]; method: NotifyMethod; whatsapp: boolean; status: NotifyStatus }
