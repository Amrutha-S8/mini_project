"""FastAPI application. Start with:  python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"""

from __future__ import annotations

import asyncio
import hmac
import ipaddress
import os
import logging
import re
import struct
import threading
import time
from contextlib import asynccontextmanager
from typing import Callable, List, Optional

from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .access.decision import Outcome
from .access.door import VirtualDoor
from .access.engine import AccessEngine, HoldError
from .camera import CameraService
from .config import Settings, load_settings
from .db import Database
from .events import EventLog
from .notify import Notifier, Transport, twilio_transport
from .schemas import HoldResolve, LockRequest, MemberCreate, MemberUpdate, Schedule, TestNotification
from .vision.matcher import Gallery

log = logging.getLogger("shs")
if not log.handlers:
    # uvicorn only configures its own loggers; without this, INFO lines from the app never reach the terminal.
    _h = logging.StreamHandler()
    _h.setFormatter(logging.Formatter("%(levelname)s:     [%(name)s] %(message)s"))
    log.addHandler(_h)
    log.setLevel(logging.INFO)
    log.propagate = False
API_VERSION = "1.0"
_HHMM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def _dump(model) -> dict:
    return model.model_dump(exclude_unset=True) if hasattr(model, "model_dump") else model.dict(exclude_unset=True)


def _schedule(s: Optional[Schedule]) -> Optional[dict]:
    if s is None:
        return None
    d = _dump(s)
    for k in ("start", "end"):
        if d.get(k) is not None and not _HHMM.match(d[k]):
            raise HTTPException(422, f"schedule.{k} must be HH:MM")
    if d.get("days") is not None and any(x not in range(7) for x in d["days"]):
        raise HTTPException(422, "schedule.days must be 0..6 (Monday=0)")
    return d or None


class VisionState:
    """Holds the face analyzer once its models have loaded (loaded in a background thread)."""

    def __init__(self):
        self.analyzer = None
        self.reason: Optional[str] = "face models are loading"
        self.loaded_at: Optional[float] = None

    def __call__(self):
        return self.analyzer, self.reason


def create_app(
    settings: Optional[Settings] = None,
    analyzer_factory: Optional[Callable[[Settings], tuple]] = None,
    notifier_transport: Transport = twilio_transport,
    clock: Callable[[], float] = time.time,
    background: bool = True,
) -> FastAPI:
    settings = settings or load_settings()
    db = Database(settings.db_path)
    events = EventLog(db, clock=clock)
    door = VirtualDoor(db, settings.unlock_seconds, events=events, clock=clock)
    engine = AccessEngine(db, door, settings.policy, events=events, clock=clock)
    gallery = Gallery()
    gallery.load(db.all_embeddings())
    vision = VisionState()
    notifier = Notifier(settings, db, events, transport=notifier_transport, clock=clock)
    events.add_listener(notifier.on_event)
    camera = CameraService(vision, gallery, engine, events, db, settings.snapshots_dir, clock=clock)

    def load_vision():
        if analyzer_factory is not None:
            analyzer, reason = analyzer_factory(settings)
        else:
            from .vision.runtime import load_analyzer

            analyzer, reason = load_analyzer(settings)
        vision.analyzer, vision.reason = analyzer, reason
        vision.loaded_at = clock()
        if analyzer is None:
            log.warning("face recognition unavailable: %s", reason)
            events.emit("system", "warning", f"Face recognition unavailable: {reason}")
        else:
            log.info("face recognition ready (%s), %d enrolled face(s)",
                     "TEST DOUBLE" if getattr(analyzer, "is_test_double", False) else f"models: {settings.models_dir}",
                     len(gallery))

    def cleanup_snapshots():
        cutoff = time.time() - settings.snapshot_retention_days * 86400
        if settings.snapshots_dir.is_dir():
            for p in settings.snapshots_dir.glob("*.jpg"):
                if p.stat().st_mtime < cutoff:
                    p.unlink(missing_ok=True)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        dist_ok = (settings.frontend_dist / "index.html").is_file()
        log.info("database: %s", settings.db_path)
        log.info("frontend: %s", f"serving {settings.frontend_dist}" if dist_ok else f"NOT FOUND at {settings.frontend_dist} (API only)")
        log.info("admin token: %s", "set" if settings.admin_token else "NOT SET (admin endpoints return 503; see .env.example)")
        ch = notifier.channels()
        log.info("notifications: %s", ", ".join(k for k, v in ch.items() if v) or "not configured")
        log.info("loading face recognition models...")
        cleanup_snapshots()
        notifier.start()
        if background:
            threading.Thread(target=load_vision, name="vision-loader", daemon=True).start()
        else:
            load_vision()
        task = asyncio.create_task(_housekeeping()) if background else None
        yield
        if task:
            task.cancel()
        notifier.stop()

    async def _housekeeping():
        while True:
            await asyncio.sleep(1.0)
            try:
                door.tick()
                await run_in_threadpool(engine.expire_holds)
            except Exception:
                log.exception("housekeeping failed")

    app = FastAPI(title="Smart Home Security API", version=API_VERSION, lifespan=lifespan)
    app.state.settings, app.state.db, app.state.events, app.state.door = settings, db, events, door
    app.state.engine, app.state.gallery, app.state.vision, app.state.notifier, app.state.camera = engine, gallery, vision, notifier, camera
    app.state.load_vision = load_vision
    app.add_middleware(
        CORSMiddleware, allow_origins=list(settings.allowed_origins), allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
    )

    # ------------------------------------------------------------ auth
    def _token_ok(header: Optional[str]) -> bool:
        if not settings.admin_token or not header or not header.startswith("Bearer "):
            return False
        return hmac.compare_digest(header[7:].encode(), settings.admin_token.encode())

    def _loopback(host: Optional[str]) -> bool:
        if host in ("testclient", "localhost"):
            return True
        try:
            return ipaddress.ip_address(host or "").is_loopback
        except ValueError:
            return False

    def require_admin(request: Request):
        if not settings.admin_token:
            raise HTTPException(503, "admin endpoints disabled: set SHS_ADMIN_TOKEN in backend/.env")
        if not _token_ok(request.headers.get("authorization")):
            raise HTTPException(401, "admin token required", headers={"WWW-Authenticate": "Bearer"})

    def require_reader(request: Request):
        """Read access: same-machine clients, or anyone presenting the admin token."""
        if _loopback(request.client.host if request.client else None) or _token_ok(request.headers.get("authorization")):
            return
        raise HTTPException(401, "token required for remote clients")

    def ws_allowed(ws: WebSocket) -> bool:
        origin = ws.headers.get("origin")
        if origin is not None and origin not in settings.allowed_origins:
            return False  # blocks cross-site WebSocket hijacking from other web pages
        host = ws.client.host if ws.client else None
        return _loopback(host) or _token_ok("Bearer " + (ws.query_params.get("token") or ""))

    # ------------------------------------------------------------ system
    @app.get("/api/health")
    def health():
        return {"ok": True, "version": API_VERSION, "time": clock()}

    @app.get("/api/system/status", dependencies=[Depends(require_reader)])
    def system_status():
        analyzer, reason = vision()
        return {
            "version": API_VERSION,
            "time": clock(),
            "vision": {"ready": analyzer is not None, "reason": reason, "models_dir": str(settings.models_dir.name),
                       "test_double": bool(getattr(analyzer, "is_test_double", False))},
            "enrolled_faces": len(gallery),
            "members": len(db.list_members()),
            "door": door.snapshot(),
            "notifications": notifier.channels(),
            "admin_enabled": bool(settings.admin_token),
            "camera": camera.status(),
            "policy": {
                "match_threshold": settings.policy.match_threshold,
                "uncertain_threshold": settings.policy.uncertain_threshold,
                "hold_timeout_s": settings.policy.hold_timeout_s,
            },
        }

    # ------------------------------------------------------------ members & enrolment
    @app.get("/api/members", dependencies=[Depends(require_admin)])
    def list_members():
        return {"items": db.list_members()}

    @app.post("/api/members", status_code=201, dependencies=[Depends(require_admin)])
    def create_member(body: MemberCreate):
        m = db.create_member(body.name.strip(), body.relation.strip() or "family", _schedule(body.schedule))
        events.emit("enrollment", "info", f"Member registered: {m['name']}", member_id=m["id"])
        return m

    @app.get("/api/members/{member_id}", dependencies=[Depends(require_admin)])
    def get_member(member_id: int):
        m = db.get_member(member_id)
        if not m:
            raise HTTPException(404, "member not found")
        return {**m, "faces": db.list_faces(member_id)}

    @app.patch("/api/members/{member_id}", dependencies=[Depends(require_admin)])
    def update_member(member_id: int, body: MemberUpdate):
        if not db.get_member(member_id):
            raise HTTPException(404, "member not found")
        fields = _dump(body)
        if "schedule" in fields:
            fields["schedule"] = _schedule(body.schedule)
        return db.update_member(member_id, **fields)

    @app.delete("/api/members/{member_id}", status_code=204, dependencies=[Depends(require_admin)])
    def delete_member(member_id: int):
        if not db.delete_member(member_id):
            raise HTTPException(404, "member not found")
        gallery.load(db.all_embeddings())
        events.emit("enrollment", "warning", f"Member #{member_id} and their face data deleted", data={"member_id": member_id})

    @app.post("/api/members/{member_id}/faces", dependencies=[Depends(require_admin)])
    async def enroll_faces(member_id: int, files: List[UploadFile] = File(...)):
        """Explicit enrolment from homeowner-uploaded photos. Camera frames are never enrolled."""
        member = db.get_member(member_id)
        if not member:
            raise HTTPException(404, "member not found")
        analyzer, reason = vision()
        if analyzer is None:
            raise HTTPException(503, f"face recognition unavailable: {reason}")
        if not 1 <= len(files) <= 10:
            raise HTTPException(422, "upload 1 to 10 images")
        results = []
        for f in files:
            data = await f.read(settings.max_frame_bytes * 5 + 1)
            if len(data) > settings.max_frame_bytes * 5:
                results.append({"file": f.filename, "enrolled": False, "reason": "file larger than 10 MB"})
                continue
            try:
                analysis = await run_in_threadpool(analyzer.analyze, data)
            except ValueError as e:
                results.append({"file": f.filename, "enrolled": False, "reason": str(e)})
                continue
            if len(analysis.faces) != 1:
                results.append({"file": f.filename, "enrolled": False, "reason": f"expected exactly one face, found {len(analysis.faces)}"})
                continue
            face = analysis.faces[0]
            if not face.quality_ok or face.embedding is None:
                results.append({"file": f.filename, "enrolled": False, "reason": face.quality_reason})
                continue
            fid = db.add_face(member_id, face.embedding, face.det_score, "upload")
            results.append({"file": f.filename, "enrolled": True, "face_id": fid, "det_score": round(face.det_score, 3)})
        gallery.load(db.all_embeddings())
        n = sum(r["enrolled"] for r in results)
        events.emit("enrollment", "info", f"{n} face image(s) enrolled for {member['name']}", member_id=member_id)
        return {"member_id": member_id, "results": results, "enrolled": n}

    @app.delete("/api/members/{member_id}/faces/{face_id}", status_code=204, dependencies=[Depends(require_admin)])
    def delete_face(member_id: int, face_id: int):
        if not db.delete_face(member_id, face_id):
            raise HTTPException(404, "face not found")
        gallery.load(db.all_embeddings())

    # ------------------------------------------------------------ access decisions
    @app.get("/api/access/decisions", dependencies=[Depends(require_reader)])
    def list_decisions(limit: int = Query(50, ge=1, le=500), outcome: Optional[str] = None, pending_holds: bool = False):
        sql, params = "SELECT * FROM access_decisions WHERE 1=1", []
        if outcome:
            sql += " AND outcome = ?"
            params.append(outcome.upper())
        if pending_holds:
            sql += " AND hold_state = 'pending'"
        sql += " ORDER BY id DESC LIMIT ?"
        params.append(limit)
        return {"items": db.query(sql, tuple(params))}

    @app.post("/api/access/holds/{hold_id}/resolve", dependencies=[Depends(require_admin)])
    def resolve_hold(hold_id: int, body: HoldResolve):
        try:
            decision = engine.resolve_hold(hold_id, Outcome(body.action), actor="homeowner", note=body.note)
        except HoldError as e:
            raise HTTPException(409, str(e))
        return decision.to_dict()

    # ------------------------------------------------------------ events
    @app.get("/api/events", dependencies=[Depends(require_reader)])
    def list_events(limit: int = Query(50, ge=1, le=500), since: Optional[float] = None, type: Optional[List[str]] = Query(None), before_id: Optional[int] = None):
        return {"items": events.list(limit=limit, since=since, types=type, before_id=before_id)}

    @app.get("/api/events/{event_id}/snapshot", dependencies=[Depends(require_reader)])
    def event_snapshot(event_id: int):
        row = events.get(event_id)
        if not row or not row.get("snapshot"):
            raise HTTPException(404, "no snapshot for this event")
        path = (settings.snapshots_dir / row["snapshot"]).resolve()
        if path.parent != settings.snapshots_dir.resolve() or not path.is_file():
            raise HTTPException(404, "snapshot file missing")
        return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})

    # ------------------------------------------------------------ door
    @app.get("/api/door", dependencies=[Depends(require_reader)])
    def door_state():
        return door.snapshot()

    @app.post("/api/door/lock", dependencies=[Depends(require_admin)])
    def door_lock(body: Optional[LockRequest] = None):
        door.lock(f"manual lock by homeowner{': ' + body.reason if body and body.reason else ''}")
        return door.snapshot()

    # ------------------------------------------------------------ notifications
    @app.post("/api/notifications/test", dependencies=[Depends(require_admin)])
    def notification_test(body: Optional[TestNotification] = None):
        text = (body.message if body and body.message else None) or "Smart Home Security: test notification."
        return {**notifier.send_now(None, text), "channels": notifier.channels()}

    # ------------------------------------------------------------ websockets
    @app.websocket("/ws/events")
    async def ws_events(ws: WebSocket):
        if not ws_allowed(ws):
            await ws.close(code=1008)
            return
        await ws.accept()
        q = events.subscribe()
        try:
            await ws.send_json({"type": "hello", "version": API_VERSION})
            while True:
                ev = await q.get()
                await ws.send_json({"type": "event", "event": ev})
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            events.unsubscribe(q)

    @app.websocket("/ws/camera")
    async def ws_camera(ws: WebSocket):
        """Protocol: client sends {"type":"hello",...} then binary frames: <uint32 seq><uint32 ms> + JPEG."""
        if not ws_allowed(ws):
            await ws.close(code=1008)
            return
        await ws.accept()
        session = None
        try:
            hello = await asyncio.wait_for(ws.receive_json(), timeout=10)
            if not isinstance(hello, dict) or hello.get("type") != "hello":
                await ws.send_json({"type": "error", "error": "first message must be hello"})
                await ws.close(code=1002)
                return
            info = {k: hello.get(k) for k in ("label", "width", "height", "fps")}
            camera_id = str(hello.get("camera_id") or "front-door")[:40]
            session = await run_in_threadpool(camera.open, camera_id, info)
            analyzer, reason = vision()
            await ws.send_json({"type": "ready", "session": session.session_id, "camera_id": camera_id,
                                "vision": {"ready": analyzer is not None, "reason": reason,
                                           "test_double": bool(getattr(analyzer, "is_test_double", False))},
                                "enrolled_faces": len(gallery)})
            while True:
                msg = await ws.receive()
                if msg.get("type") == "websocket.disconnect":
                    break
                data = msg.get("bytes")
                if data is None:
                    continue  # ignore text keep-alives
                if len(data) < 9 or len(data) > settings.max_frame_bytes:
                    await ws.send_json({"type": "error", "error": "invalid frame size"})
                    continue
                seq, _client_ms = struct.unpack(">II", data[:8])
                try:
                    result = await run_in_threadpool(session.process, seq, data[8:])
                except ValueError as e:
                    result = {"type": "error", "seq": seq, "error": str(e)}
                except Exception as e:
                    log.exception("frame processing failed")
                    result = {"type": "error", "seq": seq, "error": f"processing failed: {type(e).__name__}"}
                await ws.send_json(result)
        except (WebSocketDisconnect, asyncio.TimeoutError):
            pass
        finally:
            if session is not None:
                await run_in_threadpool(session.close)

    # ------------------------------------------------------------ frontend (optional, same origin)
    if settings.frontend_dist.is_dir() and (settings.frontend_dist / "index.html").is_file():
        app.mount("/", StaticFiles(directory=str(settings.frontend_dist), html=True), name="frontend")
    else:
        @app.get("/")
        def root():
            return JSONResponse({"message": "Smart Home Security API. Frontend build not found; see README.", "docs": "/docs"})

    return app


# Tests set SHS_NO_AUTOAPP=1 and build isolated apps with create_app().
app = None if os.environ.get("SHS_NO_AUTOAPP") else create_app()  # type: ignore[assignment]
