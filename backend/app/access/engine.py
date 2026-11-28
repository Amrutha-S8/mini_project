"""AccessEngine: the single authority for ALLOW / DENY / HOLD.

Two layers:

* Pure, deterministic policy functions (`classify_frame`, `assess`, `evaluate`): the same inputs always
  give the same result. They hold no state and do no I/O.
* `AccessEngine`, which applies the policy to a tracked face, enforces cooldowns, writes every decision
  to the database *before* acting on it, and is the only caller of `VirtualDoor.unlock()`.

The camera pipeline, recognizer, notifier and frontend only *report* evidence or *display* results.
"""

from __future__ import annotations

import threading
import time
from dataclasses import dataclass, replace
from datetime import datetime
from enum import Enum
from typing import Callable, Iterable

from ..config import AccessPolicy
from ..db import Database
from .decision import Decision, Kind, Outcome, _issue
from .door import VirtualDoor
from .liveness import check_liveness, liveness_pending
from .settings import AccessSettings


class FaceStatus(str, Enum):
    ANALYZING = "analyzing"
    RECOGNIZED = "recognized"
    UNCERTAIN = "uncertain"
    UNKNOWN = "unknown"


class FrameLabel(str, Enum):
    MATCH = "match"
    UNCERTAIN = "uncertain"
    UNKNOWN = "unknown"
    POOR_QUALITY = "poor_quality"


@dataclass(frozen=True)
class Observation:
    """Recognizer output for one tracked face in one frame (real model values)."""

    ts: float
    member_id: int | None  # best-matching enrolled member, None when nobody is enrolled
    similarity: float  # cosine similarity to that member's closest embedding
    second_similarity: float  # best similarity among *other* members (-1 if none)
    quality_ok: bool
    quality_reason: str | None = None
    landmarks: tuple | None = None  # SCRFD 5 points for the liveness check (see liveness.py)


@dataclass(frozen=True)
class Assessment:
    status: FaceStatus
    member_id: int | None
    similarity: float | None
    reason: str
    frames: int


@dataclass(frozen=True)
class Proposal:
    outcome: Outcome
    reason: str
    member_id: int | None
    similarity: float | None


# ---------------------------------------------------------------- pure policy


def classify_frame(obs: Observation, policy: AccessPolicy) -> FrameLabel:
    if not obs.quality_ok:
        return FrameLabel.POOR_QUALITY
    if obs.member_id is not None and obs.similarity >= policy.match_threshold:
        if obs.similarity - obs.second_similarity >= policy.match_margin - 1e-9:  # tolerate float rounding
            return FrameLabel.MATCH
        return FrameLabel.UNCERTAIN  # close to two different members
    if obs.member_id is not None and obs.similarity >= policy.uncertain_threshold:
        return FrameLabel.UNCERTAIN
    return FrameLabel.UNKNOWN


def assess(history: Iterable[Observation], now: float, policy: AccessPolicy) -> Assessment:
    """Combine the recent frames of one tracked face into a recognition status."""
    recent = [o for o in history if now - o.ts <= policy.window_seconds][-policy.window_frames :]
    usable = [o for o in recent if o.quality_ok]
    if not usable:
        reason = recent[-1].quality_reason if recent else "no frames yet"
        return Assessment(FaceStatus.ANALYZING, None, None, f"waiting for a clear face ({reason})", 0)

    labels = [(o, classify_frame(o, policy)) for o in usable]
    matches: dict[int, list[Observation]] = {}
    for o, label in labels:
        if label is FrameLabel.MATCH:
            matches.setdefault(o.member_id, []).append(o)  # type: ignore[arg-type]
    unknown = [o for o, label in labels if label is FrameLabel.UNKNOWN]

    if matches:
        member_id, obs = max(matches.items(), key=lambda kv: (len(kv[1]), max(o.similarity for o in kv[1])))
        best = max(o.similarity for o in obs)
        if len(obs) >= policy.confirm_frames and len(matches) == 1:
            return Assessment(FaceStatus.RECOGNIZED, member_id, best, f"matched in {len(obs)} of {len(usable)} recent frames", len(usable))
        if len(matches) > 1 and len(usable) >= policy.confirm_frames:
            return Assessment(FaceStatus.UNCERTAIN, member_id, best, "recent frames matched different members", len(usable))
    if len(unknown) >= policy.unknown_frames and not matches:
        best_any = max(o.similarity for o in usable)
        return Assessment(FaceStatus.UNKNOWN, None, best_any, f"no enrolled member matched in {len(unknown)} frames", len(usable))
    if len(usable) >= policy.confirm_frames:
        top = max(usable, key=lambda o: o.similarity)
        return Assessment(
            FaceStatus.UNCERTAIN,
            top.member_id,
            top.similarity,
            "similarity or margin below the match threshold, or frames disagree",
            len(usable),
        )
    return Assessment(FaceStatus.ANALYZING, None, None, f"collecting frames ({len(usable)}/{policy.confirm_frames})", len(usable))


def within_schedule(schedule: dict | None, when: datetime) -> bool:
    """schedule: {"days": [0..6, Monday=0], "start": "HH:MM", "end": "HH:MM"}; None means always."""
    if not schedule:
        return True
    days = schedule.get("days")
    start, end = schedule.get("start"), schedule.get("end")
    if not start or not end:
        return days is None or when.weekday() in days
    minutes = when.hour * 60 + when.minute
    s = int(start[:2]) * 60 + int(start[3:5])
    e = int(end[:2]) * 60 + int(end[3:5])
    if s <= e:
        return s <= minutes < e and (days is None or when.weekday() in days)
    # overnight window (e.g. Friday 22:00-02:00): the early-morning part belongs to the day the window started
    if minutes >= s:
        return days is None or when.weekday() in days
    return minutes < e and (days is None or (when.weekday() - 1) % 7 in days)


def evaluate(assessment: Assessment, member: dict | None, when: datetime, face_access_enabled: bool = True,
             live: tuple[bool, str] | None = None) -> Proposal | None:
    """Map a recognition assessment to an access outcome. Returns None while still analyzing.

    With face_access_enabled=False a recognised, permitted member gets HOLD (homeowner decides) instead of ALLOW.
    With a liveness result (live=(passed, reason), only when liveness is enabled) a failed or unproven check turns
    ALLOW into HOLD. Liveness can never turn anything into ALLOW.
    """
    proposal = _evaluate(assessment, member, when)
    if proposal is not None and proposal.outcome is Outcome.ALLOW and live is not None and not live[0]:
        return Proposal(Outcome.HOLD, f"{member['name'] if member else 'member'} recognized, but liveness not confirmed ({live[1]}); "
                        "homeowner approval needed", proposal.member_id, proposal.similarity)
    if proposal is not None and proposal.outcome is Outcome.ALLOW and not face_access_enabled:
        return Proposal(
            Outcome.HOLD,
            f"{member['name'] if member else 'member'} recognized, but face recognition access is turned off; homeowner approval needed",
            proposal.member_id,
            proposal.similarity,
        )
    return proposal


def _evaluate(assessment: Assessment, member: dict | None, when: datetime) -> Proposal | None:
    st = assessment.status
    if st is FaceStatus.ANALYZING:
        return None
    if st is FaceStatus.UNKNOWN:
        return Proposal(Outcome.DENY, "unknown person: " + assessment.reason, None, assessment.similarity)
    if st is FaceStatus.UNCERTAIN:
        return Proposal(Outcome.HOLD, "recognition uncertain: " + assessment.reason, assessment.member_id, assessment.similarity)
    # RECOGNIZED
    if member is None:
        return Proposal(Outcome.DENY, "matched member record no longer exists", assessment.member_id, assessment.similarity)
    if not member.get("active"):
        return Proposal(Outcome.DENY, f"{member['name']} is deactivated", member["id"], assessment.similarity)
    if not within_schedule(member.get("schedule"), when):
        return Proposal(Outcome.DENY, f"{member['name']} is outside their allowed schedule", member["id"], assessment.similarity)
    return Proposal(Outcome.ALLOW, f"{member['name']} recognized: {assessment.reason}", member["id"], assessment.similarity)


# ---------------------------------------------------------------- stateful service


class HoldError(Exception):
    pass


class OverrideError(Exception):
    pass


class AccessEngine:
    def __init__(
        self,
        db: Database,
        door: VirtualDoor,
        policy: AccessPolicy,
        events=None,
        clock: Callable[[], float] = time.time,
        local_time: Callable[[float], datetime] = datetime.fromtimestamp,
        settings: Callable[[], AccessSettings] = AccessSettings,
    ):
        self.db = db
        self.door = door
        self.policy = policy
        self.events = events
        self.clock = clock
        self.local_time = local_time
        self.settings = settings  # current homeowner switches (AccessSettingsStore.get)
        self._lock = threading.RLock()
        self._last: dict[tuple[str, int], tuple[Outcome, float]] = {}

    # --- camera path
    def decide(self, camera_id: str, track_id: int, history: Iterable[Observation]) -> tuple[Assessment, Decision | None]:
        """Assess a tracked face and, when warranted, issue and record a decision."""
        now = self.clock()
        assessment = assess(history, now, self.policy)
        member = self.db.get_member(assessment.member_id) if assessment.member_id is not None else None
        history = list(history)
        when, face_on = self.local_time(now), self.settings().face_access_enabled
        live = check_liveness(history, now, self.policy) if self.policy.liveness == "hold" else None
        if live is not None and not live[0] and liveness_pending(history, now, self.policy):
            ungated = evaluate(assessment, member, when, face_on)
            if ungated is not None and ungated.outcome is Outcome.ALLOW:
                # would be ALLOW but liveness is not proven YET: keep collecting frames (HOLD once the window has passed)
                return replace(assessment, reason=f"{assessment.reason}; liveness check: turn your head slightly"), None
        proposal = evaluate(assessment, member, when, face_on, live)
        if proposal is None:
            return assessment, None
        key = (camera_id, track_id)
        with self._lock:
            last = self._last.get(key)
            if last is not None:
                last_outcome, last_ts = last
                same = last_outcome is proposal.outcome
                if same and now - last_ts < self.policy.decision_cooldown_s:
                    return assessment, None
                if not same and now - last_ts < self.policy.min_decision_gap_s:
                    return assessment, None
            decision = self._record(proposal, Kind.AUTO, camera_id, track_id, None, "access-engine", member)
            self._last[key] = (proposal.outcome, now)
        return assessment, decision

    def forget_track(self, camera_id: str, track_id: int) -> None:
        with self._lock:
            self._last.pop((camera_id, track_id), None)

    # --- HOLD handling
    def resolve_hold(self, hold_id: int, action: Outcome, actor: str, note: str | None = None) -> Decision:
        if action not in (Outcome.ALLOW, Outcome.DENY):
            raise HoldError("a HOLD can only be resolved to ALLOW or DENY")
        if action is Outcome.ALLOW and not self.settings().manual_override_enabled:
            raise HoldError("manual override is turned off in Access Control Settings; a HOLD can only be denied")
        with self._lock:
            hold = self.db.one("SELECT * FROM access_decisions WHERE id = ?", (hold_id,))
            if hold is None or hold["outcome"] != "HOLD":
                raise HoldError("decision is not a HOLD")
            if hold["hold_state"] != "pending":
                raise HoldError(f"HOLD already {hold['hold_state']}")
            if self.clock() - hold["created_at"] > self.policy.hold_timeout_s:
                self._expire(hold)
                raise HoldError("HOLD expired before it was resolved")
            member = self.db.get_member(hold["member_id"]) if hold["member_id"] else None
            if action is Outcome.ALLOW and hold["member_id"] is None and hold["member_name"]:
                # the member was deleted after the HOLD (the database cleared member_id but kept the name)
                raise HoldError(f"{hold['member_name']} was removed after this HOLD; it can only be denied")
            reason = f"homeowner resolved HOLD #{hold_id} as {action.value}" + (f": {note}" if note else "")
            proposal = Proposal(action, reason, hold["member_id"], hold["similarity"])
            return self._record(proposal, Kind.MANUAL, hold["camera_id"], hold["track_id"], hold_id, actor, member, close_hold="resolved",
                                recheck_member=hold["member_id"] if action is Outcome.ALLOW else None)

    # --- manual override (homeowner, admin token checked by the API layer)
    def manual_unlock(self, actor: str, note: str) -> Decision:
        """Record a MANUAL ALLOW for the homeowner and unlock through the normal path. Refused when the switch is off."""
        note = (note or "").strip()
        if not self.settings().manual_override_enabled:
            raise OverrideError("manual override is turned off in Access Control Settings")
        if len(note) < 3:
            raise OverrideError("a reason is required for a manual unlock")
        proposal = Proposal(Outcome.ALLOW, f"manual override by {actor}: {note}", None, None)
        with self._lock:
            return self._record(proposal, Kind.MANUAL, None, None, None, actor, None)

    def expire_holds(self) -> list[Decision]:
        cutoff = self.clock() - self.policy.hold_timeout_s
        out = []
        with self._lock:
            for hold in self.db.query("SELECT * FROM access_decisions WHERE hold_state = 'pending' AND created_at <= ?", (cutoff,)):
                out.append(self._expire(hold))
        return out

    def _expire(self, hold: dict) -> Decision:
        member = self.db.get_member(hold["member_id"]) if hold["member_id"] else None
        proposal = Proposal(Outcome.DENY, f"HOLD #{hold['id']} not resolved within {self.policy.hold_timeout_s:.0f} s", hold["member_id"], hold["similarity"])
        return self._record(proposal, Kind.TIMEOUT, hold["camera_id"], hold["track_id"], hold["id"], "access-engine", member, close_hold="expired")

    # --- persistence + door (the only unlock path)
    def _record(self, p: Proposal, kind: Kind, camera_id, track_id, parent_id, actor, member, close_hold: str | None = None,
                recheck_member: int | None = None) -> Decision:
        now = self.clock()
        name = member["name"] if member else None
        with self.db.tx() as c:
            if recheck_member is not None:
                # HOLD approval: read the member inside the same write transaction that records the ALLOW, so a
                # deactivation or deletion that lands after resolve_hold looked at the member still refuses it.
                # Raising here rolls the transaction back: no ALLOW row, the HOLD stays pending, the door stays locked.
                row = c.execute("SELECT name, active FROM members WHERE id = ?", (recheck_member,)).fetchone()
                if row is None:
                    raise HoldError(f"{name or 'the member'} was removed after this HOLD; it can only be denied")
                if not row["active"]:
                    raise HoldError(f"{row['name']} is deactivated; this HOLD can only be denied")
            if close_hold and parent_id:
                c.execute("UPDATE access_decisions SET hold_state = ? WHERE id = ? AND hold_state = 'pending'", (close_hold, parent_id))
            if kind is Kind.AUTO and p.outcome in (Outcome.ALLOW, Outcome.DENY) and track_id is not None:
                # newer camera evidence for the same face supersedes its pending HOLD
                c.execute(
                    "UPDATE access_decisions SET hold_state = 'resolved' WHERE hold_state = 'pending' AND camera_id = ? AND track_id = ?",
                    (camera_id, track_id),
                )
            cur = c.execute(
                """INSERT INTO access_decisions
                   (created_at, outcome, kind, reason, member_id, member_name, similarity, camera_id, track_id, parent_id, hold_state, actor)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?)""",
                (now, p.outcome.value, kind.value, p.reason, p.member_id, name, p.similarity, camera_id, track_id, parent_id,
                 "pending" if p.outcome is Outcome.HOLD else None, actor),
            )
            decision_id = int(cur.lastrowid)
        decision = _issue(
            id=decision_id, created_at=now, outcome=p.outcome, kind=kind, reason=p.reason, member_id=p.member_id,
            member_name=name, similarity=p.similarity, camera_id=camera_id, track_id=track_id, parent_id=parent_id, actor=actor,
        )
        if self.events is not None:
            sev = {"ALLOW": "info", "HOLD": "warning", "DENY": "critical" if p.member_id is None else "warning"}[p.outcome.value]
            self.events.emit(
                "access_decision", sev, f"{p.outcome.value}: {p.reason}",
                camera_id=camera_id, member_id=p.member_id, decision_id=decision_id, data=decision.to_dict(),
            )
        if decision.outcome is Outcome.ALLOW:
            self.door.unlock(decision)
        return decision
