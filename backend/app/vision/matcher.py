"""Match a face embedding against the enrolled gallery (pure Python; galleries are small).

Members and registered guests are searched together. `second_similarity` is the best score of any OTHER identity
(member or guest), so a face that is close to two people is never a clear match for either.
"""

from __future__ import annotations

import math
import threading
from dataclasses import dataclass


@dataclass(frozen=True)
class Match:
    member_id: int | None
    similarity: float  # best cosine similarity (-1 if gallery empty)
    second_similarity: float  # best similarity among other identities (-1 if none)
    guest_id: int | None = None  # set (and member_id None) when the best identity is a registered guest


def _norm(v: list[float]) -> list[float]:
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v] if n else v


class Gallery:
    def __init__(self):
        self._lock = threading.Lock()
        self._items: list[tuple[tuple[str, int], list[float]]] = []

    def load(self, items: list[tuple[int, list[float]]], guests: list[tuple[int, list[float]]] | None = None) -> None:
        with self._lock:
            self._items = [(("m", mid), _norm(list(v))) for mid, v in items] + [(("g", gid), _norm(list(v))) for gid, v in guests or []]

    def __len__(self) -> int:
        return len(self._items)

    def guest_faces(self) -> int:
        return sum(1 for k, _ in self._items if k[0] == "g")

    def match(self, embedding: list[float]) -> Match:
        q = _norm(embedding)
        with self._lock:
            items = self._items
        best: dict[tuple[str, int], float] = {}
        for key, v in items:
            if len(v) != len(q):
                continue
            s = sum(a * b for a, b in zip(q, v))
            if s > best.get(key, -2.0):
                best[key] = s
        if not best:
            return Match(None, -1.0, -1.0)
        ranked = sorted(best.items(), key=lambda kv: kv[1], reverse=True)
        second = ranked[1][1] if len(ranked) > 1 else -1.0
        (kind, ident), sim = ranked[0]
        return Match(ident if kind == "m" else None, sim, second, ident if kind == "g" else None)
