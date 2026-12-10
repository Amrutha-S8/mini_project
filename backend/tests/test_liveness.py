"""Stage 8 liveness: geometry of the yaw-ratio signal and AccessEngine's use of it.

The landmark tracks below are SIMULATED (pinhole camera projection of 3D points), not camera data. They show the
mechanism: a 3D head changes the ratio when it turns; a flat picture keeps it constant however it is moved.
Whether real SCRFD landmarks are steady enough is measured on the laptop (scripts/liveness_probe.py).
"""

from __future__ import annotations

import math
import random
from dataclasses import replace

import pytest

from app.access.decision import Outcome
from app.access.engine import Observation, evaluate, assess, FaceStatus
from app.access.liveness import check_liveness, landmarks, parallax
from app.config import AccessPolicy

# 3D face in head coordinates (eye distance 1.0): right eye, left eye, nose tip (in front of the face), mouth corners
HEAD = [(-0.5, 0.0, 0.0), (0.5, 0.0, 0.0), (0.0, 0.55, -0.55), (-0.35, 0.95, -0.1), (0.35, 0.95, -0.1)]
FLAT = [(x, y, 0.0) for x, y, _ in HEAD]  # the same face printed on paper / shown on a phone


def project(points, yaw_deg=0.0, pitch_deg=0.0, roll_deg=0.0, dist=8.0, shift=(0.0, 0.0), f=600.0, noise=0.0, rnd=None):
    ya, pa, ra = (math.radians(a) for a in (yaw_deg, pitch_deg, roll_deg))
    out = []
    for x, y, z in points:
        x, z = x * math.cos(ya) + z * math.sin(ya), -x * math.sin(ya) + z * math.cos(ya)
        y, z = y * math.cos(pa) - z * math.sin(pa), y * math.sin(pa) + z * math.cos(pa)
        x, y = x * math.cos(ra) - y * math.sin(ra), x * math.sin(ra) + y * math.cos(ra)
        u, v = f * (x + shift[0]) / (z + dist), f * (y + shift[1]) / (z + dist)
        if noise and rnd:
            u, v = u + rnd.gauss(0, noise), v + rnd.gauss(0, noise)
        out.append((u, v))
    return out


def spread(tracks):
    """75th-percentile nose parallax over frame pairs (what check_liveness uses)."""
    lm = [landmarks(k) for k in tracks]
    s = sorted(parallax(a, b) for i, a in enumerate(lm) for b in lm[i + 1:])
    return s[int(0.75 * (len(s) - 1))]


P = AccessPolicy(liveness="hold")


def test_real_head_turning_a_few_degrees_passes_threshold():
    rnd = random.Random(1)
    frames = [project(HEAD, yaw_deg=12 * math.sin(i / 1.3), noise=0.6, rnd=rnd) for i in range(8)]  # asked to turn ~12°
    assert spread(frames) > P.liveness_min_range * 1.5


def test_flat_picture_moved_tilted_and_scaled_stays_below_threshold():
    rnd = random.Random(2)
    for _ in range(200):
        frames = [project(FLAT, yaw_deg=rnd.uniform(-25, 25), pitch_deg=rnd.uniform(-20, 20), roll_deg=rnd.uniform(-30, 30),
                          dist=rnd.uniform(4, 9), shift=(rnd.uniform(-1, 1), rnd.uniform(-1, 1)), noise=0.6, rnd=rnd) for _ in range(8)]
        assert spread(frames) < P.liveness_min_range, "a photo must not pass"


def test_flat_picture_of_a_turned_head_is_still_flat():
    rnd = random.Random(3)
    turned = [(u * 8 / 600, v * 8 / 600, 0.0) for u, v in project(HEAD, yaw_deg=20)]  # a photo of someone looking aside, life size
    frames = [project(turned, yaw_deg=rnd.uniform(-20, 20), roll_deg=rnd.uniform(-15, 15), dist=rnd.uniform(4, 9), noise=0.6, rnd=rnd)
              for _ in range(8)]
    assert spread(frames) < P.liveness_min_range


def obs(t, yaw_deg, mid=1, sim=0.8, flat=False):
    return Observation(t, mid, sim, -1.0, True, landmarks=landmarks(project(FLAT if flat else HEAD, yaw_deg=yaw_deg)))


def test_small_faces_are_not_proven():
    far = [Observation(i * 0.3, 1, 0.8, -1.0, True, landmarks=landmarks(project(HEAD, yaw_deg=12 * math.sin(i), dist=40))) for i in range(8)]
    ok, why = check_liveness(far, 2.4, P)
    assert ok is False and "clear frames" in why


def test_check_needs_frames_and_movement():
    assert check_liveness([obs(i * 0.3, 12 * math.sin(i)) for i in range(3)], 1.0, P)[0] is False  # too few frames
    ok, why = check_liveness([obs(i * 0.3, 0.0) for i in range(8)], 2.4, P)
    assert ok is False and "flat picture" in why  # a head that does not move at all
    ok, why = check_liveness([obs(i * 0.3, 15 * math.sin(i), flat=True) for i in range(8)], 2.4, P)
    assert ok is False  # a photo swung around
    assert check_liveness([obs(i * 0.3, 12 * math.sin(i)) for i in range(8)], 2.4, P)[0] is True
    assert check_liveness([Observation(i * 0.3, 1, 0.8, -1.0, True) for i in range(8)], 2.4, P)[0] is False  # no landmarks


MEMBER = {"id": 1, "name": "Asha", "active": True, "schedule": None}


def recognized(history, now):
    a = assess(history, now, P)
    assert a.status is FaceStatus.RECOGNIZED
    return a


def test_failed_liveness_turns_allow_into_hold_only():
    from datetime import datetime

    still = [obs(i * 0.3, 0.0) for i in range(8)]
    a = recognized(still, 2.4)
    p = evaluate(a, MEMBER, datetime(2026, 11, 1, 12), True, check_liveness(still, 2.4, P))
    assert p.outcome is Outcome.HOLD and "liveness not confirmed" in p.reason
    moving = [obs(i * 0.3, 12 * math.sin(i)) for i in range(8)]
    p = evaluate(recognized(moving, 2.4), MEMBER, datetime(2026, 11, 1, 12), True, check_liveness(moving, 2.4, P))
    assert p.outcome is Outcome.ALLOW
    # liveness never creates an ALLOW: an unknown face waits for the homeowner (HOLD) even when "live"
    unknown = [Observation(i * 0.3, None, 0.1, -1.0, True, landmarks=obs(0, 12 * math.sin(i)).landmarks) for i in range(8)]
    p = evaluate(assess(unknown, 2.4, P), None, datetime(2026, 11, 1, 12), True, (True, "moving"))
    assert p.outcome is Outcome.HOLD


def test_engine_applies_liveness_only_when_enabled(settings, clock):
    from app.main import create_app
    from conftest import FakeAnalyzer
    from fastapi.testclient import TestClient

    for mode, expect in (("off", "ALLOW"), ("hold", "HOLD")):
        s = replace(settings, policy=replace(settings.policy, liveness=mode), db_path=settings.data_dir / f"{mode}.db")
        app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
        with TestClient(app) as c:
            mid = c.post("/api/members", json={"name": "Asha", "relation": "family"}, headers={"Authorization": "Bearer test-admin-token"}).json()["id"]
            history, decision = [], None
            for _ in range(12):  # 3.6 s: longer than the liveness window, so the engine must have decided
                clock.advance(0.3)
                history.append(Observation(clock(), mid, 0.8, -1.0, True, landmarks=obs(0, 10.0, flat=True).landmarks))  # a photo
                _, d = app.state.engine.decide("front-door", 1, list(history))
                decision = decision or d
            assert decision.outcome.value == expect, mode
            assert c.get("/api/door").json()["state"] == ("UNLOCKED" if expect == "ALLOW" else "LOCKED")
            clock.advance(60)


def test_liveness_setting_is_validated(monkeypatch):
    from app import config

    monkeypatch.setattr(config, "_load_dotenv", lambda path: None)  # never read the real backend/.env in tests
    load_settings = config.load_settings
    monkeypatch.setenv("SHS_LIVENESS", "maybe")
    with pytest.raises(ValueError):
        load_settings()


def test_engine_waits_for_the_liveness_window_then_decides(settings, clock):
    """Regression: the engine decides after 3 frames; with liveness on it must wait for the 6-frame window."""
    from app.main import create_app
    from conftest import FakeAnalyzer
    from fastapi.testclient import TestClient

    s = replace(settings, policy=replace(settings.policy, liveness="hold"))
    app = create_app(s, analyzer_factory=lambda s: (FakeAnalyzer(), None), clock=clock, background=False)
    with TestClient(app) as c:
        mid = c.post("/api/members", json={"name": "Asha", "relation": "family"}, headers={"Authorization": "Bearer test-admin-token"}).json()["id"]

        def run(track, lm_for):
            history = []
            for i in range(14):
                clock.advance(0.3)
                history.append(Observation(clock(), mid, 0.8, -1.0, True, landmarks=lm_for(i)))
                _, d = app.state.engine.decide("front-door", track, list(history))
                if d:
                    return i + 1, d
            return None, None

        n, d = run(1, lambda i: obs(0, 12 * math.sin(i / 1.3)).landmarks)  # turning head
        assert d.outcome is Outcome.ALLOW and n >= 6, (n, d.reason)
        clock.advance(60)
        n, d = run(2, lambda i: obs(0, 10.0, flat=True).landmarks)  # photo
        assert d.outcome is Outcome.HOLD and "liveness not confirmed" in d.reason and n * 0.3 >= s.policy.liveness_window_s
        assert c.get("/api/door").json()["state"] == "LOCKED"
        clock.advance(60)
        # unknown faces are never delayed by liveness: an approval request (HOLD) at once
        history, d = [], None
        for i in range(4):
            clock.advance(0.3)
            history.append(Observation(clock(), None, 0.1, -1.0, True, landmarks=obs(0, 12 * math.sin(i)).landmarks))
            _, d = app.state.engine.decide("front-door", 3, list(history))
            if d:
                break
        assert d.outcome is Outcome.HOLD
