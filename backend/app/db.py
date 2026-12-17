"""SQLite storage. One connection guarded by a lock; every write is a transaction."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
from array import array
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

SCHEMA_VERSION = 6

SCHEMA = """
CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  relation TEXT NOT NULL DEFAULT 'family',
  active INTEGER NOT NULL DEFAULT 1,
  schedule_json TEXT,
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL,
  photo TEXT,               -- file name in data/photos, NULL = default illustrated avatar
  photo_updated_at REAL,
  enroll_error TEXT         -- why the current photo is not enrolled (NULL when it is, or when there is no photo)
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS face_embeddings (
  id INTEGER PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  embedding BLOB NOT NULL,
  dim INTEGER NOT NULL,
  det_score REAL,
  source TEXT NOT NULL,
  created_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS access_decisions (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('ALLOW','DENY','HOLD')),
  kind TEXT NOT NULL CHECK (kind IN ('AUTO','MANUAL','TIMEOUT')),
  reason TEXT NOT NULL,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  member_name TEXT,
  similarity REAL,
  camera_id TEXT,
  track_id INTEGER,
  parent_id INTEGER REFERENCES access_decisions(id),
  hold_state TEXT CHECK (hold_state IN ('pending','resolved','expired')),
  actor TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_decisions_time ON access_decisions(created_at);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  type TEXT NOT NULL,
  severity TEXT NOT NULL,
  message TEXT NOT NULL,
  camera_id TEXT,
  member_id INTEGER,
  decision_id INTEGER,
  data_json TEXT,
  snapshot TEXT
);
CREATE INDEX IF NOT EXISTS ix_events_time ON events(created_at);
CREATE INDEX IF NOT EXISTS ix_events_type ON events(type, created_at);
CREATE INDEX IF NOT EXISTS ix_decisions_hold ON access_decisions(hold_state);
CREATE INDEX IF NOT EXISTS ix_decisions_parent ON access_decisions(parent_id);
CREATE INDEX IF NOT EXISTS ix_faces_member ON face_embeddings(member_id);
CREATE INDEX IF NOT EXISTS ix_events_decision ON events(decision_id);
CREATE INDEX IF NOT EXISTS ix_decisions_member ON access_decisions(member_id);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  event_id INTEGER REFERENCES events(id),
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT
);
CREATE INDEX IF NOT EXISTS ix_notifications_time ON notifications(created_at);
CREATE TABLE IF NOT EXISTS button_responses (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  request_id INTEGER,
  button_id TEXT NOT NULL,
  action TEXT NOT NULL,
  admin_jid TEXT,
  button_signature TEXT,
  whatsapp_message_timestamp INTEGER,
  validation_status TEXT NOT NULL,
  validation_detail TEXT,
  access_decision_id INTEGER
);
CREATE INDEX IF NOT EXISTS ix_button_responses_request ON button_responses(request_id);
CREATE UNIQUE INDEX IF NOT EXISTS ux_button_responses_id ON button_responses(button_id);
CREATE TABLE IF NOT EXISTS door_state_log (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('LOCKED','UNLOCKED')),
  decision_id INTEGER REFERENCES access_decisions(id),
  reason TEXT NOT NULL
);
-- v3: AI Security Intelligence (advisory only; nothing here is read by AccessEngine or the door)
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  actor TEXT NOT NULL,                -- 'admin@<client>', 'security-agent', ...
  action TEXT NOT NULL,
  target TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('ok','refused','error')),
  detail TEXT
);
CREATE INDEX IF NOT EXISTS ix_audit_time ON audit_log(created_at);
CREATE TABLE IF NOT EXISTS kb_documents (
  id INTEGER PRIMARY KEY,
  source TEXT NOT NULL UNIQUE,        -- file name in backend/knowledge, or 'incident:<investigation id>'
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('policy','procedure','troubleshooting','guide','incident')),
  sha256 TEXT NOT NULL,
  chunks INTEGER NOT NULL,
  indexed_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS kb_chunks (
  id INTEGER PRIMARY KEY,
  doc_id INTEGER NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  heading TEXT NOT NULL,
  text TEXT NOT NULL,
  vector BLOB NOT NULL,               -- local hashed TF-IDF vector (float32)
  pvector BLOB,                       -- optional provider embedding (float32)
  UNIQUE (doc_id, seq)
);
CREATE INDEX IF NOT EXISTS ix_chunks_doc ON kb_chunks(doc_id);
CREATE TABLE IF NOT EXISTS kb_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_investigations (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  finished_at REAL,
  trigger TEXT NOT NULL CHECK (trigger IN ('auto','manual')),
  fingerprint TEXT,                   -- the rule finding that was investigated
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  finding_kind TEXT,
  title TEXT NOT NULL,
  rule_severity TEXT,
  risk TEXT CHECK (risk IN ('low','medium','high')),
  status TEXT NOT NULL CHECK (status IN ('running','completed','fallback','failed')),
  summary TEXT,
  explanation TEXT,
  recommendation TEXT,
  evidence_json TEXT,
  sources_json TEXT,
  tools_json TEXT,
  flags_json TEXT,
  model TEXT,
  error TEXT,
  review_state TEXT NOT NULL DEFAULT 'open' CHECK (review_state IN ('open','reviewed','dismissed'))
);
CREATE INDEX IF NOT EXISTS ix_inv_time ON ai_investigations(created_at);
CREATE INDEX IF NOT EXISTS ix_inv_fp ON ai_investigations(fingerprint);
CREATE TABLE IF NOT EXISTS ai_reports (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  period TEXT NOT NULL CHECK (period IN ('daily','weekly')),
  since REAL NOT NULL,
  until REAL NOT NULL,
  trigger TEXT NOT NULL CHECK (trigger IN ('auto','manual')),
  status TEXT NOT NULL CHECK (status IN ('running','completed','fallback','failed')),
  text TEXT,
  stats_json TEXT,
  sources_json TEXT,
  model TEXT,
  error TEXT
);
CREATE INDEX IF NOT EXISTS ix_reports_time ON ai_reports(period, created_at);
-- v4: one row per alert being delivered, so queued sends, retries and delivery checks survive a restart
CREATE TABLE IF NOT EXISTS notification_jobs (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL,
  event_id INTEGER REFERENCES events(id) ON DELETE SET NULL,
  body TEXT NOT NULL,                 -- alert text (no phone numbers or credentials)
  dedupe TEXT,                        -- '<event id>:<text hash>'; one job per alert ever. NULL for test messages
  state TEXT NOT NULL CHECK (state IN ('pending','sending','awaiting','sent','delivered','failed','interrupted')),
  attempt INTEGER NOT NULL DEFAULT 0, -- automatic retries already scheduled
  next_at REAL,                       -- when a pending job is due
  channel TEXT,                       -- 'whatsapp' (linked device) or 'sms' (TextBee, an Android phone)
  sid TEXT,                           -- provider reference: WhatsApp message id / TextBee smsBatchId (for the delivery status)
  tried TEXT NOT NULL DEFAULT '',     -- channels tried for this job
  last_error TEXT,
  short TEXT,                         -- short title of the alert
  provider_state TEXT,                -- what the provider reported: 'sent' (WhatsApp server) / 'read'
  provider TEXT,                      -- which service took the message ('whatsapp', 'textbee')
  checked_at REAL,                    -- when delivery status was last asked (TextBee polling)
  approve_id TEXT,                    -- signed approval token (created at job enqueue time, not send time)
  deny_id TEXT                        -- signed denial token (created at job enqueue time, not send time)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_jobs_dedupe ON notification_jobs(dedupe) WHERE dedupe IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_jobs_state ON notification_jobs(state, next_at);
CREATE INDEX IF NOT EXISTS ix_jobs_sid ON notification_jobs(sid);
-- v5: guests. A visitor becomes a guest only after the homeowner's approval.
-- Face data is stored only with the guest's consent. AccessEngine reads `guests` to check the permission.
CREATE TABLE IF NOT EXISTS guests (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT UNIQUE,                  -- E.164 for phone-registered visitors; NULL for WhatsApp Trusted Friends
  purpose TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','deactivated','revoked')),
  access_mode TEXT NOT NULL CHECK (access_mode IN ('once','recurring')),
  valid_from REAL NOT NULL,
  valid_until REAL,                   -- NULL = no end date (recurring only)
  schedule_json TEXT,                 -- same format as members: {"days":[0..6],"start":"HH:MM","end":"HH:MM"}
  uses INTEGER NOT NULL DEFAULT 0,    -- ALLOW decisions recorded for this guest
  face_consent TEXT NOT NULL DEFAULT 'pending' CHECK (face_consent IN ('pending','given','declined')),
  face_consent_at REAL,
  face_registered_at REAL,
  approved_by TEXT,
  approved_at REAL,
  revoked_at REAL,
  revoked_by TEXT,
  revoke_reason TEXT,
  expired_notified_at REAL,
  last_visit_at REAL,
  is_trusted INTEGER NOT NULL DEFAULT 0,
  photo TEXT,
  photo_updated_at REAL,
  source_hold_id INTEGER REFERENCES access_decisions(id) ON DELETE SET NULL,
  registered_by TEXT,
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS trusted_enrollments (
  id INTEGER PRIMARY KEY,
  hold_id INTEGER REFERENCES access_decisions(id) ON DELETE CASCADE,
  guest_id INTEGER REFERENCES guests(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('register','re_enroll')),
  visitor_name TEXT,
  state TEXT NOT NULL CHECK (state IN ('scanning','completed','failed','cancelled')),
  step TEXT NOT NULL DEFAULT 'front',
  completed_steps TEXT NOT NULL DEFAULT '',
  reason TEXT,
  photo TEXT,
  approved_by TEXT,
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL,
  expires_at REAL NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_trusted_hold ON trusted_enrollments(hold_id) WHERE hold_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_trusted_state ON trusted_enrollments(state, updated_at);
CREATE TABLE IF NOT EXISTS guest_faces (
  id INTEGER PRIMARY KEY,
  guest_id INTEGER NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
  embedding BLOB NOT NULL,
  dim INTEGER NOT NULL,
  det_score REAL,
  source TEXT NOT NULL,               -- 'scan-front' | 'scan-left' | 'scan-right' | 'scan-up' | 'scan-down'
  created_at REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_guest_faces ON guest_faces(guest_id);
CREATE TABLE IF NOT EXISTS visitor_requests (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  updated_at REAL NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('register','access')),  -- first visit, or one-time-code entry of a registered guest
  name TEXT,
  phone TEXT NOT NULL,
  purpose TEXT,
  state TEXT NOT NULL CHECK (state IN ('otp_sent','otp_failed','verified','approved','rejected','expired','cancelled','admitted','denied')),
  camera_id TEXT,
  guest_id INTEGER REFERENCES guests(id) ON DELETE SET NULL,
  client_hash TEXT NOT NULL,          -- SHA-256 of the token only the visitor's screen holds
  otp_sends INTEGER NOT NULL DEFAULT 0,
  last_otp_at REAL,
  verified_at REAL,
  decided_at REAL,
  decided_by TEXT,
  decision_note TEXT,
  entry_decision_id INTEGER REFERENCES access_decisions(id) ON DELETE SET NULL,
  host TEXT
);
CREATE INDEX IF NOT EXISTS ix_visitor_state ON visitor_requests(state, created_at);
CREATE INDEX IF NOT EXISTS ix_visitor_phone ON visitor_requests(phone, created_at);
CREATE INDEX IF NOT EXISTS ix_visitor_kind ON visitor_requests(kind, created_at);
-- otp_codes and the otp_* columns: left from the removed one-time-code step (kept so existing databases open unchanged; unused)
CREATE TABLE IF NOT EXISTS otp_codes (
  id INTEGER PRIMARY KEY,
  request_id INTEGER NOT NULL REFERENCES visitor_requests(id) ON DELETE CASCADE,
  created_at REAL NOT NULL,
  code_hash TEXT NOT NULL,            -- HMAC-SHA256(server key, salt + code); the code itself is never stored
  salt TEXT NOT NULL,
  expires_at REAL NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('active','used','expired','locked','superseded')),
  used_at REAL
);
CREATE INDEX IF NOT EXISTS ix_otp_request ON otp_codes(request_id, state);
-- approval links sent in the WhatsApp alert for a waiting visitor (approvals.py): one per HOLD, used once
CREATE TABLE IF NOT EXISTS approval_links (
  hold_id INTEGER PRIMARY KEY REFERENCES access_decisions(id) ON DELETE CASCADE,
  nonce_hash TEXT NOT NULL,           -- SHA-256 of the link's random part; the link itself is never stored
  created_at REAL NOT NULL,
  expires_at REAL NOT NULL,
  used_at REAL,
  used_action TEXT,
  used_by TEXT
);
"""


def pack_embedding(vec: list[float] | tuple[float, ...]) -> bytes:
    return array("f", vec).tobytes()


def unpack_embedding(blob: bytes) -> list[float]:
    """The stored float32 vector; [] for a damaged value (wrong length, not bytes), which the gallery then skips."""
    if not isinstance(blob, (bytes, bytearray, memoryview)) or len(blob) % 4:
        return []
    a = array("f")
    a.frombytes(blob)
    return a.tolist()


class Database:
    def __init__(self, path: Path | str):
        self.path = str(path)
        if self.path != ":memory:":
            Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(self.path, check_same_thread=False, isolation_level=None)
        self._conn.row_factory = sqlite3.Row
        self._lock = threading.RLock()
        with self._lock:
            self._conn.execute("PRAGMA foreign_keys = ON")
            if self.path != ":memory:":
                self._conn.execute("PRAGMA journal_mode = WAL")
            self._conn.executescript(SCHEMA)
            self._migrate()
            self._conn.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")

    def _migrate(self) -> None:
        """Add columns introduced after v1 to an existing database (CREATE TABLE IF NOT EXISTS skips them)."""
        have = {r["name"] for r in self._conn.execute("PRAGMA table_info(members)").fetchall()}
        for col, decl in (("photo", "TEXT"), ("photo_updated_at", "REAL"), ("enroll_error", "TEXT")):
            if col not in have:
                self._conn.execute(f"ALTER TABLE members ADD COLUMN {col} {decl}")
        # v5: guest decisions. evidence: 'face' (camera), 'homeowner' (approved a visitor request); 'otp' only in records from before codes were removed
        have = {r["name"] for r in self._conn.execute("PRAGMA table_info(access_decisions)").fetchall()}
        for col, decl in (("guest_id", "INTEGER REFERENCES guests(id) ON DELETE SET NULL"), ("guest_name", "TEXT"), ("evidence", "TEXT")):
            if col not in have:
                self._conn.execute(f"ALTER TABLE access_decisions ADD COLUMN {col} {decl}")
        self._conn.execute("CREATE INDEX IF NOT EXISTS ix_decisions_guest ON access_decisions(guest_id)")
        # alert jobs: a short title of the alert (older SMS templates used it as a variable)
        have = {r["name"] for r in self._conn.execute("PRAGMA table_info(notification_jobs)").fetchall()}
        if "short" not in have:
            self._conn.execute("ALTER TABLE notification_jobs ADD COLUMN short TEXT")
        # what the provider reported after accepting a message: 'sent' (WhatsApp server) / 'read'; delivery itself is the state
        if "provider_state" not in have:
            self._conn.execute("ALTER TABLE notification_jobs ADD COLUMN provider_state TEXT")
        # which service took the message ('whatsapp', 'textbee'; older SMS rows: NULL = an earlier SMS service, never asked),
        # and when its delivery status was last asked for (TextBee is polled, not more than every 30 s per message)
        if "provider" not in have:
            self._conn.execute("ALTER TABLE notification_jobs ADD COLUMN provider TEXT")
        if "checked_at" not in have:
            self._conn.execute("ALTER TABLE notification_jobs ADD COLUMN checked_at REAL")
        # Approval button tokens: stored at job creation time (not later) so tokens persist even if HOLD expires
        if "approve_id" not in have:
            self._conn.execute("ALTER TABLE notification_jobs ADD COLUMN approve_id TEXT")
        if "deny_id" not in have:
            self._conn.execute("ALTER TABLE notification_jobs ADD COLUMN deny_id TEXT")
        # left from the removed one-time-code SMS (unused; kept so older databases keep their columns)
        have = {r["name"] for r in self._conn.execute("PRAGMA table_info(visitor_requests)").fetchall()}
        for col in ("otp_sid", "otp_delivery"):
            if col not in have:
                self._conn.execute(f"ALTER TABLE visitor_requests ADD COLUMN {col} TEXT")
        # Trusted Friend columns on guests (and nullable phone for WhatsApp-registered Trusted Friends)
        gcols = self._conn.execute("PRAGMA table_info(guests)").fetchall()
        ghave = {r["name"] for r in gcols}
        phone_notnull = any(r["name"] == "phone" and r["notnull"] for r in gcols)
        if phone_notnull:
            self._conn.execute("PRAGMA foreign_keys = OFF")
            try:
                self._conn.executescript("""
                    CREATE TABLE guests_new (
                      id INTEGER PRIMARY KEY,
                      name TEXT NOT NULL,
                      phone TEXT UNIQUE,
                      purpose TEXT,
                      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','deactivated','revoked')),
                      access_mode TEXT NOT NULL CHECK (access_mode IN ('once','recurring')),
                      valid_from REAL NOT NULL,
                      valid_until REAL,
                      schedule_json TEXT,
                      uses INTEGER NOT NULL DEFAULT 0,
                      face_consent TEXT NOT NULL DEFAULT 'pending' CHECK (face_consent IN ('pending','given','declined')),
                      face_consent_at REAL,
                      face_registered_at REAL,
                      approved_by TEXT,
                      approved_at REAL,
                      revoked_at REAL,
                      revoked_by TEXT,
                      revoke_reason TEXT,
                      expired_notified_at REAL,
                      last_visit_at REAL,
                      is_trusted INTEGER NOT NULL DEFAULT 0,
                      photo TEXT,
                      photo_updated_at REAL,
                      source_hold_id INTEGER REFERENCES access_decisions(id) ON DELETE SET NULL,
                      registered_by TEXT,
                      created_at REAL NOT NULL,
                      updated_at REAL NOT NULL
                    );
                    INSERT INTO guests_new (
                      id, name, phone, purpose, status, access_mode, valid_from, valid_until, schedule_json,
                      uses, face_consent, face_consent_at, face_registered_at, approved_by, approved_at,
                      revoked_at, revoked_by, revoke_reason, expired_notified_at, last_visit_at,
                      created_at, updated_at
                    )
                    SELECT
                      id, name, phone, purpose, status, access_mode, valid_from, valid_until, schedule_json,
                      uses, face_consent, face_consent_at, face_registered_at, approved_by, approved_at,
                      revoked_at, revoked_by, revoke_reason, expired_notified_at, last_visit_at,
                      created_at, updated_at
                    FROM guests;
                    DROP TABLE guests;
                    ALTER TABLE guests_new RENAME TO guests;
                """)
            finally:
                self._conn.execute("PRAGMA foreign_keys = ON")
        else:
            for col, decl in (
                ("is_trusted", "INTEGER NOT NULL DEFAULT 0"),
                ("photo", "TEXT"),
                ("photo_updated_at", "REAL"),
                ("source_hold_id", "INTEGER REFERENCES access_decisions(id) ON DELETE SET NULL"),
                ("registered_by", "TEXT"),
            ):
                if col not in ghave:
                    self._conn.execute(f"ALTER TABLE guests ADD COLUMN {col} {decl}")

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    @contextmanager
    def tx(self) -> Iterator[sqlite3.Connection]:
        """Run statements in one transaction; rolls back on any exception."""
        with self._lock:
            self._conn.execute("BEGIN IMMEDIATE")
            try:
                yield self._conn
            except BaseException:
                self._conn.execute("ROLLBACK")
                raise
            else:
                self._conn.execute("COMMIT")

    def query(self, sql: str, params: tuple | dict = ()) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(r) for r in self._conn.execute(sql, params).fetchall()]

    def one(self, sql: str, params: tuple | dict = ()) -> dict[str, Any] | None:
        rows = self.query(sql, params)
        return rows[0] if rows else None

    # ---------- members ----------
    def create_member(self, name: str, relation: str, schedule: dict | None) -> dict:
        now = time.time()
        with self.tx() as c:
            cur = c.execute(
                "INSERT INTO members (name, relation, active, schedule_json, created_at, updated_at) VALUES (?,?,1,?,?,?)",
                (name, relation, json.dumps(schedule) if schedule else None, now, now),
            )
            mid = cur.lastrowid
        return self.get_member(mid)  # type: ignore[return-value]

    def get_member(self, member_id: int) -> dict | None:
        row = self.one(
            "SELECT m.*, (SELECT COUNT(*) FROM face_embeddings f WHERE f.member_id = m.id) AS face_count FROM members m WHERE m.id = ?",
            (member_id,),
        )
        return _member(row) if row else None

    def list_members(self) -> list[dict]:
        rows = self.query(
            "SELECT m.*, (SELECT COUNT(*) FROM face_embeddings f WHERE f.member_id = m.id) AS face_count FROM members m ORDER BY m.id"
        )
        return [_member(r) for r in rows]

    def update_member(self, member_id: int, **fields: Any) -> dict | None:
        sets, params = [], []
        for key in ("name", "relation", "active"):
            if fields.get(key) is not None:
                sets.append(f"{key} = ?")
                params.append(int(fields[key]) if key == "active" else fields[key])
        if "schedule" in fields:
            sets.append("schedule_json = ?")
            params.append(json.dumps(fields["schedule"]) if fields["schedule"] else None)
        if sets:
            sets.append("updated_at = ?")
            params.append(time.time())
            with self.tx() as c:
                c.execute(f"UPDATE members SET {', '.join(sets)} WHERE id = ?", (*params, member_id))
        return self.get_member(member_id)

    def delete_member(self, member_id: int) -> bool:
        with self.tx() as c:
            return c.execute("DELETE FROM members WHERE id = ?", (member_id,)).rowcount > 0

    def add_face(self, member_id: int, embedding: list[float], det_score: float | None, source: str, replace_source: bool = False) -> int:
        """Store one embedding. With replace_source, earlier embeddings from the same source are removed in the same transaction."""
        with self.tx() as c:
            if replace_source:
                c.execute("DELETE FROM face_embeddings WHERE member_id = ? AND source = ?", (member_id, source))
            cur = c.execute(
                "INSERT INTO face_embeddings (member_id, embedding, dim, det_score, source, created_at) VALUES (?,?,?,?,?,?)",
                (member_id, pack_embedding(embedding), len(embedding), det_score, source, time.time()),
            )
            return int(cur.lastrowid)

    def replace_scan_faces(self, member_id: int, items: list[tuple[str, list[float], float | None]]) -> list[int]:
        """Replace the member's face-scan embeddings (source 'scan-<angle>') with `items` in one transaction."""
        with self.tx() as c:
            c.execute("DELETE FROM face_embeddings WHERE member_id = ? AND source LIKE 'scan-%'", (member_id,))
            ids = []
            for angle, embedding, det_score in items:
                cur = c.execute(
                    "INSERT INTO face_embeddings (member_id, embedding, dim, det_score, source, created_at) VALUES (?,?,?,?,?,?)",
                    (member_id, pack_embedding(embedding), len(embedding), det_score, f"scan-{angle}", time.time()),
                )
                ids.append(int(cur.lastrowid))
            return ids

    def delete_faces_from(self, member_id: int, source: str) -> int:
        with self.tx() as c:
            return c.execute("DELETE FROM face_embeddings WHERE member_id = ? AND source = ?", (member_id, source)).rowcount

    def set_photo(self, member_id: int, photo: str | None, enroll_error: str | None) -> None:
        now = time.time()
        with self.tx() as c:
            c.execute(
                "UPDATE members SET photo = ?, photo_updated_at = ?, enroll_error = ?, updated_at = ? WHERE id = ?",
                (photo, now if photo else None, enroll_error, now, member_id),
            )

    def set_enroll_error(self, member_id: int, enroll_error: str | None) -> None:
        with self.tx() as c:
            c.execute("UPDATE members SET enroll_error = ?, updated_at = ? WHERE id = ?", (enroll_error, time.time(), member_id))

    # ---------- settings (key/value, JSON values) ----------
    def get_settings(self) -> dict[str, Any]:
        return {r["key"]: json.loads(r["value"]) for r in self.query("SELECT key, value FROM settings")}

    def put_settings(self, values: dict[str, Any]) -> None:
        now = time.time()
        with self.tx() as c:
            for k, v in values.items():
                c.execute(
                    "INSERT INTO settings (key, value, updated_at) VALUES (?,?,?) "
                    "ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                    (k, json.dumps(v), now),
                )

    def delete_face(self, member_id: int, face_id: int) -> bool:
        with self.tx() as c:
            return c.execute("DELETE FROM face_embeddings WHERE id = ? AND member_id = ?", (face_id, member_id)).rowcount > 0

    def list_faces(self, member_id: int) -> list[dict]:
        return self.query("SELECT id, member_id, dim, det_score, source, created_at FROM face_embeddings WHERE member_id = ? ORDER BY id", (member_id,))

    def all_embeddings(self) -> list[tuple[int, list[float]]]:
        """(member_id, embedding) for every enrolled face of an active or inactive member."""
        with self._lock:
            rows = self._conn.execute("SELECT member_id, embedding FROM face_embeddings").fetchall()
        return [(r["member_id"], unpack_embedding(r["embedding"])) for r in rows]


def _member(row: dict) -> dict:
    out = dict(row)
    out["active"] = bool(out["active"])
    raw = out.pop("schedule_json", None)
    out["schedule"] = json.loads(raw) if raw else None
    out["has_photo"] = bool(out.pop("photo", None))  # the file name itself stays internal
    out["enrolled"] = out.get("face_count", 0) > 0  # recognisable = at least one stored face embedding
    return out


class ReadOnlyDatabase:
    """A second SQLite connection opened read-only (`mode=ro` + `PRAGMA query_only`).

    Given to the AI security agent's tools: any INSERT/UPDATE/DELETE fails inside SQLite itself, so a tool bug or
    a manipulated tool call cannot change decisions, members or settings.
    """

    def __init__(self, path: Path | str):
        p = Path(path).resolve()
        self._conn = sqlite3.connect(f"{p.as_uri()}?mode=ro", uri=True, check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA query_only = ON")
        self._lock = threading.Lock()

    def query(self, sql: str, params: tuple | dict = ()) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(r) for r in self._conn.execute(sql, params).fetchall()]

    def one(self, sql: str, params: tuple | dict = ()) -> dict[str, Any] | None:
        rows = self.query(sql, params)
        return rows[0] if rows else None

    def close(self) -> None:
        self._conn.close()


def audit(db: "Database", actor: str, action: str, outcome: str = "ok", target: str | None = None, detail: str | None = None,
          clock=time.time) -> None:
    with db.tx() as c:
        c.execute("INSERT INTO audit_log (created_at, actor, action, target, outcome, detail) VALUES (?,?,?,?,?,?)",
                  (clock(), actor, action, target, outcome, (detail or "")[:500] or None))


def member_photo_file(db: "Database", member_id: int) -> str | None:
    row = db.one("SELECT photo FROM members WHERE id = ?", (member_id,))
    return row["photo"] if row else None
