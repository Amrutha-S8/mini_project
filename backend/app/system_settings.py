"""Homeowner-editable system values that used to be fixed in backend/.env, and database backup / restore.

Saved in the settings table (keys "system.*"), applied at startup on top of .env, and applied at once when changed.
AccessEngine keeps enforcing them: this module only validates and stores the numbers.

Restore never swaps the live database: a validated copy is staged as restore-pending.db and put in place the next
time the backend starts, after the current database is kept as a backup.
"""

from __future__ import annotations

import sqlite3
import time
from dataclasses import replace
from pathlib import Path

from .config import Settings

PREFIX = "system."
LIMITS = {
    "match_threshold": (0.30, 0.90),
    "uncertain_threshold": (0.20, 0.80),
    "hold_timeout_s": (15.0, 3600.0),
    "snapshot_retention_days": (1, 365),
}
# names used by the Settings page (the same as in GET /api/settings "system") -> stored parameter names
ALIASES = {"recognized_at_similarity": "match_threshold", "unknown_below_similarity": "uncertain_threshold"}
VIEW_NAME = {v: k for k, v in ALIASES.items()}
REQUIRED_TABLES = {"members", "face_embeddings", "access_decisions", "events", "settings"}
PENDING = "restore-pending.db"
MAX_BACKUP_BYTES = 500_000_000


class SystemSettingsError(ValueError):
    pass


def current(s: Settings) -> dict:
    p = s.policy
    return {"match_threshold": p.match_threshold, "uncertain_threshold": p.uncertain_threshold,
            "hold_timeout_s": p.hold_timeout_s, "snapshot_retention_days": s.snapshot_retention_days}


def validate(values: dict) -> dict:
    out = {}
    for k, v in values.items():
        if k not in LIMITS:
            raise SystemSettingsError(f"unknown setting {k}")
        if isinstance(v, bool) or not isinstance(v, (int, float)):
            raise SystemSettingsError(f"{k} must be a number")
        lo, hi = LIMITS[k]
        if not lo <= v <= hi:
            raise SystemSettingsError(f"{k} must be between {lo} and {hi}")
        out[k] = int(v) if k == "snapshot_retention_days" else round(float(v), 3)
    if "match_threshold" in out and "uncertain_threshold" in out and out["uncertain_threshold"] >= out["match_threshold"] - 0.05:
        raise SystemSettingsError("the unknown threshold must be at least 0.05 below the recognition threshold")
    return out


def apply(s: Settings, values: dict) -> Settings:
    pol = {k: values[k] for k in ("match_threshold", "uncertain_threshold", "hold_timeout_s") if k in values}
    s = replace(s, policy=replace(s.policy, **pol)) if pol else s
    if "snapshot_retention_days" in values:
        s = replace(s, snapshot_retention_days=values["snapshot_retention_days"])
    return s


def load(db, s: Settings) -> Settings:
    """Saved values on top of .env. An invalid saved set (e.g. edited by hand) is ignored as a whole."""
    saved = {k[len(PREFIX):]: v for k, v in db.get_settings().items() if k.startswith(PREFIX)}
    try:
        merged = validate({**current(s), **{k: v for k, v in saved.items() if k in LIMITS}})
    except SystemSettingsError:
        return s
    return apply(s, merged)


def save(db, s: Settings, changes: dict) -> tuple[Settings, dict]:
    new_values = validate({**current(s), **changes})
    old = current(s)
    diff = {k: (old[k], new_values[k]) for k in new_values if old[k] != new_values[k]}
    db.put_settings({PREFIX + k: new_values[k] for k in changes if k in LIMITS})
    return apply(s, new_values), diff


# ------------------------------------------------------------------ backup / restore

def backup_bytes(db_path: Path, tmp_dir: Path) -> bytes:
    """A consistent copy of the live database (SQLite online backup; the WAL is included)."""
    tmp_dir.mkdir(parents=True, exist_ok=True)
    out = tmp_dir / f"backup-{time.time_ns()}.db"
    src = sqlite3.connect(str(db_path))
    try:
        dst = sqlite3.connect(str(out))
        with dst:
            src.backup(dst)
        dst.close()
    finally:
        src.close()
    try:
        return out.read_bytes()
    finally:
        out.unlink(missing_ok=True)


def check_backup(path: Path, schema_version: int) -> dict:
    """Refuse anything that is not an intact database of this app. Returns a short summary."""
    head = path.read_bytes()[:16]
    if head != b"SQLite format 3\x00":
        raise SystemSettingsError("not a SQLite database file")
    con = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        ok = con.execute("PRAGMA integrity_check").fetchone()[0]
        if ok != "ok":
            raise SystemSettingsError(f"the backup is damaged ({ok})")
        tables = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
        missing = REQUIRED_TABLES - tables
        if missing:
            raise SystemSettingsError(f"not a Smart Home Security backup (missing {', '.join(sorted(missing))})")
        # triggers and views would run inside the app after a restore: this app creates neither, so a backup with them is not ours
        extra = [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type IN ('trigger', 'view')")]
        if extra:
            raise SystemSettingsError("not a Smart Home Security backup (it contains triggers or views)")
        version = con.execute("PRAGMA user_version").fetchone()[0]
        if version > schema_version:
            raise SystemSettingsError(f"the backup is from a newer version (schema {version}, this app {schema_version})")
        count = lambda t: con.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]  # noqa: E731 - fixed table names
        return {"schema": version, "members": count("members"), "decisions": count("access_decisions"), "events": count("events")}
    except sqlite3.DatabaseError as e:
        raise SystemSettingsError("the backup cannot be read (not an intact SQLite database)") from None
    finally:
        con.close()


def stage_restore(data: bytes, data_dir: Path, schema_version: int) -> dict:
    if not data:
        raise SystemSettingsError("the file is empty")
    if len(data) > MAX_BACKUP_BYTES:
        raise SystemSettingsError("the file is too large")
    data_dir.mkdir(parents=True, exist_ok=True)
    tmp = data_dir / (PENDING + ".tmp")
    tmp.write_bytes(data)
    try:
        summary = check_backup(tmp, schema_version)
    except Exception:
        tmp.unlink(missing_ok=True)
        raise
    tmp.replace(data_dir / PENDING)
    return summary


def apply_pending_restore(db_path: Path, data_dir: Path, schema_version: int) -> str | None:
    """At startup, before the database is opened: put a staged backup in place. Returns a message or None."""
    pending = data_dir / PENDING
    if not pending.exists():
        return None
    try:
        check_backup(pending, schema_version)
    except SystemSettingsError as e:
        pending.rename(pending.with_suffix(".rejected"))
        return f"staged restore rejected: {e}"
    keep = data_dir / "backups"
    keep.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    if db_path.exists():
        # SQLite's backup API, not a file copy: recent changes may still be in the -wal file, which is removed below
        src = sqlite3.connect(str(db_path))
        try:
            dst = sqlite3.connect(str(keep / f"shs-before-restore-{stamp}.db"))
            with dst:
                src.backup(dst)
            dst.close()
        finally:
            src.close()
    for suffix in ("-wal", "-shm"):
        Path(str(db_path) + suffix).unlink(missing_ok=True)
    pending.replace(db_path)
    return f"database restored from backup (previous database kept as backups/shs-before-restore-{stamp}.db)"
