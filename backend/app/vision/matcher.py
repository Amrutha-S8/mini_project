"""Match a face embedding against the enrolled gallery (pure Python; galleries are small).

Members and registered guests are searched together. Every identity may have several samples (profile photo and
the five scan angles); an identity's score is its BEST sample. `second_similarity` is the best score of any OTHER
identity (member or guest), so a face that is close to two people is never a clear match for either.

Scores are cosine similarities of L2-normalised ArcFace embeddings: 1 = identical, about 0 = unrelated, higher means
MORE alike (a similarity, not a distance). Stored embeddings with the wrong dimension, non-finite values or zero
length are skipped and reported (`load` returns them), never compared.
"""

from __future__ import annotations

import math
import threading
from dataclasses import dataclass

EMBEDDING_DIM = 512


@dataclass(frozen=True)
class Match:
    member_id: int | None
    similarity: float  # best cosine similarity (-1 if gallery empty)
    second_similarity: float  # best similarity among other identities (-1 if none)
    guest_id: int | None = None  # set (and member_id None) when the best identity is a registered guest


class InvalidEmbedding(ValueError):
    pass


def _clean(v) -> list[float] | None:
    """The L2-normalised vector, or None when it cannot be a valid ArcFace embedding."""
    try:
        v = [float(x) for x in v]
    except (TypeError, ValueError):
        return None
    if len(v) != EMBEDDING_DIM or not all(math.isfinite(x) for x in v):
        return None
    n = math.sqrt(sum(x * x for x in v))
    if not n or not math.isfinite(n):
        return None
    return [x / n for x in v]


class Gallery:
    def __init__(self):
        self._lock = threading.Lock()
        self._items: list[tuple[tuple[str, int], list[float]]] = []
        self.skipped: list[tuple[str, int]] = []  # identities with at least one unusable stored embedding

    def load(self, items: list[tuple[int, list[float]]], guests: list[tuple[int, list[float]]] | None = None) -> list[tuple[str, int]]:
        """Replace the gallery. Returns the (kind, id) of every stored embedding that was skipped as invalid."""
        good, bad = [], []
        for kind, rows in (("m", items), ("g", guests or [])):
            for ident, v in rows:
                c = _clean(v)
                (good.append(((kind, ident), c)) if c is not None else bad.append((kind, ident)))
        with self._lock:
            self._items = good
            self.skipped = bad
        return bad

    def __len__(self) -> int:
        return len(self._items)

    def guest_faces(self) -> int:
        return sum(1 for k, _ in self._items if k[0] == "g")

    def match(self, embedding: list[float]) -> Match:
        q = _clean(embedding)
        if q is None:
            raise InvalidEmbedding(f"face embedding is not a valid {EMBEDDING_DIM}-value vector")
        with self._lock:
            items = self._items
        best: dict[tuple[str, int], float] = {}
        for key, v in items:
            s = sum(a * b for a, b in zip(q, v))
            if s > best.get(key, -2.0):
                best[key] = s
        if not best:
            return Match(None, -1.0, -1.0)
        ranked = sorted(best.items(), key=lambda kv: kv[1], reverse=True)
        second = ranked[1][1] if len(ranked) > 1 else -1.0
        (kind, ident), sim = ranked[0]
        return Match(ident if kind == "m" else None, sim, second, ident if kind == "g" else None)
