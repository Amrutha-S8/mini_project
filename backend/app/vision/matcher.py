"""Match a face embedding against the enrolled gallery (pure Python; galleries are small)."""

from __future__ import annotations

import math
import threading
from dataclasses import dataclass


@dataclass(frozen=True)
class Match:
    member_id: int | None
    similarity: float  # best cosine similarity (-1 if gallery empty)
    second_similarity: float  # best similarity among other members (-1 if none)


def _norm(v: list[float]) -> list[float]:
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v] if n else v


class Gallery:
    def __init__(self):
        self._lock = threading.Lock()
        self._items: list[tuple[int, list[float]]] = []

    def load(self, items: list[tuple[int, list[float]]]) -> None:
        with self._lock:
            self._items = [(mid, _norm(list(v))) for mid, v in items]

    def __len__(self) -> int:
        return len(self._items)

    def match(self, embedding: list[float]) -> Match:
        q = _norm(embedding)
        with self._lock:
            items = self._items
        best: dict[int, float] = {}
        for mid, v in items:
            if len(v) != len(q):
                continue
            s = sum(a * b for a, b in zip(q, v))
            if s > best.get(mid, -2.0):
                best[mid] = s
        if not best:
            return Match(None, -1.0, -1.0)
        ranked = sorted(best.items(), key=lambda kv: kv[1], reverse=True)
        second = ranked[1][1] if len(ranked) > 1 else -1.0
        return Match(ranked[0][0], ranked[0][1], second)
