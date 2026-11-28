"""Stage 7: does an anomaly model improve on the rule-based detector?

    python scripts/evaluate_anomaly.py                  # labelled SCRIPTED scenarios (test data, temporary database)
    python scripts/evaluate_anomaly.py --db data/shs.db # your real history: no labels, so flag rates and agreement only

Scripted scenarios are TEST DATA ONLY. They are written to a temporary database and never to backend/data.
Unit = one hour. A window is "positive" when an injected incident happened in it.
Detectors: rules (SecurityAnalyzer findings, medium/high = what alerts the homeowner, and all severities),
Isolation Forest (fitted on the first 21 days, threshold = 99th percentile of its training scores), and a z-score
baseline. Every detector only reads the records.
"""

from __future__ import annotations

import argparse
import json
import math
import random
import sys
import tempfile
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import AccessPolicy  # noqa: E402
from app.db import Database  # noqa: E402
from app.security.analysis import SecurityAnalyzer  # noqa: E402
from app.security.anomaly import FEATURES, MODEL_VERSION, IsolationForest, RateBaseline, window_features  # noqa: E402

HOUR = 3600.0
DAY = 86400.0
START = datetime(2026, 10, 1).timestamp()  # local midnight
TRAIN_DAYS, TEST_DAYS = 21, 9
MEMBERS = {1: ("Asha", (7, 9, 18, 21)), 2: ("Ravi", (8, 10, 19, 23)), 3: ("Meera", (12, 15, 17, 20))}

INCIDENTS = ("burst", "night_unknown", "hold_storm", "odd_hour_member", "override_cluster", "slow_probe", "split_burst")


def _insert(db: Database, rows: list[tuple]) -> None:
    with db.tx() as c:
        for mid, (name, _) in MEMBERS.items():
            c.execute("INSERT INTO members (id, name, relation, active, created_at, updated_at) VALUES (?,?, 'family', 1, ?, ?)", (mid, name, START, START))
        for i, (t, outcome, kind, mid, name, reason) in enumerate(sorted(rows), start=1):
            c.execute("INSERT INTO access_decisions (id, created_at, outcome, kind, reason, member_id, member_name, similarity, camera_id, "
                      "track_id, actor) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                      (i, t, outcome, kind, reason, mid, name, 0.7 if mid else 0.1, "front-door", i, "access-engine" if kind == "AUTO" else "homeowner"))


def scenario(seed: int) -> tuple[list[tuple], dict[int, str]]:
    """30 days of ordinary family traffic + labelled incidents in the last 9 days. Returns rows and {window index: incident}."""
    rnd = random.Random(seed)
    rows: list[tuple] = []
    for day in range(TRAIN_DAYS + TEST_DAYS):
        base = START + day * DAY
        for mid, (name, (a, b, c, d)) in MEMBERS.items():
            for lo, hi in ((a, b), (c, d)):
                if rnd.random() < 0.85:
                    t = base + rnd.uniform(lo, hi) * HOUR
                    if rnd.random() < 0.06:  # poor light: uncertain, then the homeowner approves
                        rows.append((t, "HOLD", "AUTO", mid, name, "recognition uncertain: similarity 0.42"))
                    else:
                        rows.append((t, "ALLOW", "AUTO", mid, name, "recognized"))
        for _ in range(rnd.choice((0, 0, 1, 1, 2))):  # deliveries, neighbours: daytime unknown faces
            rows.append((base + rnd.uniform(9, 19) * HOUR, "DENY", "AUTO", None, None, "unknown face"))
    labels: dict[int, str] = {}
    days = list(range(TRAIN_DAYS, TRAIN_DAYS + TEST_DAYS))
    rnd.shuffle(days)

    def mark(t, kind):
        labels[int((t - START) // HOUR)] = kind

    for kind, day in zip(INCIDENTS, days):
        base = START + day * DAY
        if kind == "burst":  # someone trying the door repeatedly
            t = base + rnd.uniform(13, 16) * HOUR
            for k in range(rnd.randint(4, 6)):
                rows.append((t + k * 70, "DENY", "AUTO", None, None, "unknown face"))
            mark(t, kind)
        elif kind == "night_unknown":
            t = base + rnd.uniform(1, 4) * HOUR
            rows.append((t, "DENY", "AUTO", None, None, "unknown face"))
            mark(t, kind)
        elif kind == "hold_storm":  # someone resembling a member
            t = base + rnd.uniform(10, 17) * HOUR
            for k in range(4):
                rows.append((t + k * 150, "HOLD", "AUTO", 2, "Ravi", "recognition uncertain: similarity 0.40"))
            mark(t, kind)
        elif kind == "odd_hour_member":  # recognised at 03:00, never seen then
            t = base + 3.2 * HOUR
            rows.append((t, "ALLOW", "AUTO", 3, "Meera", "recognized"))
            mark(t, kind)
        elif kind == "override_cluster":
            t = base + rnd.uniform(11, 20) * HOUR
            for k in range(3):
                rows.append((t + k * 400, "ALLOW", "MANUAL", None, None, "manual override by homeowner: test"))
            mark(t, kind)
        elif kind == "slow_probe":  # one unknown face every ~25 min in the afternoon: no 10-minute burst
            t = base + 14 * HOUR
            for k in range(4):
                rows.append((t + k * 1500, "DENY", "AUTO", None, None, "unknown face"))
            mark(t, kind)
            mark(t + 3 * 1500, kind)
        elif kind == "split_burst":  # two pairs 12 minutes apart: each below the 3-in-10-min rule
            t = base + 15.1 * HOUR
            for dt in (0, 60, 780, 840):
                rows.append((t + dt, "DENY", "AUTO", None, None, "unknown face"))
            mark(t, kind)
    return rows, labels


def _metrics(pred: set[int], labels: dict[int, str], windows: range) -> dict:
    pos = set(labels)
    tp, fp = len(pred & pos), len(pred - pos)
    neg = len([w for w in windows if w not in pos])
    return {"tp": tp, "fp": fp, "fn": len(pos - pred),
            "precision": round(tp / (tp + fp), 3) if tp + fp else None,
            "recall": round(tp / len(pos), 3) if pos else None,
            "fpr": round(fp / neg, 4) if neg else None,
            "missed": sorted({labels[w] for w in pos - pred})}


def detectors(db: Database, since: float, until: float, train_until: float) -> dict[str, set[int]]:
    rows = db.query("SELECT * FROM access_decisions WHERE parent_id IS NULL AND created_at >= ? AND created_at < ? ORDER BY id", (since, until))
    win = lambda t: int((t - since) // HOUR)  # noqa: E731
    an = SecurityAnalyzer(db, None, AccessPolicy())  # type: ignore[arg-type]
    by_id = {r["id"]: r["created_at"] for r in rows}
    rules_alert, rules_all = set(), set()
    shipped = set()
    for f in an.findings(train_until, until):
        hit = {win(by_id[d]) for d in f["decision_ids"] if d in by_id}
        shipped |= hit
        if f["kind"] == "unusual_rate":
            continue  # the statistical finding added in Stage 7: measured separately
        rules_all |= hit
        if f["severity"] in ("medium", "high"):
            rules_alert |= hit
    feats = window_features(rows, since, until, HOUR, lambda t: datetime.fromtimestamp(t).hour)
    split = int((train_until - since) // HOUR)
    train, test = feats[:split], feats[split:]
    forest = IsolationForest(trees=100, sample=256, seed=1).fit([[w[f] for f in FEATURES] for w in train])
    tr_scores = sorted(forest.score([w[f] for f in FEATURES]) for w in train)
    thr = tr_scores[int(0.99 * (len(tr_scores) - 1))]
    iforest = {split + i for i, w in enumerate(test) if forest.score([w[f] for f in FEATURES]) > thr}
    base = RateBaseline().fit(train)
    zscore = {split + i for i, w in enumerate(test) if base.explain(w)}
    return {"rules (medium/high, alerts)": rules_alert, "rules (all severities)": rules_all, "isolation_forest": iforest,
            "z_score_baseline": zscore, "rules + isolation_forest": rules_all | iforest, "rules + z_score": rules_all | zscore,
            "shipped analyzer (rules + statistical finding)": shipped,
            "_threshold": thr}  # type: ignore[dict-item]


def evaluate(seeds=(1, 2, 3, 4, 5)) -> dict:
    per: dict[str, list[dict]] = {}
    for seed in seeds:
        rows, labels = scenario(seed)
        with tempfile.TemporaryDirectory(prefix="shs-test-anomaly-") as d:
            db = Database(Path(d) / "scenario.db")
            _insert(db, rows)
            end = START + (TRAIN_DAYS + TEST_DAYS) * DAY
            det = detectors(db, START, end, START + TRAIN_DAYS * DAY)
            db.close()
        test_windows = range(int(TRAIN_DAYS * 24), int((TRAIN_DAYS + TEST_DAYS) * 24))
        for name, pred in det.items():
            if name.startswith("_"):
                continue
            per.setdefault(name, []).append(_metrics({p for p in pred if p in test_windows}, labels, test_windows))
    out = {}
    for name, ms in per.items():
        def avg(k):
            vals = [m[k] for m in ms if m[k] is not None]
            return round(sum(vals) / len(vals), 3) if vals else None
        missed: dict[str, int] = {}
        for m in ms:
            for k in m["missed"]:
                missed[k] = missed.get(k, 0) + 1
        out[name] = {"precision": avg("precision"), "recall": avg("recall"), "fpr": avg("fpr"),
                     "false_positives_per_9_days": round(sum(m["fp"] for m in ms) / len(ms), 2),
                     "missed_incidents (of %d runs)" % len(ms): missed}
    return {"data": "SCRIPTED TEST SCENARIOS (not real history)", "model_version": MODEL_VERSION, "seeds": list(seeds),
            "windows": "1 h; train 21 days, test 9 days with 7 labelled incidents", "results": out}


def real(db_path: str) -> dict:
    db = Database(db_path)
    first = db.one("SELECT MIN(created_at) AS t, MAX(created_at) AS u, COUNT(*) AS n FROM access_decisions WHERE parent_id IS NULL")
    if not first["n"] or first["u"] - first["t"] < 14 * DAY:
        return {"data": db_path, "attempts": first["n"], "result": "not enough history: need at least 14 days of recorded attempts"}
    since, until = first["t"], first["u"] + 1
    det = detectors(db, since, until, since + 0.7 * (until - since))
    hours = int((until - since) // HOUR)
    rules = det["rules (all severities)"]
    res = {k: {"flagged_hours": len(v), "share": round(len(v) / max(1, hours), 4), "also_flagged_by_rules": len(v & rules)}
           for k, v in det.items() if not k.startswith("_")}
    return {"data": db_path, "attempts": first["n"], "hours": hours, "note": "no labels: precision/recall need your judgement", "results": res}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--db")
    a = ap.parse_args()
    print(json.dumps(real(a.db) if a.db else evaluate(), indent=1))
