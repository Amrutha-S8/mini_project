"""TEST DATA ONLY. Fills a throw-away database for the Security Events browser test.

The records are produced by the real AccessEngine, EventLog, Notifier and SecurityAnalyzer, fed with
SCRIPTED recognizer observations instead of a camera (no face model runs here). Never point this at a real
data directory: it refuses to run unless the data dir name contains "test".

    SHS_DATA_DIR=/tmp/shs-test-x SHS_HOLD_TIMEOUT_S=600 python tests/seed_security_events.py [snapshot.jpg]
"""

from __future__ import annotations

import os
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ["SHS_NO_AUTOAPP"] = "1"

from app.access.decision import Outcome  # noqa: E402
from app.access.engine import Observation  # noqa: E402
from app.config import load_settings  # noqa: E402
from app.main import create_app  # noqa: E402


class Clock:
    def __init__(self, t: float):
        self.t = t

    def __call__(self) -> float:
        return self.t


def main() -> None:
    settings = load_settings()
    if "test" not in settings.data_dir.name:
        raise SystemExit(f"refusing to seed {settings.data_dir}: the data dir name must contain 'test'")
    snapshot = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else None
    now = time.time()
    clock = Clock(now - 2 * 3600)
    app = create_app(settings, analyzer_factory=lambda s: (None, "seed script: no camera"), clock=clock, background=False)
    st = app.state
    track = [0]

    def face(member_id, similarity, frames=4):
        track[0] += 1
        hist, out = [], None
        for _ in range(frames):
            clock.t += 0.2
            hist.append(Observation(clock.t, member_id, similarity, -1.0, True))
            _, d = st.engine.decide("front_door", track[0], list(hist))
            out = out or d
        clock.t += 1
        return out

    def unknown():
        d = face(None, 0.11 + 0.03 * (track[0] % 3))
        name = None
        if snapshot:
            st.settings.snapshots_dir.mkdir(parents=True, exist_ok=True)
            name = f"unknown-{int(clock.t)}-test{track[0]}.jpg"
            (st.settings.snapshots_dir / name).write_bytes(snapshot)
        # what CameraService records for the same tracked face
        st.events.emit("unknown_person", "critical", "Unknown person detected", camera_id="front_door",
                       data={"track_id": track[0], "similarity": d.similarity, "reason": "no enrolled member matched"}, snapshot=name)
        return d

    db = st.db
    amrutha = db.create_member("Amrutha S", "Self (Homeowner)", None)
    rohan = db.create_member("Rohan S", "Brother", None)
    sneha = db.create_member("Sneha R", "Sister", None)

    # twelve earlier days, in time order (fixed pattern, no randomness)
    limit = now - 2.5 * 3600
    today = datetime.fromtimestamp(now).replace(hour=0, minute=0, second=0, microsecond=0)

    def at(day: int, hh: int, mm: int) -> bool:
        t = (today - timedelta(days=day)).replace(hour=hh, minute=mm).timestamp()
        if t >= limit or t < clock.t:
            return False
        clock.t = t
        return True

    clock.t = (today - timedelta(days=13)).timestamp()
    for k in range(12, 0, -1):
        if k == 2:
            for mm in (10, 11, 13):  # night-time burst of unknown faces
                if at(k, 1, mm):
                    unknown()
        if k % 5 and at(k, 8, 5 + (k % 4) * 7):
            face(amrutha["id"], 0.79)
        if k % 2 == 0 and at(k, 13, 10):
            face(sneha["id"], 0.74)
        if k == 3 and at(k, 13, 40):
            face(sneha["id"], 0.41)  # HOLD nobody answers
            clock.t += settings.policy.hold_timeout_s + 1
            st.engine.expire_holds()
        if k != 6 and at(k, 18, 20 + (k % 3) * 15):
            face(rohan["id"], 0.82)
        if k == 5 and at(k, 18, 55):
            h = face(rohan["id"], 0.43)  # uncertain -> approved
            clock.t += 30
            st.engine.resolve_hold(h.id, Outcome.ALLOW, actor="homeowner")
        if k == 8 and at(k, 22, 45):
            unknown()
    clock.t = max(clock.t, now - 2 * 3600)

    for m in (amrutha, rohan, sneha):  # family arriving
        face(m["id"], 0.78)
        clock.t += 600
    for _ in range(4):  # an unknown face tries four times in two minutes
        unknown()
        clock.t += 35
    clock.t += 900
    hold = face(rohan["id"], 0.43)  # uncertain -> HOLD, approved by the homeowner
    clock.t += 20
    st.engine.resolve_hold(hold.id, Outcome.ALLOW, actor="homeowner")
    clock.t += 1200
    face(sneha["id"], 0.41)  # uncertain -> HOLD nobody answers -> expires
    clock.t += settings.policy.hold_timeout_s + 1
    st.engine.expire_holds()
    clock.t += 600
    st.engine.manual_unlock("homeowner", "letting the plumber in")
    clock.t += 300
    unknown()  # one more unknown face, alone
    clock.t = max(clock.t, now - 240)
    face(amrutha["id"], 0.81)
    clock.t = now - 90
    face(rohan["id"], 0.42)  # pending HOLD for the browser test (approve)
    clock.t = now - 60
    face(sneha["id"], 0.44)  # pending HOLD for the browser test (deny)
    st.notifier.drain()
    db.close()
    print("seeded", settings.db_path)


if __name__ == "__main__":
    main()
