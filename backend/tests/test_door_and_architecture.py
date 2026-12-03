"""Door safety and static architecture rules (AccessEngine is the only unlock path)."""

from __future__ import annotations

import ast
from pathlib import Path

import pytest

from app.access.decision import Decision, Kind, Outcome
from app.access.door import DoorRefused, VirtualDoor
from app.access.engine import AccessEngine, Observation
from app.config import AccessPolicy
from app.db import Database

APP = Path(__file__).resolve().parent.parent / "app"
FRONTEND_SRC = Path(__file__).resolve().parents[2] / "frontend" / "src"


def forged(outcome=Outcome.ALLOW, id=1):
    return Decision(id, 0.0, outcome, Kind.AUTO, "forged", 1, "x", 0.9, "cam", 1, None, "attacker")


def test_door_refuses_forged_decision(clock):
    door = VirtualDoor(Database(":memory:"), 5.0, clock=clock)
    with pytest.raises(DoorRefused):
        door.unlock(forged())
    with pytest.raises(DoorRefused):
        door.unlock("ALLOW")  # type: ignore[arg-type]
    assert door.snapshot()["state"] == "LOCKED"


def test_door_auto_relocks(clock):
    db = Database(":memory:")
    door = VirtualDoor(db, 5.0, clock=clock)
    eng = AccessEngine(db, door, AccessPolicy(), clock=clock)
    m = db.create_member("A", "family", None)
    h = [Observation(clock() + i * 0.1, m["id"], 0.7, -1, True) for i in range(3)]
    clock.advance(0.2)
    eng.decide("cam", 1, h)
    assert door.snapshot()["state"] == "UNLOCKED"
    clock.advance(5.1)
    assert door.snapshot()["state"] == "LOCKED"


def test_no_unlock_if_decision_cannot_be_recorded(clock, monkeypatch):
    db = Database(":memory:")
    door = VirtualDoor(db, 5.0, clock=clock)
    eng = AccessEngine(db, door, AccessPolicy(), clock=clock)
    m = db.create_member("A", "family", None)
    h = [Observation(clock() + i * 0.1, m["id"], 0.7, -1, True) for i in range(3)]
    clock.advance(0.2)
    db.query("SELECT 1")
    with db.tx() as c:  # make the decision insert fail
        c.execute("CREATE TRIGGER fail_insert BEFORE INSERT ON access_decisions BEGIN SELECT RAISE(ABORT, 'disk full'); END")
    with pytest.raises(Exception):
        eng.decide("cam", 1, h)
    assert door.snapshot()["state"] == "LOCKED"


def _sources():
    return {p: p.read_text() for p in APP.rglob("*.py")}


def test_only_access_engine_unlocks_the_door():
    def calls_unlock(src: str) -> bool:
        return any(isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr == "unlock" for n in ast.walk(ast.parse(src)))

    callers = [p.relative_to(APP).as_posix() for p, s in _sources().items() if calls_unlock(s)]
    assert callers == ["access/engine.py"]


def test_only_access_engine_issues_decisions():
    users = sorted(p.relative_to(APP).as_posix() for p, s in _sources().items() if "_issue" in s or "_SEAL" in s)
    assert users == ["access/decision.py", "access/engine.py"]


def test_faces_are_enrolled_only_by_explicit_admin_upload_endpoints():
    """Faces are stored only from homeowner-uploaded photos, through admin-token routes. Camera frames never are."""
    callers = sorted(p.relative_to(APP).as_posix() for p, s in _sources().items() if "add_face(" in s and "def add_face" not in s)
    assert callers == ["main.py"]
    scan = sorted(p.relative_to(APP).as_posix() for p, s in _sources().items()
                  if "replace_scan_faces(" in s and "def replace_scan_faces" not in s)
    assert scan == ["main.py"]
    main = (APP / "main.py").read_text()
    tree = ast.parse(main)

    def calls(fn: ast.AST, names: set[str]) -> bool:
        for n in ast.walk(fn):
            if isinstance(n, ast.Call):
                f = n.func
                if (isinstance(f, ast.Attribute) and f.attr in names) or (isinstance(f, ast.Name) and f.id in names):
                    return True
        return False

    funcs = [n for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]
    # helpers that store faces, and everything that calls them
    storing = {"add_face", "replace_scan_faces"}
    changed = True
    while changed:
        changed = False
        for fn in funcs:
            if fn.name not in storing and calls(fn, storing):
                storing.add(fn.name)
                changed = True
    # start-up: photos the homeowner uploaded through those routes while recognition was down are enrolled once it
    # runs (enroll_pending <- load_vision <- lifespan). It reads only stored member photos, never camera frames.
    pending = next(fn for fn in funcs if fn.name == "enroll_pending")
    psrc = ast.get_source_segment(main, pending)
    assert "photos.resolve(settings.photos_dir, member_photo_file(" in psrc and "camera" not in psrc and "frame" not in psrc
    routes = [fn for fn in funcs if fn.name in storing and fn.decorator_list and fn.name != "lifespan"]
    assert {fn.name for fn in routes} == {"enroll_faces", "register_member", "set_member_photo", "retry_enrollment", "set_face_scan"}
    for fn in routes:
        src = ast.get_source_segment(main, fn.decorator_list[0])
        assert "require_admin" in src, fn.name
    assert "add_face" not in (APP / "camera.py").read_text() and "replace_scan_faces" not in (APP / "camera.py").read_text()


def test_frontend_contains_no_access_decision_logic():
    if not FRONTEND_SRC.is_dir():
        pytest.skip("frontend not present")
    code = "\n".join(p.read_text() for p in FRONTEND_SRC.rglob("*.ts*"))
    for needle in ("match_threshold", "uncertain_threshold", "/api/door/unlock", "unlock("):
        assert needle not in code
