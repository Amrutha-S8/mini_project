"""Greedy IoU tracker: keeps a stable track id for each face across frames."""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from typing import Any

Box = tuple[int, int, int, int]  # x, y, w, h


def iou(a: Box, b: Box) -> float:
    ax2, ay2, bx2, by2 = a[0] + a[2], a[1] + a[3], b[0] + b[2], b[1] + b[3]
    iw = max(0, min(ax2, bx2) - max(a[0], b[0]))
    ih = max(0, min(ay2, by2) - max(a[1], b[1]))
    inter = iw * ih
    union = a[2] * a[3] + b[2] * b[3] - inter
    return inter / union if union > 0 else 0.0


@dataclass
class Track:
    id: int
    box: Box
    first_seen: float
    last_seen: float
    history: deque = field(default_factory=lambda: deque(maxlen=12))
    state: dict[str, Any] = field(default_factory=dict)  # per-track flags (events already emitted, ...)


class IouTracker:
    def __init__(self, iou_threshold: float = 0.3, max_age_s: float = 1.5):
        self.iou_threshold = iou_threshold
        self.max_age_s = max_age_s
        self.tracks: dict[int, Track] = {}
        self._next = 1

    def update(self, boxes: list[Box], now: float) -> tuple[list[Track], list[Track]]:
        """Assign boxes to tracks. Returns (tracks in the same order as boxes, expired tracks)."""
        pairs = sorted(
            ((iou(t.box, b), tid, bi) for tid, t in self.tracks.items() for bi, b in enumerate(boxes)),
            reverse=True,
        )
        assigned: dict[int, Track] = {}
        used: set[int] = set()
        for score, tid, bi in pairs:
            if score < self.iou_threshold:
                break
            if tid in used or bi in assigned:
                continue
            t = self.tracks[tid]
            t.box, t.last_seen = boxes[bi], now
            assigned[bi] = t
            used.add(tid)
        for bi, b in enumerate(boxes):
            if bi not in assigned:
                t = Track(self._next, b, now, now)
                self._next += 1
                self.tracks[t.id] = t
                assigned[bi] = t
        expired = [t for t in self.tracks.values() if now - t.last_seen > self.max_age_s]
        for t in expired:
            del self.tracks[t.id]
        return [assigned[i] for i in range(len(boxes))], expired

    def clear(self) -> list[Track]:
        gone = list(self.tracks.values())
        self.tracks.clear()
        return gone
