# Face recognition: audit, fixes and evaluation (Dec 2026)

## Pipeline

Browser frame (Live Monitoring, now 960 px wide JPEG, quality 0.8) → `vision/runtime.py` SCRFD `det_10g.onnx`
(640×640 letterbox input, RGB, (x − 127.5) / 128, score ≥ 0.5, NMS 0.4, strides 8/16/32 with 2 anchors) → five
landmarks → **least-squares similarity alignment** onto the ArcFace 112×112 template → quality checks on that
aligned face → ArcFace `w600k_r50.onnx` (RGB, (x − 127.5) / 127.5) → L2-normalised 512-value embedding →
`vision/matcher.py` cosine similarity against every stored sample of every member and guest (best sample per
identity, margin to the best other identity) → `vision/tracker.py` track → `access/engine.py` `assess` over the
last 5 clear frames (2 s) → AccessEngine decides ALLOW / DENY / HOLD. Registration uses the same analyzer, alignment
and model, with stricter limits.

## Verified correct (unchanged)

SCRFD preprocessing, output order (checked on the real model: scores 12800/3200/800×1, boxes ×4, landmarks ×10),
anchor centres, box and landmark decoding, NMS; ArcFace input normalisation and colour order; L2 normalisation;
cosine similarity (higher = more alike) with the threshold direction `similarity >= 0.50`; per-identity best
sample; margin against other identities; temporal confirmation (3 matching clear frames); models loaded once.

## Root causes found

1. **The blur check was really a brightness check.** It used the raw variance of the Laplacian of the face box.
   That value falls with the square of the brightness: the same photos at 45 % brightness lost about 85 % of it. In
   a dim room, sharp, clearly recognisable faces were rejected as "image too blurry" or "too dark" on every frame.
   The face then stayed "Analyzing… / Hold still" and was never recognised. Measured: with soft webcam focus and
   dim light, the old checks passed 6 of 11 faces; with dim light at a distance, 1 of 11. The rejected faces had
   same-person similarity 0.58 to 0.89.
2. **Faces at a normal distance were too small.** Frames were sent 640 wide (half of a 720p camera) and faces under
   60 px were rejected. At 2–3 m, 6 of 11 faces were rejected; their similarity was still 0.67–0.82.
3. **One in-between frame caused a HOLD.** `assess` gave up after 3 clear frames. A member whose head was still
   turning (match, match, in-between) got a HOLD and a "recognition uncertain" alert, although the next frames would
   have confirmed them.
4. **A face that moved quickly started a new track.** Its evidence restarted and a second decision or alert could
   follow for the same person. A different person stepping into the same box kept the old track's evidence.
5. **No protection against damaged stored embeddings.** A truncated blob made `unpack_embedding` raise at start-up,
   and wrong-dimension or NaN rows were silently skipped. Faces half outside the picture, and heads turned beyond
   about 45 degrees, produced embeddings instead of being rejected.

The OpenCV LMEDS alignment was a suspect: it is a random robust fit that may drop two of the five landmarks. With
the real models it made no measurable difference (mean −0.000 on 368 same-person pairs). It was still replaced by
the deterministic least-squares fit that InsightFace uses.

## Fixes

| File | Change |
|---|---|
| `app/vision/runtime.py` | `similarity_transform` (least squares, as InsightFace `norm_crop`); quality measured on the aligned face: brightness (centre 80×80, 35–230), contrast (std ≥ 10), sharpness = Laplacian variance / grey variance (≥ 0.02, independent of brightness); `face partly outside the picture`; `head turned too far` (\|yaw\| > 0.5); embeddings checked for 512 finite values; `enrol_quality` (registration: face ≥ 80 px, twice the sharpness) |
| `app/vision/matcher.py` | stored embeddings validated on load (dimension, finite, non-zero); invalid ones skipped and returned; a query that is not a valid embedding raises `InvalidEmbedding` |
| `app/db.py` | a damaged blob unpacks to `[]` instead of crashing start-up |
| `app/main.py` | damaged face data reported as a system warning naming the member or guest; registration (photo, scan check, scan) uses `enrol_quality` |
| `app/camera.py` | an unusable embedding is an ignored frame, never "unknown person"; a different face in a track's box restarts the track |
| `app/vision/tracker.py` | a face that moved further than the overlap rule (centre within 0.6 face sizes, similar size) keeps its track |
| `app/access/engine.py` | `assess`: when some clear frames already match one identity, wait for the full window before UNCERTAIN |
| `app/config.py`, `config_check.py`, `.env.example` | `SHS_MIN_FACE_PX` 48 (frame px), `SHS_MIN_FACE_SHARPNESS` 0.02; the old `SHS_MIN_SHARPNESS` is ignored and flagged |
| `frontend/src/live/useRecognition.ts` | frames 960 wide (the detector still runs at 640; ArcFace gets 1.5× the face pixels) |
| `scripts/evaluate_recognition.py` | measures genuine and impostor similarities on your own photos with the app's pipeline |

## Evaluation (real models, sample photos, not real cameras)

The sandbox has no numpy, OpenCV or ONNX Runtime for Python. The real `det_10g.onnx` and `w600k_r50.onnx` were run
with ONNX Runtime 1.21 (Node) through a line-by-line port of `runtime.py`. The results then went through the
project's own Python `face_quality`, `Gallery` and `assess`. Photos: 30 face images of 5 "registered" people and 8
unknown people, from the MIT-licensed face_recognition and InsightFace example sets (not stored in the repository).
Lighting, blur, distance and framing were simulated with browser canvas filters, then JPEG-encoded at 640 or 960 px
like Live Monitoring. This shows the defects and the effect of the fixes. It does **not** measure accuracy on a real
webcam.

| Probe frames (11 per condition) | old pipeline recognised | new pipeline recognised |
|---|---|---|
| Normal, bright, warm light, 960 px | 11 / 11 each | 11 / 11 each |
| Dim (45 %) / soft focus + dim | 10 / 6 | 11 / 11 |
| Far (40 %) / farther (30 %) | 8 / 5 | 11 / 9 |
| Dim + soft + far, 640 px / 960 px | 1 / 4 | 7 / 11 |
| Heavy blur (4 px) / face half outside | 1 / 1 | 1 / 1 (the rest rejected as poor quality, never decided) |
| Very dark (18 %) | 0 (poor quality) | 0 (poor quality) |

Over all conditions: **145 → 182 recognised, 0 wrong person, 0 unknown accepted** in both pipelines. Unknown faces
were classified Unknown or rejected as poor quality.

**Threshold.** On clear frames (new checks), same-person similarity ranged 0.556–0.98 (median 0.76). Every other
person scored at most 0.205 (p99 0.185, 250 impostor comparisons). Any threshold from 0.25 to 0.55 separated them
on this data. **The thresholds were not changed** (match ≥ 0.50, uncertain ≥ 0.35, margin 0.08). The failures came
from rejected frames, not from the threshold, and lowering it would only add risk. Check the numbers on your own
camera with `scripts/evaluate_recognition.py` before changing anything.

## Tests

`tests/test_recognition_pipeline.py` (26 tests): recognised member (front, turned, dim), unknown person denied and
alerted once, two members not confused, close-to-two-members → UNCERTAIN, several faces → separate tracks and
decisions, blurry / dark / partly-outside frames never decide, no face and broken frames, camera disconnect and
reconnect, model unavailable, duplicate registration refused (409), registration quality, one in-between frame is
not a HOLD, one good frame never unlocks, events once per person, tracker continuity and person swap, wrong
dimension, damaged stored embeddings, alignment, cosine direction and best sample. These use synthetic embeddings at
the measured similarities. `tests/test_vision_runtime.py` adds real-model checks for lighting, blur, edge, two faces
and determinism; they run only on a machine with the packages and photos in `tests/faces/`.

## Not done / limits

* No real webcam or Windows test: real sensor noise in dim light, motion blur, and the 960 px bandwidth on your
  laptop are unmeasured.
* Registration has five poses (front, left, right, up, down). There is no separate expression step; ArcFace
  tolerates natural expressions, and an extra forced capture was not added.
* The head-turn limits in `vision/pose.py` come from a simulated head. On the real photos, slight turns gave
  \|yaw\| 0.11–0.14, just under the scan's 0.15 turn limit, so a person may need to turn a little further.
* Small evaluation set (5 + 8 people, celebrity photos): it shows the problems and fixes, not a false-accept rate.

## Models missing / "photos saved but not enrolled" (Dec 2026)

* The model files are not in Git (about 190 MB, InsightFace licence). `start-windows.bat` downloads them on every start
  where they are missing or damaged; by hand: `backend\.venv\Scripts\python.exe backend\scripts\download_models.py`.
* `download_models.py`:
  * It resolves paths from the project folder, so it works from any directory.
  * It keeps models that are already correct, and an interrupted download continues where it stopped (HTTP Range).
  * Every file is checked by size and SHA-256.
  * Exit code 0 means both models are present and verified, and only then.
* Photos saved while recognition was unavailable are now enrolled automatically when the models load. The same quality
  rules apply as for an upload. A photo that fails them keeps the reason in `enroll_error` and is never enrolled.
* Slow computers: with about 1 s per frame (several faces, slow CPU), the fixed 2 s evidence window could never hold the
  3 frames needed, so nobody was ever confirmed.
  * The window now stretches to fit 3 frames at the observed frame rate, capped at 8 s.
  * Tracks survive about 2.5 frame gaps, capped at 5 s.
  * The frame rule is unchanged: 3 matching frames of the last 5.
* End-to-end run with the real model files through the real backend: 17/17, plus a restart.
  * Inference ran in ONNX Runtime for Node, because the sandbox has no OpenCV / ONNX Runtime for Python.
  * A photo saved while recognition was down was enrolled after the fix.
  * More angles were added for one member, and a 2-face photo was refused.
  * All stored embeddings have 512 values and L2 norm 1.
  * A different photo of each enrolled person gave ALLOW (similarity 0.98 and 0.60).
  * Unknown people gave DENY (≤ 0.08), with one event each.
  * In a group photo, both members were recognised separately and the third person was Unknown.
