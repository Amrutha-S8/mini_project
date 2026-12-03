"""Stage 10 final audit: migration with data, and the AccessEngine boundary across the whole backend."""

from __future__ import annotations

import ast
import re
import sqlite3
from pathlib import Path

from app.db import SCHEMA_VERSION
from app.db import Database

APP = Path(__file__).resolve().parent.parent / "app"
ADVISORY = [*(APP / "intel").glob("*.py"), *(APP / "security").glob("*.py"), APP / "notify.py", APP / "streaming.py", APP / "providers.py",
            APP / "events.py", APP / "prefs.py"]


def test_v2_database_with_data_upgrades_to_v3(tmp_path):
    path = tmp_path / "old.db"
    db = Database(path)
    m = db.create_member("Asha", "family", None)
    with db.tx() as c:
        c.execute("INSERT INTO access_decisions (created_at, outcome, kind, reason, member_id, member_name, actor) VALUES (1, 'ALLOW', 'AUTO', 'r', ?, 'Asha', 'access-engine')", (m["id"],))
        c.execute("INSERT INTO events (created_at, type, severity, message) VALUES (1, 'system', 'info', 'kept')")
    db.close()
    con = sqlite3.connect(path)  # make it look like the v2 release: no v3 tables
    for t in ("audit_log", "kb_chunks", "kb_documents", "kb_meta", "ai_investigations", "ai_reports"):
        con.execute(f"DROP TABLE {t}")
    con.execute("PRAGMA user_version = 2")
    con.commit()
    con.close()
    db = Database(path)
    assert db.one("PRAGMA user_version")["user_version"] == SCHEMA_VERSION
    assert db.list_members()[0]["name"] == "Asha"
    assert db.one("SELECT COUNT(*) AS n FROM access_decisions")["n"] == 1 and db.one("SELECT message FROM events")["message"] == "kept"
    assert db.one("SELECT COUNT(*) AS n FROM ai_investigations")["n"] == 0
    Database(path)  # opening again is a no-op


def test_only_access_engine_unlocks_the_door():
    callers = []
    for p in APP.rglob("*.py"):
        if "__pycache__" in p.parts:
            continue
        for node in ast.walk(ast.parse(p.read_text())):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr == "unlock":
                callers.append(p.relative_to(APP).as_posix())
    assert callers and set(callers) == {"access/engine.py"}, callers


def test_only_access_engine_writes_decisions():
    writers = set()
    for p in APP.rglob("*.py"):
        if "__pycache__" not in p.parts and re.search(r"INSERT\s+INTO\s+access_decisions|UPDATE\s+access_decisions", p.read_text(), re.I):
            writers.add(p.relative_to(APP).as_posix())
    assert writers == {"access/engine.py"}, writers


def test_advisory_modules_cannot_reach_engine_or_door():
    for p in ADVISORY:
        for node in ast.walk(ast.parse(p.read_text())):
            if isinstance(node, ast.ImportFrom):
                mod = node.module or ""
                assert not mod.endswith(("access.engine", "access.door", "engine", "door")), f"{p.name} imports {mod}"
                assert not {a.name for a in node.names} & {"AccessEngine", "VirtualDoor"}, p.name
