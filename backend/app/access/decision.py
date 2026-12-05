"""Decision value objects.

`Decision` objects are only ever created by `app.access.engine.AccessEngine` (through `_issue`), after
the decision row has been written to the database. `VirtualDoor.unlock()` refuses anything that is not
a sealed, recorded ALLOW decision. Nothing else in the code base (camera pipeline, notifier, frontend,
AI security analysis on Security Events) can produce one; `tests/test_door_and_architecture.py` enforces that.

The seal cannot be passed to the constructor or copied with `dataclasses.replace` (it is not an init field),
and `VirtualDoor.unlock()` also re-reads the decision row from the database before unlocking.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum


class Outcome(str, Enum):
    ALLOW = "ALLOW"
    DENY = "DENY"
    HOLD = "HOLD"


class Kind(str, Enum):
    AUTO = "AUTO"  # from camera evidence
    MANUAL = "MANUAL"  # homeowner resolved a HOLD, or used manual override (admin token)
    TIMEOUT = "TIMEOUT"  # HOLD expired


class _Seal:
    __slots__ = ()

    def __repr__(self) -> str:  # pragma: no cover
        return "<AccessEngine seal>"


_SEAL = _Seal()


@dataclass(frozen=True)
class Decision:
    id: int
    created_at: float
    outcome: Outcome
    kind: Kind
    reason: str
    member_id: int | None
    member_name: str | None
    similarity: float | None
    camera_id: str | None
    track_id: int | None
    parent_id: int | None
    actor: str
    guest_id: int | None = None
    guest_name: str | None = None
    evidence: str | None = None  # guests: 'face' | 'homeowner' ('otp' only in old records)
    _seal: object = field(default=None, init=False, repr=False, compare=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "created_at": self.created_at,
            "outcome": self.outcome.value,
            "kind": self.kind.value,
            "reason": self.reason,
            "member_id": self.member_id,
            "member_name": self.member_name,
            "similarity": self.similarity,
            "camera_id": self.camera_id,
            "track_id": self.track_id,
            "parent_id": self.parent_id,
            "actor": self.actor,
            "guest_id": self.guest_id,
            "guest_name": self.guest_name,
            "evidence": self.evidence,
        }


def _issue(**kwargs) -> Decision:
    """Only for use by AccessEngine after the decision has been persisted."""
    d = Decision(**kwargs)
    object.__setattr__(d, "_seal", _SEAL)
    return d


def is_sealed(decision: object) -> bool:
    return isinstance(decision, Decision) and decision._seal is _SEAL and isinstance(decision.id, int) and decision.id > 0
