"""Face detection (SCRFD) and recognition (ArcFace) with ONNX Runtime + OpenCV.

Uses InsightFace's `buffalo_l` model pack (det_10g.onnx, w600k_r50.onnx), loaded directly with ONNX
Runtime. The pre/post-processing follows insightface/python-package (MIT licensed code). The pretrained
models themselves are licensed by InsightFace for non-commercial research use.

Heavy dependencies (numpy, cv2, onnxruntime) are imported lazily so the rest of the backend, and its
tests, run without them. `load_analyzer()` returns (None, reason) if they or the models are missing.
"""

from __future__ import annotations

import logging
import threading
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from ..photos import PhotoError, check_dimensions, sniff
from . import models as model_files

log = logging.getLogger("shs.vision")

ARCFACE_DST = [
    [38.2946, 51.6963],
    [73.5318, 51.5014],
    [56.0252, 71.7366],
    [41.5493, 92.3655],
    [70.7299, 92.2041],
]


@dataclass
class DetectedFace:
    box: tuple[int, int, int, int]  # x, y, w, h in frame pixels
    det_score: float
    embedding: list[float] | None  # L2-normalised ArcFace embedding (None if quality gate failed)
    quality_ok: bool
    quality_reason: str | None
    sharpness: float
    kps: list[tuple[float, float]] | None = None  # SCRFD 5 points: right eye, left eye, nose, mouth corners (image coords)


@dataclass
class FrameAnalysis:
    width: int
    height: int
    faces: list[DetectedFace]
    _image: Any = field(default=None, repr=False)

    def crop_jpeg(self, box: tuple[int, int, int, int], pad: float = 0.25) -> bytes | None:
        if self._image is None:
            return None
        import cv2

        x, y, w, h = box
        px, py = int(w * pad), int(h * pad)
        x0, y0 = max(0, x - px), max(0, y - py)
        x1, y1 = min(self.width, x + w + px), min(self.height, y + h + py)
        if x1 <= x0 or y1 <= y0:
            return None
        ok, buf = cv2.imencode(".jpg", self._image[y0:y1, x0:x1], [cv2.IMWRITE_JPEG_QUALITY, 85])
        return buf.tobytes() if ok else None


# lighting of the face itself (0-255 grey): too dark, washed out, or so flat it is probably covered or a blank area
MIN_FACE_BRIGHTNESS = 45.0
MAX_FACE_BRIGHTNESS = 225.0
MIN_FACE_CONTRAST = 12.0


def face_quality(score: float, side_px: int, sharpness: float, brightness: float, contrast: float,
                 min_det_score: float = 0.6, min_face_px: int = 60, min_sharpness: float = 40.0) -> str | None:
    """None when the face is usable for recognition, else the reason (shown to the homeowner as-is)."""
    if score < min_det_score:
        return f"low detection score {score:.2f}"
    if side_px < min_face_px:
        return f"face too small ({side_px} px): move closer"
    if brightness < MIN_FACE_BRIGHTNESS:
        return f"face too dark ({brightness:.0f}/255): add light in front of the face"
    if brightness > MAX_FACE_BRIGHTNESS:
        return f"face overexposed ({brightness:.0f}/255): avoid strong light behind or on the face"
    if contrast < MIN_FACE_CONTRAST:
        return f"face area too flat ({contrast:.0f}): partly covered or out of focus"
    if sharpness < min_sharpness:
        return f"image too blurry ({sharpness:.0f}): hold still"
    return None


class InvalidImage(ValueError):
    pass


class FaceAnalyzer:
    def __init__(self, models_dir: Path, det_size: int = 640, min_det_score: float = 0.6, min_face_px: int = 60, min_sharpness: float = 40.0,
                 verify_hash: bool = True):
        import cv2
        import numpy as np
        import onnxruntime as ort

        self.cv2, self.np = cv2, np
        det_path, rec_path = models_dir / "det_10g.onnx", models_dir / "w600k_r50.onnx"
        # missing, truncated or different files are named before ONNX Runtime tries to parse them
        model_files.check(models_dir, verify_hash)
        opts = ort.SessionOptions()
        opts.log_severity_level = 3
        providers = ["CPUExecutionProvider"]
        self.det = ort.InferenceSession(str(det_path), sess_options=opts, providers=providers)
        self.rec = ort.InferenceSession(str(rec_path), sess_options=opts, providers=providers)
        self.det_input = self.det.get_inputs()[0].name
        self.det_outputs = [o.name for o in self.det.get_outputs()]
        if len(self.det_outputs) != 9:
            raise RuntimeError(f"unexpected SCRFD model: {len(self.det_outputs)} outputs (expected 9 with keypoints)")
        self.rec_input = self.rec.get_inputs()[0].name
        self.det_size = det_size
        self.det_thresh = 0.5
        self.min_det_score = min_det_score
        self.min_face_px = min_face_px
        self.min_sharpness = min_sharpness
        self._centers: dict[tuple[int, int, int], Any] = {}
        self._lock = threading.Lock()  # ONNX sessions are thread-safe, but keep CPU use predictable
        self.dst = np.array(ARCFACE_DST, dtype=np.float32)
        self.self_test()

    def self_test(self) -> None:
        """Run both models once. Recognition is reported available only after real inference has worked."""
        np = self.np
        dets, _ = self._detect(np.full((360, 640, 3), 40, np.uint8))
        if len(dets):
            raise RuntimeError("SCRFD self-test failed: a blank image produced a face")
        out = self.rec.run(None, {self.rec_input: np.zeros((1, 3, 112, 112), np.float32)})[0]
        if out.size != 512 or not np.isfinite(out).all():
            raise RuntimeError(f"ArcFace self-test failed: expected 512 finite values, got {out.size}")

    # ---------------------------------------------------------------- public
    def decode(self, jpeg: bytes):
        # every image (camera frame, profile photo, enrolment photo) passes here: check the declared size
        # in the header before OpenCV allocates memory for it
        kind = sniff(jpeg)
        if kind is None:
            raise InvalidImage("could not decode image (expected JPEG, PNG or WebP)")
        try:
            check_dimensions(jpeg, kind)
        except PhotoError as e:
            raise InvalidImage(str(e)) from None
        arr = self.np.frombuffer(jpeg, dtype=self.np.uint8)
        img = self.cv2.imdecode(arr, self.cv2.IMREAD_COLOR)
        if img is None:
            raise InvalidImage("could not decode image (expected JPEG or PNG)")
        return img

    def analyze(self, jpeg: bytes, max_faces: int = 8) -> FrameAnalysis:
        img = self.decode(jpeg)
        return self.analyze_image(img, max_faces)

    def analyze_image(self, img, max_faces: int = 8) -> FrameAnalysis:
        np, cv2 = self.np, self.cv2
        h, w = img.shape[:2]
        with self._lock:
            dets, kpss = self._detect(img)
        faces: list[DetectedFace] = []
        order = np.argsort(-(dets[:, 2] - dets[:, 0]) * (dets[:, 3] - dets[:, 1]))[:max_faces] if len(dets) else []
        for i in order:
            x1, y1, x2, y2, score = dets[i]
            x1, y1 = max(0, int(round(x1))), max(0, int(round(y1)))
            x2, y2 = min(w, int(round(x2))), min(h, int(round(y2)))
            bw, bh = x2 - x1, y2 - y1
            if bw <= 0 or bh <= 0:
                continue
            gray = cv2.cvtColor(img[y1:y2, x1:x2], cv2.COLOR_BGR2GRAY)
            sharp = float(cv2.Laplacian(cv2.resize(gray, (112, 112)), cv2.CV_64F).var())
            reason = face_quality(float(score), min(bw, bh), sharp, float(gray.mean()), float(gray.std()),
                                  self.min_det_score, self.min_face_px, self.min_sharpness)
            emb = None
            if reason is None:
                with self._lock:
                    emb = self._embed(img, kpss[i])
            faces.append(DetectedFace((x1, y1, bw, bh), float(score), emb, reason is None, reason, sharp,
                                      [(float(p[0]), float(p[1])) for p in kpss[i]]))
        return FrameAnalysis(w, h, faces, img)

    # ---------------------------------------------------------------- SCRFD
    def _detect(self, img):
        np, cv2 = self.np, self.cv2
        size = self.det_size
        h, w = img.shape[:2]
        if h / w > 1:
            new_h, new_w = size, int(size * w / h)
        else:
            new_w, new_h = size, int(size * h / w)
        scale = new_h / h
        det_img = np.zeros((size, size, 3), dtype=np.uint8)
        det_img[:new_h, :new_w] = cv2.resize(img, (new_w, new_h))
        blob = cv2.dnn.blobFromImage(det_img, 1.0 / 128.0, (size, size), (127.5, 127.5, 127.5), swapRB=True)
        outs = self.det.run(self.det_outputs, {self.det_input: blob})
        scores_l, boxes_l, kps_l = [], [], []
        fmc = 3
        for idx, stride in enumerate((8, 16, 32)):
            scores = outs[idx].reshape(-1)
            bbox = outs[idx + fmc].reshape(-1, 4) * stride
            kps = outs[idx + fmc * 2].reshape(-1, 10) * stride
            fh, fw = size // stride, size // stride
            key = (fh, fw, stride)
            centers = self._centers.get(key)
            if centers is None:
                centers = np.stack(np.mgrid[:fh, :fw][::-1], axis=-1).astype(np.float32)
                centers = (centers * stride).reshape(-1, 2)
                centers = np.stack([centers] * 2, axis=1).reshape(-1, 2)  # 2 anchors per location
                self._centers[key] = centers
            pos = np.where(scores >= self.det_thresh)[0]
            if len(pos) == 0:
                continue
            c = centers[pos]
            b = bbox[pos]
            boxes_l.append(np.stack([c[:, 0] - b[:, 0], c[:, 1] - b[:, 1], c[:, 0] + b[:, 2], c[:, 1] + b[:, 3]], axis=-1))
            k = kps[pos]
            pts = np.empty((len(pos), 5, 2), dtype=np.float32)
            pts[:, :, 0] = c[:, 0:1] + k[:, 0::2]
            pts[:, :, 1] = c[:, 1:2] + k[:, 1::2]
            kps_l.append(pts)
            scores_l.append(scores[pos])
        if not scores_l:
            return np.zeros((0, 5), dtype=np.float32), np.zeros((0, 5, 2), dtype=np.float32)
        scores = np.concatenate(scores_l)
        boxes = np.concatenate(boxes_l) / scale
        kpss = np.concatenate(kps_l) / scale
        order = scores.argsort()[::-1]
        dets = np.hstack([boxes, scores[:, None]]).astype(np.float32)[order]
        kpss = kpss[order]
        keep = self._nms(dets, 0.4)
        return dets[keep], kpss[keep]

    def _nms(self, dets, thresh: float):
        np = self.np
        x1, y1, x2, y2, scores = dets[:, 0], dets[:, 1], dets[:, 2], dets[:, 3], dets[:, 4]
        areas = (x2 - x1 + 1) * (y2 - y1 + 1)
        order = scores.argsort()[::-1]
        keep = []
        while order.size > 0:
            i = order[0]
            keep.append(i)
            xx1 = np.maximum(x1[i], x1[order[1:]])
            yy1 = np.maximum(y1[i], y1[order[1:]])
            xx2 = np.minimum(x2[i], x2[order[1:]])
            yy2 = np.minimum(y2[i], y2[order[1:]])
            inter = np.maximum(0.0, xx2 - xx1 + 1) * np.maximum(0.0, yy2 - yy1 + 1)
            ovr = inter / (areas[i] + areas[order[1:]] - inter)
            order = order[np.where(ovr <= thresh)[0] + 1]
        return keep

    # ---------------------------------------------------------------- ArcFace
    def _embed(self, img, kps) -> list[float]:
        np, cv2 = self.np, self.cv2
        m, _ = cv2.estimateAffinePartial2D(kps.astype(np.float32), self.dst, method=cv2.LMEDS)
        if m is None:
            raise InvalidImage("face alignment failed")
        aligned = cv2.warpAffine(img, m, (112, 112), borderValue=0.0)
        blob = cv2.dnn.blobFromImage(aligned, 1.0 / 127.5, (112, 112), (127.5, 127.5, 127.5), swapRB=True)
        emb = self.rec.run(None, {self.rec_input: blob})[0].reshape(-1)
        norm = float(np.linalg.norm(emb))
        if norm == 0:
            raise InvalidImage("empty embedding")
        return (emb / norm).astype(np.float32).tolist()


def load_analyzer(settings) -> tuple[FaceAnalyzer | None, str | None]:
    """(analyzer, None) only after both models passed the integrity check, loaded in ONNX Runtime and ran once."""
    found = model_files.problems(settings.models_dir, verify_hash=False)  # cheap first: missing or wrong size (hash checked below)
    if found:
        return None, "face models could not be loaded: " + "; ".join(found) + " (run: python scripts/download_models.py)"
    try:
        analyzer = FaceAnalyzer(
            settings.models_dir,
            det_size=settings.det_size,
            min_det_score=settings.min_det_score,
            min_face_px=settings.min_face_px,
            min_sharpness=settings.min_sharpness,
        )
    except ModuleNotFoundError as e:
        return None, f"vision dependency not installed: {e.name} (pip install -r requirements.txt)"
    except ImportError as e:  # installed but broken, e.g. a NumPy 2 build mixed with packages built for NumPy 1
        return None, f"vision dependency could not be loaded: {e} (pip install --force-reinstall -r requirements.txt)"
    except Exception as e:
        return None, f"face models could not be loaded: {e}"
    log.info("face models loaded from %s", settings.models_dir)
    return analyzer, None
