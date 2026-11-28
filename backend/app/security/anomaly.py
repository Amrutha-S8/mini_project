"""Anomaly detection over recorded access attempts (Stage 7 evaluation; advisory, not used for alerts).

Two unsupervised detectors over fixed time windows, both pure Python (no numpy / scikit-learn):
* IsolationForest: random isolation trees (Liu, Ting & Zhou 2008). Short average path = unusual window.
* RateBaseline: per-feature z-score against the history's mean and spread, with a minimum count.

Features per window (from access_decisions, root decisions only):
  attempts, unknown_denied, holds, member_denied, manual, allowed, hour_sin, hour_cos

Neither detector reads or writes AccessEngine, the door or the event log. scripts/evaluate_anomaly.py compares them
with the rule-based SecurityAnalyzer; docs/ml-evaluation.md records the result and the decision.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass

FEATURES = ("attempts", "unknown_denied", "holds", "member_denied", "manual", "allowed", "hour_sin", "hour_cos")
MODEL_VERSION = "iforest-py-1"


def window_features(rows: list[dict], start: float, end: float, width: float, hour_of) -> list[dict]:
    """One feature dict per window [t, t+width) between start and end. rows: root access_decisions."""
    n = max(1, math.ceil((end - start) / width))
    out = [{"start": start + i * width, **{f: 0.0 for f in FEATURES}} for i in range(n)]
    for r in rows:
        i = int((r["created_at"] - start) // width)
        if not 0 <= i < n:
            continue
        w = out[i]
        w["attempts"] += 1
        if r["outcome"] == "DENY" and r["member_id"] is None and r["kind"] == "AUTO":
            w["unknown_denied"] += 1
        elif r["outcome"] == "DENY":
            w["member_denied"] += 1
        elif r["outcome"] == "HOLD":
            w["holds"] += 1
        elif r["outcome"] == "ALLOW":
            w["allowed"] += 1
            if r["kind"] == "MANUAL":
                w["manual"] += 1
    for w in out:
        h = hour_of(w["start"] + width / 2)
        w["hour_sin"], w["hour_cos"] = math.sin(2 * math.pi * h / 24), math.cos(2 * math.pi * h / 24)
    return out


def _vec(w: dict) -> list[float]:
    return [float(w[f]) for f in FEATURES]


def _c(n: int) -> float:
    """Average path length of an unsuccessful BST search (normaliser)."""
    if n <= 1:
        return 0.0
    return 2 * (math.log(n - 1) + 0.5772156649) - 2 * (n - 1) / n


@dataclass
class _Node:
    size: int
    feature: int = -1
    split: float = 0.0
    left: "_Node | None" = None
    right: "_Node | None" = None


class IsolationForest:
    def __init__(self, trees: int = 100, sample: int = 256, seed: int = 7):
        self.trees, self.sample, self.seed = trees, sample, seed
        self._forest: list[_Node] = []
        self._psi = 0

    def fit(self, X: list[list[float]]) -> "IsolationForest":
        rnd = random.Random(self.seed)
        self._psi = min(self.sample, len(X))
        limit = math.ceil(math.log2(max(2, self._psi)))
        self._forest = [self._grow(rnd.sample(X, self._psi), 0, limit, rnd) for _ in range(self.trees)]
        return self

    def _grow(self, X, depth, limit, rnd) -> _Node:
        if depth >= limit or len(X) <= 1:
            return _Node(len(X))
        dims = [d for d in range(len(X[0])) if min(x[d] for x in X) < max(x[d] for x in X)]
        if not dims:
            return _Node(len(X))
        d = rnd.choice(dims)
        lo, hi = min(x[d] for x in X), max(x[d] for x in X)
        s = rnd.uniform(lo, hi)
        return _Node(len(X), d, s, self._grow([x for x in X if x[d] < s], depth + 1, limit, rnd),
                     self._grow([x for x in X if x[d] >= s], depth + 1, limit, rnd))

    def _path(self, x, node: _Node, depth: int = 0) -> float:
        if node.left is None:
            return depth + _c(node.size)
        return self._path(x, node.left if x[node.feature] < node.split else node.right, depth + 1)

    def score(self, x: list[float]) -> float:
        """0..1; above ~0.6 is unusual."""
        if not self._forest:
            raise RuntimeError("not fitted")
        mean = sum(self._path(x, t) for t in self._forest) / len(self._forest)
        return 2 ** (-mean / _c(self._psi))


class RateBaseline:
    """Flags a window when a security feature is far above its historical mean (z ≥ z_min and count ≥ min_count)."""

    WATCH = ("unknown_denied", "holds", "member_denied", "manual")

    def __init__(self, z_min: float = 4.0, min_count: int = 2):
        self.z_min, self.min_count = z_min, min_count
        self.stats: dict[str, tuple[float, float]] = {}

    def fit(self, windows: list[dict]) -> "RateBaseline":
        n = max(1, len(windows))
        for f in self.WATCH:
            vals = [w[f] for w in windows]
            mean = sum(vals) / n
            sd = math.sqrt(sum((v - mean) ** 2 for v in vals) / n)
            self.stats[f] = (mean, max(sd, 0.25))
        return self

    def explain(self, w: dict) -> list[str]:
        out = []
        for f in self.WATCH:
            mean, sd = self.stats[f]
            z = (w[f] - mean) / sd
            if w[f] >= self.min_count and z >= self.z_min:
                out.append(f"{f}={w[f]:.0f} (usual {mean:.2f}, z={z:.1f})")
        return out
