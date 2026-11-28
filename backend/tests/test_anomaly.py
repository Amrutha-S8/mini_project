"""Stage 7: anomaly detectors and the evaluation that decides which one is used. Scenario data is SCRIPTED TEST DATA."""

from __future__ import annotations

import ast
import sys
from datetime import datetime
from pathlib import Path

from app.config import AccessPolicy
from app.db import Database
from app.security.analysis import SecurityAnalyzer
from app.security.anomaly import IsolationForest, RateBaseline

SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"
sys.path.insert(0, str(SCRIPTS))
import evaluate_anomaly as ev  # noqa: E402


def test_isolation_forest_scores_outliers_higher():
    import random

    rnd = random.Random(5)
    normal = [[rnd.gauss(0, 1), rnd.gauss(0, 1)] for _ in range(300)]
    f = IsolationForest(trees=100, sample=256, seed=3).fit(normal + [[8.0, 8.0]])
    assert f.score([8.0, 8.0]) > max(f.score(x) for x in normal)
    # trees only split inside the fitted range: a point far outside it scores like the edge points, not higher.
    # This is one reason the forest fitted on quiet history misses incidents (docs/ml-evaluation.md).
    g = IsolationForest(trees=100, sample=256, seed=3).fit(normal)
    assert g.score([50.0, 50.0]) == g.score([8.0, 8.0])


def test_rate_baseline_needs_count_and_distance():
    hist = [{"unknown_denied": 0, "holds": 0, "member_denied": 0, "manual": 0} for _ in range(500)] + \
           [{"unknown_denied": 1, "holds": 0, "member_denied": 0, "manual": 0} for _ in range(20)]
    b = RateBaseline().fit(hist)
    assert b.explain({"unknown_denied": 4, "holds": 0, "member_denied": 0, "manual": 0})
    assert not b.explain({"unknown_denied": 1, "holds": 0, "member_denied": 0, "manual": 0})


def test_evaluation_supports_the_decision():
    r = ev.evaluate(seeds=(1, 2, 3, 4, 5))["results"]  # the seeds docs/ml-evaluation.md reports
    rules, combo, forest = r["rules (all severities)"], r["rules + z_score"], r["isolation_forest"]
    # the chosen addition finds more incidents without adding false positives
    assert combo["recall"] > rules["recall"] and combo["false_positives_per_9_days"] == rules["false_positives_per_9_days"] == 0
    # Isolation Forest does not beat the rules on these scenarios (why it is not used)
    assert forest["recall"] < rules["recall"] and forest["false_positives_per_9_days"] > 0
    shipped = r["shipped analyzer (rules + statistical finding)"]
    assert shipped["recall"] == combo["recall"] and shipped["false_positives_per_9_days"] == 0  # integrated as evaluated


def test_statistical_finding_is_low_and_explained(tmp_path):
    rows, labels = ev.scenario(2)
    db = Database(tmp_path / "s.db")
    ev._insert(db, rows)
    end = ev.START + (ev.TRAIN_DAYS + ev.TEST_DAYS) * ev.DAY
    an = SecurityAnalyzer(db, None, AccessPolicy(), clock=lambda: end)  # type: ignore[arg-type]
    found = [f for f in an.findings(ev.START + ev.TRAIN_DAYS * ev.DAY, end) if f["kind"] == "unusual_rate"]
    assert found and all(f["severity"] == "low" for f in found)  # low = never a WhatsApp/SMS alert
    assert all("statistical" in f["explanation"] and f["points"] for f in found)
    hit_windows = {int((f["first_at"] - ev.START) // ev.HOUR) for f in found}
    assert hit_windows <= set(labels)  # no statistical finding outside a labelled incident in this scenario


def test_statistical_detector_stays_quiet_without_history(tmp_path):
    db = Database(tmp_path / "s.db")
    an = SecurityAnalyzer(db, None, AccessPolicy())  # type: ignore[arg-type]
    t = datetime(2026, 11, 1, 12).timestamp()
    assert an._statistical(t - 86400, t) == []


def test_real_history_mode_refuses_short_history(tmp_path):
    db = Database(tmp_path / "s.db")
    db.close()
    assert "not enough history" in ev.real(str(tmp_path / "s.db"))["result"]


def test_anomaly_module_is_read_only():
    tree = ast.parse((Path(__file__).resolve().parent.parent / "app" / "security" / "anomaly.py").read_text())
    imports = {n.module for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)} | {a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names}
    assert not any(m and ("engine" in m or "door" in m or "db" in m) for m in imports)
