"""Page 5 - Analytics: every series adds up to the same recorded attempts, ranges, export, read-only boundary."""

from __future__ import annotations

import csv
import io

from fastapi.testclient import TestClient

from app.access.decision import Outcome
from conftest import Clock
from test_security_events import ADMIN, Driver, app, build, client, clock, local_ts, member  # noqa: F401 (fixtures)

KEYS = ("total", "authorized", "denied", "suspicious", "hold")


def get(client, rng="7d"):
    r = client.get("/api/analytics", params={"range": rng})
    assert r.status_code == 200, r.text
    return r.json()


def sums(rows):
    return {k: sum(r[k] for r in rows) for k in KEYS}


def history(settings):
    """Three days of real AccessEngine decisions from scripted observations."""
    clock = Clock(local_ts(2026, 11, 18, 8, 0))
    app = build(settings, clock)
    client = TestClient(app).__enter__()
    d = Driver(app, clock)
    rohan, sneha = member(app, "Rohan S"), member(app, "Sneha R", active=0)
    for day in (18, 19, 20):
        clock.t = local_ts(2026, 11, day, 8, 15)
        d.member(rohan["id"])  # ALLOW
        clock.t = local_ts(2026, 11, day, 19, 40)
        d.member(sneha["id"])  # DENY (deactivated member)
    clock.t = local_ts(2026, 11, 20, 23, 30)
    for _ in range(3):
        d.unknown()  # suspicious burst -> security_alert
        clock.advance(40)
    hold = d.uncertain(rohan["id"])
    clock.advance(10)
    client.post(f"/api/access/holds/{hold.id}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    d.uncertain(rohan["id"])  # left pending
    clock.t = local_ts(2026, 11, 21, 9, 0)
    return app, client, clock, rohan, sneha


def test_series_add_up_to_totals_and_match_summary(settings):
    app, client, clock, rohan, sneha = history(settings)
    rep = get(client, "7d")
    t = rep["totals"]
    assert (t["total"], t["authorized"], t["denied"], t["suspicious"], t["hold"]) == (11, 4, 3, 3, 1)
    assert sums(rep["trend"]) == t
    assert sums(rep["by_hour"]) == t
    assert sums(rep["members"]) == t
    summary = client.get("/api/security/summary", params={"range": "7d"}).json()
    assert {k: summary[k] for k in KEYS} == t


def test_buckets_per_range(settings):
    app, client, clock, *_ = history(settings)
    assert get(client, "24h")["bucket"] == "hour" and len(get(client, "24h")["trend"]) == 25
    week = get(client, "7d")
    assert week["bucket"] == "day" and len(week["trend"]) == 8
    assert [b["total"] for b in week["trend"]][-4:] == [2, 2, 7, 0]  # 18th, 19th, 20th, today (21st, 09:00)
    assert len(get(client, "30d")["trend"]) == 31
    all_ = get(client, "all")
    assert all_["bucket"] == "day" and all_["previous"] is None and all_["trend"][0]["start"] <= all_["first_record_at"]


def test_time_of_day_members_and_hold_outcomes(settings):
    app, client, clock, rohan, sneha = history(settings)
    rep = get(client, "7d")
    hours = {h["hour"]: h for h in rep["by_hour"]}
    assert hours[8]["authorized"] == 3 and hours[19]["denied"] == 3 and hours[23]["suspicious"] == 3
    rows = {m["key"]: m for m in rep["members"]}
    assert rows[f"m{rohan['id']}"]["authorized"] == 3 and rows[f"m{rohan['id']}"]["name"] == "Rohan S"
    assert rows[f"m{sneha['id']}"]["denied"] == 3
    assert rows["unknown"]["suspicious"] == 3
    assert rows["uncertain"]["total"] == 2 and rows["uncertain"]["authorized"] == 1  # the approved HOLD
    # HOLDs now include the three unknown visitors' approval requests (never answered here, housekeeping is not run)
    assert rep["hold_outcomes"] == {"raised": 5, "approved": 1, "denied": 0, "expired": 0, "superseded": 0, "pending": 4}


def test_suspicious_trend_counts_security_alerts(settings):
    app, client, clock, *_ = history(settings)
    rep = get(client, "7d")
    assert rep["alerts"]["high"] == 1
    day20 = [b for b in rep["trend"] if b["suspicious"]]
    assert len(day20) == 1 and day20[0]["alerts_high"] == 1


def test_previous_period_comparison(settings):
    app, client, clock, rohan, _ = history(settings)
    clock.t = local_ts(2026, 11, 21, 8, 30)
    Driver(app, clock).member(rohan["id"])
    clock.t = local_ts(2026, 11, 21, 9, 0)
    rep = get(client, "24h")  # 20th 09:00 -> 21st 09:00
    assert rep["totals"]["total"] == 7  # Sneha 19:40, 3 unknown, 2 HOLDs, Rohan this morning
    assert rep["previous"]["total"] == 2  # 19th 09:00 -> 20th 09:00: Sneha 19th 19:40, Rohan 20th 08:15
    assert get(client, "7d")["previous"]["total"] == 0  # nothing recorded before the 18th


def test_empty_database(app, client):
    rep = get(client, "7d")
    assert rep["totals"] == {k: 0 for k in KEYS} and rep["members"] == [] and rep["first_record_at"] is None
    assert all(b["total"] == 0 for b in rep["trend"]) and len(rep["by_hour"]) == 24
    assert get(client, "all")["trend"][0]["total"] == 0


def test_csv_report_matches_and_neutralises_formulas(settings):
    app, client, clock, rohan, _ = history(settings)
    app.state.db.update_member(rohan["id"], name="=cmd|' /C calc'!A0")
    r = client.get("/api/analytics/export.csv", params={"range": "7d"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv") and "attachment" in r.headers["content-disposition"]
    rows = list(csv.reader(io.StringIO(r.text)))
    summary = next(x for x in rows if x[0] == "summary")
    assert summary[4:9] == ["11", "4", "3", "3", "1"]
    trend_total = sum(int(x[4]) for x in rows if x[0] == "trend")
    assert trend_total == 11
    names = [x[1] for x in rows if x[0] == "member"]
    assert "'=cmd|' /C calc'!A0" in names


def test_validation_and_read_only(app, client):
    for bad in ("1y", "", "7d;DROP"):
        assert client.get("/api/analytics", params={"range": bad}).status_code == 422
    for route in app.routes:
        if getattr(route, "path", "").startswith("/api/analytics"):
            assert route.methods <= {"GET", "HEAD"}
    db = app.state.db
    before = db.one("SELECT COUNT(*) AS n FROM access_decisions")["n"]
    for rng in ("24h", "7d", "30d", "all"):
        get(client, rng)
        client.get("/api/analytics/export.csv", params={"range": rng})
    assert db.one("SELECT COUNT(*) AS n FROM access_decisions")["n"] == before
    assert app.state.door.snapshot()["state"] == "LOCKED"


def test_outcome_enum_unchanged():
    assert {o.value for o in Outcome} == {"ALLOW", "DENY", "HOLD"}
