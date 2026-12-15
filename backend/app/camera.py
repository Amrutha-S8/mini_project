"""Camera pipeline: frame -> detection/recognition -> tracking -> AccessEngine -> events.

This module only gathers evidence and reports it. Every ALLOW / DENY / HOLD comes from AccessEngine.
"""

from __future__ import annotations

import logging
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Callable

from .access.engine import AccessEngine, FaceStatus, Observation, subject
from .events import EventLog
from .vision.matcher import Gallery, InvalidEmbedding
from .vision.tracker import IouTracker, _centre_dist, _similar_size, iou
from .access.liveness import landmarks
from .guests.store import get_guest
from . import perf

log = logging.getLogger("shs.camera")

# Two good-quality frames of the same face score far above this (measured with the real models: 0.48 even with heavy
# blur, usually above 0.7); two different people stay far below (at most 0.21).
SAME_FACE_MIN = 0.30

# Designated foreground scanning region so distant or peripheral background faces never trigger recognition or alerts.
PRIMARY_X_MIN = 0.10
PRIMARY_X_MAX = 0.90
PRIMARY_Y_MIN = 0.08
PRIMARY_Y_MAX = 0.92
PRIMARY_MIN_SIDE_PX = 80
PRIMARY_MIN_HEIGHT_RATIO = 0.16


def _cos(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


def _in_primary_region(box: tuple[int, int, int, int], width: int, height: int) -> bool:
    """True when a detected face lies inside the designated foreground scanning region."""
    x, y, bw, bh = box
    if bw <= 0 or bh <= 0:
        return False
    min_side = PRIMARY_MIN_SIDE_PX
    if height > 0:
        min_side = max(PRIMARY_MIN_SIDE_PX, int(round(PRIMARY_MIN_HEIGHT_RATIO * height)))
    if min(bw, bh) < min_side:
        return False
    if width <= 0 or height <= 0:
        return True
    cx = (x + bw / 2.0) / width
    cy = (y + bh / 2.0) / height
    return PRIMARY_X_MIN <= cx <= PRIMARY_X_MAX and PRIMARY_Y_MIN <= cy <= PRIMARY_Y_MAX


def _primary_score(face, width: int, height: int) -> float:
    """Rank qualified faces by foreground prominence and proximity to the center scanning zone."""
    x, y, bw, bh = face.box
    area = float(bw * bh)
    det = max(float(getattr(face, "det_score", 1.0)), 0.1)
    if width <= 0 or height <= 0:
        return area * det
    cx = (x + bw / 2.0) / width
    cy = (y + bh / 2.0) / height
    center_dist = ((cx - 0.5) ** 2 + (cy - 0.45) ** 2) ** 0.5
    center_weight = max(0.25, 1.0 - center_dist)
    return area * center_weight * det


def _select_primary_face(faces: list, tracker: IouTracker, width: int, height: int) -> list:
    """Return at most one primary face inside the scanning region, preserving the active track."""
    qualified = [f for f in faces if _in_primary_region(f.box, width, height)]
    active = max(tracker.tracks.values(), key=lambda t: t.last_seen, default=None)
    if active is not None:
        matches = [
            f for f in qualified
            if iou(active.box, f.box) >= tracker.iou_threshold
            or (_centre_dist(active.box, f.box) <= tracker.max_centre_shift and _similar_size(active.box, f.box))
        ]
        if not matches:
            return []
        best = max(matches, key=lambda f: (iou(active.box, f.box), -_centre_dist(active.box, f.box)))
        return [best]
    if not qualified:
        return []
    return [max(qualified, key=lambda f: _primary_score(f, width, height))]


def _swapped(prev: tuple, obs: Observation, emb: list[float], uncertain: float) -> bool:
    """True when this clear frame shows a different person than the track's previous clear frame: the two faces are
    unlike each other AND they do not both point clearly (at least 'uncertain') at the same enrolled identity."""
    p_obs, p_emb = prev
    if _cos(p_emb, emb) >= SAME_FACE_MIN:
        return False
    same_id = subject(p_obs) is not None and subject(p_obs) == subject(obs) and min(p_obs.similarity, obs.similarity) >= uncertain
    return not same_id


class CameraService:
    def __init__(self, analyzer_state: Callable[[], tuple[object | None, str | None]], gallery: Gallery, engine: AccessEngine,
                 events: EventLog, db, snapshots_dir: Path, clock: Callable[[], float] = time.time):
        self.analyzer_state = analyzer_state
        self.gallery = gallery
        self.engine = engine
        self.events = events
        self.db = db
        self.snapshots_dir = snapshots_dir
        self.clock = clock
        self.active: dict[str, "CameraSession"] = {}
        self.latest: dict[str, tuple[float, bytes]] = {}
        self.monitor = None  # SecurityMonitor, set by create_app  # newest JPEG per camera, for the authenticated MJPEG view
        # OPTIMIZATION: Use thread pool for async snapshot saving (keeps camera pipeline fast)
        self._snapshot_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="snapshot-saver-")

    def latest_frame(self, camera_id: str, max_age_s: float = 5.0) -> tuple[float, bytes] | None:
        """The newest frame if the camera is still live; None for a stopped or stale camera."""
        cur = self.latest.get(camera_id)
        if cur is None or self.clock() - cur[0] > max_age_s or not any(s.camera_id == camera_id for s in self.active.values()):
            return None
        return cur

    def save_snapshot_sync(self, jpeg: bytes) -> str | None:
        """Save a small cropped visitor JPEG before emitting the event so WhatsApp attaches it immediately."""
        try:
            self.snapshots_dir.mkdir(parents=True, exist_ok=True)
            name = f"unknown-{int(self.clock())}-{uuid.uuid4().hex[:8]}.jpg"
            filepath = self.snapshots_dir / name
            self._save_snapshot_file(filepath, jpeg)
            return name if filepath.is_file() else None
        except Exception:
            log.exception("could not save snapshot")
            return None

    def save_snapshot_async(self, jpeg: bytes) -> str | None:
        """Save snapshot asynchronously. Returns filename immediately (snapshot saves in background)."""
        try:
            self.snapshots_dir.mkdir(parents=True, exist_ok=True)
            name = f"unknown-{int(self.clock())}-{uuid.uuid4().hex[:8]}.jpg"
            filepath = self.snapshots_dir / name
            # OPTIMIZATION: Submit to thread pool instead of blocking on I/O
            self._snapshot_executor.submit(self._save_snapshot_file, filepath, jpeg)
            return name
        except Exception:
            log.exception("could not prepare snapshot")
            return None

    def _save_snapshot_file(self, filepath: Path, jpeg: bytes) -> None:
        """Save snapshot file (runs in background thread)."""
        t0 = time.perf_counter()
        try:
            filepath.write_bytes(jpeg)
            save_ms = (time.perf_counter() - t0) * 1000
            perf.record("save_snapshot", "snapshot", save_ms, {"filename": filepath.name})
        except Exception:
            log.exception("failed to save snapshot %s", filepath)

    def open(self, camera_id: str, info: dict) -> "CameraSession":
        s = CameraSession(self, camera_id, info)
        self.active[s.session_id] = s
        return s

    def status(self) -> dict:
        return {
            "active_sessions": [s.public() for s in self.active.values()],
        }


class CameraSession:
    def __init__(self, svc: CameraService, camera_id: str, info: dict):
        self.svc = svc
        self.camera_id = camera_id
        self.info = info
        self.session_id = uuid.uuid4().hex[:12]
        self.tracker = IouTracker()
        self.started = svc.clock()
        self.frames = 0
        self.last_frame_at: float | None = None
        svc.events.emit(
            "camera_connected", "info", f"{camera_id} connected ({info.get('width', '?')}x{info.get('height', '?')})",
            camera_id=camera_id, data={"session": self.session_id, **{k: info.get(k) for k in ("label", "width", "height", "fps")}},
        )

    def public(self) -> dict:
        return {
            "session": self.session_id, "camera_id": self.camera_id, "started": self.started, "frames": self.frames,
            "last_frame_at": self.last_frame_at, "label": self.info.get("label"),
            "width": self.info.get("width"), "height": self.info.get("height"),
        }

    def close(self, reason: str = "client disconnected") -> None:
        for t in self.tracker.clear():
            self.svc.engine.forget_track(self.camera_id, t.id)
        self.svc.active.pop(self.session_id, None)
        self.svc.events.emit("camera_disconnected", "warning", f"{self.camera_id} disconnected: {reason}", camera_id=self.camera_id,
                             data={"session": self.session_id, "frames": self.frames})
        if self.svc.monitor is not None:
            self.svc.monitor.on_close(self.camera_id, self.session_id)

    def process(self, seq: int, jpeg: bytes) -> dict:
        svc = self.svc
        t0 = time.perf_counter()
        self.frames += 1
        now = svc.clock()
        self.last_frame_at = now
        svc.latest[self.camera_id] = (now, jpeg)
        if svc.monitor is not None:  # tamper indicators from the frame itself; observation only, never a decision
            svc.monitor.on_frame(self.camera_id, self.session_id, jpeg)
        analyzer, reason = svc.analyzer_state()
        if analyzer is None:
            return {"type": "detections", "seq": seq, "vision": {"ready": False, "reason": reason}, "faces": [], "latency_ms": 0}

        # Measure face detection (SCRFD)
        t_detect = time.perf_counter()
        analysis = analyzer.analyze(jpeg)  # type: ignore[attr-defined]
        detect_ms = (time.perf_counter() - t_detect) * 1000
        perf.record("face_detection", "face_detection", detect_ms, {"faces_found": len(analysis.faces)})

        # Prune any expired primary track first so a departed visitor resets cleanly before selecting a replacement
        active = max(self.tracker.tracks.values(), key=lambda t: t.last_seen, default=None)
        if active is not None and now - active.last_seen > self.tracker.max_age_s:
            for t in self.tracker.update([], now)[1]:
                svc.engine.forget_track(self.camera_id, t.id)

        # Single-person tracking: track only one primary face inside the designated scanning region
        width = getattr(analysis, "width", 0)
        height = getattr(analysis, "height", 0)
        detected_faces = _select_primary_face(analysis.faces, self.tracker, width, height)

        tracks, expired = self.tracker.update([f.box for f in detected_faces], now)
        for t in expired:
            svc.engine.forget_track(self.camera_id, t.id)

        faces_out = []
        for face, track in zip(detected_faces, tracks):
            m = None
            if face.embedding is not None:
                # Measure face recognition (embedding match)
                t_match = time.perf_counter()
                try:
                    m = svc.gallery.match(face.embedding)
                except InvalidEmbedding:  # never treated as "unknown person": the frame simply does not count
                    log.warning("frame %s: face embedding unusable, frame ignored", seq)
                match_ms = (time.perf_counter() - t_match) * 1000
                perf.record("gallery_match", "face_recognition", match_ms, {"gallery_size": len(svc.gallery), "matched": m is not None})
            if m is not None:
                obs = Observation(now, m.member_id, m.similarity, m.second_similarity, True, landmarks=landmarks(face.kps), guest_id=m.guest_id)
            elif face.embedding is not None:
                obs = Observation(now, None, -1.0, -1.0, False, "face could not be compared")
            else:
                obs = Observation(now, None, -1.0, -1.0, False, face.quality_reason)
            if obs.quality_ok:
                prev = track.state.get("last_good")
                if prev is not None and _swapped(prev, obs, face.embedding, svc.engine.policy.uncertain_threshold):
                    # not the face this track followed (people swapped places): start over, nothing carries over
                    svc.engine.forget_track(self.camera_id, track.id)
                    track = self.tracker.restart(track, now)
                track.state["last_good"] = (obs, face.embedding)
            track.history.append(obs)

            if not track.state.get("detected_event"):
                track.state["detected_event"] = True
                svc.events.emit("face_detected", "info", "Face detected", camera_id=self.camera_id,
                                data={"track_id": track.id, "det_score": round(face.det_score, 3)})

            # Measure AccessEngine decision
            t_decide = time.perf_counter()
            assessment, decision = svc.engine.decide(self.camera_id, track.id, track.history)
            decide_ms = (time.perf_counter() - t_decide) * 1000
            perf.record("engine_decide", "access_engine", decide_ms, {"status": assessment.status.value, "has_decision": decision is not None})
            if decision is not None:
                track.state["last_decision"] = decision.to_dict()
            self._status_events(track, assessment, analysis, face)

            member = guest = None
            if assessment.status is FaceStatus.RECOGNIZED and assessment.member_id is not None:
                row = svc.db.get_member(assessment.member_id)
                if row:
                    member = {"id": row["id"], "name": row["name"], "relation": row["relation"]}
            if assessment.status is FaceStatus.RECOGNIZED and assessment.guest_id is not None:
                g = get_guest(svc.db, assessment.guest_id)
                if g:
                    guest = {"id": g["id"], "name": g["name"]}
                    if g.get("is_trusted"):
                        guest["is_trusted"] = True
            faces_out.append({
                "track_id": track.id,
                "box": list(face.box),
                "status": assessment.status.value,
                "reason": assessment.reason,
                "member": member,
                "guest": guest,
                "similarity": round(obs.similarity, 3) if obs.quality_ok and (obs.member_id is not None or obs.guest_id is not None) else None,
                "det_score": round(face.det_score, 3),
                "quality": {"ok": face.quality_ok, "reason": face.quality_reason},
                "decision": decision.to_dict() if decision is not None else None,
                "last_decision": track.state.get("last_decision"),
            })
        return {
            "type": "detections",
            "seq": seq,
            "vision": {"ready": True, "reason": None, "test_double": bool(getattr(analyzer, "is_test_double", False))},
            "frame": {"w": analysis.width, "h": analysis.height},
            "faces": faces_out,
            "enrolled_faces": len(svc.gallery),
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    def _status_events(self, track, assessment, analysis, face) -> None:
        svc, st = self.svc, assessment.status
        key = f"status_event:{st.value}:{assessment.member_id}:{assessment.guest_id}"
        if st is FaceStatus.ANALYZING or track.state.get(key):
            return
        track.state[key] = True
        data = {"track_id": track.id, "similarity": assessment.similarity, "reason": assessment.reason}
        if st is FaceStatus.RECOGNIZED and assessment.guest_id is not None:
            g = get_guest(svc.db, assessment.guest_id)
            name = g["name"] if g else f"guest #{assessment.guest_id}"
            is_trusted = bool(g and g.get("is_trusted"))
            label = f"Trusted Friend recognized: {name}" if is_trusted else f"Returning guest recognized: {name}"
            svc.events.emit("guest", "info", label, camera_id=self.camera_id,
                            data={**data, "guest_id": assessment.guest_id, "guest_name": name, "step": "recognized",
                                  "is_trusted": is_trusted})
        elif st is FaceStatus.RECOGNIZED:
            row = svc.db.get_member(assessment.member_id) if assessment.member_id else None
            name = row["name"] if row else f"member #{assessment.member_id}"
            svc.events.emit("member_recognized", "info", f"Recognized: {name}", camera_id=self.camera_id,
                            member_id=assessment.member_id, data={**data, "member_name": name})
        elif st is FaceStatus.UNCERTAIN:
            snapshot = None
            jpeg = analysis.crop_jpeg(face.box)
            if jpeg:
                snapshot = svc.save_snapshot_sync(jpeg)
            svc.events.emit("recognition_uncertain", "warning", "Recognition uncertain", camera_id=self.camera_id, data=data, snapshot=snapshot)
        elif st is FaceStatus.UNKNOWN:
            snapshot = None
            jpeg = analysis.crop_jpeg(face.box)
            if jpeg:
                snapshot = svc.save_snapshot_sync(jpeg)
            # saved first, so the pushed event and WhatsApp notifier immediately find the evidence image
            svc.events.emit("unknown_person", "critical", "Unknown person detected", camera_id=self.camera_id, data=data, snapshot=snapshot)
