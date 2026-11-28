"""Stage 5: Security Events free-text search, custom date/time window, filtered CSV export."""

from __future__ import annotations

import csv
import io

from fastapi.testclient import TestClient

from test_security_events import ADMIN, Driver, build, clock  # noqa: F401


def setup(app, clock):
    c = TestClient(app)
    c.__enter__()
    mid = c.post("/api/members", json={"name": "Rohan S", "relation": "family"}, headers=ADMIN).json()["id"]
    d = Driver(app, clock)
    t0 = clock()
    d.unknown()
    clock.advance(3600)
    t1 = clock()
    d.uncertain(mid)
    clock.advance(3600)
    app.state.events.emit("system", "warning", "Disk 100% full_test value", camera_id=None)
    # the notifier thread records "alert not sent" events asynchronously: wait, so totals cannot change mid-test
    app.state.notifier.drain()
    assert app.state.notifier.wait_idle()
    return c, mid, t0, t1


def rows(r):
    return list(csv.reader(io.StringIO(r.text)))


def test_search_matches_message_member_reason_and_id(settings, clock):
    app = build(settings, clock)
    c, mid, t0, t1 = setup(app, clock)
    q = lambda text, **kw: c.get("/api/security/events", params={"range": "all", "q": text, "page_size": 100, **kw}).json()
    assert {e["type"] for e in q("unknown")["items"]} >= {"unknown_person"}
    hold = q("rohan")["items"]  # member name inside the decision data
    assert hold and all(e["member_id"] == mid or "Rohan" in e["message"] for e in hold)
    assert q("uncertain")["total"] >= 1  # decision reason
    assert q("ROHAN")["total"] == q("rohan")["total"]  # case-insensitive
    assert q("rohan uncertain")["total"] <= q("rohan")["total"]  # words are ANDed
    ev = q("rohan")["items"][0]
    assert ev["id"] in [e["id"] for e in q(f"#{ev['id']}")["items"]]  # "#123" finds the event (and events of decision #123)
    # filters combine with the existing category and member filters
    assert all(e["type"] == "access_decision" for e in q("rohan", category="access")["items"])
    assert q("unknown", member=str(mid))["total"] == 0
    assert q("zzz-no-such-text")["total"] == 0


def test_search_text_is_data_not_sql_or_wildcards(settings, clock):
    app = build(settings, clock)
    c, *_ = setup(app, clock)
    total = c.get("/api/security/events", params={"range": "all"}).json()["total"]
    # "_" is not in this list: a literal underscore really does match types such as access_decision
    for evil in ("' OR 1=1 --", "%", "\\", "\"; DROP TABLE events; --"):
        r = c.get("/api/security/events", params={"range": "all", "q": evil})
        assert r.status_code == 200 and r.json()["total"] < total, evil
    assert c.get("/api/security/events", params={"range": "all", "q": "100%"}).json()["total"] == 1  # literal %
    assert c.get("/api/security/events", params={"range": "all", "q": "full_test"}).json()["total"] == 1  # literal _
    assert c.get("/api/security/events", params={"range": "all", "q": "x" * 101}).status_code == 422
    assert c.get("/api/security/events", params={"range": "all"}).json()["total"] == total  # table intact


def test_custom_window(settings, clock):
    app = build(settings, clock)
    c, mid, t0, t1 = setup(app, clock)
    first = c.get("/api/security/events", params={"range": "custom", "from_ts": t0 - 1, "to_ts": t0 + 600, "page_size": 100}).json()
    assert first["total"] >= 1 and all(t0 - 1 <= e["created_at"] <= t0 + 600 for e in first["items"])
    later = c.get("/api/security/events", params={"range": "custom", "from_ts": t1 - 1, "page_size": 100}).json()  # to = now
    assert all(e["created_at"] >= t1 - 1 for e in later["items"])
    s = c.get("/api/security/summary", params={"range": "custom", "from_ts": t0 - 1, "to_ts": t0 + 600}).json()
    assert s["total"] == 1 and s["suspicious"] == 1 and s["hold"] == 0
    a = c.get("/api/security/analysis", params={"range": "custom", "from_ts": t1 - 1, "to_ts": t1 + 600}).json()
    assert a["summary"]["total"] == 1
    for bad in ({"range": "custom"}, {"range": "custom", "from_ts": t1, "to_ts": t0}, {"range": "24h", "from_ts": t0},
                {"range": "custom", "from_ts": t0 - 500 * 86400, "to_ts": t0}):
        assert c.get("/api/security/events", params=bad).status_code == 422, bad


def test_csv_export_uses_every_filter(settings, clock):
    app = build(settings, clock)
    c, mid, t0, t1 = setup(app, clock)
    allr = rows(c.get("/api/security/export.csv", params={"range": "all"}))
    srch = c.get("/api/security/export.csv", params={"range": "all", "q": "rohan"})
    assert "-search-" in srch.headers["content-disposition"]
    sr = rows(srch)
    api_total = c.get("/api/security/events", params={"range": "all", "q": "rohan"}).json()["total"]
    assert len(sr) - 1 == api_total and len(sr) < len(allr)
    win = c.get("/api/security/export.csv", params={"range": "custom", "from_ts": t0 - 1, "to_ts": t0 + 600, "category": "suspicious"})
    assert win.status_code == 200 and "custom" not in win.headers["content-disposition"]
    wr = rows(win)
    api = c.get("/api/security/events", params={"range": "custom", "from_ts": t0 - 1, "to_ts": t0 + 600, "category": "suspicious", "page_size": 100}).json()
    assert len(wr) - 1 == api["total"] and {r[0] for r in wr[1:]} == {str(e["id"]) for e in api["items"]}
