"""Measure the liveness score on YOUR webcam before turning SHS_LIVENESS=hold on. Needs the face models.

    python scripts/liveness_probe.py              # camera 0
    python scripts/liveness_probe.py --camera 1

Four 8-second phases, prompted in the terminal:
  1. real face, turn your head slowly left and right (about 15°)
  2. real face, keep still
  3. a printed photo of an enrolled member, moved and tilted in front of the camera
  4. the same face on a phone screen, moved and tilted
For each phase it prints the 3-second-window scores the backend would compute. Liveness works on this camera only
if every phase-1 window is clearly above every phase-3/4 window. Paste the output into the conversation.
"""

from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.access.engine import Observation  # noqa: E402
from app.access.liveness import MIN_EYE_PX, check_liveness, landmarks, parallax  # noqa: E402
from app.config import load_settings  # noqa: E402
from app.vision.runtime import load_analyzer  # noqa: E402

PHASES = ("turn your head slowly left and right", "keep still, look at the camera",
          "hold up a PRINTED PHOTO of a face, move and tilt it", "show a face on a PHONE SCREEN, move and tilt it")


def score(frames: list) -> float | None:
    s = sorted(p for i, a in enumerate(frames) for b in frames[i + 1:] if (p := parallax(a, b)) is not None)
    return s[int(0.75 * (len(s) - 1))] if s else None


def main() -> None:
    import cv2

    ap = argparse.ArgumentParser()
    ap.add_argument("--camera", type=int, default=0)
    ap.add_argument("--seconds", type=float, default=8.0)
    a = ap.parse_args()
    settings = load_settings()
    analyzer, reason = load_analyzer(settings)
    if analyzer is None:
        raise SystemExit(f"face models not available: {reason}")
    cap = cv2.VideoCapture(a.camera)
    if not cap.isOpened():
        raise SystemExit("cannot open the camera")
    p = settings.policy
    print(f"threshold now: SHS_LIVENESS_MIN_RANGE={p.liveness_min_range}, window {p.liveness_window_s} s, {p.liveness_frames} frames\n")
    results = {}
    for name in PHASES:
        input(f"Next: {name}. Press Enter to start ({a.seconds:.0f} s)...")
        hist, scores, end = [], [], time.time() + a.seconds
        while time.time() < end:
            ok, img = cap.read()
            if not ok:
                continue
            fa = analyzer.analyze_image(img, max_faces=1)
            if not fa.faces or not fa.faces[0].quality_ok:
                continue
            lm = landmarks(fa.faces[0].kps)
            now = time.time()
            hist.append(Observation(now, 1, 0.9, -1.0, True, landmarks=lm))
            win = [o.landmarks for o in hist if now - o.ts <= p.liveness_window_s]
            if len(win) >= p.liveness_frames:
                scores.append(score(win))
        passed = check_liveness(hist, time.time(), p)
        eye = sum(((o.landmarks[0][0] - o.landmarks[1][0]) ** 2 + (o.landmarks[0][1] - o.landmarks[1][1]) ** 2) ** 0.5 for o in hist) / max(1, len(hist))
        s = sorted(x for x in scores if x is not None)
        results[name] = s
        print(f"  frames {len(hist)}, eye distance {eye:.0f} px (min {MIN_EYE_PX:.0f}), window scores "
              + (f"min {s[0]:.3f} median {s[len(s) // 2]:.3f} max {s[-1]:.3f}" if s else "none") + f", last check: {passed}\n")
    cap.release()
    real = results[PHASES[0]]
    fakes = results[PHASES[2]] + results[PHASES[3]]
    if real and fakes:
        lo, hi = min(real), max(fakes)
        print(f"lowest head-turn window {lo:.3f}, highest photo/screen window {hi:.3f}")
        if lo > hi:
            print(f"Separated. Suggested SHS_LIVENESS_MIN_RANGE={(lo + hi) / 2:.3f}, then SHS_LIVENESS=hold.")
        else:
            print("NOT separated on this camera: keep SHS_LIVENESS=off. Liveness cannot be relied on here.")


if __name__ == "__main__":
    main()
