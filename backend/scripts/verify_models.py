"""Check the real face pipeline on this computer (SCRFD det_10g + ArcFace w600k_r50 through ONNX Runtime).

    python scripts\\verify_models.py                 models load, a synthetic image runs end to end
    python scripts\\verify_models.py --photo me.jpg  detect + embed a real photo: 512 values, length 1.0
    python scripts\\verify_models.py --webcam 10     10 webcam frames: faces, quality, head direction, and the
                                                    best match against the members enrolled in backend\\data\\shs.db

Read-only: it never writes to the database, never makes an access decision and never touches the door.
Exit code 0 = everything checked works, 1 = a problem (the message says what to do).
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))


def fail(msg: str) -> int:
    print(f"FAIL  {msg}")
    return 1


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--photo", type=Path, help="a photo with one face")
    ap.add_argument("--webcam", type=int, default=0, metavar="N", help="analyse N frames from the default webcam")
    ap.add_argument("--camera-index", type=int, default=0)
    a = ap.parse_args()

    from app.config import load_settings

    s = load_settings()
    print(f"Models folder: {s.models_dir}")
    try:
        import cv2
        import numpy as np
        import onnxruntime as ort
    except ImportError as e:
        return fail(f"{e.name} is not installed: run  .venv\\Scripts\\python -m pip install -r requirements.txt")
    print(f"OK    opencv {cv2.__version__}, numpy {np.__version__}, onnxruntime {ort.__version__}")
    from app.vision.models import MODEL_FILES, problems

    bad = problems(Path(s.models_dir))
    if bad:
        for b in bad:
            print(f"FAIL  {b}")
        return fail("run  .venv\\Scripts\\python scripts\\download_models.py  (it replaces missing or damaged files)")
    print("OK    " + ", ".join(f"{n} ({MODEL_FILES[n][0]}, SHA-256 verified)" for n in MODEL_FILES))
    from app.vision.matcher import Gallery
    from app.vision.pose import classify, estimate
    from app.vision.runtime import FaceAnalyzer

    import time

    t0 = time.perf_counter()
    try:
        fa = FaceAnalyzer(Path(s.models_dir), verify_hash=False)  # hashes were checked just above
    except Exception as e:  # noqa: BLE001
        return fail(f"the models could not be loaded: {e}")
    print(f"OK    SCRFD det_10g and ArcFace w600k_r50 loaded and ran once ({time.perf_counter() - t0:.1f} s)")

    blank = np.full((360, 640, 3), 40, np.uint8)
    if fa.analyze(cv2.imencode(".jpg", blank)[1].tobytes()).faces:
        return fail("a blank image produced a face: the detector is not working correctly")
    print("OK    blank image: no face (as expected)")

    def describe(face, gallery=None) -> str:
        p = estimate(face.kps)
        out = f"box {face.box}, score {face.det_score:.2f}, sharpness {face.sharpness:.0f}"
        out += f", quality {'ok' if face.quality_ok else face.quality_reason}"
        if p:
            out += f", head {classify(p, None) or 'between angles'} (yaw {p.yaw:+.2f}, pitch {p.pitch:.2f})"
        if face.embedding is not None:
            n = math.sqrt(sum(x * x for x in face.embedding))
            out += f", embedding {len(face.embedding)} values, length {n:.3f}"
            if gallery is not None and len(gallery):
                m = gallery.match(face.embedding)
                out += f", best member #{m.member_id} similarity {m.similarity:.2f}"
        return out

    rc = 0
    if a.photo:
        if not a.photo.is_file():
            return fail(f"{a.photo} not found")
        faces = fa.analyze(a.photo.read_bytes()).faces
        print(f"Photo: {len(faces)} face(s)")
        for f in faces:
            print("      " + describe(f))
        good = [f for f in faces if f.embedding is not None]
        if len(faces) != 1:
            rc = fail("use a photo with exactly one face")
        elif not good:
            rc = fail(f"the face did not pass the quality check: {faces[0].quality_reason}")
        elif len(good[0].embedding) != 512 or abs(math.sqrt(sum(x * x for x in good[0].embedding)) - 1) > 0.01:
            rc = fail("the embedding is not a 512-value unit vector")
        else:
            print("OK    real photo: one face, 512-D normalised ArcFace embedding")

    if a.webcam:
        from app.db import Database

        g = Gallery()
        if Path(s.db_path).is_file():
            g.load(Database(s.db_path).all_embeddings())  # read only: nothing is written
        print(f"Webcam {a.camera_index}: {a.webcam} frames, {len(g)} enrolled face embedding(s) to compare with")
        cap = cv2.VideoCapture(a.camera_index, cv2.CAP_DSHOW if sys.platform == "win32" else cv2.CAP_ANY)
        if not cap.isOpened():
            return fail("the webcam could not be opened (in use by another program, or no camera permission)")
        seen = 0
        for i in range(a.webcam):
            ok, img = cap.read()
            if not ok:
                rc = fail("the webcam stopped delivering frames")
                break
            r = fa.analyze_image(img)
            seen += bool(r.faces)
            print(f"      frame {i + 1}: {img.shape[1]}x{img.shape[0]}, {len(r.faces)} face(s)" + "".join(f"\n        {describe(f, g)}" for f in r.faces))
        cap.release()
        if seen == 0 and rc == 0:
            rc = fail("no face was found in any frame: sit in front of the camera with good light")
        elif rc == 0:
            print(f"OK    webcam: a face in {seen} of {a.webcam} frames")
    print("All checks passed." if rc == 0 else "Some checks failed (see FAIL above).")
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
