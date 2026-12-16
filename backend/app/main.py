"""FastAPI application. Start with:  python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"""

from __future__ import annotations

import asyncio
import collections
import hmac
import ipaddress
import os
import logging
import json
import math
import re
import secrets
import sqlite3
import struct
import threading
import time
from urllib.parse import urlparse
from contextlib import asynccontextmanager
from dataclasses import replace
from typing import Callable, List, Optional

from datetime import datetime, timedelta

from fastapi import Depends, FastAPI, File, Form, HTTPException, Path, Query, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response, StreamingResponse
from fastapi.staticfiles import StaticFiles


from . import pdf, photos, system_settings
from .access.decision import Outcome
from .access.door import VirtualDoor
from .access.engine import AccessEngine, HoldError, OverrideError
from .access.settings import AccessSettings, AccessSettingsStore, SettingsError
from .camera import CameraService
from .vision import pose
from .streaming import BOUNDARY, StreamTickets, Viewers, mjpeg
from .security import analytics, feed
from .security.analysis import SecurityAnalyzer, attempt_counts
from .security.monitor import SecurityMonitor
from .config import Settings, _lan_ipv4, load_settings
from .db import SCHEMA_VERSION, Database, audit, member_photo_file
from .envfile import update_env_file
from .intel import llm as intel_llm
from .intel.routes import register as register_intel
from .intel.service import IntelService
from .events import EventLog
from .notify import Notifier
from .admin_auth import AdminSessions, COOKIE_NAME, PAIR_TTL_S, SESSION_TTL_S, qr_data_url
from .mobile_pages import render_approval_page, render_pair_page
from .approvals import request_state, stuck_claims, ACTIONS, ApprovalError, ApprovalLinks
from .providers import Transport, http_transport
from .tunnel import QuickTunnel, backend_port, host_resolves
from .whatsapp import ButtonBridge, CombinedWhatsApp, NoWhatsApp, WhatsAppBridge
from .whatsapp_cloud import CLOUD_REF, WhatsAppCloudAPI
from .prefs import (ALERT_LEVELS, COOLDOWN_MAX_S, COOLDOWN_MIN_S, FRAME_RATE_MAX, FRAME_RATE_MIN, AlertPrefs, CameraPrefs,
                    PrefsStore, mask_phone)
from .schemas import (AccessSettingsUpdate, AlertPrefsUpdate, CameraPrefsUpdate, ApprovalAction, LockRequest, ManualUnlock, MemberCreate,
                      MemberUpdate, Schedule)
from .vision.matcher import Gallery
from .guests.service import VisitorError, VisitorService
from .guests.store import all_guest_embeddings, store_guest_faces


class FrontendFiles(StaticFiles):
    """The frontend build (index.html, assets/app.css, assets/main.js: fixed names). `no-cache` makes the browser ask
    before reusing a stored copy (a cheap 304 when unchanged), so after an update it never mixes new code with an old
    stylesheet."""

    async def get_response(self, path, scope):
        r = await super().get_response(path, scope)
        r.headers.setdefault("Cache-Control", "no-cache")
        return r


log = logging.getLogger("shs")
if not log.handlers:
    # uvicorn only configures its own loggers; without this, INFO lines from the app never reach the terminal.
    _h = logging.StreamHandler()
    _h.setFormatter(logging.Formatter("%(levelname)s:     [%(name)s] %(message)s"))
    log.addHandler(_h)
    log.setLevel(logging.INFO)
    log.propagate = False
API_VERSION = "1.0"

_TOKEN_IN_TEXT = re.compile(r"((?:token|ticket|sig)=)[^&\s\"']+", re.IGNORECASE)


class _RedactTokens(logging.Filter):
    """uvicorn logs WebSocket paths with their query string; never let ?token=... reach the terminal or a log file."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            msg = record.getMessage()
        except Exception:
            return True
        if "token=" in msg.lower() or "ticket=" in msg.lower() or "sig=" in msg.lower():
            record.msg, record.args = _TOKEN_IN_TEXT.sub(r"\1[redacted]", msg), ()
        return True


for _name in ("uvicorn.error", "uvicorn.access"):
    logging.getLogger(_name).addFilter(_RedactTokens())


def json_dumps(v) -> str:
    return json.dumps(v, ensure_ascii=False, sort_keys=True)[:800]


def websocket_library() -> Optional[str]:
    """The package uvicorn uses for WebSockets ('websockets' or 'wsproto'), or None when neither is installed."""
    import importlib.util  # noqa: PLC0415

    for name in ("websockets", "wsproto"):
        if importlib.util.find_spec(name) is not None:
            return name
    return None


class BodyLimit:
    """Reject request bodies over `limit(path)` bytes before they are read (uploads are otherwise spooled
    to disk before the admin check runs)."""

    def __init__(self, app, limit: Callable[[str], int]):
        self.app, self.limit = app, limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        limit = self.limit(scope.get("path", ""))
        length = dict(scope.get("headers") or []).get(b"content-length")
        if length is not None and (not length.isdigit() or int(length) > limit):
            return await JSONResponse({"detail": f"request body too large (max {limit // 1_000_000} MB)"}, status_code=413)(scope, receive, send)
        seen = 0

        async def limited():
            nonlocal seen
            msg = await receive()
            if msg["type"] == "http.request":
                seen += len(msg.get("body", b""))
                if seen > limit:
                    return {"type": "http.disconnect"}  # stop reading a chunked body that grows past the limit
            return msg

        return await self.app(scope, limited, send)


class TokenThrottle:
    """After `max_failures` wrong admin tokens from one client within `window` seconds, refuse further tries
    from that client until the window has passed."""

    def __init__(self, clock: Callable[[], float], max_failures: int = 10, window: float = 300.0):
        self.clock, self.max_failures, self.window = clock, max_failures, window
        self._fails: dict[str, collections.deque] = {}
        self._lock = threading.Lock()

    def _recent(self, host: str) -> collections.deque:
        q = self._fails.setdefault(host, collections.deque())
        cutoff = self.clock() - self.window
        while q and q[0] < cutoff:
            q.popleft()
        return q

    def blocked(self, host: str) -> bool:
        with self._lock:
            return len(self._recent(host)) >= self.max_failures

    def failed(self, host: str) -> bool:
        """Record a failure. True when this failure starts a block (so it can be logged once)."""
        with self._lock:
            q = self._recent(host)
            q.append(self.clock())
            return len(q) == self.max_failures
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
    if d.get("start") and d.get("start") == d.get("end"):
        raise HTTPException(422, "schedule.start and schedule.end must differ (the window would be empty)")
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
    notifier_transport: Transport = http_transport,
    whatsapp_bridge=None,
    button_bridge=None,
    tunnel=None,
    clock: Callable[[], float] = time.time,
    background: bool = True,
    llm_factory: Optional[Callable[[Settings], tuple]] = None,
    whatsapp_cloud=None,
) -> FastAPI:
    settings = settings or load_settings()
    restored = system_settings.apply_pending_restore(settings.db_path, settings.db_path.parent, SCHEMA_VERSION)  # before opening it
    db = Database(settings.db_path)
    settings = system_settings.load(db, settings)  # homeowner-edited thresholds, HOLD timeout, retention (validated)
    events = EventLog(db, clock=clock)
    if restored:
        log.warning(restored)
        events.emit("system", "warning", restored)
    # .env values are the defaults; the homeowner's saved choices (Access Control Settings) override them.
    access_settings = AccessSettingsStore(db, AccessSettings(relock_seconds=settings.unlock_seconds))
    cur = access_settings.get()
    door = VirtualDoor(db, cur.relock_seconds, events=events, clock=clock, auto_relock=cur.auto_relock_enabled)
    engine = AccessEngine(db, door, settings.policy, events=events, clock=clock, settings=access_settings.get)
    gallery = Gallery()

    def reload_gallery() -> None:
        """Members' and registered guests' face embeddings (one search space for the camera)."""
        bad = gallery.load(db.all_embeddings(), all_guest_embeddings(db))
        if bad:  # damaged rows are never compared; the homeowner is told whose face data to register again
            names = sorted({f"member #{i}" if k == "m" else f"guest #{i}" for k, i in bad})
            log.warning("skipped %d unusable stored face embedding(s): %s", len(bad), ", ".join(names))
            events.emit("system", "warning", f"Face data damaged for {', '.join(names)}: register the face again "
                        f"({len(bad)} stored embedding(s) ignored)", data={"invalid_embeddings": len(bad)})

    reload_gallery()
    from .trusted import TrustedFriendError, TrustedFriendService
    trusted = TrustedFriendService(db, events, reload_gallery, settings.photos_dir, clock=clock)
    vision = VisionState()
    # Settings page preferences. .env values are the defaults; saved choices override them. None of them decide access.
    alert_prefs = PrefsStore(db, "alerts.", AlertPrefs(cooldown_seconds=min(COOLDOWN_MAX_S, max(COOLDOWN_MIN_S, settings.notify_cooldown_s))))
    camera_prefs = PrefsStore(db, "camera.", CameraPrefs())
    def homeowner() -> dict:
        """Name and phone from the homeowner profile (Settings); the .env value is the fallback for older installs."""
        saved = db.get_settings()
        return {"name": saved.get("profile.name") or "", "phone": saved.get("profile.phone") or settings.homeowner_phone or ""}

    # WhatsApp through the homeowner's own account (linked device, backend/whatsapp_bridge); tests pass a test double
    if whatsapp_bridge is not None:
        whatsapp = whatsapp_bridge
    elif settings.whatsapp_enabled:
        whatsapp = WhatsAppBridge(settings.data_dir, node=settings.whatsapp_node, chrome=settings.whatsapp_chrome)
    else:
        whatsapp = NoWhatsApp()
    cloud_api = whatsapp_cloud
    if cloud_api is None and settings.whatsapp_cloud_enabled:
        cloud_api = WhatsAppCloudAPI(settings)
    # Cloud API is preferred when enabled; otherwise preserve the existing separate Baileys button bridge.
    if button_bridge is not None:
        whatsapp = CombinedWhatsApp(whatsapp, button_bridge)
    elif cloud_api is not None:
        whatsapp = CombinedWhatsApp(whatsapp, cloud_api)
    elif settings.whatsapp_enabled and settings.whatsapp_buttons:
        whatsapp = CombinedWhatsApp(whatsapp, ButtonBridge(settings.data_dir, node=settings.whatsapp_node))
    # public https address for the approval links: a Cloudflare quick tunnel (SHS_TUNNEL=quick) unless SHS_PUBLIC_BASE_URL is set
    if tunnel is None and settings.tunnel == "quick" and not settings.public_base_url:
        tunnel = QuickTunnel(*backend_port())
    approvals = ApprovalLinks(db, settings.data_dir, clock=clock)
    sessions = AdminSessions(settings.data_dir, clock=clock)
    native_button_tests: dict[str, tuple[str, float]] = {}
    notifier = Notifier(settings, db, events, transport=notifier_transport, clock=clock, prefs=alert_prefs.get, recipient=homeowner,
                        whatsapp=whatsapp, approvals=approvals)
    events.add_listener(notifier.on_event)
    # advisory only: reads recorded decisions/events and logs security_alert events; it has no access to the door
    analyzer = SecurityAnalyzer(db, events, settings.policy, clock=clock)
    events.add_listener(analyzer.on_event)
    # AI Security Intelligence: explains findings with retrieved knowledge and an optional language model. Advisory only:
    # its tools read through a read-only SQLite connection and it has no reference to AccessEngine or the door.
    make_llm = llm_factory or intel_llm.from_settings
    llm, llm_reason = make_llm(settings)
    intel = IntelService(settings, db, events, notifier, llm=llm, llm_reason=llm_reason, clock=clock)
    events.add_listener(intel.on_event)
    from .vision.tracker import continue_track_ids_after

    continue_track_ids_after(db.one("SELECT MAX(track_id) AS n FROM access_decisions")["n"] or 0)
    camera = CameraService(vision, gallery, engine, events, db, settings.snapshots_dir, clock=clock)
    # visitor requests and guests: homeowner approval, consent (no one-time codes). It hands evidence to AccessEngine,
    # which decides; it has no reference to the door.
    visitors = VisitorService(settings, db, events, notifier, engine, reload_gallery, clock=clock)
    monitor = SecurityMonitor(events, clock=clock)  # tampering and untrusted-context indicators; no access to the door
    camera.monitor = monitor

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
            enroll_pending(analyzer)

    def enroll_pending(analyzer) -> None:
        """Photos saved while face recognition was unavailable are enrolled as soon as it runs: same analyzer, same
        quality rules as an upload. A member counts as enrolled only after the embedding is stored."""
        from .vision.runtime import enrol_quality

        rows = db.query("SELECT m.id, m.name FROM members m WHERE m.photo IS NOT NULL "
                        "AND NOT EXISTS (SELECT 1 FROM face_embeddings f WHERE f.member_id = m.id)")
        done = 0
        for m in rows:
            path = photos.resolve(settings.photos_dir, member_photo_file(db, m["id"]))
            if path is None:
                continue
            try:
                faces = analyzer.analyze(path.read_bytes()).faces
            except Exception as e:  # noqa: BLE001 - one bad photo must not stop the others
                db.set_enroll_error(m["id"], f"photo not enrolled: {e}")
                continue
            face = faces[0] if len(faces) == 1 else None
            err = (f"expected exactly one face, found {len(faces)}" if face is None else enrol_quality(face, settings.min_sharpness))
            if err:
                db.set_enroll_error(m["id"], f"photo not enrolled: {err}")
                continue
            db.add_face(m["id"], face.embedding, face.det_score, "profile", replace_source=True)
            db.set_enroll_error(m["id"], None)
            events.emit("enrollment", "info", f"Saved photo enrolled for {m['name']} now that face recognition runs", member_id=m["id"])
            done += 1
        if done:
            reload_gallery()
            log.info("enrolled %d saved photo(s) that were waiting for face recognition", done)

    def cleanup_snapshots():
        cutoff = time.time() - settings.snapshot_retention_days * 86400
        if settings.snapshots_dir.is_dir():
            for p in settings.snapshots_dir.glob("*.jpg"):
                if p.stat().st_mtime < cutoff:
                    p.unlink(missing_ok=True)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        dist_ok = (settings.frontend_dist / "index.html").is_file()
        ws_lib = websocket_library()
        if ws_lib is None:
            # uvicorn then answers every WebSocket with 404: every page shows "Backend offline" for live updates
            log.error("no WebSocket support: install it with  pip install websockets==15.0.1  (see requirements.txt), "
                      "then restart. Live updates and the camera will not connect until then.")
        log.info("database: %s", settings.db_path)
        log.info("frontend: %s", f"serving {settings.frontend_dist}" if dist_ok else f"NOT FOUND at {settings.frontend_dist} (API only)")
        log.info("admin token: %s", "set" if settings.admin_token else "not set (changes only from this laptop; other devices are refused)")
        if settings.admin_token and len(settings.admin_token) < 24:
            log.warning("admin token is short (%d characters). Use: python -c \"import secrets; print(secrets.token_urlsafe(32))\"", len(settings.admin_token))
        log.info("allowed hosts: %s", ", ".join(settings.allowed_hosts))
        from .config_check import check as check_config, summary as config_summary

        items = check_config(settings)
        log.info("configuration: %s (details: python scripts/check_config.py)", config_summary(items))
        for i in items:
            if i.level in ("ERROR", "WARN"):
                (log.warning if i.level == "ERROR" else log.info)("config %s %s: %s", i.level, i.name, i.message)
        ch = notifier.channels()
        log.info("notifications: %s", ", ".join(k for k, v in ch.items() if v) or "not configured")
        log.info("loading face recognition models...")
        cleanup_snapshots()
        if tunnel is not None:
            await run_in_threadpool(tunnel.start)
        if isinstance(whatsapp, CombinedWhatsApp):
            # the buttons device always starts (first time: it writes the QR code to data/baileys-qr.png); whatsapp-web.js as before
            threading.Thread(target=whatsapp.buttons.start, name="whatsapp-buttons-start", daemon=True).start()
            if getattr(whatsapp.main, "has_session", False):
                threading.Thread(target=whatsapp.main.start, name="whatsapp-start", daemon=True).start()
        elif settings.whatsapp_enabled and getattr(whatsapp, "has_session", False):
            # linked before: reconnect in the background (WhatsApp Web takes a while to open)
            threading.Thread(target=whatsapp.start, name="whatsapp-start", daemon=True).start()
        try:
            app.state.report_stuck_claims()
        except Exception:
            log.exception("could not check unfinished WhatsApp answers")
        notifier.start()
        intel.start()
        if background:
            threading.Thread(target=load_vision, name="vision-loader", daemon=True).start()
        else:
            load_vision()
        task = asyncio.create_task(_housekeeping()) if background else None
        relock = asyncio.create_task(_door_relock()) if background else None
        yield
        if task:
            task.cancel()
        if relock:
            relock.cancel()
        notifier.stop()
        intel.stop()
        await run_in_threadpool(whatsapp.stop)
        if tunnel is not None:
            await run_in_threadpool(tunnel.stop)

    async def _door_relock():
        """Relocks the virtual door at its deadline (to about 50 ms), not at the next 1-second housekeeping pass."""
        while True:
            left = door.seconds_to_relock()
            await asyncio.sleep(0.5 if left is None else min(0.5, max(0.02, left)))
            try:
                door.tick()
            except Exception:
                log.exception("door relock failed")

    async def _housekeeping():
        last_cleanup = time.time()
        while True:
            await asyncio.sleep(1.0)
            try:
                door.tick()
                await run_in_threadpool(engine.expire_holds)
                if hasattr(whatsapp, "replies"):
                    # Call the CORRECT button reply processor from app.state (not the simple local one)
                    # The correct one properly handles ApprovalError exceptions and calls _button_reply
                    await run_in_threadpool(app.state.process_button_replies)
                await run_in_threadpool(visitors.tick)
                await run_in_threadpool(intel.tick)
                if time.time() - last_cleanup > 3600:  # snapshot retention also applies to a long-running backend
                    last_cleanup = time.time()
                    await run_in_threadpool(cleanup_snapshots)
            except Exception:
                log.exception("housekeeping failed")

    # No public /docs, /redoc or /openapi.json: the API description is in docs/api.md.
    app = FastAPI(title="Smart Home Security API", version=API_VERSION, lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings, app.state.db, app.state.events, app.state.door = settings, db, events, door
    app.state.engine, app.state.gallery, app.state.vision, app.state.notifier, app.state.camera = engine, gallery, vision, notifier, camera
    app.state.reload_gallery = reload_gallery  # tests and maintenance code reload after changing stored faces
    app.state.load_vision = load_vision
    app.state.analyzer = analyzer
    app.state.intel = intel
    app.state.visitors = visitors
    app.state.whatsapp, app.state.approvals, app.state.tunnel = whatsapp, approvals, tunnel
    app.state.sessions = sessions
    app.state.whatsapp_cloud = cloud_api
    app.state.alert_prefs, app.state.camera_prefs = alert_prefs, camera_prefs
    app.add_middleware(GZipMiddleware, minimum_size=500)
    app.add_middleware(
        CORSMiddleware, allow_origins=list(settings.allowed_origins), allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type", "X-Visitor-Token"],
    )
    # Bodies: one photo (5 MB) plus form overhead; the multi-photo enrolment route allows up to 10 photos.
    one_photo = settings.max_photo_bytes + 1_000_000
    app.add_middleware(BodyLimit, limit=lambda path: system_settings.MAX_BACKUP_BYTES + 1_000_000 if path == "/api/system/restore"
                       else one_photo * 10 if path.endswith(("/faces", "/face-scan")) else one_photo)
    # Only answer to the expected Host names (DNS rebinding protection). Added last, so it runs first.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(settings.allowed_hosts))
    @app.exception_handler(sqlite3.DatabaseError)
    async def _database_down(request: Request, exc: sqlite3.DatabaseError):
        # a locked, damaged or missing database file: say so (503), instead of a bare 500 the page cannot explain
        log.error("database error on %s %s: %s", request.method, request.url.path, exc)
        return JSONResponse({"detail": "database unavailable"}, status_code=503)

    @app.exception_handler(OverflowError)
    async def _too_large(request: Request, exc: OverflowError):
        # SQLite integers are 64 bit: an id beyond that is bad input, not a server error
        return JSONResponse({"detail": "number out of range"}, status_code=422)

    throttle = TokenThrottle(clock)
    app.state.throttle = throttle

    # ------------------------------------------------------------ auth
    def _token_ok(header: Optional[str]) -> bool:
        if not settings.admin_token or not header or not header.startswith("Bearer "):
            return False
        return hmac.compare_digest(header[7:].encode(), settings.admin_token.encode())

    def _loopback(host: Optional[str]) -> bool:
        """A client on this computer that may read without the token (SHS_LOOPBACK_TRUSTED, default on)."""
        if not settings.loopback_trusted:
            return False
        if host in ("testclient", "localhost"):
            return True
        try:
            return ipaddress.ip_address(host or "").is_loopback
        except ValueError:
            return False

    def _client(conn) -> str:
        return conn.client.host if conn.client else "unknown"

    def _bad_token(host: str) -> None:
        if throttle.failed(host):
            log.warning("too many wrong admin tokens from %s: refusing tokens from it for %.0f s", host, throttle.window)
            events.emit("system", "warning", f"Too many wrong admin tokens from {host}; further tries are refused for 5 minutes")

    def _is_https(conn) -> bool:
        """True for HTTPS/WSS requests, including requests arriving over a Cloudflare tunnel or HTTPS reverse proxy."""
        if conn.url.scheme in ("https", "wss"):
            return True
        host = (conn.headers.get("host") or "").split(":")[0].lower()
        proto = (conn.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
        return _via_public_address(conn) and (
            proto == "https"
            or host.endswith(".trycloudflare.com")
            or host.endswith(".tunnelmole.net")
            or host.endswith(".tunnelmole.com")
            or host.endswith(".serveousercontent.com")
            or host.endswith(".lhr.life")
            or (public_host is not None and host == public_host.lower() and (settings.public_base_url or "").startswith("https://"))
        )

    def _cookie_ok(conn, require_csrf: bool = False) -> bool:
        """True when the request carries a valid signed HttpOnly admin session cookie (and passes CSRF checks on writes)."""
        if not settings.admin_token:
            return False
        raw = conn.cookies.get(COOKIE_NAME)
        if not sessions.verify_cookie(raw):
            return False
        if require_csrf:
            if not origin_allowed(conn, conn.headers.get("origin")):
                return False
            if conn.headers.get("sec-fetch-site") == "cross-site":
                return False
        return True

    def _set_session_cookie(resp: Response, request: Request, label: str = "mobile") -> int:
        value, max_age = sessions.mint_cookie(label=label)
        resp.set_cookie(
            COOKIE_NAME,
            value,
            max_age=max_age,
            httponly=True,
            samesite="lax",
            secure=_is_https(request),
            path="/",
        )
        return max_age

    def origin_allowed(conn, origin: Optional[str]) -> bool:
        """SHS_ALLOWED_ORIGINS, or the backend's own address (the page it served itself, on whatever port or scheme).

        The Host header has already passed TrustedHostMiddleware, and another web site cannot send this Origin, so
        accepting it is as safe as the configured list. Without it, the app served on a port other than the ones in
        SHS_ALLOWED_ORIGINS (for example when port 8000 is busy) could not open its own WebSocket or save changes.
        """
        if origin is None or origin in settings.allowed_origins:
            return True
        host = conn.headers.get("host")
        scheme = "https" if _is_https(conn) else {"ws": "http", "wss": "https"}.get(conn.url.scheme, conn.url.scheme)
        return bool(host) and origin == f"{scheme}://{host}"

    def local_changes_ok(conn) -> bool:
        """A change from this laptop that needs no admin token (SHS_LOOPBACK_TRUSTED=1, the default).

        Other web pages open in the same browser also connect from 127.0.0.1, and a plain HTML form can POST to
        the backend without a CORS preflight. So a browser request must come from one of the app's own origins:
        browsers always send Origin on POST/PUT/PATCH/DELETE, and Sec-Fetch-Site marks cross-site requests.
        Programs on this laptop (curl, scripts) send neither header and are trusted like before for reads.
        """
        if not (_loopback(conn.client.host if conn.client else None) and not _via_public_address(conn)):
            return False
        if not origin_allowed(conn, conn.headers.get("origin")):
            return False
        return conn.headers.get("sec-fetch-site") != "cross-site"

    def require_admin(request: Request):
        if local_changes_ok(request):  # this laptop: no token needed (a stale or wrong token in the tab is ignored)
            if request.method != "GET":
                who = "admin" if _token_ok(request.headers.get("authorization")) else ("paired" if _cookie_ok(request, require_csrf=True) else "local")
                audit(db, f"{who}@{_client(request)}", f"{request.method} {request.url.path}", clock=clock)
            return
        if not settings.admin_token:
            raise HTTPException(503, "changes from other devices are disabled: set SHS_ADMIN_TOKEN in backend/.env")
        host, header = _client(request), request.headers.get("authorization")
        if throttle.blocked(host):
            raise HTTPException(429, "too many wrong admin tokens; try again in a few minutes")
        by_token = _token_ok(header)
        by_cookie = (not by_token) and _cookie_ok(request, require_csrf=request.method != "GET")
        if not (by_token or by_cookie):
            if header:  # a token was presented and it was wrong (a missing token is the normal "ask for it" case)
                _bad_token(host)
            raise HTTPException(401, "admin token required", headers={"WWW-Authenticate": "Bearer"})
        if request.method != "GET":  # audit trail of every authorised admin change (no bodies, no tokens)
            actor = "admin" if by_token else "paired"
            audit(db, f"{actor}@{host}", f"{request.method} {request.url.path}", clock=clock)

    def require_admin_token(request: Request):
        """Admin authentication always required, even on this laptop: Bearer SHS_ADMIN_TOKEN or a paired HttpOnly session cookie."""
        if not settings.admin_token:
            raise HTTPException(503, "visitor approval needs SHS_ADMIN_TOKEN in backend/.env")
        host, header = _client(request), request.headers.get("authorization")
        if throttle.blocked(host):
            raise HTTPException(429, "too many wrong admin tokens; try again in a few minutes")
        by_token = _token_ok(header)
        by_cookie = (not by_token) and _cookie_ok(request, require_csrf=True)
        if not (by_token or by_cookie):
            if header:
                _bad_token(host)
            raise HTTPException(401, "admin token required", headers={"WWW-Authenticate": "Bearer"})
        actor = "admin" if by_token else "paired"
        audit(db, f"{actor}@{host}", f"{request.method} {request.url.path.rsplit('/', 1)[0]}/<link>", clock=clock)  # never the token itself

    public_host = urlparse(settings.public_base_url).hostname if settings.public_base_url else None

    def _via_public_address(conn) -> bool:
        """A request that arrived through the public https address (e.g. a tunnel running on this laptop) comes from
        the internet even though the tunnel connects from 127.0.0.1: never treat it as this computer."""
        host = (conn.headers.get("host") or "").split(":")[0].lower()
        if (
            (public_host and host == public_host.lower())
            or host.endswith(".trycloudflare.com")
            or host.endswith(".tunnelmole.net")
            or host.endswith(".tunnelmole.com")
            or host.endswith(".serveousercontent.com")
            or host.endswith(".lhr.life")
        ):
            return True
        # a tunnel or reverse proxy on this laptop may rewrite Host; it still adds forwarding headers, a browser never does
        return any(conn.headers.get(h) for h in ("x-forwarded-for", "forwarded", "cf-connecting-ip", "x-real-ip", "true-client-ip"))

    def require_reader(request: Request):
        """Read access: same-machine clients, anyone presenting the admin token, or a paired HttpOnly session cookie."""
        local = _loopback(request.client.host if request.client else None) and not _via_public_address(request)
        if local or _token_ok(request.headers.get("authorization")) or _cookie_ok(request, require_csrf=False):
            return
        raise HTTPException(401, "token required for remote clients")

    def ws_allowed(ws: WebSocket) -> bool:
        if not origin_allowed(ws, ws.headers.get("origin")):
            return False  # blocks cross-site WebSocket hijacking from other web pages
        host = ws.client.host if ws.client else None
        if _loopback(host) and not _via_public_address(ws):
            return True
        if _cookie_ok(ws, require_csrf=False):
            return True
        token = ws.query_params.get("token")
        if not token or throttle.blocked(_client(ws)):
            return False
        if _token_ok("Bearer " + token):
            return True
        _bad_token(_client(ws))
        return False

    # ------------------------------------------------------------ system
    @app.get("/api/health")
    def health(request: Request):
        try:
            db.one("SELECT COUNT(*) AS n FROM sqlite_master")  # reads the file itself (SELECT 1 never touches it)
            database = True
        except Exception:
            log.exception("health: database check failed")
            database = False
        # ok = the backend process answers; database is reported separately so the page does not call a database
        # problem "backend offline"
        local = _loopback(request.client.host if request.client else None) and not _via_public_address(request)
        analyzer, reason = vision()
        paired_info = sessions.session_info(request.cookies.get(COOKIE_NAME)) if settings.admin_token else None
        paired = paired_info is not None
        return {"ok": True, "version": API_VERSION, "time": clock(), "database": database,
                "token_for_reading": not settings.loopback_trusted, "token_for_changes": not local_changes_ok(request),
                # can THIS client read? False = it needs (or sent a wrong) admin token: an authentication problem, not offline
                "read_ok": local or _token_ok(request.headers.get("authorization")) or paired,
                "paired": paired,
                "paired_expires_at": paired_info["expires_at"] if paired_info else None,
                "paired_remaining_s": paired_info["remaining_s"] if paired_info else 0,
                "pair_ttl_s": PAIR_TTL_S,
                "session_ttl_s": SESSION_TTL_S,
                # dependent service, reported without making the backend "offline"; no paths or secrets
                "recognition": {"ready": analyzer is not None, "reason": reason if analyzer is None else None}}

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
    async def _one_face(analyzer, data: bytes):
        """(face, None) when the image holds exactly one usable face, else (None, reason). Real model output only."""
        try:
            analysis = await run_in_threadpool(analyzer.analyze, data)
        except ValueError as e:
            return None, str(e)
        if len(analysis.faces) != 1:
            return None, f"expected exactly one face, found {len(analysis.faces)}"
        face = analysis.faces[0]
        reason = _enrol_reason(face)
        if reason:
            return None, reason
        return face, None

    def _enrol_reason(face) -> Optional[str]:
        """Faces that are SAVED must be better than what recognition accepts: they are the reference for every frame.
        Same analyzer, same alignment and model as Live Monitoring; only the limits are stricter."""
        from .vision.runtime import enrol_quality

        return enrol_quality(face, settings.min_sharpness)

    async def _check_photo(data: bytes):
        """Validate a profile photo and, when face recognition is running, find its face *before* anything is saved.

        Returns (kind, face, unavailable_reason). Raises 422 if the photo is invalid or has no usable face.
        """
        try:
            kind = photos.validate(data, settings.max_photo_bytes)
        except photos.PhotoError as e:
            raise HTTPException(422, str(e))
        analyzer, reason = vision()
        if analyzer is None:
            return kind, None, reason
        face, err = await _one_face(analyzer, data)
        if face is None:
            raise HTTPException(422, f"photo not enrolled: {err}. Use a clear, front-facing photo with only one face.")
        return kind, face, None

    def _apply_photo(member: dict, data: bytes, kind: str, face, unavailable_reason: Optional[str]) -> dict:
        """Save the checked photo and, if its face was found, enrol it (replacing the previous profile-photo face)."""
        try:
            cleaned, ext = photos.clean(data, kind)
        except photos.PhotoError as e:
            raise HTTPException(422, str(e))
        old = member_photo_file(db, member["id"])
        name = photos.store(settings.photos_dir, member["id"], cleaned, ext)
        try:
            if face is not None:
                db.add_face(member["id"], face.embedding, face.det_score, "profile", replace_source=True)
                db.set_photo(member["id"], name, None)
            else:
                # The old profile-photo face belonged to the photo being replaced; it must not stay enrolled.
                db.delete_faces_from(member["id"], "profile")
                db.set_photo(member["id"], name, f"face recognition unavailable: {unavailable_reason}")
        except Exception:
            photos.remove(settings.photos_dir, name)
            raise
        if old and old != name:
            photos.remove(settings.photos_dir, old)
        reload_gallery()
        if face is not None:
            events.emit("enrollment", "info", f"Profile photo enrolled for {member['name']}", member_id=member["id"],
                        data={"det_score": round(face.det_score, 3)})
            enrollment = {"enrolled": True, "reason": None, "det_score": round(face.det_score, 3)}
        else:
            events.emit("enrollment", "warning", f"Photo saved for {member['name']} but not enrolled: face recognition unavailable",
                        member_id=member["id"], data={"reason": unavailable_reason})
            enrollment = {"enrolled": False, "reason": f"face recognition unavailable: {unavailable_reason}"}
        return {"member": db.get_member(member["id"]), "enrollment": enrollment}

    def _clean_text(value: str, field: str, max_len: int, required: bool) -> str:
        v = " ".join((value or "").split())
        if required and not v:
            raise HTTPException(422, f"{field} is required")
        if len(v) > max_len:
            raise HTTPException(422, f"{field} must be at most {max_len} characters")
        return v

    @app.get("/api/members", dependencies=[Depends(require_reader)])
    def list_members():
        return {"items": db.list_members()}

    # ------------------------------------------------------------ guided multi-angle face scan
    SCAN_ANGLES = ("left", "right", "up", "down")  # plus the front photo, which becomes the profile photo
    SCAN_REQUIRED = ("left", "right")  # up and down are optional: the scan can be finished after front, left, right

    def _cosine(a: list[float], b: list[float]) -> float:
        na, nb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(x * x for x in b))
        return sum(x * y for x, y in zip(a, b)) / (na * nb) if na and nb else -1.0

    async def _check_scan(front: bytes, angles: dict[str, bytes], member_id: Optional[int], guest_id: Optional[int] = None):
        """Check a face scan (front, left, right; up and down when given) before anything is saved. Raises 4xx with the failing angle; returns (kind, front_face, faces).

        Every image must show exactly one clear face, turned the way its angle says (checked from the landmarks), and
        every angle must be the same person as the front photo. A scan that already matches ANOTHER member is refused.
        """
        analyzer, reason = vision()
        if analyzer is None:
            raise HTTPException(503, f"the face scan needs face recognition running: {reason}")
        missing = [a for a in SCAN_REQUIRED if not angles.get(a)]
        if missing:
            raise HTTPException(422, f"face scan incomplete: missing {', '.join(missing)}")
        given = [a for a in SCAN_ANGLES if angles.get(a)]
        try:
            kind = photos.validate(front, settings.max_photo_bytes)
            for a in given:
                photos.validate(angles[a], settings.max_photo_bytes)
        except photos.PhotoError as e:
            raise HTTPException(422, f"face scan: {e}")
        front_face, err = await _one_face(analyzer, front)
        if front_face is None:
            raise HTTPException(422, f"front: {err}. Look straight at the camera.")
        fp = pose.estimate(front_face.kps)
        if fp is None or pose.classify(fp, None) != "front":
            raise HTTPException(422, "front: the face is not looking straight at the camera")
        faces = {}
        for a in given:
            face, err = await _one_face(analyzer, angles[a])
            if face is None:
                raise HTTPException(422, f"{a}: {err}")
            p = pose.estimate(face.kps)
            got = pose.classify(p, fp.pitch) if p else None
            if got != a:
                raise HTTPException(422, f"{a}: the head is not turned {a} ({'looks ' + got if got else 'between angles'})")
            sim = _cosine(face.embedding, front_face.embedding)
            if sim < settings.policy.uncertain_threshold:
                raise HTTPException(422, f"{a}: this does not look like the same person as the front photo (similarity {sim:.2f})")
            faces[a] = face
        other = gallery.match(front_face.embedding)
        if other.similarity >= settings.policy.match_threshold:
            if other.member_id is not None and (guest_id is not None or other.member_id != member_id):
                who = db.get_member(other.member_id)
                raise HTTPException(409, f"this face is already enrolled as {who['name'] if who else 'another member'}; remove it there first")
            if other.guest_id is not None and other.guest_id != guest_id:
                raise HTTPException(409, "this face is already registered for another guest; the homeowner can delete that face data first")
        return kind, front_face, faces

    def _apply_scan(member: dict, front: bytes, kind: str, front_face, faces: dict) -> dict:
        """Save the front photo as the profile photo and store the scanned angles; replaces any earlier scan."""
        result = _apply_photo(member, front, kind, front_face, None)
        got = [a for a in SCAN_ANGLES if a in faces]
        db.replace_scan_faces(member["id"], [(a, faces[a].embedding, faces[a].det_score) for a in got])
        reload_gallery()
        events.emit("enrollment", "info", f"Face scan enrolled for {member['name']}: front, {', '.join(got)}",
                    member_id=member["id"], data={"angles": ["front", *got]})
        result["member"] = db.get_member(member["id"])
        result["enrollment"]["angles"] = ["front", *got]
        return result

    @app.post("/api/enroll/scan-check", dependencies=[Depends(require_admin)])
    async def scan_check(frame: UploadFile = File(...), target: str = Form(...), front_pitch: Optional[float] = Form(None)):
        """One camera frame during the guided scan: is there one clear face, and is it turned towards `target`?

        Nothing is stored and nothing reaches AccessEngine (the Live Monitoring camera socket is not used).
        """
        if target not in pose.POSES:
            raise HTTPException(422, f"target must be one of {', '.join(pose.POSES)}")
        if front_pitch is not None and not (math.isfinite(front_pitch) and -1.0 < front_pitch < 2.0):
            raise HTTPException(422, "front_pitch out of range")
        analyzer, reason = vision()
        if analyzer is None:
            raise HTTPException(503, f"the face scan needs face recognition running: {reason}")
        data = await frame.read(settings.max_photo_bytes + 1)
        try:
            photos.validate(data, settings.max_photo_bytes)
        except photos.PhotoError as e:
            raise HTTPException(422, str(e))
        try:
            analysis = await run_in_threadpool(analyzer.analyze, data)
        except ValueError as e:
            raise HTTPException(422, str(e))
        out = {"faces": len(analysis.faces), "ok": False, "pose": None, "yaw": None, "pitch": None,
               "test_double": bool(getattr(analyzer, "is_test_double", False))}
        if len(analysis.faces) != 1:
            return {**out, "hint": "No face found: move into the oval" if not analysis.faces else "Only one person in front of the camera"}
        face = analysis.faces[0]
        p = pose.estimate(face.kps)
        if p is None:
            return {**out, "hint": "Face not clear: move closer and look at the camera"}
        label = pose.classify(p, front_pitch)
        out.update(pose=label, yaw=round(p.yaw, 3), pitch=round(p.pitch, 3))
        bad = _enrol_reason(face)
        if bad:
            return {**out, "hint": f"Hold still: {bad}" if "blurry" in bad or "sharp" in bad else bad[0].upper() + bad[1:]}
        return {**out, "ok": label == target, "hint": pose.hint(p, target, front_pitch)}

    @app.put("/api/members/{member_id}/face-scan", dependencies=[Depends(require_admin)])
    async def set_face_scan(member_id: int, front: UploadFile = File(...), left: UploadFile = File(...), right: UploadFile = File(...),
                            up: Optional[UploadFile] = File(None), down: Optional[UploadFile] = File(None)):
        """Replace the member's photo and face data with a guided face scan (front, left, right; up and down optional).
        Nothing changes if any angle fails."""
        member = db.get_member(member_id)
        if not member:
            raise HTTPException(404, "member not found")
        lim = settings.max_photo_bytes + 1
        front_b = await front.read(lim)
        angles = {a: (await f.read(lim) if f is not None else b"") for a, f in (("left", left), ("right", right), ("up", up), ("down", down))}
        kind, front_face, faces = await _check_scan(front_b, angles, member_id)
        return _apply_scan(member, front_b, kind, front_face, faces)

    @app.post("/api/members/register", status_code=201, dependencies=[Depends(require_admin)])
    async def register_member(name: str = Form(...), relation: str = Form("family"), photo: Optional[UploadFile] = File(None),
                              scan_left: Optional[UploadFile] = File(None), scan_right: Optional[UploadFile] = File(None),
                              scan_up: Optional[UploadFile] = File(None), scan_down: Optional[UploadFile] = File(None)):
        """Add Member form: details plus an optional photo, checked before the member is created.

        With face recognition running, a photo without exactly one usable face is rejected (422) and nothing is
        saved. Without a photo the member is created un-enrolled and the frontend shows the default avatar.
        """
        name = _clean_text(name, "Full name", 80, True)
        relation = _clean_text(relation, "Relationship", 40, False) or "family"
        lim = settings.max_photo_bytes + 1
        data = await photo.read(lim) if photo is not None else b""
        scan_files = {"left": scan_left, "right": scan_right, "up": scan_up, "down": scan_down}
        if any(f is not None for f in scan_files.values()):
            # guided face scan: `photo` is the front view; all five are checked before the member is created
            if not data:
                raise HTTPException(422, "face scan incomplete: missing front")
            angles = {a: (await f.read(lim) if f is not None else b"") for a, f in scan_files.items()}
            kind, front_face, faces = await _check_scan(data, angles, None)
            m = db.create_member(name, relation, None)
            events.emit("enrollment", "info", f"Member registered: {m['name']}", member_id=m["id"])
            return _apply_scan(m, data, kind, front_face, faces)
        checked = await _check_photo(data) if data else None
        m = db.create_member(name, relation, None)
        events.emit("enrollment", "info", f"Member registered: {m['name']}", member_id=m["id"])
        if checked is None:
            return {"member": m, "enrollment": {"enrolled": False, "reason": "no photo provided"}}
        return _apply_photo(m, data, *checked)

    @app.put("/api/members/{member_id}/photo", dependencies=[Depends(require_admin)])
    async def set_member_photo(member_id: int, photo: UploadFile = File(...)):
        member = db.get_member(member_id)
        if not member:
            raise HTTPException(404, "member not found")
        data = await photo.read(settings.max_photo_bytes + 1)
        return _apply_photo(member, data, *(await _check_photo(data)))

    @app.delete("/api/members/{member_id}/photo", dependencies=[Depends(require_admin)])
    def delete_member_photo(member_id: int):
        member = db.get_member(member_id)
        if not member:
            raise HTTPException(404, "member not found")
        old = member_photo_file(db, member_id)
        db.delete_faces_from(member_id, "profile")
        for a in SCAN_ANGLES:  # the face scan's angles belong with the photo: the member must not stay recognisable
            db.delete_faces_from(member_id, f"scan-{a}")
        db.set_photo(member_id, None, None)
        photos.remove(settings.photos_dir, old)
        reload_gallery()
        events.emit("enrollment", "warning", f"Profile photo and its face data removed for {member['name']}", member_id=member_id)
        return db.get_member(member_id)

    @app.post("/api/members/{member_id}/enroll", dependencies=[Depends(require_admin)])
    async def retry_enrollment(member_id: int):
        """Enrol the stored profile photo again (for example after face recognition was unavailable)."""
        member = db.get_member(member_id)
        if not member:
            raise HTTPException(404, "member not found")
        path = photos.resolve(settings.photos_dir, member_photo_file(db, member_id))
        if path is None:
            raise HTTPException(409, "this member has no photo; add one first")
        analyzer, reason = vision()
        if analyzer is None:
            raise HTTPException(503, f"face recognition unavailable: {reason}")
        face, err = await _one_face(analyzer, path.read_bytes())
        if face is None:
            db.set_enroll_error(member_id, f"photo not enrolled: {err}")
            raise HTTPException(422, f"photo not enrolled: {err}. Use a clear, front-facing photo with only one face.")
        db.add_face(member_id, face.embedding, face.det_score, "profile", replace_source=True)
        db.set_enroll_error(member_id, None)
        reload_gallery()
        events.emit("enrollment", "info", f"Profile photo enrolled for {member['name']}", member_id=member_id)
        return {"member": db.get_member(member_id), "enrollment": {"enrolled": True, "reason": None, "det_score": round(face.det_score, 3)}}

    @app.get("/api/members/{member_id}/photo", dependencies=[Depends(require_reader)])
    def member_photo(member_id: int):
        path = photos.resolve(settings.photos_dir, member_photo_file(db, member_id))
        if path is None:
            raise HTTPException(404, "no photo for this member")
        return FileResponse(path, media_type=photos.MEDIA_TYPES.get(path.suffix, "image/jpeg"), headers={"Cache-Control": "private, no-cache"})

    @app.post("/api/members", status_code=201, dependencies=[Depends(require_admin)])
    def create_member(body: MemberCreate):
        m = db.create_member(_clean_text(body.name, "Full name", 80, True), _clean_text(body.relation, "Relationship", 40, False) or "family",
                             _schedule(body.schedule))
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
        if fields.get("name") is not None:
            fields["name"] = _clean_text(fields["name"], "Full name", 80, True)
        if fields.get("relation") is not None:
            fields["relation"] = _clean_text(fields["relation"], "Relationship", 40, False) or "family"
        if "schedule" in fields:
            fields["schedule"] = _schedule(body.schedule)
        m = db.update_member(member_id, **fields)
        if fields:  # recorded, and pushed to open pages (the sidebar profile, member cards) over /ws/events
            if "active" in fields and fields["active"] is not None:
                what = "reactivated: can be let in again" if fields["active"] else "deactivated: is denied at the door"
                events.emit("enrollment", "warning" if not fields["active"] else "info", f"Member {what} ({m['name']})", member_id=member_id,
                            data={"changed": sorted(fields), "active": bool(fields["active"])})
            else:
                events.emit("enrollment", "info", f"Member details updated: {m['name']}", member_id=member_id,
                            data={"changed": sorted(fields)})
        return m

    @app.delete("/api/members/{member_id}", status_code=204, dependencies=[Depends(require_admin)])
    def delete_member(member_id: int):
        photo = member_photo_file(db, member_id)
        if not db.delete_member(member_id):
            raise HTTPException(404, "member not found")
        photos.remove(settings.photos_dir, photo)
        reload_gallery()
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
            data = await f.read(settings.max_photo_bytes + 1)
            try:
                photos.validate(data, settings.max_photo_bytes)
            except photos.PhotoError as e:
                results.append({"file": f.filename, "enrolled": False, "reason": str(e)})
                continue
            face, err = await _one_face(analyzer, data)
            if face is None:
                results.append({"file": f.filename, "enrolled": False, "reason": err})
                continue
            fid = db.add_face(member_id, face.embedding, face.det_score, "upload")
            results.append({"file": f.filename, "enrolled": True, "face_id": fid, "det_score": round(face.det_score, 3)})
        reload_gallery()
        n = sum(r["enrolled"] for r in results)
        events.emit("enrollment", "info", f"{n} face image(s) enrolled for {member['name']}", member_id=member_id)
        return {"member_id": member_id, "results": results, "enrolled": n}

    @app.delete("/api/members/{member_id}/faces/{face_id}", status_code=204, dependencies=[Depends(require_admin)])
    def delete_face(member_id: int, face_id: int):
        if not db.delete_face(member_id, face_id):
            raise HTTPException(404, "face not found")
        reload_gallery()

    # ------------------------------------------------------------ visitors (the screen at the door)
    # Same rule as every change: this laptop's own page, or a device with the admin token. On top of that, each request
    # carries a random token that only the screen that started it holds (X-Visitor-Token), so one visitor's request
    # cannot be continued, read or used for face registration from anywhere else.
    def _visitor_call(fn, *args):
        try:
            return fn(*args)
        except VisitorError as e:
            raise HTTPException(e.status, {"message": e.message, **e.extra} if e.extra else e.message)

    def _vtoken(request: Request) -> str:
        return (request.headers.get("x-visitor-token") or "")[:100]

    @app.post("/api/visitors", status_code=201, dependencies=[Depends(require_admin)])
    def visitor_start(body: dict, request: Request):
        """A visitor who was not recognised: name, mobile number, optional purpose. The request waits for the homeowner
        (who is notified); nothing is sent to the visitor. The door stays locked; nothing here can open it."""
        if not isinstance(body, dict) or set(body) - {"name", "phone", "purpose", "camera_id"}:
            raise HTTPException(422, "fields: name, phone, purpose, camera_id")
        req, token = _visitor_call(visitors.start, body.get("name"), body.get("phone"), body.get("purpose"), body.get("camera_id"), _client(request))
        return {"request": req, "token": token}

    @app.get("/api/visitors/{rid}", dependencies=[Depends(require_admin)])
    def visitor_status(rid: int, request: Request):
        _visitor_call(visitors._own, rid, _vtoken(request))
        return _visitor_call(visitors.view, rid)

    @app.post("/api/visitors/{rid}/cancel", dependencies=[Depends(require_admin)])
    def visitor_cancel(rid: int, request: Request):
        return _visitor_call(visitors.cancel, rid, _vtoken(request))

    @app.post("/api/visitors/{rid}/consent", dependencies=[Depends(require_admin)])
    def visitor_consent(rid: int, body: dict, request: Request):
        if not isinstance((body or {}).get("consent"), bool):
            raise HTTPException(422, "consent must be true or false")
        return _visitor_call(visitors.consent, rid, _vtoken(request), body["consent"])

    @app.put("/api/visitors/{rid}/face-scan", dependencies=[Depends(require_admin)])
    async def visitor_face_scan(rid: int, request: Request, front: UploadFile = File(...), left: UploadFile = File(...),
                                right: UploadFile = File(...), up: Optional[UploadFile] = File(None), down: Optional[UploadFile] = File(None)):
        """Register an approved guest's face, only after they agreed (consent), with the same five-angle scan and quality
        checks as members. Never from Live Monitoring frames; nothing is stored if any angle fails."""
        guest = _visitor_call(visitors.face_guest_for_scan, rid, _vtoken(request))  # approved + consent given + time window
        lim = settings.max_photo_bytes + 1
        front_b = await front.read(lim)
        angles = {a: (await f.read(lim) if f is not None else b"") for a, f in (("left", left), ("right", right), ("up", up), ("down", down))}
        _, front_face, faces = await _check_scan(front_b, angles, None, guest_id=guest["id"])
        got = [a for a in SCAN_ANGLES if a in faces]
        items = [("front", front_face.embedding, front_face.det_score)] + [(a, faces[a].embedding, faces[a].det_score) for a in got]
        store_guest_faces(db, guest["id"], items, clock())
        return _visitor_call(visitors.face_registered, rid, guest, ["front", *got])

    # ------------------------------------------------------------ guests (homeowner)
    @app.get("/api/guests", dependencies=[Depends(require_reader)])
    def list_guests_route():
        return {"items": visitors.guests()}

    @app.get("/api/guests/requests", dependencies=[Depends(require_reader)])
    def list_visitor_requests(state: str = Query("pending", pattern="^(pending|open|all)$"), limit: int = Query(50, ge=1, le=200)):
        states = {"pending": ("verified",), "open": ("verified", "approved"), "all": None}[state]
        items = [r for r in visitors.requests(states, limit) if state != "pending" or r["kind"] == "register"]
        return {"items": items}

    @app.post("/api/guests/requests/{rid}/approve", dependencies=[Depends(require_admin)])
    def approve_visitor(rid: int, body: dict):
        """Approve a waiting first-time visitor: creates the guest with the chosen permission. With admit_now, AccessEngine
        records a MANUAL ALLOW (needs Manual Override on) and opens the door through the normal path."""
        if not isinstance(body, dict) or set(body) - {"access_mode", "valid_from", "valid_until", "schedule", "admit_now", "note"}:
            raise HTTPException(422, "fields: access_mode, valid_from, valid_until, schedule, admit_now, note")
        if body.get("admit_now"):  # approving a guest never opens the door: entry is by face or by the WhatsApp approval link
            raise HTTPException(422, "admit_now is not available: the guest enters by face, or an unknown visitor by WhatsApp approval")
        return _visitor_call(visitors.approve, rid, "homeowner", body)

    @app.post("/api/guests/requests/{rid}/reject", dependencies=[Depends(require_admin)])
    def reject_visitor(rid: int, body: Optional[dict] = None):
        return _visitor_call(visitors.reject, rid, "homeowner", (body or {}).get("note"))

    @app.get("/api/guests/{gid}", dependencies=[Depends(require_reader)])
    def get_guest_route(gid: int):
        return _visitor_call(visitors.guest_view, gid)

    @app.patch("/api/guests/{gid}", dependencies=[Depends(require_admin)])
    def update_guest_route(gid: int, body: dict):
        return _visitor_call(visitors.update_permission, gid, "homeowner", body or {})

    @app.post("/api/guests/{gid}/{action}", dependencies=[Depends(require_admin)])
    def guest_status_route(gid: int, action: str, body: Optional[dict] = None):
        if action not in ("deactivate", "reactivate", "revoke"):
            raise HTTPException(404, "not found")
        return _visitor_call(visitors.set_status, gid, "homeowner", action, (body or {}).get("reason"))

    @app.delete("/api/guests/{gid}/faces", dependencies=[Depends(require_admin)])
    def delete_guest_faces_route(gid: int):
        return _visitor_call(visitors.delete_faces, gid, "homeowner")

    # ------------------------------------------------------------ access decisions
    @app.get("/api/access/decisions", dependencies=[Depends(require_reader)])
    def list_decisions(limit: int = Query(50, ge=1, le=500), outcome: Optional[str] = None, pending_holds: bool = False,
                       before_id: Optional[int] = None, since: Optional[float] = None, member_id: Optional[int] = None,
                       guest_id: Optional[int] = None):
        sql, params = "SELECT * FROM access_decisions WHERE 1=1", []
        if member_id is not None:  # one member's access history (Access Management)
            sql += " AND member_id = ?"
            params.append(member_id)
        if guest_id is not None:  # one guest's visits
            sql += " AND guest_id = ?"
            params.append(guest_id)
        if outcome:
            if outcome.upper() not in ("ALLOW", "DENY", "HOLD"):
                raise HTTPException(422, "outcome must be ALLOW, DENY or HOLD")
            sql += " AND outcome = ?"
            params.append(outcome.upper())
        if pending_holds:
            sql += " AND hold_state = 'pending'"
        if before_id is not None:
            sql += " AND id < ?"
            params.append(before_id)
        if since is not None:
            sql += " AND created_at >= ?"
            params.append(since)
        sql += " ORDER BY id DESC LIMIT ?"
        params.append(limit)
        return {"items": db.query(sql, tuple(params))}

    def _range_start(rng: str) -> float:
        now = datetime.fromtimestamp(clock())
        day = now.replace(hour=0, minute=0, second=0, microsecond=0)
        if rng == "today":
            start = day
        elif rng == "week":
            start = day - timedelta(days=day.weekday())  # Monday 00:00, laptop's local time
        else:
            start = day.replace(day=1)
        return start.timestamp()

    @app.get("/api/access/stats", dependencies=[Depends(require_reader)])
    def access_stats(range: str = Query("week", pattern="^(today|week|month)$")):  # noqa: A002 - query name
        """Counts of access attempts from recorded AccessEngine decisions.

        One attempt = one decision that does not resolve an earlier HOLD. A HOLD later resolved by the
        homeowner or by the timeout counts once, under its final outcome.
        authorized: final ALLOW · suspicious: unknown person denied · denied: other DENY · hold: still undecided.
        """
        since = _range_start(range)
        return {"range": range, "since": since, "until": clock(), **attempt_counts(db, since)}

    @app.post("/api/access/holds/{hold_id}/resolve", dependencies=[Depends(require_admin)])
    def resolve_hold(body: ApprovalAction, hold_id: int = Path(ge=1)):
        """Resolve a pending HOLD from the administrator's Access Management dashboard through AccessEngine."""
        action = Outcome.ALLOW if body.action == "approve" else Outcome.DENY
        try:
            decision = engine.resolve_hold(
                hold_id,
                action,
                actor="admin (dashboard)",
                note="from Access Management dashboard",
                relock_seconds=10.0,
            )
        except HoldError as e:
            raise HTTPException(409, str(e))
        message = ("Access approved by administrator." if body.action == "approve"
                   else "Your access request was rejected by the administrator.")
        events.emit(
            "guest",
            "info" if body.action == "approve" else "warning",
            f"Request #{hold_id} {'approved once (one-time access)' if body.action == 'approve' else 'denied'}",
            decision_id=decision.id,
            data={"step": "trusted_one_time_approved" if body.action == "approve" else "trusted_denied",
                  "hold_id": hold_id, "actor": "admin (dashboard)"},
        )
        return {"decision": decision.to_dict(), "door": door.snapshot(), "message": message}

    @app.post("/api/access/manual-unlock", dependencies=[Depends(require_admin)])
    def manual_unlock(body: ManualUnlock):
        """Manual override: AccessEngine records a MANUAL ALLOW (with the reason) and only then unlocks.

        Needs the admin token and Manual Override switched on. It is logged, and the homeowner is notified.
        """
        try:
            decision = engine.manual_unlock("homeowner", body.note)
        except OverrideError as e:
            raise HTTPException(409, str(e))
        return {"decision": decision.to_dict(), "door": door.snapshot()}

    # ------------------------------------------------------------ access control settings
    @app.get("/api/access/settings", dependencies=[Depends(require_reader)])
    def get_access_settings():
        return {**access_settings.get().to_dict(), "relock_seconds_range": [3, 300]}

    @app.patch("/api/access/settings", dependencies=[Depends(require_admin)])
    def update_access_settings(body: AccessSettingsUpdate):
        try:
            new, diff = access_settings.update(**_dump(body))
        except SettingsError as e:
            raise HTTPException(422, str(e))
        door.configure(new.auto_relock_enabled, new.relock_seconds)
        for key, (old, value) in diff.items():
            sev = "warning" if key == "auto_relock_enabled" and value is False else "info"  # door may stay unlocked
            events.emit("settings", sev, f"Access setting changed by homeowner: {key} {old} -> {value}", data={"key": key, "old": old, "new": value})
        return {**new.to_dict(), "relock_seconds_range": [3, 300]}

    # ------------------------------------------------------------ Settings page (Page 6)
    def _setting_events(group: str, diff: dict) -> None:
        for key, (old, value) in diff.items():
            events.emit("settings", "info", f"{group} setting changed by homeowner: {key} {old} -> {value}", data={"key": f"{group.lower()}.{key}", "old": old, "new": value})

    def _settings_view() -> dict:
        analyzer, reason = vision()
        p = settings.policy
        return {
            "access": {**access_settings.get().to_dict(), "relock_seconds_range": [3, 300]},
            "door": door.snapshot(),
            "alerts": {**alert_prefs.get().to_dict(), "levels": list(ALERT_LEVELS), "cooldown_seconds_range": [COOLDOWN_MIN_S, COOLDOWN_MAX_S]},
            "camera": {
                **camera_prefs.get().to_dict(), "frame_rate_range": [FRAME_RATE_MIN, FRAME_RATE_MAX],
                "status": camera.status(),
                "vision": {"ready": analyzer is not None, "reason": reason, "test_double": bool(getattr(analyzer, "is_test_double", False))},
                "enrolled_faces": len(gallery),
            },
            # configured yes/no, missing variable NAMES and a masked recipient only: no credential or number is returned
            "notifications": {
                "channels": notifier.channels(),
                "recipient": mask_phone(notifier._who()["phone"]),
                "last_delivery": notifier.last_delivery(),
                "status": _notify_status(),
            },
            "admin": {
                "admin_token_set": bool(settings.admin_token),
                "remote_reads_need_token": True,
                "allowed_origins": list(settings.allowed_origins),
            },
            # values in force: backend/.env, overridden by the homeowner's saved choices (PATCH /api/settings/system)
            "system": {
                "editable": {system_settings.VIEW_NAME.get(k, k): list(v) for k, v in system_settings.LIMITS.items()},
                "restore_pending": (settings.db_path.parent / system_settings.PENDING).exists(),
                "recognized_at_similarity": p.match_threshold,
                "unknown_below_similarity": p.uncertain_threshold,
                "hold_timeout_s": p.hold_timeout_s,
                "decision_cooldown_s": p.decision_cooldown_s,
                "snapshot_retention_days": settings.snapshot_retention_days,
                "decision_authority": "AccessEngine",
                "liveness": {"mode": settings.policy.liveness, "min_score": settings.policy.liveness_min_range, "tested_on_real_camera": False},
                "security_analysis": "rule-based, advisory only",
            },
        }

    @app.patch("/api/settings/system", dependencies=[Depends(require_admin)])
    def update_system_settings(body: dict):
        """Recognition thresholds, HOLD timeout and snapshot retention. Applied at once and kept after a restart."""
        nonlocal settings
        # the page uses the names it shows; AccessEngine's own parameter names stay in the backend
        body = {system_settings.ALIASES.get(k, k): v for k, v in body.items()}
        try:
            new, diff = system_settings.save(db, settings, body)
        except system_settings.SystemSettingsError as e:
            raise HTTPException(422, str(e))
        settings = new
        app.state.settings = new
        engine.policy = new.policy  # AccessEngine enforces the new values from the next frame on
        analyzer.ap = new.policy  # advisory rules use the same thresholds
        intel.s = new
        intel.analyzer.ap = new.policy
        _setting_events("System", diff)
        return _settings_view()["system"]

    # ------------------------------------------------------------ homeowner profile (Page 6, shown in the sidebar)
    PROFILE_FIELDS = {"name": 80, "home": 80, "email": 120, "phone": 20, "note": 200}

    def _profile() -> dict:
        saved = db.get_settings()
        return {k: saved.get(f"profile.{k}") or "" for k in PROFILE_FIELDS}

    @app.get("/api/profile", dependencies=[Depends(require_reader)])
    def get_profile():
        return _profile()

    @app.patch("/api/profile", dependencies=[Depends(require_admin)])
    def update_profile(body: dict):
        unknown = set(body) - set(PROFILE_FIELDS)
        if unknown:
            raise HTTPException(422, f"unknown profile field(s): {', '.join(sorted(unknown))}")
        clean = {}
        for k, v in body.items():
            if not isinstance(v, str):
                raise HTTPException(422, f"{k} must be text")
            clean[k] = _clean_text(v, k, PROFILE_FIELDS[k], False)
        if clean.get("email") and not re.fullmatch(r"[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+", clean["email"]):
            raise HTTPException(422, "Enter a valid email address")
        if "phone" in clean:
            ph = re.sub(r"[\s().-]", "", clean["phone"])
            if ph and not re.fullmatch(r"\+[1-9]\d{7,14}", ph):
                raise HTTPException(422, "Enter the phone number with the country code, e.g. +91 98123 45678")
            clean["phone"] = ph
        old = _profile()
        db.put_settings({f"profile.{k}": v for k, v in clean.items()})
        changed = sorted(k for k in clean if clean[k] != old[k])
        if changed:  # values are personal: the event names the fields only
            events.emit("settings", "info", f"Homeowner profile updated: {', '.join(changed)}", data={"key": "profile", "fields": changed})
        return _profile()

    # ------------------------------------------------------------ AI model (optional; access control never needs it)
    def _llm_view() -> dict:
        return {"base_url": settings.llm_base_url, "model": settings.llm_model, "embed_model": settings.embed_model,
                "api_key_set": bool(settings.llm_api_key), "persisted_to": ".env" if settings.env_file else None,
                "status": intel.status()["llm"]}

    @app.get("/api/intel/config", dependencies=[Depends(require_admin)])
    def get_llm_config():
        return _llm_view()

    @app.put("/api/intel/config", dependencies=[Depends(require_admin)])
    def set_llm_config(body: dict):
        """Endpoint, model and key for AI reports. The key is written only to backend/.env and never returned.
        An empty base_url turns AI off (rule-based summaries). Applied at once; AccessEngine is not affected."""
        nonlocal settings
        unknown = set(body) - {"base_url", "model", "api_key", "embed_model"}
        if unknown:
            raise HTTPException(422, f"unknown field(s): {', '.join(sorted(unknown))}")
        for k, v in body.items():
            if v is not None and not isinstance(v, str):
                raise HTTPException(422, f"{k} must be text")
        url = (body.get("base_url", settings.llm_base_url) or "").strip().rstrip("/") or None
        model = (body.get("model", settings.llm_model) or "").strip() or None
        embed = (body.get("embed_model", settings.embed_model) or "").strip() or None
        key = settings.llm_api_key if body.get("api_key") is None else (body["api_key"].strip() or None)  # None = keep, "" = remove
        if url and not re.match(r"^https?://[^\s/]+", url):
            raise HTTPException(422, "base_url must start with http:// or https://")
        if url and not model:
            raise HTTPException(422, "a model name is needed when an address is set")
        if (model and len(model) > 120) or (embed and len(embed) > 120) or (key and len(key) > 400) or (url and len(url) > 300):
            raise HTTPException(422, "value too long")
        if any(c in (x or "") for x in (url, model, embed, key) for c in "\r\n"):
            raise HTTPException(422, "values must be on one line")
        new = replace(settings, llm_base_url=url, llm_model=model if url else None, embed_model=embed if url else None, llm_api_key=key if url else None)
        client, reason = make_llm(new)
        if url and client is None:
            raise HTTPException(422, f"AI settings not usable: {reason}")
        if settings.env_file:
            update_env_file(settings.env_file, {"SHS_LLM_BASE_URL": url or "", "SHS_LLM_MODEL": new.llm_model or "",
                                                "SHS_EMBED_MODEL": new.embed_model or "", "SHS_LLM_API_KEY": new.llm_api_key or ""})
        settings = new
        app.state.settings = new
        intel.s = new
        intel.llm, intel.llm_reason = client, reason
        events.emit("settings", "info", "AI model settings changed: " + (f"{new.llm_model} at {urlparse(url).hostname}" if url else "off (rule-based summaries)"),
                    data={"key": "ai.model", "configured": bool(url), "key_set": bool(new.llm_api_key)})  # no key or full URL in the log
        return _llm_view()

    @app.get("/api/system/backup", dependencies=[Depends(require_admin)])
    def system_backup():
        """A consistent copy of the whole database (members, face data, decisions, events, settings). Admin only."""
        data = system_settings.backup_bytes(settings.db_path, settings.db_path.parent / "tmp")
        events.emit("system", "info", "Database backup downloaded")
        name = f"smart-home-security-backup-{datetime.fromtimestamp(clock()).strftime('%Y%m%d-%H%M')}.db"
        return Response(data, media_type="application/x-sqlite3", headers={"Content-Disposition": f'attachment; filename="{name}"'})

    @app.post("/api/system/restore", dependencies=[Depends(require_admin)])
    async def system_restore(backup: UploadFile = File(...)):
        """Validate an uploaded backup and stage it. It replaces the database at the next backend start (the current
        database is kept in data/backups). Nothing changes now."""
        data = await backup.read(system_settings.MAX_BACKUP_BYTES + 1)
        try:
            summary = system_settings.stage_restore(data, settings.db_path.parent, SCHEMA_VERSION)
        except system_settings.SystemSettingsError as e:
            raise HTTPException(422, str(e))
        events.emit("system", "warning", f"Database restore staged ({summary['members']} members, {summary['decisions']} decisions): applied at the next backend start",
                    data=summary)
        return {"staged": True, "restart_required": True, **summary}

    @app.delete("/api/system/restore", dependencies=[Depends(require_admin)])
    def cancel_restore():
        p = settings.db_path.parent / system_settings.PENDING
        existed = p.exists()
        p.unlink(missing_ok=True)
        if existed:
            events.emit("system", "info", "Staged database restore cancelled")
        return {"staged": False}

    @app.get("/api/settings", dependencies=[Depends(require_reader)])
    def get_all_settings(request: Request):
        v = _settings_view()
        v["admin"]["changes_need_token"] = not local_changes_ok(request)  # False on this laptop (SHS_LOOPBACK_TRUSTED=1)
        return v

    @app.patch("/api/settings/alerts", dependencies=[Depends(require_admin)])
    def update_alert_prefs(body: AlertPrefsUpdate):
        try:
            _, diff = alert_prefs.update(**_dump(body))
        except SettingsError as e:
            raise HTTPException(422, str(e))
        _setting_events("Alert", diff)
        return _settings_view()["alerts"]

    @app.patch("/api/settings/camera", dependencies=[Depends(require_admin)])
    def update_camera_prefs(body: CameraPrefsUpdate):
        try:
            _, diff = camera_prefs.update(**_dump(body))
        except SettingsError as e:
            raise HTTPException(422, str(e))
        _setting_events("Camera", diff)
        v = _settings_view()["camera"]
        return {k: v[k] for k in ("frame_rate", "frame_rate_range")}

    @app.get("/api/settings/admin-check", dependencies=[Depends(require_admin)])
    def admin_check():
        """Lets the Settings page confirm the token in this browser tab is accepted. Changes nothing."""
        return {"ok": True}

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

    # ------------------------------------------------------------ security events (read-only + advisory analysis)
    RANGE_PATTERN = "^(today|24h|7d|30d|90d|all|custom)$"
    ANALYTICS_RANGE = RANGE_PATTERN  # custom needs from_ts (to_ts defaults to now)
    KIND_PATTERN = "^(" + "|".join(feed.KIND_SQL) + ")$"
    SEVERITY_PATTERN = "^(info|warning|critical)$"
    CATEGORY_PATTERN = "^(" + "|".join(feed.CATEGORIES) + ")$"

    def _since(rng: str) -> Optional[float]:
        if rng == "today":
            return _range_start("today")
        return None if rng in ("all", "custom") else clock() - feed.RANGES[rng]

    def _window(rng: str, from_ts: Optional[float], to_ts: Optional[float]) -> tuple[Optional[float], Optional[float]]:
        """(since, until). range=custom needs from_ts; to_ts defaults to now. At most 400 days."""
        if rng != "custom":
            if from_ts is not None or to_ts is not None:
                raise HTTPException(422, "from_ts/to_ts need range=custom")
            return _since(rng), None
        if from_ts is None:
            raise HTTPException(422, "range=custom needs from_ts")
        until = to_ts if to_ts is not None else clock()
        if not 0 <= from_ts <= until or until - from_ts > 400 * 86400:
            raise HTTPException(422, "from_ts must be before to_ts, at most 400 days apart")
        if from_ts > clock() + 86400:
            raise HTTPException(422, "the window must start before now")
        return from_ts, until

    @app.get("/api/security/summary", dependencies=[Depends(require_reader)])
    def security_summary(range: str = Query("24h", pattern=RANGE_PATTERN), from_ts: Optional[float] = None, to_ts: Optional[float] = None):  # noqa: A002
        since, until = _window(range, from_ts, to_ts)
        pending = db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE hold_state = 'pending'")["n"]
        return {"range": range, "since": since, "until": until or clock(), **attempt_counts(db, since or 0, until), "pending_holds": pending}

    @app.get("/api/security/analysis", dependencies=[Depends(require_reader)])
    def security_analysis(range: str = Query("24h", pattern=RANGE_PATTERN), from_ts: Optional[float] = None, to_ts: Optional[float] = None):  # noqa: A002
        since, until = _window(range, from_ts, to_ts)
        result = analyzer.analyze(since or 0, until)
        _with_evidence(result["findings"])
        return {"range": range, **result}

    def _with_evidence(findings: list[dict]) -> list[dict]:
        """Add the feed events that show each finding's evidence, so the page can open them."""
        dids = sorted({d for f in findings for d in f.get("decision_ids") or []})
        by_decision: dict[int, int] = {}
        if dids:
            for r in db.query(f"SELECT id, decision_id FROM events WHERE type = 'access_decision' AND decision_id IN ({','.join('?' * len(dids))})", tuple(dids)):
                by_decision[r["decision_id"]] = r["id"]
        for f in findings:
            f["evidence_events"] = [by_decision[d] for d in f.get("decision_ids") or [] if d in by_decision] + list(f.get("event_ids") or [])
        return findings

    def _feed_args(category: str, member: Optional[str]):
        if member is not None and not (member == "unknown" or member.isdigit()):
            raise HTTPException(422, "member must be a member id or 'unknown'")
        return category, member

    @app.get("/api/security/events", dependencies=[Depends(require_reader)])
    def security_events(range: str = Query("24h", pattern=RANGE_PATTERN), category: str = Query("all", pattern=CATEGORY_PATTERN),  # noqa: A002
                        member: Optional[str] = None, page: int = Query(1, ge=1, le=100000), page_size: int = Query(7, ge=1, le=100),
                        after_id: Optional[int] = None, q: Optional[str] = Query(None, max_length=feed.SEARCH_MAX),
                        from_ts: Optional[float] = None, to_ts: Optional[float] = None,
                        kind: Optional[str] = Query(None, pattern=KIND_PATTERN), severity: Optional[str] = Query(None, pattern=SEVERITY_PATTERN)):
        category, member = _feed_args(category, member)
        since, until = _window(range, from_ts, to_ts)
        return {"range": range, "category": category, "q": q or None, "kind": kind, "severity": severity,
                **feed.list_events(db, category, since, member, page, page_size, after_id, until, q, kind, severity)}

    @app.get("/api/security/export.csv", dependencies=[Depends(require_reader)])
    def security_export(range: str = Query("24h", pattern=RANGE_PATTERN), category: str = Query("all", pattern=CATEGORY_PATTERN),  # noqa: A002
                        member: Optional[str] = None, q: Optional[str] = Query(None, max_length=feed.SEARCH_MAX),
                        from_ts: Optional[float] = None, to_ts: Optional[float] = None,
                        kind: Optional[str] = Query(None, pattern=KIND_PATTERN), severity: Optional[str] = Query(None, pattern=SEVERITY_PATTERN)):
        category, member = _feed_args(category, member)
        since, until = _window(range, from_ts, to_ts)
        body = feed.export_csv(db, category, since, member, until=until, q=q, kind=kind, severity=severity)
        span = range if range != "custom" else f"{datetime.fromtimestamp(since).strftime('%Y%m%d%H%M')}-{datetime.fromtimestamp(until).strftime('%Y%m%d%H%M')}"
        name = f"security-events-{category}-{span}{'-search' if q and q.strip() else ''}-{datetime.fromtimestamp(clock()).strftime('%Y%m%d-%H%M')}.csv"
        return Response(body, media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="{name}"'})

    @app.get("/api/security/events/{event_id}", dependencies=[Depends(require_reader)])
    def security_event_detail(event_id: int):
        detail = feed.event_detail(db, event_id)
        if detail is None:
            raise HTTPException(404, "event not found")
        ev = detail["event"]
        if ev["type"] == "security_alert":
            detail["findings"] = [dict(ev["data"])] if ev.get("data") else []
        else:
            did = detail["decision"]["id"] if detail["decision"] else None
            detail["findings"] = analyzer.findings_for(did, ev["id"], ev["created_at"])
        _with_evidence(detail["findings"])
        dec, pol = detail["decision"], settings.policy
        if dec and dec["similarity"] is not None:
            sim = dec["similarity"]
            band = ("at or above the match threshold" if sim >= pol.match_threshold
                    else "between the uncertain and match thresholds" if sim >= pol.uncertain_threshold else "below the uncertain threshold")
            detail["similarity_note"] = (f"{sim:.2f}: {band} (match {pol.match_threshold:.2f}, uncertain {pol.uncertain_threshold:.2f}). "
                                         "The thresholds are applied by AccessEngine.")
        detail["hold_timeout_s"] = pol.hold_timeout_s
        return detail

    @app.get("/api/security/events/{event_id}/report.pdf", dependencies=[Depends(require_reader)])
    def security_event_pdf(event_id: int):
        """One incident as a PDF: the event, AccessEngine's decision chain, findings, evidence, door and notifications."""
        d = security_event_detail(event_id)
        ev = d["event"]
        fmt = lambda t: datetime.fromtimestamp(t).strftime("%d %b %Y %H:%M:%S") if t else "-"  # noqa: E731
        lines: list = [f"Event #{ev['id']}   {fmt(ev['created_at'])}   type {ev['type']}   severity {ev['severity']}",
                       f"Camera {ev.get('camera_id') or '-'}", ev["message"]]
        if d["decision"]:
            dec = d["decision"]
            lines += [("h", "AccessEngine decision"), f"#{dec['id']} {dec['outcome']} ({dec['kind']}) for {dec.get('member_name') or 'unknown visitor'}",
                      f"Reason: {dec['reason']}"]
            if d.get("similarity_note"):
                lines.append(f"Similarity {d['similarity_note']}")
        if d["chain"]:
            lines.append(("h", "Decision chain"))
            lines += [f"{fmt(c['created_at'])}  #{c['id']} {c['outcome']} ({c['kind']}) by {c.get('actor') or '-'}: {c['reason']}" for c in d["chain"]]
        if d["findings"]:
            lines.append(("h", "Advisory findings (rule-based, cannot change decisions)"))
            lines += [f"[{f.get('severity')}] {f.get('title')}: {'; '.join(f.get('points') or [])}" for f in d["findings"]]
        if ev.get("data", {}).get("evidence"):
            lines += [("h", "Evidence"), json_dumps(ev["data"]["evidence"])]
        lines += [("h", "Virtual door")] + ([f"{fmt(x['created_at'])}  {x['message']}" for x in d["door"]] or ["No door change linked to this event."])
        lines += [("h", "Homeowner notifications")] + ([f"{fmt(x['created_at'])}  {x['message']}" for x in d["notifications"]] or ["None recorded."])
        lines += [("h", "Snapshot"), "A camera snapshot is stored with this event (view it in Security Events)." if ev.get("has_snapshot") else "No snapshot."]
        body = pdf.build(f"Smart Home Security - Incident #{ev['id']}", lines)
        return Response(body, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="incident-{ev["id"]}.pdf"'})

    # ------------------------------------------------------------ analytics (read-only)
    @app.get("/api/analytics", dependencies=[Depends(require_reader)])
    def analytics_report(range: str = Query("7d", pattern=ANALYTICS_RANGE), from_ts: Optional[float] = None, to_ts: Optional[float] = None,  # noqa: A002
                         member: Optional[str] = Query(None, pattern=r"^(unknown|manual|guests|g?\d{1,12})$"),
                         outcome: Optional[str] = Query(None, pattern="^(allowed|denied|suspicious|hold)$"),
                         q: Optional[str] = Query(None, max_length=100)):
        return _analytics(range, from_ts, to_ts, member, outcome, q)

    def _analytics(rng: str, from_ts: Optional[float], to_ts: Optional[float], member: Optional[str] = None,
                   outcome: Optional[str] = None, q: Optional[str] = None) -> dict:
        f = {"member": member, "outcome": outcome, "q": q,
             "active_sessions": tuple(x["session"] for x in camera.status()["active_sessions"])}
        if rng != "custom":
            if from_ts is not None or to_ts is not None:
                raise HTTPException(422, "from_ts/to_ts need range=custom")
            return analytics.report(db, rng, clock(), **f)
        since, until = _window("custom", from_ts, to_ts)  # same checks as Security Events (order, at most 400 days)
        return analytics.report(db, "custom", clock(), window=(since, min(until, clock())), **f)

    @app.get("/api/analytics/export.csv", dependencies=[Depends(require_reader)])
    def analytics_export(range: str = Query("7d", pattern=ANALYTICS_RANGE), from_ts: Optional[float] = None, to_ts: Optional[float] = None,  # noqa: A002
                         member: Optional[str] = Query(None, pattern=r"^(unknown|manual|guests|g?\d{1,12})$"),
                     outcome: Optional[str] = Query(None, pattern="^(allowed|denied|suspicious|hold)$"), q: Optional[str] = Query(None, max_length=100)):
        rep_ = _analytics(range, from_ts, to_ts, member, outcome, q)
        body = analytics.report_csv(rep_)
        span = range if range != "custom" else (f"{datetime.fromtimestamp(rep_['since']).strftime('%Y%m%d')}-"
                                                 f"{datetime.fromtimestamp(rep_['until']).strftime('%Y%m%d')}")
        name = f"analytics-{span}-{datetime.fromtimestamp(clock()).strftime('%Y%m%d-%H%M')}.csv"
        return Response(body, media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="{name}"'})

    @app.get("/api/analytics/report.pdf", dependencies=[Depends(require_reader)])
    def analytics_pdf(range: str = Query("7d", pattern=ANALYTICS_RANGE), from_ts: Optional[float] = None, to_ts: Optional[float] = None,  # noqa: A002
                      member: Optional[str] = Query(None, pattern=r"^(unknown|manual|guests|g?\d{1,12})$"),
                     outcome: Optional[str] = Query(None, pattern="^(allowed|denied|suspicious|hold)$"), q: Optional[str] = Query(None, max_length=100)):
        r = _analytics(range, from_ts, to_ts, member, outcome, q)
        fmt = lambda t: datetime.fromtimestamp(t).strftime("%d %b %Y %H:%M") if t else "-"  # noqa: E731
        t, ho, tm, cam, rec = r["totals"], r["hold_outcomes"], r["tamper"], r["camera"], r["recognition"]
        lines: list = [f"Period: {fmt(r['since'])} to {fmt(r['until'])}   Generated: {fmt(clock())}",
                       "Counts come from AccessEngine's recorded decisions (one attempt = one decision that does not resolve an earlier HOLD).",
                       *([f"Filters: " + ", ".join(f"{k} = {v}" for k, v in r["filters"].items() if v)] if any(r["filters"].values()) else []),
                       ("h", "Access attempts"),
                       f"Total {t['total']}   Allowed {t['authorized']}   Denied (registered member) {t['denied']}   Unknown face denied {t['suspicious']}   On hold {t['hold']}",
                       (f"Success rate {r['rates']['success_pct']} %   Denial rate {r['rates']['denial_pct']} %   On hold {r['rates']['hold_pct']} %"
                        f"   (of {r['rates']['denominator']} attempts)") if r["rates"]["denominator"] else "No access attempts: no rates.",
                       f"Manual overrides {r['manual_overrides']}   Repeated failed-attempt alerts {r['repeated_failures']}"]
        if r["previous"]:
            p = r["previous"]
            lines.append(f"Previous period of the same length: total {p['total']}, allowed {p['authorized']}, denied {p['denied']}, unknown {p['suspicious']}, hold {p['hold']}")
        u = r["unknown_visitors"]
        lines += [("h", "Unknown visitors"),
                  f"{u['visits']} visits ({u['attempts']} denied attempts; attempts less than {u['visit_gap_s'] // 60} minutes apart count as one visit)",
                  ("h", "HOLD outcomes"), ", ".join(f"{k} {v}" for k, v in ho.items()),
                  ("h", "Security alerts and tampering"),
                  f"Alerts {r['alerts']['total']} (high {r['alerts']['high']}, medium {r['alerts']['medium']})   Tampering {tm['total']} "
                  f"(camera {tm['camera']}, liveness failed {tm['liveness_failed']}, wrong admin tokens {tm['wrong_admin_tokens']})",
                  *(f"  {k}: {v}" for k, v in tm["by_kind"].items()),
                  ("h", "Camera and recognition"),
                  f"Camera sessions {cam['sessions']}, disconnects {cam['disconnects']}, frames analysed {cam['frames']}, "
                  f"connected {cam['online_s'] // 3600} h {cam['online_s'] % 3600 // 60} min, not connected {cam['offline_s'] // 3600} h {cam['offline_s'] % 3600 // 60} min"
                  + (f" ({cam['unclosed_sessions']} session(s) without a recorded end not counted)" if cam["unclosed_sessions"] else ""),
                  ("h", "Notifications to the homeowner"),
                  "Submitted {submitted}, delivered (provider report) {delivered}, failed {failed}, not configured {not_configured}, retrying {retrying}"
                  .format(**r["notifications"]),
                  f"Faces decided {rec['decided_faces']}: recognized {rec['recognized']}, uncertain {rec['uncertain']}, unknown {rec['unknown']}"
                  + (f"; average match similarity {rec['avg_match_similarity']}" if rec["avg_match_similarity"] is not None else ""),
                  ("h", "By person")]
        lines += [f"{m['name']}: {m['total']} (allowed {m['authorized']}, denied {m['denied'] + m['suspicious']}, hold {m['hold']}), last {fmt(m['last_at'])}"
                  for m in r["members"]] or ["No access attempts in this period."]
        pk = r["peak"]
        if pk["sufficient"]:
            busiest = sorted(r["by_hour"], key=lambda h: -h["total"])[:3]
            lines += [("h", "Peak activity"), "Busiest hours: " + ", ".join(f"{h['hour']:02d}:00 ({h['total']})" for h in busiest if h["total"]),
                      *([f"Busiest day: {pk['weekday']['name']} ({pk['weekday']['total']}, {pk['weekday']['share_pct']} %)"] if pk["weekday"] else [])]
        else:
            lines += [("h", "Peak activity"), f"Not enough data for a conclusion ({pk['attempts']} attempts, at least {pk['min_attempts']} needed)."]
        body = pdf.build("Smart Home Security - Analytics report", lines)
        name = f"analytics-{range}-{datetime.fromtimestamp(clock()).strftime('%Y%m%d-%H%M')}.pdf"
        return Response(body, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{name}"'})

    # ------------------------------------------------------------ dashboard (Page 1)
    DASHBOARD_RANGES = {"today": None, "7d": 7 * 86400, "30d": 30 * 86400}
    LIVE_FRAME_S = 5.0  # a camera session counts as streaming if a frame arrived this recently

    @app.get("/api/dashboard/summary", dependencies=[Depends(require_reader)])
    def dashboard_summary(range: str = Query("today", pattern="^(today|7d|30d)$")):  # noqa: A002
        """Everything the Dashboard shows besides the event list, from the database and the running services.

        Read only. Counts use the same rules as Analytics and Security Events. No names of the AI provider,
        tokens, phone numbers or credentials are included. A database error is a 503 "database unavailable",
        so the page can tell it apart from the backend being down.
        """
        now = clock()
        since = _range_start("today") if range == "today" else now - DASHBOARD_RANGES[range]
        try:
            access = attempt_counts(db, since)
            alerts = db.one(f"SELECT COUNT(*) AS n FROM events WHERE created_at >= ? AND {feed.CATEGORY_SQL['alerts']}", (since,))["n"]
            liveness = db.one("SELECT COUNT(*) AS n FROM access_decisions WHERE parent_id IS NULL AND created_at >= ? "
                              "AND reason LIKE '%liveness not confirmed%'", (since,))["n"]
            tokens = db.one("SELECT COUNT(*) AS n FROM events WHERE type = 'system' AND created_at >= ? "
                            "AND message LIKE 'Too many wrong admin tokens%'", (since,))["n"]
            mon = {r["k"]: r["n"] for r in db.query(
                "SELECT json_extract(data_json, '$.kind') AS k, COUNT(*) AS n FROM events WHERE type = 'security_alert' AND created_at >= ? "
                "AND json_extract(data_json, '$.source') = 'security-monitor' GROUP BY k", (since,))}
            holds = db.one("SELECT COUNT(*) AS n, MIN(created_at) AS oldest FROM access_decisions "
                           "WHERE hold_state = 'pending' AND created_at > ?", (now - settings.policy.hold_timeout_s,))
            mem = db.one("SELECT COUNT(*) AS total, COALESCE(SUM(active), 0) AS active, "
                         "COALESCE(SUM(EXISTS (SELECT 1 FROM face_embeddings f WHERE f.member_id = m.id)), 0) AS enrolled FROM members m")
            gst = db.one("SELECT COUNT(*) AS total, COALESCE(SUM(status = 'active'), 0) AS active, "
                         "COALESCE(SUM(EXISTS (SELECT 1 FROM guest_faces f WHERE f.guest_id = g.id)), 0) AS with_face FROM guests g")
            gvis = db.one("SELECT COUNT(*) AS attempts, COALESCE(SUM(outcome = 'ALLOW'), 0) AS allowed, "
                          "COALESCE(SUM(outcome = 'ALLOW' AND evidence = 'face'), 0) AS by_face, "
                          "MAX(created_at) AS last_at FROM access_decisions WHERE guest_id IS NOT NULL AND parent_id IS NULL AND created_at >= ?", (since,))
            greq = db.one("SELECT COALESCE(SUM(state = 'verified' AND kind = 'register'), 0) AS awaiting, "
                          "COALESCE(SUM(kind = 'register' AND created_at >= ?), 0) AS new_requests FROM visitor_requests", (since,))
        except Exception:
            log.exception("dashboard summary: database query failed")
            raise HTTPException(503, "database unavailable")
        sessions = camera.status()["active_sessions"]
        last_frame = max((s["last_frame_at"] or 0 for s in sessions), default=0) or None
        analyzer, reason = vision()
        return {
            "generated_at": now, "range": range, "since": since,
            "access": access,  # total, authorized, denied (registered member), suspicious (unknown face), hold (undecided)
            "alerts": alerts,
            "tamper": {"total": liveness + tokens + sum(mon.values()), "liveness_failed": liveness, "wrong_admin_tokens": tokens,
                       "camera": sum(v for k, v in mon.items() if str(k).startswith("tamper_")), "untrusted_context": mon.get("untrusted_context", 0)},
            "pending_holds": {"count": holds["n"], "oldest_at": holds["oldest"]},
            "members": {"total": mem["total"], "active": mem["active"], "enrolled": mem["enrolled"]},
            # guests: registered, with face data, entries in the range (automatic by face), waiting for approval
            "guests": {"total": gst["total"], "active": gst["active"], "with_face": gst["with_face"], "attempts": gvis["attempts"],
                       "allowed": gvis["allowed"], "by_face": gvis["by_face"], "last_at": gvis["last_at"],
                       "awaiting_approval": greq["awaiting"], "new_requests": greq["new_requests"]},
            "camera": {"connected": bool(sessions), "sessions": len(sessions),
                       "streaming": bool(last_frame and now - last_frame < LIVE_FRAME_S), "last_frame_at": last_frame,
                       "label": sessions[0]["label"] if sessions else None},
            "recognition": {"ready": analyzer is not None, "reason": reason, "test_double": bool(getattr(analyzer, "is_test_double", False)),
                            "enrolled_faces": len(gallery)},
            "door": door.snapshot(),
            # alert service for the homeowner: connected yes/no per channel and the last recorded result (no numbers or keys)
            "notifications": {**_notify_status(), "last": _last_delivery_public()},
        }

    def _last_delivery_public() -> Optional[dict]:
        d = notifier.last_delivery()
        return {"created_at": d["created_at"], "channel": d["channel"], "status": d["status"]} if d else None

    # ------------------------------------------------------------ door
    @app.get("/api/door", dependencies=[Depends(require_reader)])
    def door_state():
        return door.snapshot()

    @app.post("/api/door/lock", dependencies=[Depends(require_admin)])
    def door_lock(body: Optional[LockRequest] = None):
        door.lock(f"manual lock by homeowner{': ' + body.reason if body and body.reason else ''}")
        return door.snapshot()

    # ------------------------------------------------------------ notifications (WhatsApp linked device + TextBee SMS backup)
    # ---- provider set-up (administrator). Secrets are write-only: never returned, logged or put in an event.
    _TEXTBEE_KEY = re.compile(r"^[A-Za-z0-9_.-]{16,200}$")
    _TEXTBEE_DEVICE = re.compile(r"^[A-Za-z0-9_-]{6,64}$")
    textbee_check: dict = {"result": None, "at": None}  # last Settings > Check TextBee (no key or id in it)

    def _provider_state(ch: str) -> str:
        """not_connected | ready (set up, not tried yet) | ok (last message submitted) | error (last message refused)."""
        ready = {"sms": notifier.sms_provider_ready, "whatsapp": notifier.whatsapp_provider_ready}[ch]
        if not ready:
            return "not_connected"
        r = db.one("SELECT status FROM notifications WHERE channel = ? AND status IN ('submitted','delivered','read','failed') ORDER BY id DESC LIMIT 1", (ch,))
        return "ready" if r is None else ("error" if r["status"] == "failed" else "ok")

    def _notify_status() -> dict:
        who = notifier._who()
        wa = whatsapp.status()
        return {"phone": bool(who["phone"]), "method": notifier.method(), "ready": notifier.ready(),
                "sms_service": notifier.sms_provider_ready, "sms": notifier.sms_configured, "sms_on": notifier.sms_on(),
                "sms_state": _provider_state("sms"),
                "whatsapp_service": notifier.whatsapp_provider_ready, "whatsapp_ready": notifier.whatsapp_configured,
                "whatsapp_on": notifier.whatsapp_on(), "whatsapp_state": _provider_state("whatsapp"), "whatsapp_link": wa.get("state")}

    def public_url() -> str | None:
        """The https address for approval links: SHS_PUBLIC_BASE_URL, else the quick tunnel's address while it runs."""
        if settings.public_base_url:
            return settings.public_base_url
        return tunnel.url if tunnel is not None else None

    notifier.public_url = public_url

    def _tunnel_view() -> dict:
        if settings.public_base_url:
            return {"mode": "fixed", "url": settings.public_base_url, "problem": None, "running": True}
        if tunnel is None:
            return {"mode": "off", "url": None, "problem": None, "running": False}
        return tunnel.status()

    def _whatsapp_view() -> dict:
        st = whatsapp.status()
        me = st.get("me") or None
        buttons = st.get("buttons") or {}
        button_number = re.sub(r"\D", "", str(buttons.get("me") or "").split("@")[0].split(":")[0])
        recipient_number = re.sub(r"\D", "", homeowner()["phone"] or "")
        native_enabled = settings.whatsapp_buttons or settings.whatsapp_cloud_enabled
        return {"state": st.get("state"), "qr": st.get("qr") if st.get("state") == "qr" else None,
                # the linked account's number, partly hidden (it is shown to the administrator only)
                "linked_number": mask_phone("+" + str(me)) if me else None, "error": st.get("error"), "since": st.get("since"),
                "session": bool(st.get("session")), "test_double": bool(st.get("test_double")), "enabled": settings.whatsapp_enabled,
                "native_buttons": {
                    "enabled": native_enabled,
                    "provider": buttons.get("provider") or ("meta_cloud_api" if settings.whatsapp_cloud_enabled else "baileys"),
                    "state": buttons.get("state") or ("off" if not native_enabled else "starting"),
                    "qr": buttons.get("qr") if buttons.get("state") == "qr" else None,
                    "linked_number": mask_phone("+" + str(buttons.get("me"))) if buttons.get("me") else None,
                    "recipient_is_linked_account": bool(button_number and button_number == recipient_number),
                    "error": buttons.get("error"),
                    "note": buttons.get("note"),
                    "session": bool(buttons.get("session")),
                    "test_double": bool(buttons.get("test_double")),
                }}

    def _last_button_event() -> dict | None:
        row = db.one("SELECT created_at, message, decision_id, data_json FROM events "
                     "WHERE data_json LIKE '%whatsapp_button_accepted%' "
                     "OR data_json LIKE '%whatsapp_button_refused%' "
                     "OR data_json LIKE '%whatsapp_button_failed%' "
                     "OR data_json LIKE '%whatsapp_button_test_reply%' "
                     "ORDER BY id DESC LIMIT 1")
        if not row:
            return None
        try:
            d = json.loads(row["data_json"] or "{}")
        except ValueError:
            d = {}
        return {
            "created_at": row["created_at"],
            "kind": d.get("kind") or "",
            "action": d.get("action"),
            "hold_id": d.get("hold_id") or row["decision_id"],
            "message": row["message"],
        }

    def _notify_view() -> dict:
        s = settings
        return {
            "status": _notify_status(), "missing": notifier.missing(),
            "whatsapp": _whatsapp_view(),
            # the key and the device id are write-only: only whether they are set (and the last 4 characters of the device id)
            "textbee": {"enabled": s.textbee_enabled, "api_key_set": bool(s.textbee_api_key), "device_id_set": bool(s.textbee_device_id),
                        "device_id_tail": (s.textbee_device_id or "")[-4:] or None, "check": textbee_check["result"], "checked_at": textbee_check["at"],
                        "queued": notifier.queued()},
            "public": _tunnel_view(),
            "hold_timeout_s": s.policy.hold_timeout_s,
            "persisted_to": ".env" if s.env_file else None,
            "latest_error": notifier.latest_error(), "last_delivery": notifier.last_delivery(),
            "last_button_event": _last_button_event(),
        }

    @app.get("/api/notifications/config", dependencies=[Depends(require_admin)])
    def get_notify_config():
        return _notify_view()

    ENV_NAMES = {"textbee_api_key": "TEXTBEE_API_KEY", "textbee_device_id": "TEXTBEE_DEVICE_ID", "textbee_enabled": "TEXTBEE_ENABLED"}

    @app.put("/api/notifications/config", dependencies=[Depends(require_admin)])
    def set_notify_config(body: dict):
        """SMS backup: TextBee values, saved to backend/.env (git-ignored) and applied at once.
        Omitted or null = keep, "" = clear. Each value must be one line (no .env injection)."""
        nonlocal settings
        if not isinstance(body, dict) or set(body) - set(ENV_NAMES):
            raise HTTPException(422, "unknown field")
        new: dict = {}
        for k, v in body.items():
            if v is None:
                continue
            if k == "textbee_enabled":
                if not isinstance(v, bool):
                    raise HTTPException(422, "textbee_enabled must be true or false")
                new[k] = v
                continue
            if not isinstance(v, str) or len(v) > 200 or any(c in v for c in "\r\n\0"):
                raise HTTPException(422, f"{k} must be one line of text")
            v = v.strip()
            bad = {"textbee_api_key": lambda x: not _TEXTBEE_KEY.match(x), "textbee_device_id": lambda x: not _TEXTBEE_DEVICE.match(x)}
            if v and bad[k](v):
                raise HTTPException(422, {"textbee_api_key": "The TextBee API key looks wrong (copy it from the TextBee dashboard > API keys, no spaces)",
                                          "textbee_device_id": "The device ID looks wrong (copy it from the TextBee dashboard > Devices)"}[k])
            new[k] = v or None
        if {"textbee_api_key", "textbee_device_id"} & set(new):
            textbee_check.update(result=None, at=None)  # an earlier check said nothing about the new values
        updated = replace(settings, **new)
        if settings.env_file and new:
            values = {ENV_NAMES[f]: ("1" if getattr(updated, f) else "0") if f == "textbee_enabled"
                      else ("" if getattr(updated, f) is None else str(getattr(updated, f))) for f in new}
            try:
                update_env_file(settings.env_file, values)
                from .config import parse_dotenv

                back = parse_dotenv(settings.env_file.read_text(encoding="utf-8"))  # read back: "connected" only if it was saved
            except OSError as e:
                raise HTTPException(500, f"could not save the settings ({type(e).__name__}); nothing was changed")
            if any(back.get(k, "") != v for k, v in values.items()):
                raise HTTPException(500, "the settings file did not keep the new values (is it read-only?); nothing was changed")
        settings = updated
        app.state.settings = updated
        notifier.s = updated
        visitors.s = updated
        events.emit("settings", "info", "Notification service settings changed: " + ", ".join(sorted(new)),
                    data={"key": "notifications", "fields": sorted(new)})  # names only, never values
        return _notify_view()

    @app.post("/api/notifications/textbee/check", dependencies=[Depends(require_admin)])
    async def textbee_check_now():
        """Ask TextBee whether the API key works and the Android phone is registered (nothing is sent)."""
        from .providers import check_devices

        r = await run_in_threadpool(check_devices, notifier.transport, settings)
        r = {k: (notifier._redact(v) if isinstance(v, str) else v) for k, v in r.items()}
        textbee_check.update(result=r, at=clock())
        return {**r, "checked_at": textbee_check["at"]}

    # ---- WhatsApp: your own account as a linked device (Settings > WhatsApp). The QR code is shown to the administrator only.
    @app.get("/api/notifications/whatsapp", dependencies=[Depends(require_admin)])
    def whatsapp_state():
        return _whatsapp_view()

    @app.post("/api/notifications/whatsapp/native-test", dependencies=[Depends(require_admin)])
    def whatsapp_native_test(body: Optional[dict] = None):
        """Send a non-actionable quick-reply test to the configured administrator."""
        buttons = getattr(whatsapp, "buttons", None)
        if not (settings.whatsapp_buttons or settings.whatsapp_cloud_enabled) or buttons is None:
            raise HTTPException(409, "native WhatsApp buttons are disabled or unavailable")
        if not buttons.ready():
            raise HTTPException(503, "the configured WhatsApp button provider is not ready")
        phone = homeowner()["phone"]
        if not phone:
            raise HTTPException(409, "configure the administrator WhatsApp number first")

        payload = body if isinstance(body, dict) else {}
        render_mode = payload.get("mode") if payload.get("mode") in ("direct", "md", "view_once") else None
        with_photo = bool(payload.get("with_photo"))

        now = clock()
        for token, (_, expiry) in list(native_button_tests.items()):
            if expiry < now:
                native_button_tests.pop(token, None)
        nonce = secrets.token_urlsafe(12)
        approve_id, deny_id = f"shs-test.{nonce}.approve", f"shs-test.{nonce}.deny"
        native_button_tests[approve_id] = ("approve", now + 300)
        native_button_tests[deny_id] = ("deny", now + 300)
        tag = f" ({render_mode})" if render_mode else ""
        text = (f"SMART HOME SECURITY — BUTTON TEST{tag}\n\n"
                "This is not a visitor request. Tapping either button only tests WhatsApp replies; "
                "it cannot approve access or operate the door.")
        image = None
        if with_photo or getattr(buttons, "provider", None) == "meta_cloud_api":
            snaps = sorted(settings.snapshots_dir.glob("*.jpg"), key=lambda p: p.stat().st_mtime, reverse=True) if (with_photo and settings.snapshots_dir.is_dir()) else []
            if snaps:
                image = snaps[0].read_bytes()
            else:
                import cv2
                import numpy as np

                canvas = np.full((480, 640, 3), 245, dtype=np.uint8)
                cv2.putText(canvas, "TEST ONLY", (115, 210), cv2.FONT_HERSHEY_SIMPLEX, 1.8, (30, 30, 30), 4, cv2.LINE_AA)
                cv2.putText(canvas, "NO VISITOR", (150, 275), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (30, 30, 30), 3, cv2.LINE_AA)
                ok, encoded = cv2.imencode(".jpg", canvas, [cv2.IMWRITE_JPEG_QUALITY, 85])
                if not ok:
                    raise HTTPException(500, "could not create the harmless Cloud API test image")
                image = encoded.tobytes()
        template_data = {
            "subject": "BUTTON TEST ONLY — no visitor detected.",
            "request_id": "TEST",
            "date_line": f"Test date and time: {time.strftime('%d %b %Y, %H:%M:%S', time.localtime(now))}",
            "status": "TEST ONLY — these buttons cannot approve access or operate the door.",
        }
        btn_payload = {"approve": approve_id, "deny": deny_id, "template_data": template_data}
        if render_mode:
            btn_payload["render_mode"] = render_mode
        result = whatsapp.send(phone, text, image, buttons=btn_payload)
        if not result.ok:
            native_button_tests.pop(approve_id, None)
            native_button_tests.pop(deny_id, None)
            raise HTTPException(502, f"native WhatsApp test was not submitted: {result.error or 'unknown error'}")
        return {
            "status": "submitted",
            "reference": result.ref,
            "buttons_requested": True,
            "door": door.snapshot()["state"],
            "note": "submission does not confirm delivery or button rendering",
        }

    @app.post("/api/notifications/whatsapp/connect", dependencies=[Depends(require_admin)])
    async def whatsapp_connect():
        """Start WhatsApp Web; when no session is saved it shows a QR code to scan (WhatsApp > Linked devices > Link a device)."""
        if not settings.whatsapp_enabled:
            raise HTTPException(409, "WhatsApp is turned off (SHS_WHATSAPP=0 in backend/.env)")
        await run_in_threadpool(whatsapp.start)
        events.emit("settings", "info", "WhatsApp: connecting (linked device)", data={"key": "whatsapp", "action": "connect"})
        return _whatsapp_view()

    @app.post("/api/notifications/whatsapp/reconnect", dependencies=[Depends(require_admin)])
    async def whatsapp_reconnect():
        """Restart WhatsApp Web with the saved session (no new QR code unless WhatsApp ended the link)."""
        if not settings.whatsapp_enabled:
            raise HTTPException(409, "WhatsApp is turned off (SHS_WHATSAPP=0 in backend/.env)")
        await run_in_threadpool(whatsapp.restart)
        events.emit("settings", "info", "WhatsApp: reconnecting", data={"key": "whatsapp", "action": "reconnect"})
        return _whatsapp_view()

    @app.post("/api/notifications/whatsapp/disconnect", dependencies=[Depends(require_admin)])
    async def whatsapp_disconnect():
        """Unlink this computer from your WhatsApp and delete the saved session. Alerts then go by SMS only."""
        await run_in_threadpool(whatsapp.logout)
        events.emit("settings", "warning", "WhatsApp disconnected: this computer was unlinked and its session deleted",
                    data={"key": "whatsapp", "action": "disconnect"})
        return _whatsapp_view()

    @app.post("/api/notifications/whatsapp/buttons/reconnect", dependencies=[Depends(require_admin)])
    async def whatsapp_buttons_reconnect():
        """Restart the native APPROVE / DENY buttons bridge with its saved session."""
        if not (settings.whatsapp_enabled and settings.whatsapp_buttons):
            raise HTTPException(409, "WhatsApp native buttons are turned off (SHS_WHATSAPP_BUTTONS=0)")
        if hasattr(whatsapp, "restart_buttons"):
            await run_in_threadpool(whatsapp.restart_buttons)
        events.emit("settings", "info", "WhatsApp native buttons bridge: reconnecting",
                    data={"key": "whatsapp_buttons", "action": "reconnect"})
        return _whatsapp_view()

    @app.post("/api/notifications/whatsapp/buttons/disconnect", dependencies=[Depends(require_admin)])
    async def whatsapp_buttons_disconnect():
        """Unlink the native APPROVE / DENY buttons session and generate a fresh QR code."""
        if not (settings.whatsapp_enabled and settings.whatsapp_buttons):
            raise HTTPException(409, "WhatsApp native buttons are turned off (SHS_WHATSAPP_BUTTONS=0)")
        if hasattr(whatsapp, "logout_buttons"):
            await run_in_threadpool(whatsapp.logout_buttons)
        events.emit("settings", "warning", "WhatsApp native buttons device disconnected and reset for QR re-link",
                    data={"key": "whatsapp_buttons", "action": "disconnect"})
        return _whatsapp_view()

    @app.post("/api/notifications/test", dependencies=[Depends(require_admin)])
    def notification_test(channel: Optional[str] = Query(None, pattern="^(whatsapp|sms)$")):
        """Send test: one message on each chosen channel (or `channel`). Reports only what the provider confirmed."""
        return {**notifier.send_test(channel), "status": _notify_status()}

    @app.get("/api/notifications/history", dependencies=[Depends(require_admin)])
    def notification_history(limit: int = Query(30, ge=1, le=200)):
        return {"items": notifier.history(limit), "latest_error": notifier.latest_error()}

    # ---- admin session cookie & one-time phone pairing (never exposes SHS_ADMIN_TOKEN in URLs or frontend code)
    @app.post("/api/admin/login")
    def admin_login(request: Request, body: Optional[dict] = None):
        """Exchange SHS_ADMIN_TOKEN for a signed 30-day HttpOnly session cookie (remembered across WhatsApp tabs)."""
        if not settings.admin_token:
            raise HTTPException(503, "mobile sign-in needs SHS_ADMIN_TOKEN in backend/.env")
        if not origin_allowed(request, request.headers.get("origin")) or request.headers.get("sec-fetch-site") == "cross-site":
            raise HTTPException(403, "cross-site sign-in is not allowed")
        host = _client(request)
        if throttle.blocked(host):
            raise HTTPException(429, "too many wrong admin tokens; try again in a few minutes")
        raw_token = body.get("token") if isinstance(body, dict) else None
        if not isinstance(raw_token, str) or not raw_token.strip():
            raise HTTPException(401, "admin token required", headers={"WWW-Authenticate": "Bearer"})
        if not _token_ok("Bearer " + raw_token.strip()):
            _bad_token(host)
            raise HTTPException(401, "admin token rejected", headers={"WWW-Authenticate": "Bearer"})
        resp = JSONResponse({"ok": True, "expires_in_s": SESSION_TTL_S})
        _set_session_cookie(resp, request, label=f"sign-in ({host})")
        audit(db, f"admin@{host}", "POST /api/admin/login (24h session cookie set)", clock=clock)
        return resp

    @app.post("/api/admin/logout", dependencies=[Depends(require_admin)])
    def admin_logout(request: Request):
        """Clear and revoke the paired HttpOnly admin session cookie on this device."""
        sessions.revoke_cookie(request.cookies.get(COOKIE_NAME))
        resp = JSONResponse({"ok": True})
        resp.delete_cookie(COOKIE_NAME, path="/", httponly=True, samesite="lax", secure=_is_https(request))
        return resp

    @app.get("/api/admin/sessions", dependencies=[Depends(require_admin)])
    def admin_sessions_list():
        """List active paired mobile approval sessions and pending QR validity (zero secrets)."""
        return {"items": sessions.list_sessions(), "ttl_s": SESSION_TTL_S, **sessions.pair_status()}

    @app.post("/api/admin/sessions/revoke", dependencies=[Depends(require_admin)])
    def admin_sessions_revoke(request: Request):
        """Revoke all paired mobile admin sessions and pending QR codes immediately on the server."""
        revoked = sessions.revoke_all()
        audit(db, f"admin@{_client(request)}", f"POST /api/admin/sessions/revoke ({revoked} revoked)", clock=clock)
        return {"ok": True, "revoked": revoked}

    @app.post("/api/admin/pair-code", dependencies=[Depends(require_admin)])
    def admin_pair_code(request: Request):
        """Create a 24-hour, single-use phone pairing QR code (never contains SHS_ADMIN_TOKEN)."""
        if not settings.admin_token:
            raise HTTPException(503, "phone pairing needs SHS_ADMIN_TOKEN in backend/.env")
        pub = public_url()
        pub_ok = bool(pub and (settings.public_base_url or host_resolves(pub)))
        if pub and not pub_ok and tunnel is not None and hasattr(tunnel, "refresh_if_stale"):
            tunnel.refresh_if_stale()
        if pub_ok and pub:
            base = pub.rstrip("/")
        else:
            host_hdr = request.headers.get("host") or f"127.0.0.1:{backend_port()[0]}"
            host_only = host_hdr.split(":")[0].lower()
            if host_only in ("127.0.0.1", "localhost", "::1"):
                lan = _lan_ipv4()
                if lan:
                    port = host_hdr.split(":", 1)[1] if ":" in host_hdr else str(backend_port()[0])
                    host_hdr = f"{lan}:{port}"
            scheme = "https" if _is_https(request) else "http"
            base = f"{scheme}://{host_hdr}"
        created_at = int(clock())
        code, expires_in_s = sessions.issue_pair_code()
        url = f"{base}/#/pair/{code}"
        qr = qr_data_url(url, node=settings.whatsapp_node)
        audit(db, f"admin@{_client(request)}", "POST /api/admin/pair-code (code hash stored, 24h)", clock=clock)
        return {
            "url": url,
            "qr": qr,
            "expires_in_s": expires_in_s,
            "created_at": created_at,
            "expires_at": created_at + expires_in_s,
            "session_ttl_s": SESSION_TTL_S,
            "public": pub_ok,
        }

    @app.get("/api/admin/pair/{code}")
    def admin_pair_check(code: str = Path(max_length=128)):
        """Read-only validity check for a pairing link (never redeems or sets any cookie on GET)."""
        if not settings.admin_token:
            raise HTTPException(503, "phone pairing needs SHS_ADMIN_TOKEN in backend/.env")
        info = sessions.pair_code_info(code)
        if not info:
            raise HTTPException(404, "This pairing QR code is invalid, expired, or was already used.")
        return info

    @app.post("/api/admin/pair/{code}")
    def admin_pair_redeem(request: Request, code: str = Path(max_length=128)):
        """Redeem a single-use 24-hour pairing code into a 24-hour HttpOnly admin session cookie (POST only, never on GET)."""
        if not settings.admin_token:
            raise HTTPException(503, "phone pairing needs SHS_ADMIN_TOKEN in backend/.env")
        if not origin_allowed(request, request.headers.get("origin")) or request.headers.get("sec-fetch-site") == "cross-site":
            raise HTTPException(403, "cross-site pairing is not allowed")
        host = _client(request)
        if throttle.blocked(host):
            raise HTTPException(429, "too many invalid pairing attempts; try again in a few minutes")
        if not sessions.consume_pair_code(code):
            _bad_token(host)
            raise HTTPException(401, "This pairing link is invalid, expired, or was already used.")
        resp = JSONResponse({"paired": True, "expires_in_s": SESSION_TTL_S})
        _set_session_cookie(resp, request, label=f"paired phone ({host})")
        audit(db, f"paired@{host}", "POST /api/admin/pair/<code-redeemed> (24h)", clock=clock)
        return resp

    # ---- approval links (from the WhatsApp alert). The link only opens this page; administrator auth is still
    # required (require_admin / require_admin_token via Bearer token or paired HttpOnly cookie), and AccessEngine decides.
    def _approval(token: str) -> tuple[dict, dict]:
        try:
            link = approvals.check(token)
        except ApprovalError as e:
            raise HTTPException(e.status, e.message)
        hold = db.one("SELECT * FROM access_decisions WHERE id = ?", (link["hold_id"],))
        if hold is None:
            raise HTTPException(404, "this visitor request no longer exists")
        return link, hold

    def _hold_event(hold_id: int) -> dict | None:
        r = db.one("SELECT id FROM events WHERE type = 'access_decision' AND decision_id = ? ORDER BY id LIMIT 1", (hold_id,))
        return notifier._event(r["id"]) if r else None

    def _approval_view(hold: dict, action: str | None = None) -> dict:
        remaining = max(0.0, hold["created_at"] + settings.policy.hold_timeout_s - clock())
        state = hold["hold_state"]
        final = db.one("SELECT outcome, actor, created_at FROM access_decisions WHERE parent_id = ? ORDER BY id DESC LIMIT 1", (hold["id"],))
        if state == "pending" and remaining <= 0:
            state = "expired"
        ev = _hold_event(hold["id"])
        visitor_label = f"{hold['member_name']} (uncertain match)" if hold["member_name"] else "Unknown"
        return {"hold_id": hold["id"], "created_at": hold["created_at"], "camera_id": hold["camera_id"], "visitor": visitor_label,
                "state": state, "remaining_s": round(remaining), "timeout_s": settings.policy.hold_timeout_s,
                "result": dict(final) if final else None, "has_photo": bool(ev and notifier.visitor_photo(ev)), "door": door.snapshot(),
                "action": action, "trusted_enrollment": trusted.enrollment_for_hold(hold["id"])}

    @app.get("/api/approvals/{token}", dependencies=[Depends(require_admin)])
    def approval_get(token: str = Path(max_length=200)):
        try:
            _link, hold = _approval(token)
        except HTTPException as e:
            if e.status_code == 409:  # already used: still show what happened
                p = ApprovalLinks.parse(token)  # the signature was verified before a 409 is possible
                hold = db.one("SELECT * FROM access_decisions WHERE id = ?", (p[0],)) if p else None
                if hold is not None:
                    return {**_approval_view(hold, ACTIONS[p[3]]), "used": True, "detail": e.detail}
            raise
        ev = _hold_event(hold["id"])
        return {**_approval_view(hold, _link["action"]), "used": False, "has_photo": bool(ev and notifier.visitor_photo(ev))}

    @app.get("/api/approvals/{token}/photo", dependencies=[Depends(require_admin)])
    def approval_photo(token: str = Path(max_length=200)):
        try:
            _link, hold = _approval(token)
        except HTTPException as e:
            if e.status_code != 409:
                raise
            p = ApprovalLinks.parse(token)
            hold = db.one("SELECT * FROM access_decisions WHERE id = ?", (p[0],)) if p else None
            if hold is None:
                raise
        ev = _hold_event(hold["id"])
        data = notifier.visitor_photo(ev) if ev else None
        if not data:
            raise HTTPException(404, "no photo was saved for this visitor")
        return Response(content=data, media_type="image/jpeg", headers={"Cache-Control": "no-store"})

    def _admin_decides(hold_id: int, action: str, actor: str, used_by: str, note: str):
        """The administrator's answer to a waiting visitor, from the signed link or the WhatsApp button: uses up both
        one-time approvals of the request (atomic claim), then AccessEngine decides and opens the door itself."""
        if not approvals.claim(hold_id, action, used_by):
            raise HTTPException(409, "this request was already answered")
        try:
            return engine.resolve_hold(hold_id, Outcome.ALLOW if action == "approve" else Outcome.DENY, actor=actor, note=note)
        except HoldError as e:
            msg = str(e)
            if "expired" not in msg and "already" not in msg:
                approvals.unclaim(hold_id)  # nothing was decided (e.g. manual override off): the other answer still works
            raise HTTPException(409, msg)

    def _confirm_admin(text: str) -> None:
        bb = getattr(whatsapp, "buttons", None)
        to = homeowner()["phone"]
        if bb is not None and to and bb.ready():
            r = bb.send(to, text)
            if not r.ok:
                log.warning("WhatsApp button confirmation not sent: %s", r.error)

    def _state(hold_id: int | None) -> str | None:
        return request_state(db, hold_id, clock(), settings.policy.hold_timeout_s) if hold_id else None

    app.state.request_state = _state
    app.state.trusted = trusted

    def report_stuck_claims() -> list[int]:
        """At start: answers claimed before a crash and never decided end as FAILED (door closed); reported once each."""
        out = []
        for hid in stuck_claims(db):
            if db.one("SELECT 1 AS x FROM events WHERE type = 'security_alert' AND decision_id = ? AND data_json LIKE '%whatsapp_answer_lost%'", (hid,)):
                continue
            events.emit("security_alert", "warning", f"The answer to request #{hid} was not completed (the backend stopped); the door stayed closed",
                        decision_id=hid, data={"kind": "whatsapp_answer_lost", "source": "whatsapp-button", "state": _state(hid)})
            out.append(hid)
        return out

    app.state.report_stuck_claims = report_stuck_claims

    def _button_reply(r: dict) -> dict:
        """One APPROVE / DENY tap from WhatsApp. Accepted only from the administrator's number, with a genuine, unexpired,
        unused signed approval for exactly that request and action; then AccessEngine decides (as for the signed link).
        Every tap, accepted or refused, is recorded. Nothing here opens the door."""
        sender = re.sub(r"\D", "", str(r.get("sender") or ""))[:15]
        admin = re.sub(r"\D", "", homeowner()["phone"] or "")
        who = f"••••{sender[-4:]}" if sender else "unknown sender"
        token = str(r.get("button_id") or "")[:200]
        native_test = native_button_tests.get(token)
        if native_test and sender and sender == admin:
            native_button_tests.pop(token, None)
            action, expiry = native_test
            if clock() > expiry:
                events.emit("security_alert", "warning", "Native WhatsApp test button reply expired",
                            data={"kind": "whatsapp_button_test_reply", "action": action, "expired": True})
                return {"accepted": False, "test": True, "action": action, "reason": "test expired"}
            events.emit("system", "info", f"Native WhatsApp test {action.upper()} button reply received",
                        data={"kind": "whatsapp_button_test_reply", "action": action})
            audit(db, f"whatsapp:{who}", "WhatsApp native button test", outcome="ok", detail=f"{action} test reply received", clock=clock)
            return {"accepted": False, "test": True, "action": action}
        parsed = ApprovalLinks.parse(token)
        hold_id = parsed[0] if parsed else None

        def refuse(why: str, tell_admin: bool) -> dict:
            events.emit("security_alert", "warning", f"WhatsApp button refused ({who}): {why}", decision_id=hold_id,
                        data={"kind": "whatsapp_button_refused", "source": "whatsapp-button", "reason": why, "sender": who})
            audit(db, f"whatsapp:{who}", "WhatsApp APPROVE/DENY button", outcome="refused", target=f"request #{hold_id}" if hold_id else None,
                  detail=why, clock=clock)
            if tell_admin:
                _confirm_admin(f"Smart Home Security: your answer for request #{hold_id or '?'} was not used: {why}. The door stays locked.")
            return {"accepted": False, "reason": why, "hold_id": hold_id}

        if not sender:
            return refuse("the sender could not be identified (fail closed)", False)
        if not admin or sender != admin:
            return refuse("not the administrator's WhatsApp number", False)  # nothing is sent to a stranger
        try:
            link = approvals.check(token)
        except ApprovalError as e:
            return refuse(e.message, True)
        try:
            decision = _admin_decides(link["hold_id"], link["action"], "admin (WhatsApp button)", f"admin (WhatsApp button) {who}",
                                      "from the WhatsApp APPROVE / DENY button")
        except HTTPException as e:
            return {**refuse(str(e.detail), True), "state": _state(hold_id)}
        except Exception:
            # unexpected (database / AccessEngine error): the one-time answer stays used and is NOT retried, because the
            # decision may or may not have been written. The door opens only if AccessEngine recorded an ALLOW.
            log.exception("WhatsApp button: AccessEngine could not decide request #%s", hold_id)
            events.emit("security_alert", "critical", f"WhatsApp {link['action']} for request #{hold_id} could not be completed",
                        decision_id=hold_id, data={"kind": "whatsapp_button_failed", "source": "whatsapp-button", "action": link["action"]})
            audit(db, f"whatsapp:{who}", "WhatsApp APPROVE/DENY button", outcome="error", target=f"request #{hold_id}",
                  detail="AccessEngine could not complete the decision", clock=clock)
            _confirm_admin(f"⚠️ Smart Home Security: your answer for request #{hold_id} could not be completed. "
                           "The door stays locked unless the dashboard shows it open.")
            return {"accepted": False, "reason": "the decision could not be completed", "hold_id": hold_id, "state": _state(hold_id)}
        snap = door.snapshot()
        verb = "APPROVED" if link["action"] == "approve" else "DENIED"
        events.emit("system", "info", f"WhatsApp {verb} by the administrator for request #{link['hold_id']}", decision_id=decision.id,
                    data={"kind": "whatsapp_button_accepted", "source": "whatsapp-button", "action": link["action"], "hold_id": link["hold_id"]})
        audit(db, f"whatsapp:{who}", "WhatsApp APPROVE/DENY button", outcome="ok", target=f"request #{link['hold_id']}",
              detail=f"{link['action']} -> {decision.outcome.value}", clock=clock)
        if link["action"] == "approve" and snap["state"] == "UNLOCKED":
            secs = round(snap["relock_seconds"]) if snap.get("auto_relock") else None
            _confirm_admin(f"✅ Smart Home Security: request #{link['hold_id']} APPROVED. The door is open"
                           + (f" and locks automatically in {secs} seconds." if secs else "."))
        elif link["action"] == "approve":
            _confirm_admin(f"Smart Home Security: request #{link['hold_id']} approved, but the door did not open ({decision.reason}).")
        else:
            _confirm_admin(f"❌ Smart Home Security: request #{link['hold_id']} DENIED. The door stays locked.")
        return {"accepted": True, "action": link["action"], "hold_id": link["hold_id"], "decision": decision.to_dict(), "door": snap["state"],
                "state": _state(link["hold_id"])}

    def process_button_replies() -> list[dict]:
        out = []
        for r in (whatsapp.replies() if hasattr(whatsapp, "replies") else []):
            try:
                out.append(_button_reply(r))
            except Exception:
                log.exception("WhatsApp button reply failed")  # fail closed: nothing was decided
        return out

    app.state.process_button_replies = process_button_replies

    @app.get("/api/notifications/whatsapp/cloud/webhook")
    def whatsapp_cloud_verify(request: Request):
        if not settings.whatsapp_cloud_enabled or cloud_api is None:
            raise HTTPException(404, "WhatsApp Cloud API is disabled")
        query = request.query_params
        challenge = query.get("hub.challenge", "")
        if query.get("hub.mode") != "subscribe" or not cloud_api.verify_token(query.get("hub.verify_token")) or len(challenge) > 256:
            raise HTTPException(403, "WhatsApp webhook verification failed")
        return Response(content=challenge, media_type="text/plain")

    @app.post("/api/notifications/whatsapp/cloud/webhook")
    async def whatsapp_cloud_webhook(request: Request):
        if not settings.whatsapp_cloud_enabled or cloud_api is None:
            raise HTTPException(404, "WhatsApp Cloud API is disabled")
        raw = await request.body()
        if not cloud_api.verify_signature(raw, request.headers.get("X-Hub-Signature-256")):
            raise HTTPException(403, "invalid WhatsApp webhook signature")
        try:
            payload = json.loads(raw)
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise HTTPException(400, "invalid WhatsApp webhook JSON")
        if not isinstance(payload, dict) or payload.get("object") != "whatsapp_business_account":
            return {"status": "ignored"}

        for entry in payload.get("entry") or []:
            for change in (entry.get("changes") or []) if isinstance(entry, dict) else []:
                value = change.get("value") if isinstance(change, dict) else None
                if not isinstance(value, dict):
                    continue
                metadata = value.get("metadata") or {}
                if not isinstance(metadata, dict):
                    continue
                if str(metadata.get("phone_number_id") or "") != str(settings.whatsapp_cloud_phone_number_id or ""):
                    continue
                for item in value.get("statuses") or []:
                    if not isinstance(item, dict):
                        continue
                    message_id, status = item.get("id"), item.get("status")
                    if isinstance(message_id, str) and isinstance(status, str):
                        cloud_api.record_status(message_id, status)
                        notifier.whatsapp_cloud_status(CLOUD_REF + message_id, status)
                for message in value.get("messages") or []:
                    if not isinstance(message, dict):
                        continue
                    reply = message.get("button") or {}
                    token = reply.get("payload") if message.get("type") == "button" and isinstance(reply, dict) else None
                    if not token and message.get("type") == "interactive":
                        interactive = message.get("interactive") or {}
                        button_reply = interactive.get("button_reply") if isinstance(interactive, dict) else None
                        token = button_reply.get("id") if isinstance(button_reply, dict) else None
                    if isinstance(token, str):
                        _button_reply({"sender": message.get("from"), "button_id": token})
        return {"status": "ok"}

    @app.post("/api/approvals/{token}", dependencies=[Depends(require_admin_token)])
    def approval_decide(body: ApprovalAction, request: Request, token: str = Path(max_length=200)):
        """Approve or reject using a signed link for exactly this request and action. The first link decision uses up
        both links atomically; AccessEngine validates the HOLD and decides."""
        link, hold = _approval(token)
        if body.action != link["action"]:
            raise HTTPException(403, f"this link can only {link['action']} the request")
        actor = "admin (WhatsApp link)"
        decision = _admin_decides(hold["id"], body.action, actor, f"{actor}@{_client(request)}", "from the WhatsApp approval link")
        events.emit(
            "guest",
            "info" if body.action == "approve" else "warning",
            f"Request #{hold['id']} {'approved once (one-time access)' if body.action == 'approve' else 'denied'}",
            decision_id=decision.id,
            data={"step": "trusted_one_time_approved" if body.action == "approve" else "trusted_denied",
                  "hold_id": hold["id"], "actor": actor},
        )
        return {**_approval_view(db.one("SELECT * FROM access_decisions WHERE id = ?", (hold["id"],))), "used": True,
                "decision": decision.to_dict()}

    # ------------------------------------------------------------ Trusted Friends (WhatsApp-based)
    def _trusted_call(fn, *args, **kwargs):
        try:
            return fn(*args, **kwargs)
        except TrustedFriendError as e:
            raise HTTPException(e.status, e.message)

    @app.post("/api/approvals/{token}/trust", dependencies=[Depends(require_admin_token)])
    def approval_start_trusted(request: Request, body: Optional[dict] = None, token: str = Path(max_length=200)):
        """Start Trusted Friend face scanning from a valid signed WhatsApp approval link. Does NOT trust or unlock."""
        unused = False
        try:
            link, hold = _approval(token)
            unused = True
            hold_id = link["hold_id"]
        except HTTPException as e:
            if e.status_code != 409:
                raise
            parsed = ApprovalLinks.parse(token)
            if not parsed:
                raise
            if clock() >= parsed[1]:
                raise HTTPException(410, "this approval link has expired")
            hold_id = parsed[0]
            hold = db.one("SELECT * FROM access_decisions WHERE id = ? AND outcome = 'HOLD'", (hold_id,))
            if hold is None:
                raise HTTPException(404, "this visitor request no longer exists")
            # Allow starting trusted registration after a valid one-time ALLOW or retrying an existing enrollment.
            final = db.one("SELECT outcome FROM access_decisions WHERE parent_id = ? ORDER BY id DESC LIMIT 1", (hold_id,))
            existing_enr = db.one("SELECT id FROM trusted_enrollments WHERE hold_id = ?", (hold_id,))
            if final is not None and final["outcome"] == "DENY" and existing_enr is None:
                raise HTTPException(409, "a denied or expired request cannot be registered as a Trusted Friend")
        name = (body or {}).get("name") if isinstance(body, dict) else None
        actor = f"admin (WhatsApp link)@{_client(request)}"
        enr = _trusted_call(trusted.start_from_hold, hold_id, actor, name, claim_link=unused)
        audit(db, actor, "POST /api/approvals/{token}/trust", target=f"hold #{hold_id}", detail=f"enrollment #{enr['id']}", clock=clock)
        return {"enrollment": enr, "hold_id": hold_id, "door": door.snapshot()}

    @app.post("/api/access/holds/{hold_id}/trust", dependencies=[Depends(require_admin)])
    def hold_start_trusted(hold_id: int = Path(ge=1), body: Optional[dict] = None):
        """Start Trusted Friend face scanning from a HOLD in Access Management. Does NOT trust or unlock."""
        name = (body or {}).get("name") if isinstance(body, dict) else None
        enr = _trusted_call(trusted.start_from_hold, hold_id, "admin (dashboard)", name, claim_link=True)
        return {"enrollment": enr, "hold_id": hold_id, "door": door.snapshot()}

    @app.get("/api/trusted-friends", dependencies=[Depends(require_reader)])
    def list_trusted_friends():
        return {"items": trusted.list_trusted(), "active_enrollment": trusted.active_enrollment()}

    @app.get("/api/trusted-friends/enrollments/active", dependencies=[Depends(require_reader)])
    def active_trusted_enrollment():
        return {"enrollment": trusted.active_enrollment()}

    @app.post("/api/trusted-friends/enrollments/{eid}/cancel", dependencies=[Depends(require_admin)])
    def cancel_trusted_enrollment(eid: int = Path(ge=1), body: Optional[dict] = None):
        reason = (body or {}).get("reason") if isinstance(body, dict) else None
        return {"enrollment": _trusted_call(trusted.cancel_enrollment, eid, "admin (dashboard)", reason or "cancelled by administrator")}

    @app.post("/api/trusted-friends/enrollments/{eid}/retry", dependencies=[Depends(require_admin)])
    def retry_trusted_enrollment(eid: int = Path(ge=1), body: Optional[dict] = None):
        name = (body or {}).get("name") if isinstance(body, dict) else None
        return {"enrollment": _trusted_call(trusted.retry_enrollment, eid, "admin (dashboard)", name)}

    @app.post("/api/trusted-friends/enrollments/{eid}/fail", dependencies=[Depends(require_admin)])
    def fail_trusted_enrollment(body: dict, eid: int = Path(ge=1)):
        reason = (body or {}).get("reason") if isinstance(body, dict) else "face scanning failed"
        return {"enrollment": _trusted_call(trusted.fail_enrollment, eid, "admin (dashboard)", str(reason))}

    @app.put("/api/trusted-friends/enrollments/{eid}/face-scan", dependencies=[Depends(require_admin)])
    async def complete_trusted_face_scan(
        eid: int = Path(ge=1),
        front: UploadFile = File(...),
        left: Optional[UploadFile] = File(None),
        right: Optional[UploadFile] = File(None),
        front_return: Optional[UploadFile] = File(None),
        up: Optional[UploadFile] = File(None),
        down: Optional[UploadFile] = File(None),
        extra_frames: List[UploadFile] = File(default=[]),
        name: Optional[str] = Form(None),
    ):
        """Complete automatic Trusted Friend face enrollment using existing SCRFD + ArcFace quality & duplicate checks.
        Accepts front-only clear frames (recommended) or optional multi-angle frames."""
        enr = trusted.get_enrollment(eid)
        if enr is None:
            raise HTTPException(404, "enrollment session not found")
        if enr["state"] != "scanning":
            raise HTTPException(409, f"enrollment is {enr['state']}, not scanning")
        lim = settings.max_photo_bytes + 1
        front_b = await front.read(lim)
        faces = {}
        extra_front_faces = []
        ret_face = None
        try:
            if left is not None and right is not None:
                angles = {a: (await f.read(lim) if f is not None else b"") for a, f in (("left", left), ("right", right), ("up", up), ("down", down))}
                kind, front_face, faces = await _check_scan(front_b, angles, None, guest_id=enr["guest_id"])
                ret_b = await front_return.read(lim) if front_return is not None else b""
                if ret_b:
                    analyzer, reason = vision()
                    if analyzer is None:
                        raise HTTPException(503, f"the face scan needs face recognition running: {reason}")
                    photos.validate(ret_b, settings.max_photo_bytes)
                    ret_face, err = await _one_face(analyzer, ret_b)
                    if ret_face is None:
                        raise HTTPException(422, f"front return: {err}. Look straight at the camera.")
                    rp = pose.estimate(ret_face.kps)
                    fp = pose.estimate(front_face.kps)
                    if rp is None or pose.classify(rp, fp.pitch if fp else None) != "front":
                        raise HTTPException(422, "front return: the face is not looking straight at the camera")
                    sim = _cosine(ret_face.embedding, front_face.embedding)
                    if sim < settings.policy.uncertain_threshold:
                        raise HTTPException(422, f"front return: does not look like the same person (similarity {sim:.2f})")
            else:
                analyzer, reason = vision()
                if analyzer is None:
                    raise HTTPException(503, f"the face scan needs face recognition running: {reason}")
                kind = photos.validate(front_b, settings.max_photo_bytes)
                front_face, err = await _one_face(analyzer, front_b)
                if front_face is None:
                    raise HTTPException(422, f"Look directly at the camera: {err}")
                fp = pose.estimate(front_face.kps)
                if fp is None or pose.classify(fp, None) != "front":
                    raise HTTPException(422, "Look directly at the camera.")
                for ef in extra_frames[:4]:
                    eb = await ef.read(lim)
                    if not eb:
                        continue
                    photos.validate(eb, settings.max_photo_bytes)
                    eface, err = await _one_face(analyzer, eb)
                    if eface is None:
                        raise HTTPException(422, f"Look directly at the camera: {err}")
                    ep = pose.estimate(eface.kps)
                    if ep is None or pose.classify(ep, fp.pitch) != "front":
                        raise HTTPException(422, "Look directly at the camera.")
                    if _cosine(eface.embedding, front_face.embedding) < settings.policy.uncertain_threshold:
                        raise HTTPException(422, "Captured frames did not match the same person.")
                    extra_front_faces.append(eface)
                other = gallery.match(front_face.embedding)
                if other.similarity >= settings.policy.match_threshold:
                    if other.member_id is not None:
                        who = db.get_member(other.member_id)
                        raise HTTPException(409, f"this face is already enrolled as {who['name'] if who else 'another member'}; remove it there first")
                    if other.guest_id is not None and other.guest_id != enr["guest_id"]:
                        raise HTTPException(409, "this face is already registered for another guest; the homeowner can delete that face data first")
        except photos.PhotoError as e:
            _trusted_call(trusted.fail_enrollment, eid, "admin (dashboard)", str(e))
            raise HTTPException(422, str(e))
        except HTTPException as e:
            # Keep scanning state on 422 validation feedback (e.g. missing name) without wiping captured progress.
            if e.status_code != 422:
                _trusted_call(trusted.fail_enrollment, eid, "admin (dashboard)", str(e.detail))
            else:
                _trusted_call(trusted.fail_enrollment, eid, "admin (dashboard)", str(e.detail))
            raise
        try:
            tf, enr_done = trusted.complete_enrollment(
                eid, "admin (dashboard)", name, front_b, kind, front_face, faces, ret_face,
                extra_front_faces=extra_front_faces,
            )
        except TrustedFriendError as e:
            if e.status != 422:
                _trusted_call(trusted.fail_enrollment, eid, "admin (dashboard)", e.message)
            raise HTTPException(e.status, e.message)
        return {"trusted_friend": tf, "enrollment": enr_done}

    @app.get("/api/trusted-friends/{gid}", dependencies=[Depends(require_reader)])
    def get_trusted_friend(gid: int = Path(ge=1)):
        return _trusted_call(trusted.get_trusted, gid)

    @app.get("/api/trusted-friends/{gid}/photo", dependencies=[Depends(require_reader)])
    def get_trusted_friend_photo(gid: int = Path(ge=1)):
        filename = trusted.photo_file(gid)
        if not filename:
            raise HTTPException(404, "no photo saved for this Trusted Friend")
        path = (settings.photos_dir / filename).resolve()
        if not str(path).startswith(str(settings.photos_dir.resolve())) or not path.is_file():
            raise HTTPException(404, "photo not found")
        media = photos.MEDIA_TYPES.get(path.suffix.lower(), "application/octet-stream")
        return Response(content=path.read_bytes(), media_type=media, headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})

    @app.patch("/api/trusted-friends/{gid}", dependencies=[Depends(require_admin)])
    def update_trusted_friend(body: dict, gid: int = Path(ge=1)):
        if not isinstance(body, dict) or set(body) - {"name", "status", "reason"}:
            raise HTTPException(422, "fields: name, status, reason")
        return _trusted_call(
            trusted.update_trusted, gid, "admin (dashboard)",
            name=body.get("name"), status=body.get("status"), reason=body.get("reason"),
        )

    @app.post("/api/trusted-friends/{gid}/re-enroll", dependencies=[Depends(require_admin)])
    def re_enroll_trusted_friend(gid: int = Path(ge=1)):
        return {"enrollment": _trusted_call(trusted.start_re_enroll, gid, "admin (dashboard)")}

    @app.delete("/api/trusted-friends/{gid}", status_code=204, dependencies=[Depends(require_admin)])
    def delete_trusted_friend(gid: int = Path(ge=1)):
        _trusted_call(trusted.delete_trusted, gid, "admin (dashboard)")

    # ------------------------------------------------------------ websockets
    register_intel(app, intel, require_admin, require_reader, lambda r: f"admin@{_client(r)}")

    started_at = clock()
    tickets, viewers = StreamTickets(clock), Viewers()
    _CAM_ID = re.compile(r"^[A-Za-z0-9_-]{1,40}$")

    @app.post("/api/camera/stream-ticket", dependencies=[Depends(require_admin)])
    def stream_ticket(camera_id: str = Query("front-door", max_length=40)):
        """Short-lived ticket for the MJPEG view (an <img> cannot send the Authorization header)."""
        if not _CAM_ID.match(camera_id):
            raise HTTPException(422, "invalid camera id")
        t, exp = tickets.issue(camera_id)
        return {"ticket": t, "expires_at": exp, "url": f"/api/camera/{camera_id}/stream.mjpg?ticket={t}",
                "live": camera.latest_frame(camera_id) is not None}

    @app.get("/api/camera/{camera_id}/stream.mjpg")
    def camera_stream(camera_id: str, request: Request, ticket: str = Query("", max_length=300), frames: Optional[int] = Query(None, ge=1, le=100)):
        """Read-only MJPEG of the frames Live Monitoring sends. Always needs a valid ticket, also from this computer."""
        host = _client(request)
        if throttle.blocked(host):
            raise HTTPException(429, "too many wrong tokens; try again in a few minutes")
        if not _CAM_ID.match(camera_id) or not tickets.check(ticket, camera_id):
            if ticket:
                _bad_token(host)
            raise HTTPException(401, "valid stream ticket required (POST /api/camera/stream-ticket with the admin token)")
        if camera.latest_frame(camera_id) is None:
            raise HTTPException(409, "camera is not streaming: start it in Live Monitoring on the laptop (this ticket is now used)")
        lease = viewers.acquire()
        if lease is None:
            raise HTTPException(429, "too many viewers")
        audit(db, f"viewer@{host}", "camera_stream", target=camera_id, clock=clock)
        fps = float(camera_prefs.get().frame_rate)
        return StreamingResponse(mjpeg(lambda: camera.latest_frame(camera_id), fps, viewers, limit=frames, lease=lease),
                                 media_type=f"multipart/x-mixed-replace; boundary={BOUNDARY}",
                                 headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})

    @app.get("/api/system/health", dependencies=[Depends(require_reader)])
    def system_health(request: Request):
        """Component health and network facts for Settings. No secrets, no full IP list of clients."""
        import socket

        try:
            db.one("SELECT 1 AS ok")
            db_ok = True
        except Exception:
            db_ok = False
        lan = set()
        try:
            for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
                ip = info[4][0]
                if not ip.startswith("127."):
                    lan.add(ip)
        except OSError:
            pass
        analyzer_obj, reason = vision()
        return {
            "uptime_s": round(clock() - started_at),
            "database": db_ok,
            "face_recognition": analyzer_obj is not None,
            "face_recognition_reason": reason,
            "notifications": notifier.channels(),
            "ai_queue": intel.status()["queue"],
            "network": {
                "scheme": request.url.scheme,
                "client_is_local": _loopback(request.client.host if request.client else None),
                "allowed_hosts": list(settings.allowed_hosts),
                "allowed_origins": len(settings.allowed_origins),
                "lan_addresses": sorted(lan),
                "lan_ready": any(h not in ("127.0.0.1", "localhost", "::1") for h in settings.allowed_hosts),
                "websocket_clients_need_token": True,
            },
        }

    @app.get("/api/system/logs", dependencies=[Depends(require_admin)])
    def system_logs(limit: int = Query(100, ge=1, le=500)):
        """Audit trail (admin changes, AI agent tool calls) and recent system warnings, newest first."""
        return {
            "audit": db.query("SELECT * FROM audit_log ORDER BY id DESC LIMIT ?", (limit,)),
            "system": [dict(e, data_json=None) for e in db.query(
                "SELECT id, created_at, type, severity, message FROM events WHERE type IN ('system','notification_failed') "
                "OR severity IN ('warning','critical') ORDER BY id DESC LIMIT ?", (limit,))],
        }

    @app.websocket("/ws/events")
    async def ws_events(ws: WebSocket):
        if not ws_allowed(ws):
            await ws.close(code=1008)
            return
        await ws.accept()
        q = events.subscribe()
        # wait for the next event OR the browser going away: waiting only on the queue never noticed a closed tab while no
        # events came, which left the handler (and a backend shutdown) waiting forever
        recv = asyncio.ensure_future(ws.receive())
        get: Optional[asyncio.Future] = None
        try:
            await ws.send_json({"type": "hello", "version": API_VERSION})
            while True:
                get = asyncio.ensure_future(q.get())
                done, _ = await asyncio.wait({get, recv}, return_when=asyncio.FIRST_COMPLETED)
                if recv in done:
                    if recv.result().get("type") == "websocket.disconnect":
                        break
                    recv = asyncio.ensure_future(ws.receive())  # the client sent something: ignored
                if get in done:
                    await ws.send_json({"type": "event", "event": get.result()})
                else:
                    get.cancel()
        except (WebSocketDisconnect, RuntimeError):
            pass
        finally:
            for t in (recv, get):
                if t is not None and not t.done():
                    t.cancel()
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
            try:
                hello = await asyncio.wait_for(ws.receive_json(), timeout=10)
            except (KeyError, ValueError):  # binary or non-JSON first message
                hello = None
            camera_id = str(hello.get("camera_id") or "front-door") if isinstance(hello, dict) else ""
            if not isinstance(hello, dict) or hello.get("type") != "hello" or not _CAM_ID.match(camera_id):
                await ws.send_json({"type": "error", "error": "first message must be a JSON hello; camera_id: letters, digits, - or _"})
                await ws.close(code=1002)
                return
            # browser-supplied description: plain text and plain numbers only (it goes into events and logs)
            info = {"label": re.sub(r"[\x00-\x1f\x7f]", " ", str(hello.get("label") or ""))[:80] or None,
                    **{k: int(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 10000 else None
                       for k, v in ((k, hello.get(k)) for k in ("width", "height", "fps"))}}
            session = await run_in_threadpool(camera.open, camera_id, info)
            monitor.check_hello(camera_id, hello)  # untrusted client text: recorded as evidence, never used
            analyzer, reason = vision()
            await ws.send_json({"type": "ready", "session": session.session_id, "camera_id": camera_id,
                                "vision": {"ready": analyzer is not None, "reason": reason,
                                           "test_double": bool(getattr(analyzer, "is_test_double", False))},
                                "enrolled_faces": len(gallery), "frame_rate": camera_prefs.get().frame_rate})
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

    # ------------------------------------------------------------ lightweight mobile routes (<3 KB, fast over tunnels)
    @app.get("/pair/{code}")
    def mobile_pair_page(code: str = Path(max_length=128)):
        return HTMLResponse(render_pair_page(), headers={"Cache-Control": "no-store"})

    @app.get("/approval/{token}")
    def mobile_approval_page(token: str = Path(max_length=256)):
        return HTMLResponse(render_approval_page(), headers={"Cache-Control": "no-store"})

    # ------------------------------------------------------------ frontend (optional, same origin)
    if settings.frontend_dist.is_dir() and (settings.frontend_dist / "index.html").is_file():
        app.mount("/", FrontendFiles(directory=str(settings.frontend_dist), html=True), name="frontend")
    else:
        @app.get("/")
        def root():
            return JSONResponse({"message": "Smart Home Security API. Frontend build not found; see README.", "docs": "docs/api.md"})

    return app


# Tests set SHS_NO_AUTOAPP=1 and build isolated apps with create_app().
app = None if os.environ.get("SHS_NO_AUTOAPP") else create_app()  # type: ignore[assignment]
