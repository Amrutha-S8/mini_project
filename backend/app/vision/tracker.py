"""Greedy tracker: keeps a stable track id for each face across frames (box overlap first, then nearby centre)."""

from __future__ import annotations

import itertools
import threading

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


def _centre_dist(a: Box, b: Box) -> float:
    """Distance between box centres, relative to the larger box side."""
    d = ((a[0] + a[2] / 2 - b[0] - b[2] / 2) ** 2 + (a[1] + a[3] / 2 - b[1] - b[3] / 2) ** 2) ** 0.5
    return d / max(1, a[2], a[3], b[2], b[3])


def _similar_size(a: Box, b: Box) -> bool:
    ra, rb = max(1, a[2] * a[3]), max(1, b[2] * b[3])
    return 0.5 <= ra / rb <= 2.0


@dataclass
class Track:
    id: int
    box: Box
    first_seen: float
    last_seen: float
    history: deque = field(default_factory=lambda: deque(maxlen=12))
    state: dict[str, Any] = field(default_factory=dict)  # per-track flags (events already emitted, ...)


_track_ids = itertools.count(1)
_track_lock = threading.Lock()


def _next_track_id() -> int:
    """Track ids are unique for the whole backend process, not per camera session: AccessEngine keys pending HOLDs,
    decision cooldowns and evidence links by (camera_id, track_id), so a reused id would mix up different people."""
    with _track_lock:
        return next(_track_ids)


def continue_track_ids_after(last: int) -> None:
    """At start: continue after the highest track id already stored, so a restart never reuses one. (A reused id made
    AccessEngine treat a new visitor as the person whose request was answered before the restart: no new request.)"""
    global _track_ids
    with _track_lock:
        nxt = next(_track_ids)
        _track_ids = itertools.count(max(nxt, int(last or 0) + 1))


class IouTracker:
    def __init__(self, iou_threshold: float = 0.3, max_age_s: float = 1.5, max_centre_shift: float = 0.6):
        self.iou_threshold = iou_threshold
        self.max_age_s = max_age_s
        self.max_centre_shift = max_centre_shift  # centre distance, in units of the larger box side
        self._last_update: float | None = None
        self._gap: float | None = None  # typical time between frames (moving average)
        self.tracks: dict[int, Track] = {}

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
        # A face that moved further than the overlap rule allows between two frames (head turn, a step, a slow frame)
        # keeps its track when its centre is close to the old box and its size similar. Otherwise it would get a new
        # track: its evidence would start again and a second decision / alert could be raised for the same person.
        near = sorted(
            ((_centre_dist(t.box, b), tid, bi) for tid, t in self.tracks.items() if tid not in used
             for bi, b in enumerate(boxes) if bi not in assigned and _similar_size(t.box, b)),
        )
        for dist, tid, bi in near:
            if dist > self.max_centre_shift:
                break
            if tid in used or bi in assigned:
                continue
            t = self.tracks[tid]
            t.box, t.last_seen = boxes[bi], now
            assigned[bi] = t
            used.add(tid)
        for bi, b in enumerate(boxes):
            if bi not in assigned:
                t = Track(_next_track_id(), b, now, now)
                self.tracks[t.id] = t
                assigned[bi] = t
        # a track ends when its face was missing for max_age_s, or for about 2.5 frames when frames come slowly
        # (a slow computer), never longer than 5 s
        if self._last_update is not None:
            g = now - self._last_update
            if 0 < g <= 5.0:
                self._gap = g if self._gap is None else 0.7 * self._gap + 0.3 * g
        self._last_update = now
        age = min(5.0, max(self.max_age_s, 2.5 * (self._gap or 0.0)))
        expired = [t for t in self.tracks.values() if now - t.last_seen > age]
        for t in expired:
            del self.tracks[t.id]
        return [assigned[i] for i in range(len(boxes))], expired

    def restart(self, track: Track, now: float) -> Track:
        """A different person is now in this track's box (the face no longer matches the track's own earlier frames).
        The old track ends and the face continues under a new id with no history, so no evidence carries over."""
        self.tracks.pop(track.id, None)
        t = Track(_next_track_id(), track.box, now, now)
        self.tracks[t.id] = t
        return t

    def clear(self) -> list[Track]:
        gone = list(self.tracks.values())
        self.tracks.clear()
        return gone
