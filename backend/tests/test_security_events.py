"""Page 4 - Security Events: feed, filters, export, HOLD resolution, advisory analysis and its security boundary.

Decisions are produced by the real AccessEngine from scripted recognizer observations (no camera needed).
"""

from __future__ import annotations

import ast
import csv
import io
import time
from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.access.engine import Observation
from app.main import create_app
from conftest import Clock, FakeAnalyzer, remote

ADMIN = {"Authorization": "Bearer test-admin-token"}
SECURITY_DIR = Path(__file__).resolve().parent.parent / "app" / "security"


def local_ts(y, mo, d, h, mi=0) -> float:
    return datetime(y, mo, d, h, mi).timestamp()


@pytest.fixture
def clock():
    return Clock(local_ts(2026, 11, 20, 14, 0))  # a weekday afternoon, local time


def build(settings, clock, transport=None):
    kw = {"notifier_transport": transport} if transport else {}
    return create_app(settings, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False, **kw)


@pytest.fixture
def app(settings, clock):
    return build(settings, clock)


@pytest.fixture
def client(app):
    with TestClient(app) as c:
        yield c


class Driver:
    """Feeds observations for one tracked face to AccessEngine.decide(), like the camera pipeline does."""

    def __init__(self, app, clock):
        self.engine, self.events, self.clock, self.track = app.state.engine, app.state.events, clock, 0

    def face(self, member_id, similarity, second=-1.0, frames=4):
        self.track += 1
        history, decision = [], None
        for _ in range(frames):
            self.clock.advance(0.2)
            history.append(Observation(self.clock(), member_id, similarity, second, True))
            _, d = self.engine.decide("front_door", self.track, list(history))
            decision = decision or d
        self.clock.advance(1.0)
        return decision

    def unknown(self):
        decision = self.face(None, 0.12)
        # what CameraService emits for the same tracked face (with its snapshot in the real pipeline)
        self.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front_door",
                         data={"track_id": self.track, "similarity": 0.12, "reason": "no enrolled member matched in 3 frames"})
        return decision

    def uncertain(self, member_id):
        return self.face(member_id, 0.42)

    def member(self, member_id):
        return self.face(member_id, 0.81)


def member(app, name="Rohan S", **fields):
    m = app.state.db.create_member(name, "Brother", None)
    if fields:
        app.state.db.update_member(m["id"], **fields)
    return m


def events(client, **params):
    r = client.get("/api/security/events", params=params)
    assert r.status_code == 200, r.text
    return r.json()


# ---------------------------------------------------------------- feed and filters

def test_categories_and_member_filter(app, client, clock):
    d = Driver(app, clock)
    rohan = member(app)
    assert d.member(rohan["id"]).outcome.value == "ALLOW"
    assert d.unknown().outcome.value == "HOLD"  # unknown visitor: waits for the homeowner
    assert d.uncertain(rohan["id"]).outcome.value == "HOLD"

    access = events(client, category="access")["items"]
    assert [e["data"]["outcome"] for e in access] == ["HOLD", "HOLD", "ALLOW"]
    assert access[0]["hold_state"] == "pending"

    suspicious = events(client, category="suspicious")["items"]
    assert any(e["type"] == "access_decision" and e["data"]["outcome"] == "HOLD" and e["data"]["member_id"] is None for e in suspicious)
    assert not any(e["type"] == "access_decision" and e["data"]["outcome"] == "ALLOW" for e in suspicious)

    mine = events(client, category="access", member=str(rohan["id"]))["items"]
    assert {e["data"]["outcome"] for e in mine} == {"ALLOW", "HOLD"}
    unknown = events(client, category="access", member="unknown")["items"]
    assert [e["data"]["outcome"] for e in unknown] == ["HOLD"]

    # alerts: the uncertain HOLD (warning) and the unknown visitor's request (critical), but not the ALLOW
    alerts = events(client, category="alerts")["items"]
    sev = sorted(e["severity"] for e in alerts if e["type"] == "access_decision")
    assert {e["data"]["outcome"] for e in alerts if e["type"] == "access_decision"} == {"HOLD"} and sev == ["critical", "warning"]

    # per-track camera chatter is not part of the feed
    assert not any(e["type"] in ("face_detected", "member_recognized") for e in events(client, page_size=100)["items"])


def test_notification_history_links_to_the_alert(app, client, clock):
    d = Driver(app, clock)
    d.unknown()
    app.state.notifier.drain()
    for _ in range(40):  # the notifier's worker thread may have taken the alert first
        notes = events(client, category="notifications")["items"]
        if notes:
            break
        time.sleep(0.05)
    assert notes and notes[0]["type"] == "notification_not_configured"  # never silently dropped
    assert notes[0]["for_message"].startswith("HOLD: unknown person")  # the alert is AccessEngine's approval request


def test_pagination_range_and_validation(app, client, clock):
    d = Driver(app, clock)
    rohan = member(app)
    for _ in range(9):
        d.member(rohan["id"])
        clock.advance(15)
    p1 = events(client, category="access", page=1, page_size=7)
    p2 = events(client, category="access", page=2, page_size=7)
    assert p1["total"] == 9 and len(p1["items"]) == 7 and len(p2["items"]) == 2
    assert {e["id"] for e in p1["items"]}.isdisjoint({e["id"] for e in p2["items"]})

    clock.advance(2 * 86400)
    assert events(client, category="access", range="24h")["total"] == 0
    assert events(client, category="access", range="7d")["total"] == 9

    for bad in ({"range": "1y"}, {"category": "everything"}, {"member": "1 OR 1=1"}):
        assert client.get("/api/security/events", params=bad).status_code == 422


def test_summary_counts_match_access_stats(app, client, clock):
    d = Driver(app, clock)
    rohan = member(app)
    d.member(rohan["id"]); d.unknown(); d.uncertain(rohan["id"])
    s = client.get("/api/security/summary", params={"range": "24h"}).json()
    assert (s["total"], s["authorized"], s["suspicious"], s["hold"], s["denied"], s["pending_holds"]) == (3, 1, 1, 1, 0, 2)
    old = client.get("/api/access/stats", params={"range": "today"}).json()
    assert old["total"] == 3 and old["authorized"] == 1


def test_export_csv_neutralises_formulas(app, client, clock):
    d = Driver(app, clock)
    evil = member(app, name="=HYPERLINK(1)")
    d.member(evil["id"])
    r = client.get("/api/security/export.csv", params={"category": "access"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    rows = list(csv.reader(io.StringIO(r.text)))
    assert rows[0][:4] == ["id", "time", "type", "severity"]
    assert rows[1][6] == "'=HYPERLINK(1)" and rows[1][4] == "ALLOW"


# ---------------------------------------------------------------- HOLD resolution and detail

def test_hold_resolution_shows_in_detail_chain(app, client, clock):
    d = Driver(app, clock)
    rohan = member(app)
    hold = d.uncertain(rohan["id"])
    hold_event = events(client, category="access")["items"][0]
    assert hold_event["decision_id"] == hold.id

    assert remote(client).post(f"/api/access/holds/{hold.id}/resolve", json={"action": "ALLOW"}).status_code == 401  # admin only
    r = client.post(f"/api/access/holds/{hold.id}/resolve", json={"action": "ALLOW"}, headers=ADMIN)
    assert r.status_code == 200 and r.json()["kind"] == "MANUAL"

    det = client.get(f"/api/security/events/{hold_event['id']}").json()
    assert det["decision"]["hold_state"] == "resolved"
    assert [c["outcome"] for c in det["chain"]] == ["HOLD", "ALLOW"]
    assert det["door"] and det["door"][0]["data"]["state"] == "UNLOCKED"
    assert client.get("/api/security/events/999999").status_code == 404


def test_unknown_person_detail_links_decision_and_finding(app, client, clock):
    d = Driver(app, clock)
    for _ in range(3):  # three separate visits (each its own approval request)
        d.unknown()
        clock.advance(40)
    cam = events(client, category="suspicious", page_size=50)["items"]
    unknown_event = next(e for e in cam if e["type"] == "unknown_person")
    det = client.get(f"/api/security/events/{unknown_event['id']}").json()
    assert det["decision"]["outcome"] == "HOLD"
    assert any(f["kind"] == "repeated_denied" for f in det["findings"])


# ---------------------------------------------------------------- analysis

def test_repeated_failed_attempts_flagged_once_and_explained(app, client, clock):
    d = Driver(app, clock)
    for _ in range(4):
        d.unknown()
        clock.advance(30)
    a = client.get("/api/security/analysis", params={"range": "24h"}).json()
    assert a["advisory_only"] is True and a["threat_level"] == "high"
    f = a["findings"][0]
    assert f["kind"] == "repeated_denied" and f["count"] == 4
    assert "4 access attempts by unrecognised faces were not let in" in f["explanation"]
    assert "below the 0.35" in f["explanation"] and f["recommendation"]
    assert len(f["evidence_events"]) == 4
    opened = client.get(f"/api/security/events/{f['evidence_events'][0]}").json()
    assert opened["decision"]["id"] == f["decision_ids"][0]

    alerts = events(client, category="suspicious", page_size=50)["items"]
    flagged = [e for e in alerts if e["type"] == "security_alert"]
    assert len(flagged) == 1, "a growing burst is reported once"
    assert flagged[0]["severity"] == "critical" and flagged[0]["data"]["kind"] == "repeated_denied"


def test_two_unknown_attempts_are_not_a_burst(app, client, clock):
    d = Driver(app, clock)
    d.unknown(); clock.advance(30); d.unknown()
    kinds = [f["kind"] for f in client.get("/api/security/analysis").json()["findings"]]
    assert "repeated_denied" not in kinds


def test_repeated_hold_and_night_unknown(settings):
    clock = Clock(local_ts(2026, 11, 21, 2, 10))  # 02:10 local
    app = build(settings, clock)
    with TestClient(app) as client:
        d = Driver(app, clock)
        rohan = member(app)
        for _ in range(3):
            d.uncertain(rohan["id"])
            clock.advance(40)
        d.unknown()
        kinds = {f["kind"]: f for f in client.get("/api/security/analysis").json()["findings"]}
        assert kinds["repeated_hold"]["severity"] == "medium" and "Rohan S" in kinds["repeated_hold"]["explanation"]
        assert kinds["night_unknown"]["severity"] == "medium" and "02:1" in kinds["night_unknown"]["explanation"]


def test_unusual_access_time(settings):
    clock = Clock(local_ts(2026, 11, 1, 8, 30))
    app = build(settings, clock)
    with TestClient(app) as client:
        d = Driver(app, clock)
        rohan = member(app)
        for day in range(12):  # twelve mornings around 08:30
            clock.t = local_ts(2026, 11, 1 + day, 8, 30)
            d.member(rohan["id"])
        clock.t = local_ts(2026, 11, 13, 8, 40)
        d.member(rohan["id"])  # usual time: not flagged
        clock.t = local_ts(2026, 11, 14, 3, 5)
        d.member(rohan["id"])  # 03:05: unusual
        found = [f for f in client.get("/api/security/analysis").json()["findings"] if f["kind"] == "unusual_time"]
        assert len(found) == 1 and "03:05" in found[0]["explanation"] and "08:00" in found[0]["explanation"]


def test_denied_registered_member_explained(app, client, clock):
    d = Driver(app, clock)
    m = member(app, active=0)
    d.member(m["id"]); clock.advance(30); d.member(m["id"])
    f = next(f for f in client.get("/api/security/analysis").json()["findings"] if f["kind"] == "member_denied")
    assert f["severity"] == "medium" and "deactivated" in f["explanation"]


def test_high_alert_is_sent_to_homeowner(make_settings, clock):
    sent = []

    def transport(method, url, body, headers):
        if method == "POST":
            sent.append(body["message"])
        return 201, '{"data": {"success": true, "smsBatchId": "1"}}'

    s = make_settings(textbee_api_key="tbk_live_9f3c2a1b7d6e5f4a3b2c1d0e", homeowner_phone="+919999999999")
    app = build(s, clock, transport)
    with TestClient(app):
        d = Driver(app, clock)
        for _ in range(3):
            d.unknown()
            clock.advance(30)
        app.state.notifier.drain()
        for _ in range(40):
            if any("failed" in m.lower() for m in sent if "alert" in m.lower()):
                break
            time.sleep(0.05)
    assert any("Smart Home Security alert" in m for m in sent), sent


# ---------------------------------------------------------------- security boundary

def test_analysis_never_changes_access_state(app, client, clock):
    d = Driver(app, clock)
    for _ in range(3):
        d.unknown()
        clock.advance(30)
    db = app.state.db
    before = (db.one("SELECT COUNT(*) AS n FROM access_decisions")["n"], app.state.door.snapshot()["state"])
    for rng in ("24h", "7d", "30d", "all"):
        client.get("/api/security/analysis", params={"range": rng})
        client.get("/api/security/summary", params={"range": rng})
    app.state.analyzer.on_event({"type": "access_decision", "id": 0})
    after = (db.one("SELECT COUNT(*) AS n FROM access_decisions")["n"], app.state.door.snapshot()["state"])
    assert before == after == (3, "LOCKED")


def test_security_package_cannot_decide_or_unlock():
    forbidden_modules = {"app.access.engine", "app.access.door", "app.access.decision", "app.camera"}
    for path in SECURITY_DIR.glob("*.py"):
        src = path.read_text()
        tree = ast.parse(src)
        for node in ast.walk(tree):
            if isinstance(node, ast.ImportFrom) and node.module:
                mod = node.module
                resolved = "app." + mod.lstrip(".") if node.level else mod
                if node.level == 2:
                    resolved = "app." + mod
                assert resolved not in forbidden_modules and not any(resolved.endswith(m.split("app.")[1]) for m in forbidden_modules), \
                    f"{path.name} imports {mod}"
            if isinstance(node, ast.Attribute):
                assert node.attr not in ("unlock", "manual_unlock", "resolve_hold", "_issue", "decide"), f"{path.name} uses .{node.attr}"
        assert "INSERT INTO access_decisions" not in src and "UPDATE access_decisions" not in src


def test_security_routes_are_read_only(app):
    for route in app.routes:
        path = getattr(route, "path", "")
        if path.startswith("/api/security"):
            assert route.methods <= {"GET", "HEAD"}, f"{path} allows {route.methods}"
    unlock_paths = [getattr(r, "path", "") for r in app.routes if "unlock" in getattr(r, "path", "")]
    assert unlock_paths == ["/api/access/manual-unlock"]
