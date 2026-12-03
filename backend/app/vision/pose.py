"""Head direction from SCRFD's five landmarks, for the guided multi-angle face scan.

The points are (right eye, left eye, nose tip, right mouth corner, left mouth corner) in image pixels. The picture
is rotated so the eyes are level (head roll does not matter), then:

* yaw   = horizontal offset of the nose from the face's centre line, divided by the eye distance.
          Positive: the head is turned to the person's LEFT; negative: to their RIGHT.
* pitch = how far down the nose sits between the eye line (0) and the mouth line (1). It depends on the person's
          face, so up/down are judged against the same person's front-facing value: smaller = head tilted UP,
          larger = tilted DOWN.

On a simulated 3D head (tests/test_liveness.py) 15 degrees of turn gives |yaw| ~0.15 and 10 degrees of tilt changes
pitch by ~0.10. A flat photo, however it is held (turned up to 60 degrees, tilted, rolled), stays below |yaw| 0.08,
so it cannot pass the left/right steps (they need 0.12).
These limits are not yet measured with real faces on the Windows laptop (see docs/testing.md).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

POSES = ("front", "left", "right", "up", "down")

FRONT_MAX_YAW = 0.07  # about 7 degrees
FRONT_MAX_TILT = 0.06  # front pitch vs the front-facing value, when one is known
# Before the front photo there is no personal value yet: accept only a plausible straight-ahead ratio, so a head
# tilted up or down (for example looking down at the laptop) is not taken as the front view and used as the baseline.
# Simulated head: 0.61 straight, about 0.47 / 0.76 at 15 degrees up / down. Wide on purpose: faces differ.
FRONT_PITCH_RANGE = (0.48, 0.75)
# The scan should be quick: people naturally lift or drop the chin a little while turning, and a laptop webcam sits
# below the face. So the turn and tilt limits are generous; the flat-photo margin (below) is kept.
TURN_MIN_YAW = 0.12  # about 12 degrees (a flat photo stays below 0.08)
TURN_MAX_YAW = 0.50  # about 45 degrees: beyond this the face models are unreliable
TURN_MAX_TILT = 0.18  # while turning left/right the chin may move up/down by about 18 degrees
TILT_MIN = 0.07  # about 7 degrees
TILT_MAX = 0.32  # about 30 degrees
TILT_MAX_YAW = 0.15  # while tilting up/down the head may be turned by about 15 degrees


@dataclass(frozen=True)
class Pose:
    yaw: float
    pitch: float


def estimate(kps) -> Pose | None:
    """Pose from five landmarks, or None when they are missing or not a plausible face."""
    if not kps or len(kps) < 5:
        return None
    (rx, ry), (lx, ly) = kps[0], kps[1]
    eye = math.hypot(lx - rx, ly - ry)
    if eye <= 1e-6:
        return None
    ang = math.atan2(ly - ry, lx - rx)
    c, s = math.cos(-ang), math.sin(-ang)
    pts = [(x * c - y * s, x * s + y * c) for x, y in kps[:5]]
    (rx, ry), (lx, ly), (nx, ny), (m1x, m1y), (m2x, m2y) = pts
    ex, ey = (rx + lx) / 2, (ry + ly) / 2
    mx, my = (m1x + m2x) / 2, (m1y + m2y) / 2
    if my - ey <= 1e-6:  # mouth not below the eyes: not a usable face
        return None
    return Pose(yaw=(nx - (ex + mx) / 2) / eye, pitch=(ny - ey) / (my - ey))


def classify(p: Pose, front_pitch: float | None) -> str | None:
    """'front', 'left', 'right', 'up', 'down', or None (between angles, or too far).

    Without front_pitch (the front photo is not taken yet) only 'front' and 'left'/'right' can be judged.
    """
    tilt = None if front_pitch is None else p.pitch - front_pitch
    yaw = abs(p.yaw)
    if yaw <= FRONT_MAX_YAW:
        if tilt is None and FRONT_PITCH_RANGE[0] <= p.pitch <= FRONT_PITCH_RANGE[1]:
            return "front"
        if tilt is not None and abs(tilt) <= FRONT_MAX_TILT:
            return "front"
    if TURN_MIN_YAW <= yaw <= TURN_MAX_YAW and (tilt is None or abs(tilt) <= TURN_MAX_TILT):
        return "left" if p.yaw > 0 else "right"
    if tilt is not None and TILT_MIN <= abs(tilt) <= TILT_MAX and yaw <= TILT_MAX_YAW:
        return "up" if tilt < 0 else "down"
    return None


def hint(p: Pose, target: str, front_pitch: float | None) -> str:
    """One short instruction that moves the head towards `target`."""
    label = classify(p, front_pitch)
    if label == target:
        return "Hold still…"
    tilt = None if front_pitch is None else p.pitch - front_pitch
    if target == "front":
        if abs(p.yaw) > FRONT_MAX_YAW:
            return "Turn back to face the camera"
        if front_pitch is None and p.pitch < FRONT_PITCH_RANGE[0]:
            return "Lower your chin a little and look straight at the camera"
        if front_pitch is None and p.pitch > FRONT_PITCH_RANGE[1]:
            return "Raise your chin a little and look straight at the camera"
        return "Look straight at the camera"
    if target in ("left", "right"):
        want = 1 if target == "left" else -1
        if tilt is not None and abs(tilt) > TURN_MAX_TILT:
            return ("Lower your chin a little while you turn" if tilt < 0 else "Raise your chin a little while you turn")
        if p.yaw * want > TURN_MAX_YAW:
            return f"Too far: turn back a little to your {'right' if target == 'left' else 'left'}"
        return f"Turn your head slowly to your {target}" if p.yaw * want < TURN_MIN_YAW / 2 else f"A little more to your {target}"
    # up / down
    if tilt is None:
        return "Look straight at the camera first"
    if abs(p.yaw) > TILT_MAX_YAW:
        return "Face the camera, then tilt"
    want = -1 if target == "up" else 1
    if tilt * want > TILT_MAX:
        return "Too far: tilt back a little"
    return f"Tilt your head {target} slowly" if tilt * want < TILT_MIN / 2 else f"A little more {target}"
