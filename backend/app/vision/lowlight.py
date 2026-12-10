"""Low-light help for recognition: only for a face that would otherwise be rejected as too dark.

Measured with the real SCRFD + ArcFace models on photos darkened in software (less light, sensor noise, the webcam's
automatic gain, 8-bit rounding; harness .vt/faceeval/lowlight_eval.mjs, which runs this same algorithm):
  * ArcFace on the unchanged face is reliable down to a face brightness of about 35/255 (the existing gate), so faces
    at or above that are NOT changed (enhancing them lowered the similarity slightly).
  * Between LOW_LIGHT_MIN_BRIGHTNESS and 35 the unchanged face is rejected, but this step (mild denoise, contrast
    stretch, gamma towards a normal brightness) brought most genuine faces back above the match threshold, while the
    highest similarity to a different person stayed below 0.1 (the uncertain threshold is 0.35).
  * Below about 22 the result was unreliable; those faces stay "too dark" (no recognition, no decision).
No recognition threshold is changed, and the recorded snapshot is the original frame. Pure Python (about 10-30 ms for
one 112x112 face), so it runs without NumPy and the same code is checked against the evaluation harness.
"""

from __future__ import annotations

import math

ENHANCE_BELOW = 35.0  # = runtime.MIN_FACE_BRIGHTNESS: brighter faces are recognised unchanged
LOW_LIGHT_MIN_BRIGHTNESS = 22.0  # darker faces are not recognised at all
DENOISE_BELOW = 60.0
TARGET_BRIGHTNESS = 120.0
SIZE = 112
LOW_LIGHT_HINT = "LOW LIGHT – FACE NOT CLEARLY VISIBLE. Please improve lighting or move into the camera's illuminated area"


def _r(x: float) -> int:
    """Math.round for x >= 0 (Python's round() rounds halves to even)."""
    return int(math.floor(x + 0.5))


def _lum(a: bytes | bytearray, i: int, bgr: bool) -> float:
    if bgr:
        return 0.114 * a[i] + 0.587 * a[i + 1] + 0.299 * a[i + 2]
    return 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]


def centre_brightness(a: bytes | bytearray, bgr: bool = True) -> float:
    """Mean grey of the centre 80x80 of an aligned 112x112 face (the same area runtime.py measures)."""
    s = 0
    for y in range(16, 96):
        row = y * SIZE
        for x in range(16, 96):
            s += _r(_lum(a, (row + x) * 3, bgr))
    return s / 6400


def _gamma_lut(mean: float, target: float, min_gamma: float) -> list[int]:
    g = max(min_gamma, min(1.0, math.log(target / 255) / math.log(max(1.0, mean) / 255)))
    return [_r(255 * (v / 255) ** g) for v in range(256)]


def _blur3(a: bytes | bytearray) -> bytearray:
    """3x3 [1 2 1]/4 x [1 2 1]/4 blur with reflected borders (cv2.GaussianBlur with ksize 3)."""
    s = SIZE
    rx = lambda x: 1 if x < 0 else (s - 2 if x >= s else x)  # noqa: E731
    tmp = [0.0] * len(a)
    for y in range(s):
        for x in range(s):
            l, m, r = (y * s + rx(x - 1)) * 3, (y * s + x) * 3, (y * s + rx(x + 1)) * 3
            for c in range(3):
                tmp[m + c] = (a[l + c] + 2 * a[m + c] + a[r + c]) / 4
    out = bytearray(len(a))
    for y in range(s):
        for x in range(s):
            u, m, d = (rx(y - 1) * s + x) * 3, (y * s + x) * 3, (rx(y + 1) * s + x) * 3
            for c in range(3):
                out[m + c] = _r((tmp[u + c] + 2 * tmp[m + c] + tmp[d + c]) / 4)
    return out


def enhance_face(a: bytes | bytearray, bgr: bool = True) -> bytes:
    """The aligned 112x112x3 face with low-light correction, or unchanged when it is not dark (>= ENHANCE_BELOW)."""
    if len(a) != SIZE * SIZE * 3:
        raise ValueError("expected an aligned 112x112 face")
    m0 = centre_brightness(a, bgr)
    if m0 >= ENHANCE_BELOW:
        return bytes(a)
    f = _blur3(a) if m0 < DENOISE_BELOW else bytearray(a)
    grey = sorted(_r(_lum(f, i * 3, bgr)) for i in range(SIZE * SIZE))
    lo, hi = grey[int(SIZE * SIZE * 0.01)], grey[int(SIZE * SIZE * 0.99)]
    if hi - lo >= 8:  # stretch the face's own range (1st..99th percentile) to 10..245
        k = 235 / (hi - lo)
        lut = [max(0, min(255, _r((v - lo) * k + 10))) for v in range(256)]
        f = bytearray(lut[v] for v in f)
    lut = _gamma_lut(centre_brightness(f, bgr), TARGET_BRIGHTNESS, 0.4)
    return bytes(lut[v] for v in f)
