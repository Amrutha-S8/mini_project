"""Passive liveness check from SCRFD's five facial landmarks (no extra model): planar parallax.

A printed photo or a phone screen is flat. Between any two frames, all points of a flat object move by one
plane-to-plane mapping (a homography), however the picture is moved, tilted, rotated or brought closer. Four points
(both eyes, both mouth corners) fix that homography; for a flat face it then predicts the fifth point, the nose,
exactly (up to landmark noise). A real head is not flat: the nose sits in front of the eye-mouth plane, so when the
head turns or nods even a few degrees the nose lands away from the prediction ("parallax").

Score = 75th percentile of the nose prediction error over all frame pairs in the window, divided by the eye
distance (a percentile, so one noisy frame cannot pass a photo). Pass when it reaches `liveness_min_range` with at
least `liveness_frames` usable frames in `liveness_window_s` seconds. The person is asked to turn their head
(about 10-15°). In a simulation with landmark noise up to 1 px, photos scored at most 0.065 and turning heads at
least 0.11; the default 0.08 sits between them. Real webcam noise must be measured before switching it on.

Limits (honest): it does NOT stop a video replay of the member moving their head, a 3D mask, or a photo bent
around a curve. Someone standing perfectly still also fails and gets HOLD (safe, needs the homeowner). Landmark
noise on a real webcam is unknown, so the threshold must be measured: scripts/liveness_probe.py. Off by default.

AccessEngine applies the result: failed or unproven liveness turns an automatic ALLOW into HOLD. Never the reverse.
"""

from __future__ import annotations

import math

Pt = tuple[float, float]
MIN_EYE_PX = 25.0


def landmarks(kps) -> tuple[Pt, ...] | None:
    if not kps or len(kps) < 5:
        return None
    return tuple((float(x), float(y)) for x, y in kps[:5])


def _solve(a: list[list[float]], b: list[float]) -> list[float] | None:
    n = len(b)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(m[r][c]))
        if abs(m[p][c]) < 1e-12:
            return None
        m[c], m[p] = m[p], m[c]
        for r in range(n):
            if r != c:
                f = m[r][c] / m[c][c]
                m[r] = [x - f * y for x, y in zip(m[r], m[c])]
    return [m[i][n] / m[i][i] for i in range(n)]


def homography(src: list[Pt], dst: list[Pt]) -> list[float] | None:
    """H (h33 = 1) mapping 4 source points exactly onto 4 destination points."""
    a, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        b.append(u)
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        b.append(v)
    h = _solve(a, b)
    return None if h is None else h + [1.0]


def _apply(h: list[float], p: Pt) -> Pt | None:
    x, y = p
    w = h[6] * x + h[7] * y + h[8]
    if abs(w) < 1e-12:
        return None
    return ((h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w)


def parallax(a: tuple[Pt, ...], b: tuple[Pt, ...]) -> float | None:
    """Nose prediction error from frame a to frame b (planar model on eyes + mouth corners) / eye distance in b."""
    idx = (0, 1, 3, 4)
    h = homography([a[i] for i in idx], [b[i] for i in idx])
    if h is None:
        return None
    pred = _apply(h, a[2])
    eye = math.dist(b[0], b[1])
    if pred is None or eye < 1e-6:
        return None
    return math.dist(pred, b[2]) / eye


def liveness_pending(history, now: float, policy) -> bool:
    """True while the track is younger than the liveness window: an ALLOW waits instead of becoming HOLD at once
    (the engine otherwise decides after 3 frames, before 6 frames of movement can exist)."""
    seen = [o.ts for o in history if o.quality_ok]
    return bool(seen) and now - min(seen) < policy.liveness_window_s


def check_liveness(history, now: float, policy) -> tuple[bool, str]:
    frames = [o.landmarks for o in history if o.quality_ok and o.landmarks and now - o.ts <= policy.liveness_window_s
              and math.dist(o.landmarks[0], o.landmarks[1]) >= MIN_EYE_PX]  # small faces: landmark noise would dominate
    if len(frames) < policy.liveness_frames:
        return False, f"need {policy.liveness_frames} clear frames, have {len(frames)}"
    scores = [s for i in range(len(frames)) for j in range(i + 1, len(frames)) if (s := parallax(frames[i], frames[j])) is not None]
    scores.sort()
    best = scores[int(0.75 * (len(scores) - 1))] if scores else 0.0
    if best < policy.liveness_min_range:
        return False, f"face moved like a flat picture (parallax {best:.3f} < {policy.liveness_min_range:.3f}); turn your head slightly"
    return True, f"3D head movement seen (parallax {best:.3f})"
