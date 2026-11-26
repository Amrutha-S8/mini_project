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
}

export interface FaceDto {
  track_id: number;
  box: [number, number, number, number]; // x, y, w, h in the sent frame's pixels
  status: FaceStatus;
  reason: string;
  member: { id: number; name: string; relation: string } | null;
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
  enrolled_faces: number;
}

export interface ErrorMsg {
  type: "error";
  seq?: number;
  error: string;
}

export type CameraServerMsg = DetectionsMsg | ReadyMsg | ErrorMsg;

export type EventType =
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
  | "enrollment"
  | "settings"
  | "system";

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

export interface MemberDto {
  id: number;
  name: string;
  relation: string;
  active: boolean;
  schedule: { days?: number[]; start?: string; end?: string } | null;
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
}

export interface MemberPhotoResult {
  member: MemberDto;
  enrollment: EnrollmentResult;
}

export interface AccessDecisionRow extends DecisionDto {
  hold_state: "pending" | "resolved" | "expired" | null;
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
