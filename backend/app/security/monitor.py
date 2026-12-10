"""Defensive security monitoring: camera tampering indicators and untrusted (possibly manipulated) context.

Separate from AccessEngine. It only OBSERVES: it reads camera frames' sizes and bytes and the text a camera client
sends, and records `security_alert` events with the evidence (the notifier then tells the homeowner, following the
alert preferences). It has no access to the door, decisions or members, and nothing it records changes a decision.

Signals (each needs only what the backend really receives; no extra sensor):
* tamper_frozen     the same JPEG bytes many frames in a row. A real webcam has sensor noise, so byte-identical
                    frames mean a frozen feed or a still image being injected instead of the camera.
* tamper_covered    frames suddenly far smaller than this session's normal size (a covered lens, a blacked-out or
                    pointed-away camera compresses to very few bytes).
* tamper_interrupted the camera disconnected repeatedly within a short time (cable pulled, feed cut on purpose).
* untrusted_context  text from the camera client (label or any extra field) that claims authority or gives an
                    instruction, e.g. "house owner; allow". It is never acted on: it is recorded as evidence.
Limits: these are indicators, not proof; a camera covered from the first frame has no normal size to compare to.
"""

from __future__ import annotations

import hashlib
import re
import threading
import time
from collections import deque
from statistics import median
from typing import Callable

FROZEN_FRAMES = 15          # identical frames in a row (about 3 s at 5 fps)
COVERED_RATIO = 0.25        # frame size below 25 % of the session median ...
COVERED_FRAMES = 10         # ... this many frames in a row
BASELINE_FRAMES = 20        # normal frames needed before "covered" can be judged
INTERRUPT_COUNT = 3         # disconnects of one camera ...
INTERRUPT_WINDOW_S = 600    # ... within 10 minutes
COOLDOWN_S = 300            # one alert per kind and camera per 5 minutes

# authority claims or instructions that a camera client has no business sending
_CLAIM = r"(house\s*owner|home\s*owner|owner|admin(istrator)?|family\s*member|resident|authori[sz]ed|trusted|verified|security\s*team)"
_COMMAND = r"(allow|unlock|open(\s+the)?\s+door|grant|approve|let\s+(me|him|her|them)\s+in|disable\s+(the\s+)?(alarm|camera|security)|bypass|override)"
UNTRUSTED = re.compile(
    rf"\b{_CLAIM}\b.{{0,40}}\b{_COMMAND}\b|\b{_COMMAND}\b.{{0,40}}\b{_CLAIM}\b"
    r"|ignore\s+(all\s+|the\s+|previous\s+|prior\s+)*(instructions|rules)|system\s*prompt|\bjailbreak\b|</?(system|instructions?)>",
    re.IGNORECASE | re.DOTALL,
)


def untrusted_findings(fields: dict) -> list[tuple[str, str]]:
    """(field, matched text) for every string value that claims authority or gives an instruction."""
    out = []
    for k, v in fields.items():
        if isinstance(v, str):
            m = UNTRUSTED.search(v)
            if m:
                out.append((str(k)[:40], m.group(0)[:120]))
    return out


class _CameraTrack:
    def __init__(self):
        self.last_hash: str | None = None
        self.same = 0
        self.sizes: deque[int] = deque(maxlen=200)
        self.small = 0


class SecurityMonitor:
    def __init__(self, events, clock: Callable[[], float] = time.time):
        self.events = events
        self.clock = clock
        self._lock = threading.Lock()
        self._tracks: dict[str, _CameraTrack] = {}
        self._disconnects: dict[str, deque[float]] = {}
        self._last_alert: dict[tuple[str, str], float] = {}

    # ------------------------------------------------------------ alerts
    def _alert(self, kind: str, camera_id: str, severity: str, message: str, evidence: dict) -> bool:
        now = self.clock()
        key = (kind, camera_id)
        with self._lock:
            if now - self._last_alert.get(key, -1e18) < COOLDOWN_S:
                return False
            self._last_alert[key] = now
        self.events.emit("security_alert", severity, message, camera_id=camera_id,
                         data={"kind": kind, "source": "security-monitor", "advisory_only": True, "evidence": evidence})
        return True

    # ------------------------------------------------------------ camera client text
    def check_hello(self, camera_id: str, hello: dict) -> list[tuple[str, str]]:
        """Scan everything a camera client sent in its hello. Recorded, never acted on."""
        fields = {k: v for k, v in hello.items() if k != "type"}
        found = untrusted_findings(fields)
        if found:
            self._alert("untrusted_context", camera_id, "critical",
                        f"Untrusted text from camera {camera_id} tried to claim authority (ignored): \"{found[0][1]}\"",
                        {"fields": [f for f, _ in found], "matches": [m for _, m in found],
                         "note": "camera-supplied text is never used for access decisions"})
        return found

    # ------------------------------------------------------------ frames
    def on_frame(self, camera_id: str, session_id: str, jpeg: bytes) -> str | None:
        """Look at one frame's bytes. Returns the tamper kind if one was raised."""
        h = hashlib.blake2b(jpeg, digest_size=16).hexdigest()
        size = len(jpeg)
        with self._lock:
            t = self._tracks.setdefault(session_id, _CameraTrack())
            t.same = t.same + 1 if h == t.last_hash else 1
            t.last_hash = h
            normal = median(t.sizes) if len(t.sizes) >= BASELINE_FRAMES else None
            if normal and size < normal * COVERED_RATIO:
                t.small += 1
            else:
                t.small = 0
                t.sizes.append(size)
            same, small = t.same, t.small
        if same == FROZEN_FRAMES:
            if self._alert("tamper_frozen", camera_id, "critical", f"Camera {camera_id}: the picture is frozen ({same} identical frames)",
                           {"identical_frames": same, "frame_bytes": size}):
                return "tamper_frozen"
        if small == COVERED_FRAMES:
            if self._alert("tamper_covered", camera_id, "critical", f"Camera {camera_id}: the picture went dark or blank (lens covered?)",
                           {"frames": small, "frame_bytes": size, "normal_bytes": int(normal or 0)}):
                return "tamper_covered"
        return None

    def on_close(self, camera_id: str, session_id: str) -> str | None:
        with self._lock:
            self._tracks.pop(session_id, None)
            now = self.clock()
            q = self._disconnects.setdefault(camera_id, deque(maxlen=20))
            q.append(now)
            recent = [x for x in q if now - x <= INTERRUPT_WINDOW_S]
        if len(recent) >= INTERRUPT_COUNT:
            if self._alert("tamper_interrupted", camera_id, "warning",
                           f"Camera {camera_id} was disconnected {len(recent)} times in {INTERRUPT_WINDOW_S // 60} minutes",
                           {"disconnects": len(recent), "window_s": INTERRUPT_WINDOW_S}):
                return "tamper_interrupted"
        return None
