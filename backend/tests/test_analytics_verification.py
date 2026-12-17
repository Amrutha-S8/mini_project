"""Analytics checked against INDEPENDENT SQL over the same database (not against the report's own Python code).

Every figure on the Analytics page and in its exports is recomputed here with plain SQL aggregates on the recorded
AccessEngine decisions, events and notifications, for several ranges and filters; plus today / DST / month bucket
boundaries, empty data, a damaged timestamp, rates, peaks, camera downtime and the CSV.
"""

from __future__ import annotations

import csv
import io
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.security import analytics
from conftest import Clock
from test_analytics import history
from test_security_events import ADMIN, build, local_ts, member

# final outcome of an attempt = its latest resolution row, else its own outcome; superseded HOLDs are not attempts
SQL = """
WITH roots AS (
  SELECT a.*, COALESCE((SELECT c.outcome FROM access_decisions c WHERE c.parent_id = a.id ORDER BY c.id DESC LIMIT 1), a.outcome) AS fin,
         (SELECT COUNT(*) FROM access_decisions c WHERE c.parent_id = a.id) AS kids
  FROM access_decisions a WHERE a.parent_id IS NULL AND a.created_at >= :since AND a.created_at <= :until
), counted AS (
  SELECT * FROM roots WHERE NOT (outcome = 'HOLD' AND kids = 0 AND hold_state = 'resolved')
)
SELECT COUNT(*) AS total,
       COALESCE(SUM(fin = 'ALLOW'), 0) AS authorized,
       COALESCE(SUM(fin = 'HOLD' AND NOT (member_id IS NULL AND IFNULL(member_name, '') = '' AND guest_id IS NULL AND IFNULL(guest_name, '') = '')), 0) AS hold,
       -- unknown visitors not let in: waiting for approval, rejected or expired
       COALESCE(SUM(fin != 'ALLOW' AND member_id IS NULL AND IFNULL(member_name, '') = ''
                    AND guest_id IS NULL AND IFNULL(guest_name, '') = ''), 0) AS suspicious,
       COALESCE(SUM(kind = 'MANUAL' AND guest_id IS NULL AND IFNULL(guest_name, '') = ''), 0) AS manual
FROM counted
"""


def independent(db, since, until):
    r = db.one(SQL, {"since": since, "until": until})
    return {"total": r["total"], "authorized": r["authorized"], "hold": r["hold"], "suspicious": r["suspicious"],
            "denied": r["total"] - r["authorized"] - r["hold"] - r["suspicious"], "manual": r["manual"]}


def get(client, **params):
    r = client.get("/api/analytics", params=params)
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture
def hist(settings):
    app, client, clock, rohan, sneha = history(settings)
    client.post("/api/access/manual-unlock", json={"note": "plumber"}, headers=ADMIN)  # one manual override
    return app, client, clock, rohan, sneha


@pytest.mark.parametrize("rng", ["today", "24h", "7d", "30d", "90d", "all"])
def test_totals_rates_and_manual_overrides_match_independent_sql(hist, rng):
    app, client, clock, *_ = hist
    rep = get(client, range=rng)
    exp = independent(app.state.db, 0.0 if rng == "all" else rep["since"], rep["until"])
    t = rep["totals"]
    assert {k: t[k] for k in ("total", "authorized", "denied", "suspicious", "hold")} == {k: exp[k] for k in t}
    assert rep["manual_overrides"] == exp["manual"]
    n = exp["total"]
    assert rep["rates"]["denominator"] == n
    if n:
        assert rep["rates"]["success_pct"] == round(100 * exp["authorized"] / n, 1)
        assert rep["rates"]["denial_pct"] == round(100 * (exp["denied"] + exp["suspicious"]) / n, 1)
    else:
        assert rep["rates"]["success_pct"] is None
    for series in ("trend", "by_hour", "by_weekday", "members"):  # every breakdown adds up to the same totals
        assert sum(x["total"] for x in rep[series]) == t["total"], series


def test_custom_window_and_filters_match_independent_sql(hist):
    app, client, clock, rohan, sneha = hist
    since, until = local_ts(2026, 11, 19, 0, 0), local_ts(2026, 11, 20, 12, 0)
    rep = get(client, range="custom", from_ts=since, to_ts=until)
    exp = independent(app.state.db, since, until)
    assert rep["totals"]["total"] == exp["total"] == 3 and rep["bucket"] == "hour"  # 19th 08:15, 19th 19:40, 20th 08:15
    one = get(client, range="7d", member=str(rohan["id"]))
    q = app.state.db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE parent_id IS NULL AND member_id = ? AND created_at >= ? "
                         "AND NOT (outcome = 'HOLD' AND hold_state = 'resolved' AND id NOT IN (SELECT parent_id FROM access_decisions "
                         "WHERE parent_id IS NOT NULL)) AND reason NOT LIKE 'recognition uncertain%'", (rohan["id"], one["since"]))["n"]
    rows = {m["key"]: m for m in one["members"]}
    assert rows[f"m{rohan['id']}"]["total"] == q
    manual = get(client, range="7d", member="manual")
    assert manual["totals"]["total"] == manual["manual_overrides"] == 1
    # the previous period is filtered the same way (it used to compare a filtered total with an unfiltered one)
    assert get(client, range="24h", member="manual")["previous"]["total"] == 0


def test_notifications_and_repeated_failures_match_the_records(hist):
    app, client, *_ = hist
    db = app.state.db
    with db.tx() as c:
        now = app.state.engine.clock()
        for ch, st in (("sms", "submitted"), ("sms", "delivered"), ("email", "submitted"), ("sms", "failed"), ("email", "failed"),
                       ("none", "not_configured")):
            c.execute("INSERT INTO notifications (created_at, channel, status, detail) VALUES (?,?,?,?)", (now - 60, ch, st, "test"))
    rep = get(client, range="24h")
    n = rep["notifications"]
    sql = {r["status"]: r["n"] for r in db.query("SELECT status, COUNT(*) AS n FROM notifications WHERE created_at >= ? GROUP BY status",
                                                  (rep["since"],))}
    assert n["failed"] == sql.get("failed", 0) and n["delivered"] == sql.get("delivered", 0) and n["not_configured"] == sql.get("not_configured", 0)
    assert n["submitted"] == sql.get("submitted", 0) + sql.get("accepted", 0) + sql.get("sent", 0)
    rf = db.one("SELECT COUNT(*) AS n FROM events WHERE type = 'security_alert' AND json_extract(data_json, '$.kind') = 'repeated_denied' "
                "AND created_at >= ?", (get(client, range="7d")["since"],))["n"]
    assert get(client, range="7d")["repeated_failures"] == rf


def test_peak_needs_enough_data(settings):
    clock = Clock(local_ts(2026, 11, 20, 8, 0))
    app = build(settings, clock)
    with TestClient(app) as client:
        assert get(client, range="7d")["peak"]["sufficient"] is False  # empty: no conclusion
        from test_security_events import Driver

        d = Driver(app, clock)
        rohan = member(app, "Rohan S")
        for i in range(analytics.PEAK_MIN_ATTEMPTS - 1):
            clock.t = local_ts(2026, 11, 18 + i % 3, 18, 5 + i)
            d.member(rohan["id"])
        clock.t = local_ts(2026, 11, 20, 20, 0)
        p = get(client, range="7d")["peak"]
        assert p["sufficient"] is False and p["attempts"] == analytics.PEAK_MIN_ATTEMPTS - 1
        d.member(rohan["id"])
        p = get(client, range="7d")["peak"]
        assert p["sufficient"] is True and p["hour"]["hour"] == 18 and p["weekday"] is not None


def test_today_starts_at_local_midnight(settings):
    clock = Clock(local_ts(2026, 11, 20, 23, 59) + 59)
    app = build(settings, clock)
    with TestClient(app) as client:
        from test_security_events import Driver

        d = Driver(app, clock)
        rohan = member(app, "Rohan S")
        d.member(rohan["id"])  # 23:59:59 on the 20th (Driver advances a few frames)
        clock.t = local_ts(2026, 11, 21, 0, 0) + 30
        d.member(rohan["id"])  # just after midnight
        rep = get(client, range="today")
        assert rep["since"] == local_ts(2026, 11, 21, 0, 0) and rep["totals"]["total"] == 1
        assert get(client, range="24h")["totals"]["total"] == 2


def test_hourly_buckets_across_a_daylight_saving_change():
    from zoneinfo import ZoneInfo

    tz = ZoneInfo("Europe/London")  # clocks go back on 25 Oct 2026, 02:00 BST -> 01:00 GMT
    local = lambda t: datetime.fromtimestamp(t, tz)  # noqa: E731
    since = datetime(2026, 10, 24, 12, 0, tzinfo=tz).timestamp()
    starts = analytics._buckets(since, since + 25 * 3600 - 1, "hour", local)
    assert len(starts) == 25 and len(set(starts)) == 25 and all(b - a == 3600 for a, b in zip(starts, starts[1:]))
    days = analytics._buckets(since, since + 3 * 86400, "day", local)
    assert [local(t).hour for t in days] == [0, 0, 0, 0] and days[2] - days[1] == 25 * 3600  # the 25-hour day


def test_monthly_buckets_for_long_windows(hist):
    app, client, *_ = hist
    rep = get(client, range="custom", from_ts=local_ts(2025, 10, 25, 0, 0), to_ts=local_ts(2026, 11, 21, 9, 0))
    assert rep["bucket"] == "month"
    assert [datetime.fromtimestamp(b["start"]).day for b in rep["trend"][1:]] == [1] * (len(rep["trend"]) - 1)
    assert sum(b["total"] for b in rep["trend"]) == rep["totals"]["total"]


def test_empty_database_and_damaged_timestamp(settings):
    clock = Clock(local_ts(2026, 11, 20, 8, 0))
    app = build(settings, clock)
    with TestClient(app) as client:
        with app.state.db.tx() as c:  # a corrupted row (text instead of a time) must not break or join the figures
            c.execute("INSERT INTO access_decisions (created_at, outcome, kind, reason, actor) VALUES ('not-a-time', 'ALLOW', 'AUTO', 'x', 'access-engine')")
        for rng in ("today", "7d", "90d", "all"):
            rep = get(client, range=rng)
            assert rep["totals"]["total"] == 0 and rep["rates"]["success_pct"] is None and rep["peak"]["sufficient"] is False
        assert client.get("/api/analytics/export.csv", params={"range": "7d"}).status_code == 200
        assert client.get("/api/analytics/report.pdf", params={"range": "7d"}).status_code == 200


def test_camera_downtime_from_session_events(settings):
    clock = Clock(local_ts(2026, 11, 20, 12, 0))
    app = build(settings, clock)
    with TestClient(app) as client:
        ev = app.state.events
        clock.t = local_ts(2026, 11, 20, 8, 0)
        ev.emit("camera_connected", "info", "c", camera_id="front-door", data={"session": "s1"})
        clock.t = local_ts(2026, 11, 20, 9, 0)
        ev.emit("camera_disconnected", "warning", "d", camera_id="front-door", data={"session": "s1", "frames": 10})
        clock.t = local_ts(2026, 11, 20, 10, 0)
        ev.emit("camera_connected", "info", "c", camera_id="front-door", data={"session": "s2"})  # never closed, not running now
        clock.t = local_ts(2026, 11, 20, 12, 0)
        cam = get(client, range="today")["camera"]
        assert cam["online_s"] == 3600 and cam["unclosed_sessions"] == 1
        assert cam["offline_s"] == 4 * 3600 - 3600  # measured from the first recorded connection (08:00) to now (12:00)


def test_csv_figures_equal_the_page(hist):
    app, client, *_ = hist
    rep = get(client, range="7d")
    rows = list(csv.reader(io.StringIO(client.get("/api/analytics/export.csv", params={"range": "7d"}).text)))
    fig = {r[1]: r[4] for r in rows if r[0] == "figure"}
    assert fig["success_rate_pct"] == str(rep["rates"]["success_pct"]) and fig["manual_overrides"] == str(rep["manual_overrides"])
    assert fig["unknown_face_visits"] == str(rep["unknown_visitors"]["visits"])
    summary = next(r for r in rows if r[0] == "summary")
    assert int(summary[4]) == rep["totals"]["total"]
    assert sum(int(r[4]) for r in rows if r[0] == "day_of_week") == rep["totals"]["total"]


def test_security_events_type_and_severity_filters(hist):
    app, client, *_ = hist
    db = app.state.db

    def count(**p):
        r = client.get("/api/security/events", params={"range": "7d", "page_size": 100, **p})
        assert r.status_code == 200, r.text
        return r.json()["total"]

    since = client.get("/api/security/events", params={"range": "7d"}).json()  # same window as the queries below
    assert count(kind="door") == db.one("SELECT COUNT(*) AS n FROM events WHERE type = 'door_state' AND created_at >= ?",
                                        (app.state.engine.clock() - 7 * 86400,))["n"] > 0
    assert count(kind="manual") == 1
    assert count(kind="granted") >= count(kind="manual")
    assert count(kind="unknown") > 0 and count(severity="critical") == db.one(
        "SELECT COUNT(*) AS n FROM events WHERE severity = 'critical' AND type NOT IN ('face_detected','member_recognized') AND created_at >= ?",
        (app.state.engine.clock() - 7 * 86400,))["n"]
    assert client.get("/api/security/events", params={"kind": "bogus"}).status_code == 422
    assert since["total"] >= count(kind="door")
    assert client.get("/api/security/export.csv", params={"range": "90d", "kind": "door"}).status_code == 200
