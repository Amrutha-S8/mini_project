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
from .schedule import within_schedule  # noqa: F401  (re-exported: tests and callers import it from here)
from ..guests.permission import refusal as guest_refusal
from ..guests.store import get_guest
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
    guest_id: int | None = None  # set instead of member_id when the closest identity is a registered guest


def subject(o: Observation) -> tuple[str, int] | None:
    """The identity a frame points at: ("m", member id), ("g", guest id), or None."""
    if o.guest_id is not None:
        return ("g", o.guest_id)
    return ("m", o.member_id) if o.member_id is not None else None


@dataclass(frozen=True)
class Assessment:
    status: FaceStatus
    member_id: int | None
    similarity: float | None
    reason: str
    frames: int
    guest_id: int | None = None


@dataclass(frozen=True)
class Proposal:
    outcome: Outcome
    reason: str
    member_id: int | None
    similarity: float | None
    guest_id: int | None = None


class GuestAccessError(Exception):
    """A guest entry (homeowner approval) that AccessEngine refuses to record."""


# ---------------------------------------------------------------- pure policy


def classify_frame(obs: Observation, policy: AccessPolicy) -> FrameLabel:
    if not obs.quality_ok:
        return FrameLabel.POOR_QUALITY
    if subject(obs) is not None and obs.similarity >= policy.match_threshold:
        if obs.similarity - obs.second_similarity >= policy.match_margin - 1e-9:  # tolerate float rounding
            return FrameLabel.MATCH
        return FrameLabel.UNCERTAIN  # close to two different identities (members or guests)
    if subject(obs) is not None and obs.similarity >= policy.uncertain_threshold:
        return FrameLabel.UNCERTAIN
    return FrameLabel.UNKNOWN


WINDOW_CAP_S = 8.0


def _window(history, policy: AccessPolicy) -> float:
    """Time window for the evidence of one tracked face. On a slow computer (or with several faces in view) frames
    arrive ~1 s apart, and a fixed 2 s window could never hold the 3 frames needed, so nobody was ever confirmed.
    The window therefore stretches to fit confirm_frames at the FASTEST frame interval seen on this track, never
    beyond WINDOW_CAP_S. The frame count rule (3 matching of the last 5) is unchanged."""
    ts = [o.ts for o in history][-policy.window_frames:]
    gaps = [b - a for a, b in zip(ts, ts[1:]) if b > a]
    if not gaps:
        return policy.window_seconds
    return min(WINDOW_CAP_S, max(policy.window_seconds, policy.confirm_frames * min(gaps) * 1.25))


def assess(history: Iterable[Observation], now: float, policy: AccessPolicy) -> Assessment:
    """Combine the recent frames of one tracked face into a recognition status."""
    recent = [o for o in history if now - o.ts <= _window(history, policy)][-policy.window_frames :]
    usable = [o for o in recent if o.quality_ok]
    if not usable:
        reason = recent[-1].quality_reason if recent else "no frames yet"
        return Assessment(FaceStatus.ANALYZING, None, None, f"waiting for a clear face ({reason})", 0)

    labels = [(o, classify_frame(o, policy)) for o in usable]
    matches: dict[tuple[str, int], list[Observation]] = {}
    for o, label in labels:
        if label is FrameLabel.MATCH:
            matches.setdefault(subject(o), []).append(o)  # type: ignore[arg-type]
    unknown = [o for o, label in labels if label is FrameLabel.UNKNOWN]

    def ids(key: tuple[str, int] | None) -> dict:
        return {"member_id": key[1] if key and key[0] == "m" else None, "guest_id": key[1] if key and key[0] == "g" else None}

    if matches:
        key, obs = max(matches.items(), key=lambda kv: (len(kv[1]), max(o.similarity for o in kv[1])))
        best = max(o.similarity for o in obs)
        if len(obs) >= policy.confirm_frames and len(matches) == 1:
            return Assessment(FaceStatus.RECOGNIZED, similarity=best, reason=f"matched in {len(obs)} of {len(usable)} recent frames",
                              frames=len(usable), **ids(key))
        if len(matches) > 1 and len(usable) >= policy.confirm_frames:
            return Assessment(FaceStatus.UNCERTAIN, similarity=best, reason="recent frames matched different members", frames=len(usable), **ids(key))
    if len(unknown) >= policy.unknown_frames and not matches:
        best_any = max(o.similarity for o in usable)
        return Assessment(FaceStatus.UNKNOWN, None, best_any, f"no enrolled member matched in {len(unknown)} frames", len(usable))
    # UNCERTAIN (-> HOLD) after confirm_frames clear frames. But when some of them already MATCH one identity, wait for
    # the full window: deciding early turned one in-between frame of a registered member (head still turning) into a
    # HOLD and a "recognition uncertain" alert, although the next frames would have confirmed them.
    if len(usable) >= (max(policy.confirm_frames, policy.window_frames) if matches else policy.confirm_frames):
        top = max(usable, key=lambda o: o.similarity)
        return Assessment(FaceStatus.UNCERTAIN, similarity=top.similarity, frames=len(usable),
                          reason="similarity or margin below the match threshold, or frames disagree", **ids(subject(top)))
    return Assessment(FaceStatus.ANALYZING, None, None, f"collecting frames ({len(usable)}/{policy.confirm_frames})", len(usable))


def evaluate(assessment: Assessment, member: dict | None, when: datetime, face_access_enabled: bool = True,
             live: tuple[bool, str] | None = None, guest: dict | None = None, now: float | None = None) -> Proposal | None:
    """Map a recognition assessment to an access outcome. Returns None while still analyzing.

    With face_access_enabled=False a recognised, permitted member gets HOLD (homeowner decides) instead of ALLOW.
    With a liveness result (live=(passed, reason), only when liveness is enabled) a failed or unproven check turns
    ALLOW into HOLD. Liveness can never turn anything into ALLOW.
    A recognised guest is allowed only while their approved permission is valid (guests/permission.py): active, not
    revoked, started, not expired, one-time access not used yet, inside the allowed days and hours.
    """
    proposal = _evaluate(assessment, member, when, guest, when.timestamp() if now is None else now)
    who = (f"{guest['name']} (guest)" if guest else "guest") if assessment.guest_id is not None else (member["name"] if member else "member")
    if proposal is not None and proposal.outcome is Outcome.ALLOW and live is not None and not live[0]:
        return Proposal(Outcome.HOLD, f"{who} recognized, but liveness not confirmed ({live[1]}); homeowner approval needed",
                        proposal.member_id, proposal.similarity, proposal.guest_id)
    if proposal is not None and proposal.outcome is Outcome.ALLOW and not face_access_enabled:
        return Proposal(Outcome.HOLD, f"{who} recognized, but face recognition access is turned off; homeowner approval needed",
                        proposal.member_id, proposal.similarity, proposal.guest_id)
    return proposal


def _evaluate(assessment: Assessment, member: dict | None, when: datetime, guest: dict | None, now: float) -> Proposal | None:
    st = assessment.status
    if st is FaceStatus.ANALYZING:
        return None
    if st is FaceStatus.UNKNOWN:
        # never opens by itself: the door stays locked and the homeowner approves or rejects (HOLD; expires after the
        # HOLD timeout as a TIMEOUT DENY). Face recognition alone never lets an unknown visitor in.
        return Proposal(Outcome.HOLD, "unknown person, waiting for administrator approval: " + assessment.reason, None, assessment.similarity)
    if st is FaceStatus.UNCERTAIN:
        # never an automatic ALLOW: the homeowner decides
        return Proposal(Outcome.HOLD, "recognition uncertain: " + assessment.reason, assessment.member_id, assessment.similarity,
                        assessment.guest_id)
    # RECOGNIZED
    if assessment.guest_id is not None:
        refused = guest_refusal(guest, now, when)
        if refused:
            return Proposal(Outcome.DENY, refused, None, assessment.similarity, assessment.guest_id)
        return Proposal(Outcome.ALLOW, f"{guest['name']} (guest) recognized: {assessment.reason}", None, assessment.similarity,  # type: ignore[index]
                        assessment.guest_id)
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
        self._seen: dict[tuple[str, int], float] = {}  # last time decide() saw each tracked face

    # --- camera path
    def decide(self, camera_id: str, track_id: int, history: Iterable[Observation]) -> tuple[Assessment, Decision | None]:
        """Assess a tracked face and, when warranted, issue and record a decision."""
        now = self.clock()
        assessment = assess(history, now, self.policy)
        member = self.db.get_member(assessment.member_id) if assessment.member_id is not None else None
        guest = get_guest(self.db, assessment.guest_id) if assessment.guest_id is not None else None
        history = list(history)
        when, face_on = self.local_time(now), self.settings().face_access_enabled
        live = check_liveness(history, now, self.policy) if self.policy.liveness == "hold" else None
        if live is not None and not live[0] and liveness_pending(history, now, self.policy):
            ungated = evaluate(assessment, member, when, face_on, guest=guest, now=now)
            if ungated is not None and ungated.outcome is Outcome.ALLOW:
                # would be ALLOW but liveness is not proven YET: keep collecting frames (HOLD once the window has passed)
                return replace(assessment, reason=f"{assessment.reason}; liveness check: turn your head slightly"), None
        proposal = evaluate(assessment, member, when, face_on, live, guest=guest, now=now)
        if proposal is None:
            return assessment, None
        key = (camera_id, track_id)
        with self._lock:
            prev_seen, self._seen[key] = self._seen.get(key), now
            if len(self._seen) > 500:  # forget faces not seen for a minute
                self._seen = {k: t for k, t in self._seen.items() if now - t < 60.0}
            if proposal.outcome is Outcome.HOLD and self._hold_not_needed(camera_id, track_id, proposal, now):
                return assessment, None
            last = self._last.get(key)
            if last is not None:
                last_outcome, last_ts = last
                same = last_outcome is proposal.outcome
                if same and now - last_ts < self.policy.decision_cooldown_s:
                    return assessment, None
                # one ALLOW per tracked face: a person who stays in view after entering does not reopen the door when it
                # relocks (the cooldown ends just as the door closes). Leaving the camera and coming back is a new track.
                if same and proposal.outcome is Outcome.ALLOW and prev_seen is not None and now - prev_seen <= self.CONTINUOUS_GAP_S:
                    return assessment, None
                if not same and now - last_ts < self.policy.min_decision_gap_s:
                    return assessment, None
            decision = self._record(proposal, Kind.AUTO, camera_id, track_id, None, "access-engine", member, guest=guest,
                                    evidence="face" if proposal.guest_id is not None else None)
            self._last[key] = (decision.outcome, now)
        return assessment, decision

    # an unknown face at the same camera this soon after another one is taken as the same visitor (looked away and back,
    # which gives the face a new track id); later it is a new visit with its own request
    UNKNOWN_MERGE_S = 30.0
    # frames of one tracked face further apart than this are a new presence (track ids can repeat after a reconnect)
    CONTINUOUS_GAP_S = 3.0

    def _hold_not_needed(self, camera_id: str, track_id: int, p: Proposal, now: float) -> bool:
        """One approval request at a time: no second HOLD while this face (or, for an unknown visitor, any unknown face at
        this camera) already waits, and none for a face whose request the homeowner just answered or that expired."""
        cutoff = now - self.policy.hold_timeout_s
        # still pending, even just past the timeout (housekeeping records the expiry within a second): no second request
        if self.db.one("SELECT 1 FROM access_decisions WHERE hold_state = 'pending' AND camera_id = ? AND track_id = ?", (camera_id, track_id)):
            return True
        if p.member_id is None and p.guest_id is None and self.db.one(
                "SELECT 1 FROM access_decisions WHERE hold_state = 'pending' AND camera_id = ? AND member_id IS NULL AND member_name IS NULL "
                "AND guest_id IS NULL AND guest_name IS NULL AND created_at > ?", (camera_id, max(cutoff, now - self.UNKNOWN_MERGE_S))):
            return True
        last = self.db.one("SELECT kind, parent_id FROM access_decisions WHERE camera_id = ? AND track_id = ? ORDER BY id DESC LIMIT 1",
                           (camera_id, track_id))
        return bool(last and last["parent_id"] is not None and last["kind"] in ("MANUAL", "TIMEOUT"))

    def forget_track(self, camera_id: str, track_id: int) -> None:
        with self._lock:
            self._last.pop((camera_id, track_id), None)

    # --- guest entry after the homeowner approved a visitor request
    APPROVAL_ENTRY_MAX_AGE_S = 600.0

    def admit_approved_visitor(self, request_id: int, actor: str) -> Decision:
        """The homeowner approved a first-time visitor and chose to let them in now: a MANUAL ALLOW, recorded like a
        resolved HOLD. Refused when manual override is off, the approval is old, or the new permission is not valid now."""
        if not self.settings().manual_override_enabled:
            raise GuestAccessError("manual override is turned off in Access Control Settings; the guest can enter with their face "
                                   "once their permission is valid")
        with self._lock:
            req = self.db.one("SELECT * FROM visitor_requests WHERE id = ?", (request_id,))
            now = self.clock()
            if req is None or req["kind"] != "register" or req["state"] != "approved" or req["entry_decision_id"] is not None:
                raise GuestAccessError("this visitor request is not an approval waiting for entry")
            if req["decided_at"] is None or not 0 <= now - req["decided_at"] <= self.APPROVAL_ENTRY_MAX_AGE_S:
                raise GuestAccessError("the approval is too old to open the door now")
            guest = get_guest(self.db, req["guest_id"]) if req["guest_id"] else None
            refused = guest_refusal(guest, now, self.local_time(now))
            if refused:
                raise GuestAccessError(refused)
            proposal = Proposal(Outcome.ALLOW, f"homeowner approved visitor request #{request_id}: {guest['name']} (guest)", None, None,  # type: ignore[index]
                                req["guest_id"])
            return self._record(proposal, Kind.MANUAL, req["camera_id"], None, None, actor, None, guest=guest, evidence="homeowner",
                                recheck_guest=True, close_request=(request_id, "approved"))

    # --- HOLD handling
    def resolve_hold(self, hold_id: int, action: Outcome, actor: str, note: str | None = None,
                     relock_seconds: float | None = None) -> Decision:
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
            guest = get_guest(self.db, hold["guest_id"]) if hold.get("guest_id") else None
            if action is Outcome.ALLOW and hold["member_id"] is None and hold["member_name"]:
                # the member was deleted after the HOLD (the database cleared member_id but kept the name)
                raise HoldError(f"{hold['member_name']} was removed after this HOLD; it can only be denied")
            if action is Outcome.ALLOW and hold.get("guest_id") is None and hold.get("guest_name"):
                raise HoldError(f"{hold['guest_name']} (guest) was removed after this HOLD; it can only be denied")
            reason = f"homeowner resolved HOLD #{hold_id} as {action.value}" + (f": {note}" if note else "")
            proposal = Proposal(action, reason, hold["member_id"], hold["similarity"], hold.get("guest_id"))
            return self._record(proposal, Kind.MANUAL, hold["camera_id"], hold["track_id"], hold_id, actor, member, close_hold="resolved",
                                recheck_member=hold["member_id"] if action is Outcome.ALLOW else None, guest=guest,
                                evidence=hold.get("evidence"), recheck_guest=action is Outcome.ALLOW and hold.get("guest_id") is not None,
                                relock_seconds=relock_seconds if action is Outcome.ALLOW else None)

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
            # not a way around the visitor's approval: resolve the pending request in Access Management first
            if self.db.one("SELECT 1 FROM access_decisions WHERE hold_state = 'pending' AND created_at > ? LIMIT 1",
                           (self.clock() - self.policy.hold_timeout_s,)):
                raise OverrideError("a visitor is waiting for approval: resolve the request in Access Management "
                                    "(manual unlock is available again once the request is answered or expired)")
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
        guest = get_guest(self.db, hold["guest_id"]) if hold.get("guest_id") else None
        proposal = Proposal(Outcome.DENY, f"HOLD #{hold['id']} not resolved within {self.policy.hold_timeout_s:.0f} s", hold["member_id"],
                            hold["similarity"], hold.get("guest_id"))
        return self._record(proposal, Kind.TIMEOUT, hold["camera_id"], hold["track_id"], hold["id"], "access-engine", member,
                            close_hold="expired", guest=guest, evidence=hold.get("evidence"))

    # --- persistence + door (the only unlock path)
    def _record(self, p: Proposal, kind: Kind, camera_id, track_id, parent_id, actor, member, close_hold: str | None = None,
                recheck_member: int | None = None, guest: dict | None = None, evidence: str | None = None,
                recheck_guest: bool = False, close_request: tuple[int, str] | None = None,
                relock_seconds: float | None = None) -> Decision:
        now = self.clock()
        name = member["name"] if member else None
        guest_name = guest["name"] if guest else None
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
            if p.outcome is Outcome.ALLOW and p.guest_id is not None:
                # every guest ALLOW: the permission is read again inside this write transaction, so a revocation,
                # deactivation or expiry that lands in between is never missed
                row = c.execute(GUEST_ROW_SQL, (p.guest_id,)).fetchone()
                refused = guest_refusal(_guest_row(row), now, self.local_time(now))
                if refused:
                    if kind is Kind.MANUAL and parent_id is not None:
                        raise HoldError(f"{refused}; this HOLD can only be denied")
                    if recheck_guest and kind is Kind.MANUAL:
                        raise GuestAccessError(refused)
                    p = Proposal(Outcome.DENY, refused, None, p.similarity, p.guest_id)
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
                   (created_at, outcome, kind, reason, member_id, member_name, similarity, camera_id, track_id, parent_id, hold_state, actor,
                    guest_id, guest_name, evidence)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (now, p.outcome.value, kind.value, p.reason, p.member_id, name, p.similarity, camera_id, track_id, parent_id,
                 "pending" if p.outcome is Outcome.HOLD else None, actor, p.guest_id, guest_name, evidence),
            )
            decision_id = int(cur.lastrowid)
            if p.outcome is Outcome.ALLOW and p.guest_id is not None:
                c.execute("UPDATE guests SET uses = uses + 1, last_visit_at = ?, updated_at = ? WHERE id = ?", (now, now, p.guest_id))
            elif p.guest_id is not None and p.outcome is Outcome.DENY:
                c.execute("UPDATE guests SET last_visit_at = ? WHERE id = ?", (now, p.guest_id))
            if close_request is not None:
                req_id, expected = close_request
                state = {"approved": "admitted"}[expected]
                if c.execute("UPDATE visitor_requests SET state = ?, entry_decision_id = ?, updated_at = ? WHERE id = ? AND state = ? "
                             "AND entry_decision_id IS NULL", (state, decision_id, now, req_id, expected)).rowcount != 1:
                    raise GuestAccessError("this visitor request was already used for an entry")  # rolls back: no decision, no unlock
        decision = _issue(
            id=decision_id, created_at=now, outcome=p.outcome, kind=kind, reason=p.reason, member_id=p.member_id,
            member_name=name, similarity=p.similarity, camera_id=camera_id, track_id=track_id, parent_id=parent_id, actor=actor,
            guest_id=p.guest_id, guest_name=guest_name, evidence=evidence,
        )
        if self.events is not None:
            unknown = p.member_id is None and p.guest_id is None and kind is Kind.AUTO
            sev = {"ALLOW": "info", "HOLD": "critical" if unknown else "warning", "DENY": "critical" if unknown else "warning"}[p.outcome.value]
            self.events.emit(
                "access_decision", sev, f"{p.outcome.value}: {p.reason}",
                camera_id=camera_id, member_id=p.member_id, decision_id=decision_id, data=decision.to_dict(),
            )
        if decision.outcome is Outcome.ALLOW:
            self.door.unlock(decision, relock_seconds)
        return decision


GUEST_ROW_SQL = "SELECT * FROM guests WHERE id = ?"


def _guest_row(row) -> dict | None:
    if row is None:
        return None
    import json

    out = dict(row)
    raw = out.pop("schedule_json", None)
    out["schedule"] = json.loads(raw) if raw else None
    return out
