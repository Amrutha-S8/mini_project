"""AccessEngine: deterministic policy, recording, cooldowns, HOLD lifecycle."""

from __future__ import annotations

from datetime import datetime

import pytest

from app.access.decision import Outcome
from app.access.door import VirtualDoor
from app.access.engine import (
    AccessEngine, Assessment, FaceStatus, FrameLabel, HoldError, Observation, assess, classify_frame, evaluate, within_schedule,
)
from app.config import AccessPolicy
from app.db import Database

P = AccessPolicy()
T = 1000.0


def obs(member, sim, second=-1.0, ok=True, ts=T):
    return Observation(ts, member, sim, second, ok, None if ok else "blurry")


# ------------------------------------------------------------ classify_frame
@pytest.mark.parametrize("o,label", [
    (obs(1, 0.62), FrameLabel.MATCH),
    (obs(1, 0.50), FrameLabel.MATCH),                 # threshold is inclusive
    (obs(1, 0.4999), FrameLabel.UNCERTAIN),
    (obs(1, 0.35), FrameLabel.UNCERTAIN),
    (obs(1, 0.3499), FrameLabel.UNKNOWN),
    (obs(None, -1.0), FrameLabel.UNKNOWN),            # nobody enrolled
    (obs(1, 0.70, second=0.65), FrameLabel.UNCERTAIN),  # too close to another member
    (obs(1, 0.70, second=0.62), FrameLabel.MATCH),    # margin exactly 0.08
    (obs(1, 0.90, ok=False), FrameLabel.POOR_QUALITY),
])
def test_classify_frame(o, label):
    assert classify_frame(o, P) is label


# ------------------------------------------------------------ assess
def test_recognized_needs_three_matching_frames():
    h = [obs(1, 0.6, ts=T), obs(1, 0.6, ts=T + 0.2)]
    assert assess(h, T + 0.2, P).status is FaceStatus.ANALYZING
    h.append(obs(1, 0.61, ts=T + 0.4))
    a = assess(h, T + 0.4, P)
    assert (a.status, a.member_id, a.similarity) == (FaceStatus.RECOGNIZED, 1, 0.61)


def test_old_frames_fall_out_of_window():
    h = [obs(1, 0.6, ts=T), obs(1, 0.6, ts=T + 0.1), obs(1, 0.6, ts=T + 3.0)]
    assert assess(h, T + 3.0, P).status is FaceStatus.ANALYZING


def test_unknown_after_three_non_matching_frames():
    h = [obs(1, 0.1, ts=T + i * 0.2) for i in range(3)]
    a = assess(h, T + 0.4, P)
    assert a.status is FaceStatus.UNKNOWN and a.member_id is None


def test_uncertain_when_similarity_in_between():
    h = [obs(1, 0.42, ts=T + i * 0.2) for i in range(3)]
    assert assess(h, T + 0.4, P).status is FaceStatus.UNCERTAIN


def test_uncertain_when_frames_match_different_members():
    h = [obs(1, 0.6, ts=T), obs(2, 0.6, ts=T + 0.1), obs(1, 0.6, ts=T + 0.2), obs(2, 0.6, ts=T + 0.3)]
    assert assess(h, T + 0.3, P).status is FaceStatus.UNCERTAIN


def test_poor_quality_frames_are_ignored():
    h = [obs(1, 0.9, ok=False, ts=T + i * 0.1) for i in range(5)]
    assert assess(h, T + 0.4, P).status is FaceStatus.ANALYZING


def test_assess_is_deterministic():
    h = [obs(1, 0.6, ts=T), obs(None, 0.1, ts=T + 0.1), obs(1, 0.58, ts=T + 0.2), obs(1, 0.7, ts=T + 0.3)]
    assert len({assess(h, T + 0.3, P) for _ in range(20)}) == 1


# ------------------------------------------------------------ evaluate / schedule
MEMBER = {"id": 1, "name": "Amrutha S", "active": True, "schedule": None}
REC = Assessment(FaceStatus.RECOGNIZED, 1, 0.6, "ok", 3)
WHEN = datetime(2026, 11, 26, 10, 30)  # Thursday


def test_evaluate_outcomes():
    assert evaluate(REC, MEMBER, WHEN).outcome is Outcome.ALLOW
    assert evaluate(REC, {**MEMBER, "active": False}, WHEN).outcome is Outcome.DENY
    assert evaluate(REC, None, WHEN).outcome is Outcome.DENY
    unknown = evaluate(Assessment(FaceStatus.UNKNOWN, None, 0.1, "x", 3), None, WHEN)
    assert unknown.outcome is Outcome.HOLD and "waiting for administrator approval" in unknown.reason  # never ALLOW by itself
    assert evaluate(Assessment(FaceStatus.UNCERTAIN, 1, 0.4, "x", 3), MEMBER, WHEN).outcome is Outcome.HOLD
    assert evaluate(Assessment(FaceStatus.ANALYZING, None, None, "x", 1), None, WHEN) is None


def test_schedule():
    assert within_schedule({"days": [3], "start": "09:00", "end": "17:00"}, WHEN)
    assert not within_schedule({"days": [0, 1], "start": "09:00", "end": "17:00"}, WHEN)
    assert not within_schedule({"start": "11:00", "end": "17:00"}, WHEN)
    assert within_schedule({"start": "22:00", "end": "11:00"}, WHEN)  # overnight window
    assert evaluate(REC, {**MEMBER, "schedule": {"start": "18:00", "end": "20:00"}}, WHEN).outcome is Outcome.DENY


# ------------------------------------------------------------ AccessEngine service
@pytest.fixture
def env(clock):
    db = Database(":memory:")
    door = VirtualDoor(db, 5.0, clock=clock)
    eng = AccessEngine(db, door, P, clock=clock, local_time=lambda ts: WHEN)
    m = db.create_member("Amrutha S", "family", None)
    return db, door, eng, m, clock


def frames(clock, member, sim, n=3):
    h = []
    for _ in range(n):
        h.append(obs(member, sim, ts=clock()))
        clock.advance(0.2)
    clock.advance(-0.2)
    return h


def test_allow_is_recorded_then_unlocks(env):
    db, door, eng, m, clock = env
    a, d = eng.decide("cam", 1, frames(clock, m["id"], 0.6))
    assert d is not None and d.outcome is Outcome.ALLOW
    row = db.one("SELECT * FROM access_decisions WHERE id = ?", (d.id,))
    assert row["outcome"] == "ALLOW" and row["member_name"] == "Amrutha S" and row["kind"] == "AUTO"
    assert door.snapshot()["state"] == "UNLOCKED" and door.snapshot()["last_decision_id"] == d.id
    log = db.query("SELECT state, decision_id FROM door_state_log ORDER BY id")
    assert log[-1] == {"state": "UNLOCKED", "decision_id": d.id}


def test_cooldown_prevents_duplicate_decisions(env):
    db, door, eng, m, clock = env
    h = frames(clock, m["id"], 0.6)
    assert eng.decide("cam", 1, h)[1] is not None
    clock.advance(0.2)
    h.append(obs(m["id"], 0.6, ts=clock()))
    assert eng.decide("cam", 1, h)[1] is None
    assert db.one("SELECT COUNT(*) n FROM access_decisions")["n"] == 1


def test_unknown_waits_for_approval_and_door_stays_locked(env):
    db, door, eng, m, clock = env
    _, d = eng.decide("cam", 7, frames(clock, None, -1.0))
    assert d.outcome is Outcome.HOLD and d.member_id is None and d.kind.value == "AUTO"
    assert door.snapshot()["state"] == "LOCKED"
    assert db.one("SELECT hold_state FROM access_decisions WHERE id = ?", (d.id,))["hold_state"] == "pending"


def test_one_approval_request_per_unknown_visitor(env):
    """Repeated frames, a new track id (looked away and back) and the cooldown never create a second request."""
    db, door, eng, m, clock = env
    _, first = eng.decide("cam", 7, frames(clock, None, -1.0))
    clock.advance(11)  # past the decision cooldown: same face, still waiting
    assert eng.decide("cam", 7, frames(clock, None, -1.0))[1] is None
    clock.advance(5)
    assert eng.decide("cam", 8, frames(clock, None, -1.0))[1] is None  # new track id, same visitor
    assert db.one("SELECT COUNT(*) n FROM access_decisions WHERE outcome = 'HOLD'")["n"] == 1
    eng.resolve_hold(first.id, Outcome.DENY, "homeowner")
    clock.advance(11)
    assert eng.decide("cam", 7, frames(clock, None, -1.0))[1] is None  # answered: no new request for the same face
    clock.advance(40)
    _, later = eng.decide("cam", 9, frames(clock, None, -1.0))  # a new visit later is a new request
    assert later is not None and later.outcome is Outcome.HOLD and door.snapshot()["state"] == "LOCKED"


def test_no_second_request_in_the_moment_before_the_expiry_is_recorded(env):
    """Found by the browser test: at exactly the timeout a new HOLD was opened for the same face before the old one expired."""
    db, door, eng, m, clock = env
    _, h = eng.decide("cam", 5, frames(clock, None, -1.0))
    clock.advance(eng.policy.hold_timeout_s + 0.5)  # past the timeout, housekeeping has not run yet
    assert eng.decide("cam", 5, frames(clock, None, -1.0))[1] is None
    assert [x.kind.value for x in eng.expire_holds()] == ["TIMEOUT"]
    clock.advance(11)
    assert eng.decide("cam", 5, frames(clock, None, -1.0))[1] is None  # expired: no new request for the same face
    assert db.one("SELECT COUNT(*) n FROM access_decisions WHERE outcome = 'HOLD'")["n"] == 1


def test_unknown_visitor_approved_rejected_or_expired(env):
    db, door, eng, m, clock = env
    _, h = eng.decide("cam", 1, frames(clock, None, -1.0))
    d = eng.resolve_hold(h.id, Outcome.ALLOW, "homeowner")  # approved: AccessEngine records the MANUAL ALLOW and opens
    assert d.outcome is Outcome.ALLOW and d.kind.value == "MANUAL" and d.parent_id == h.id and door.snapshot()["state"] == "UNLOCKED"
    with pytest.raises(HoldError):
        eng.resolve_hold(h.id, Outcome.ALLOW, "homeowner")  # no second approval
    clock.advance(100)
    _, h2 = eng.decide("cam", 2, frames(clock, None, -1.0))
    d2 = eng.resolve_hold(h2.id, Outcome.DENY, "homeowner")
    assert d2.outcome is Outcome.DENY and d2.parent_id == h2.id
    clock.advance(40)
    _, h3 = eng.decide("cam", 3, frames(clock, None, -1.0))
    clock.advance(eng.policy.hold_timeout_s + 1)
    expired = eng.expire_holds()
    assert [x.kind.value for x in expired] == ["TIMEOUT"] and expired[0].outcome is Outcome.DENY
    with pytest.raises(HoldError):
        eng.resolve_hold(h3.id, Outcome.ALLOW, "homeowner")  # an expired request cannot be approved


def test_inactive_member_denied(env):
    db, door, eng, m, clock = env
    db.update_member(m["id"], active=False)
    _, d = eng.decide("cam", 1, frames(clock, m["id"], 0.7))
    assert d.outcome is Outcome.DENY and "deactivated" in d.reason
    assert door.snapshot()["state"] == "LOCKED"


def test_hold_then_homeowner_allows(env):
    db, door, eng, m, clock = env
    _, hold = eng.decide("cam", 2, frames(clock, m["id"], 0.42))
    assert hold.outcome is Outcome.HOLD and door.snapshot()["state"] == "LOCKED"
    assert db.one("SELECT hold_state FROM access_decisions WHERE id=?", (hold.id,))["hold_state"] == "pending"
    d = eng.resolve_hold(hold.id, Outcome.ALLOW, actor="homeowner")
    assert (d.kind.value, d.parent_id, d.outcome) == ("MANUAL", hold.id, Outcome.ALLOW)
    assert door.snapshot()["state"] == "UNLOCKED"
    with pytest.raises(HoldError):
        eng.resolve_hold(hold.id, Outcome.ALLOW, actor="homeowner")


def test_hold_cannot_be_resolved_to_hold(env):
    db, door, eng, m, clock = env
    _, hold = eng.decide("cam", 2, frames(clock, m["id"], 0.42))
    with pytest.raises(HoldError):
        eng.resolve_hold(hold.id, Outcome.HOLD, actor="homeowner")


def test_hold_expires_to_deny(env):
    db, door, eng, m, clock = env
    _, hold = eng.decide("cam", 2, frames(clock, m["id"], 0.42))
    clock.advance(P.hold_timeout_s + 1)
    expired = eng.expire_holds()
    assert len(expired) == 1 and expired[0].outcome is Outcome.DENY and expired[0].kind.value == "TIMEOUT"
    assert db.one("SELECT hold_state FROM access_decisions WHERE id=?", (hold.id,))["hold_state"] == "expired"
    with pytest.raises(HoldError):
        eng.resolve_hold(hold.id, Outcome.ALLOW, actor="homeowner")
    assert door.snapshot()["state"] == "LOCKED"


def test_every_decision_is_recorded(env):
    db, door, eng, m, clock = env
    issued = []
    for track, (mid, sim) in enumerate([(m["id"], 0.6), (None, -1.0), (m["id"], 0.42)]):
        issued.append(eng.decide("cam", track, frames(clock, mid, sim))[1])
        clock.advance(1)
    issued.append(eng.resolve_hold(issued[2].id, Outcome.DENY, actor="homeowner"))
    rows = db.query("SELECT id, outcome FROM access_decisions ORDER BY id")
    assert [(r["id"], r["outcome"]) for r in rows] == [(d.id, d.outcome.value) for d in issued]


# ------------------------------------------------------------ 10-second auto relock (regression)
@pytest.fixture
def env10(clock):
    db = Database(":memory:")
    door = VirtualDoor(db, 10.0, clock=clock)
    eng = AccessEngine(db, door, P, clock=clock, local_time=lambda ts: WHEN)
    m = db.create_member("Amrutha S", "family", None)
    return db, door, eng, m, clock


def test_default_open_time_is_ten_seconds():
    from app.access.settings import AccessSettings
    from app.config import Settings
    assert Settings().unlock_seconds == 10.0 and AccessSettings().relock_seconds == 10.0


def test_door_relocks_at_the_ten_second_deadline(env10):
    db, door, eng, m, clock = env10
    d = eng.decide("cam", 1, frames(clock, m["id"], 0.6))[1]
    opened = clock()
    snap = door.snapshot()
    assert d.outcome is Outcome.ALLOW and snap["state"] == "UNLOCKED" and snap["unlocked_until"] == pytest.approx(opened + 10.0)
    clock.advance(9.95)
    assert door.snapshot()["state"] == "UNLOCKED" and door.seconds_to_relock() == pytest.approx(0.05)
    clock.advance(0.05)
    door.tick()
    assert door.snapshot()["state"] == "LOCKED"
    lock_row = db.one("SELECT created_at, reason FROM door_state_log ORDER BY id DESC LIMIT 1")
    assert lock_row["created_at"] - opened == pytest.approx(10.0) and "auto-relock" in lock_row["reason"]


def test_repeated_allow_does_not_extend_the_open_time(env10):
    db, door, eng, m, clock = env10
    eng.decide("cam", 1, frames(clock, m["id"], 0.6))
    deadline = door.snapshot()["unlocked_until"]
    clock.advance(4.0)
    again = eng.decide("cam", 2, frames(clock, m["id"], 0.6))[1]  # a new track of the same person, still in view
    if again is not None and again.outcome is Outcome.ALLOW:
        assert door.snapshot()["state"] == "UNLOCKED"
    assert door.snapshot()["unlocked_until"] == deadline  # not reset
    clock.advance(deadline - clock())
    door.tick()
    assert door.snapshot()["state"] == "LOCKED"


def test_snapshot_carries_server_time_and_a_fresh_door_starts_locked(clock):
    db = Database(":memory:")
    door = VirtualDoor(db, 10.0, clock=clock)  # what a backend restart does: the door is created locked
    s = door.snapshot()
    assert s["state"] == "LOCKED" and s["unlocked_until"] is None and s["server_time"] == clock()
    assert door.seconds_to_relock() is None


def test_hold_and_deny_never_open_the_door(env10):
    db, door, eng, m, clock = env10
    eng.decide("cam", 1, frames(clock, None, 0.1))  # unknown face: HOLD for approval
    assert door.snapshot()["state"] == "LOCKED"


def test_person_staying_in_view_does_not_reopen_the_door_after_it_relocks(env10):
    """Regression: the cooldown (10 s) ended as the door relocked (10 s), so the same face reopened it at once."""
    db, door, eng, m, clock = env10
    h = frames(clock, m["id"], 0.6)
    assert eng.decide("cam", 1, h)[1].outcome is Outcome.ALLOW
    for _ in range(150):  # 30 s more of the same face, same track, 5 frames per second
        clock.advance(0.2)
        h.append(obs(m["id"], 0.6, ts=clock()))
        assert eng.decide("cam", 1, h)[1] is None
        door.tick()
    assert door.snapshot()["state"] == "LOCKED"
    assert db.one("SELECT COUNT(*) n FROM access_decisions WHERE outcome = 'ALLOW'")["n"] == 1
    # leaving and coming back (a new track) is a new entry, decided by AccessEngine as usual
    assert eng.decide("cam", 2, frames(clock, m["id"], 0.6))[1].outcome is Outcome.ALLOW
    assert door.snapshot()["state"] == "UNLOCKED"


def test_a_repeated_track_id_later_is_a_new_entry(env10):
    """Track ids can start again at 1 (camera reconnect): a face seen again after a gap is decided as a new entry."""
    db, door, eng, m, clock = env10
    assert eng.decide("cam", 1, frames(clock, m["id"], 0.6))[1].outcome is Outcome.ALLOW
    clock.advance(60.0)
    door.tick()
    assert door.snapshot()["state"] == "LOCKED"
    assert eng.decide("cam", 1, frames(clock, m["id"], 0.6))[1].outcome is Outcome.ALLOW
