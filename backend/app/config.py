"""Settings, read from environment variables only (see .env.example). No secrets live in code."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv(path: Path) -> None:
    """Minimal .env loader (KEY=VALUE lines). Existing environment variables win."""
    if not path.is_file():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


def _f(name: str, default: float) -> float:
    return float(os.environ.get(name, default))


def _i(name: str, default: int) -> int:
    return int(os.environ.get(name, default))


def _path(name: str, default: Path) -> Path:
    value = os.environ.get(name)
    p = Path(value) if value else default
    return p if p.is_absolute() else (BACKEND_ROOT / p)


@dataclass(frozen=True)
class AccessPolicy:
    """Thresholds used by AccessEngine. ArcFace cosine similarity; calibrate with your own camera."""

    match_threshold: float = 0.50
    uncertain_threshold: float = 0.35
    match_margin: float = 0.08
    confirm_frames: int = 3
    window_frames: int = 5
    window_seconds: float = 2.0
    unknown_frames: int = 3
    decision_cooldown_s: float = 10.0
    min_decision_gap_s: float = 2.0
    hold_timeout_s: float = 60.0


@dataclass(frozen=True)
class Settings:
    data_dir: Path = BACKEND_ROOT / "data"
    db_path: Path = BACKEND_ROOT / "data" / "shs.db"
    models_dir: Path = BACKEND_ROOT / "models" / "buffalo_l"
    frontend_dist: Path = BACKEND_ROOT.parent / "frontend" / "dist"
    admin_token: str | None = None
    allowed_origins: tuple[str, ...] = ("http://127.0.0.1:5173", "http://localhost:5173", "http://127.0.0.1:8000", "http://localhost:8000")
    # Host header values the backend answers to (blocks DNS-rebinding attacks from other websites)
    allowed_hosts: tuple[str, ...] = ("127.0.0.1", "localhost", "::1")
    policy: AccessPolicy = field(default_factory=AccessPolicy)
    # vision quality gates
    det_size: int = 640
    min_det_score: float = 0.60
    min_face_px: int = 60
    min_sharpness: float = 40.0
    max_frame_bytes: int = 2_000_000
    # door / notifications / retention
    unlock_seconds: float = 5.0
    notify_cooldown_s: float = 120.0
    snapshot_retention_days: int = 30
    twilio_account_sid: str | None = None
    twilio_auth_token: str | None = None
    twilio_whatsapp_from: str | None = None
    twilio_sms_from: str | None = None
    homeowner_phone: str | None = None

    max_photo_bytes: int = 5_000_000  # member profile / enrolment photos

    @property
    def snapshots_dir(self) -> Path:
        return self.data_dir / "snapshots"

    @property
    def photos_dir(self) -> Path:
        """Member profile photos. Not served statically; only through GET /api/members/{id}/photo."""
        return self.data_dir / "photos"


def load_settings() -> Settings:
    _load_dotenv(BACKEND_ROOT / ".env")
    data_dir = _path("SHS_DATA_DIR", BACKEND_ROOT / "data")
    origins = os.environ.get("SHS_ALLOWED_ORIGINS")
    hosts = os.environ.get("SHS_ALLOWED_HOSTS")
    policy = AccessPolicy(
        match_threshold=_f("SHS_MATCH_THRESHOLD", 0.50),
        uncertain_threshold=_f("SHS_UNCERTAIN_THRESHOLD", 0.35),
        match_margin=_f("SHS_MATCH_MARGIN", 0.08),
        confirm_frames=_i("SHS_CONFIRM_FRAMES", 3),
        window_frames=_i("SHS_WINDOW_FRAMES", 5),
        window_seconds=_f("SHS_WINDOW_SECONDS", 2.0),
        unknown_frames=_i("SHS_UNKNOWN_FRAMES", 3),
        decision_cooldown_s=_f("SHS_DECISION_COOLDOWN_S", 10.0),
        min_decision_gap_s=_f("SHS_MIN_DECISION_GAP_S", 2.0),
        hold_timeout_s=_f("SHS_HOLD_TIMEOUT_S", 60.0),
    )
    if not 0 < policy.uncertain_threshold < policy.match_threshold < 1:
        raise ValueError("Require 0 < SHS_UNCERTAIN_THRESHOLD < SHS_MATCH_THRESHOLD < 1")
    return Settings(
        data_dir=data_dir,
        db_path=_path("SHS_DB_PATH", data_dir / "shs.db"),
        models_dir=_path("SHS_MODELS_DIR", BACKEND_ROOT / "models" / "buffalo_l"),
        frontend_dist=_path("SHS_FRONTEND_DIST", BACKEND_ROOT.parent / "frontend" / "dist"),
        admin_token=os.environ.get("SHS_ADMIN_TOKEN") or None,
        allowed_origins=tuple(o.strip() for o in origins.split(",") if o.strip()) if origins else Settings.allowed_origins,
        allowed_hosts=tuple(h.strip() for h in hosts.split(",") if h.strip()) if hosts else Settings.allowed_hosts,
        policy=policy,
        det_size=_i("SHS_DET_SIZE", 640),
        min_det_score=_f("SHS_MIN_DET_SCORE", 0.60),
        min_face_px=_i("SHS_MIN_FACE_PX", 60),
        min_sharpness=_f("SHS_MIN_SHARPNESS", 40.0),
        unlock_seconds=_f("SHS_UNLOCK_SECONDS", 5.0),
        notify_cooldown_s=_f("SHS_NOTIFY_COOLDOWN_S", 120.0),
        snapshot_retention_days=_i("SHS_SNAPSHOT_RETENTION_DAYS", 30),
        twilio_account_sid=os.environ.get("TWILIO_ACCOUNT_SID") or None,
        twilio_auth_token=os.environ.get("TWILIO_AUTH_TOKEN") or None,
        twilio_whatsapp_from=os.environ.get("TWILIO_WHATSAPP_FROM") or None,
        twilio_sms_from=os.environ.get("TWILIO_SMS_FROM") or None,
        homeowner_phone=os.environ.get("HOMEOWNER_PHONE") or None,
    )
