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

SCHEMA_VERSION = 2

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
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  event_id INTEGER REFERENCES events(id),
  channel TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT
);
CREATE TABLE IF NOT EXISTS door_state_log (
  id INTEGER PRIMARY KEY,
  created_at REAL NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('LOCKED','UNLOCKED')),
  decision_id INTEGER REFERENCES access_decisions(id),
  reason TEXT NOT NULL
);
"""


def pack_embedding(vec: list[float] | tuple[float, ...]) -> bytes:
    return array("f", vec).tobytes()


def unpack_embedding(blob: bytes) -> list[float]:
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


def member_photo_file(db: "Database", member_id: int) -> str | None:
    row = db.one("SELECT photo FROM members WHERE id = ?", (member_id,))
    return row["photo"] if row else None
