"""Settings, read from environment variables only (see .env.example). No secrets live in code."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent


def parse_dotenv(text: str) -> dict[str, str]:
    """KEY=VALUE lines. Tolerates what Windows editors produce: a UTF-8 byte-order mark (Notepad), CRLF line ends,
    'export KEY=...', and a trailing ' # comment' after an unquoted value (that comment used to become part of the value,
    e.g. a phone number, which then failed validation and looked like 'not set')."""
    out: dict[str, str] = {}
    for raw in text.lstrip("\ufeff").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        if key.startswith("export "):
            key = key[len("export "):].strip()
        value = value.strip()
        if value[:1] in ('"', "'") and value.count(value[0]) >= 2:
            value = value[1:value.index(value[0], 1)]
        else:
            value = value.split(" #", 1)[0].split("\t#", 1)[0].strip()
        if key:
            out[key] = value
    return out


def _load_dotenv(path: Path) -> None:
    """Load backend/.env. Existing environment variables win, except empty ones (an empty TWILIO_* set in Windows
    would otherwise hide the value saved in .env)."""
    if not path.is_file():
        return
    for key, value in parse_dotenv(path.read_text(encoding="utf-8")).items():
        if not os.environ.get(key):
            os.environ[key] = value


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
    # liveness (access/liveness.py): off | hold. "hold" = an automatic ALLOW needs proof of a 3D head; otherwise HOLD.
    liveness: str = "off"
    liveness_min_range: float = 0.08  # nose parallax / eye distance needed; measure with scripts/liveness_probe.py
    liveness_frames: int = 6
    liveness_window_s: float = 3.0


@dataclass(frozen=True)
class Settings:
    data_dir: Path = BACKEND_ROOT / "data"
    db_path: Path = BACKEND_ROOT / "data" / "shs.db"
    models_dir: Path = BACKEND_ROOT / "models" / "buffalo_l"
    frontend_dist: Path = BACKEND_ROOT.parent / "frontend" / "dist"
    admin_token: str | None = None
    # True (default): programs on this computer may READ without the token (changes always need it).
    # False: every client, also this computer's browser, needs the token for every request and WebSocket.
    loopback_trusted: bool = True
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
    # approved WhatsApp template (Content SID, "HX..."); needed outside the 24-hour customer-service window
    twilio_whatsapp_content_sid: str | None = None
    # which channel carries homeowner alerts: whatsapp_then_sms (default) | whatsapp | sms
    notify_channel: str = "whatsapp_then_sms"

    max_photo_bytes: int = 5_000_000  # member profile / enrolment photos

    # AI Security Intelligence (advisory only). Any OpenAI-compatible chat API: OpenAI, Groq, OpenRouter,
    # or a local Ollama (http://127.0.0.1:11434/v1, works without internet). Unset = rule-based summaries only.
    llm_base_url: str | None = None
    llm_model: str | None = None
    llm_api_key: str | None = None
    llm_timeout_s: float = 25.0
    llm_share_names: str = "auto"  # auto: real names only to a provider on this computer; yes / no
    # where in-app changes to secrets (AI key) are saved: backend/.env (git-ignored). None = do not persist (tests)
    env_file: Path | None = None
    embed_model: str | None = None  # optional provider embedding model for the knowledge base (same base URL)
    ai_auto_investigate: bool = True
    ai_daily_report_hour: int = 21  # local hour after which the day's report is generated (-1 = off)
    knowledge_dir: Path = BACKEND_ROOT / "knowledge"
    # https address Twilio can reach (e.g. a tunnel). Set = WhatsApp alerts attach the snapshot via a signed,
    # 15-minute link. Unset (default) = no snapshot leaves the laptop.
    public_base_url: str | None = None
    # first-time visitors: one-time code (SMS through the same Twilio account) and request limits
    otp_ttl_s: float = 300.0  # a code expires after 5 minutes
    otp_max_attempts: int = 5  # wrong tries per code, then the code is locked
    otp_resend_cooldown_s: float = 60.0
    otp_max_sends: int = 3  # codes per visitor request
    otp_phone_hourly_limit: int = 5  # codes per phone number per hour
    visitor_host_hourly_limit: int = 10  # new visitor requests per device per hour
    visitor_approval_timeout_s: float = 1800.0  # a verified request waits this long for the homeowner, then expires
    guest_face_window_s: float = 1800.0  # after approval or entry, the visitor's screen may register the face for this long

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
        liveness=(os.environ.get("SHS_LIVENESS") or "off").strip().lower(),
        liveness_min_range=_f("SHS_LIVENESS_MIN_RANGE", 0.08),
        liveness_frames=_i("SHS_LIVENESS_FRAMES", 6),
        liveness_window_s=_f("SHS_LIVENESS_WINDOW_S", 3.0),
    )
    if policy.liveness not in ("off", "hold"):
        raise ValueError("SHS_LIVENESS must be off or hold")
    if not 0 < policy.uncertain_threshold < policy.match_threshold < 1:
        raise ValueError("Require 0 < SHS_UNCERTAIN_THRESHOLD < SHS_MATCH_THRESHOLD < 1")
    return Settings(
        data_dir=data_dir,
        db_path=_path("SHS_DB_PATH", data_dir / "shs.db"),
        models_dir=_path("SHS_MODELS_DIR", BACKEND_ROOT / "models" / "buffalo_l"),
        frontend_dist=_path("SHS_FRONTEND_DIST", BACKEND_ROOT.parent / "frontend" / "dist"),
        admin_token=os.environ.get("SHS_ADMIN_TOKEN") or None,
        loopback_trusted=(os.environ.get("SHS_LOOPBACK_TRUSTED", "1").strip().lower() not in ("0", "false", "no", "off")),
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
        twilio_whatsapp_from=_strip_whatsapp(os.environ.get("TWILIO_WHATSAPP_FROM")),
        twilio_sms_from=os.environ.get("TWILIO_SMS_FROM") or None,
        homeowner_phone=os.environ.get("HOMEOWNER_PHONE") or None,
        twilio_whatsapp_content_sid=(os.environ.get("TWILIO_WHATSAPP_CONTENT_SID") or "").strip() or None,
        notify_channel=_channel(os.environ.get("SHS_NOTIFY_CHANNEL")),
        env_file=BACKEND_ROOT / ".env",
        llm_base_url=(os.environ.get("SHS_LLM_BASE_URL") or "").strip().rstrip("/") or None,
        llm_model=(os.environ.get("SHS_LLM_MODEL") or "").strip() or None,
        llm_api_key=os.environ.get("SHS_LLM_API_KEY") or None,
        llm_timeout_s=_f("SHS_LLM_TIMEOUT_S", 25.0),
        llm_share_names=(os.environ.get("SHS_LLM_SHARE_NAMES") or "auto").strip().lower(),
        embed_model=(os.environ.get("SHS_EMBED_MODEL") or "").strip() or None,
        ai_auto_investigate=(os.environ.get("SHS_AI_AUTO_INVESTIGATE", "1").strip().lower() not in ("0", "false", "no", "off")),
        ai_daily_report_hour=_i("SHS_AI_DAILY_REPORT_HOUR", 21),
        knowledge_dir=_path("SHS_KNOWLEDGE_DIR", BACKEND_ROOT / "knowledge"),
        public_base_url=_https_or_none(os.environ.get("SHS_PUBLIC_BASE_URL")),
        otp_ttl_s=_bounded("SHS_OTP_TTL_S", 300.0, 60.0, 900.0),
        otp_max_attempts=int(_bounded("SHS_OTP_MAX_ATTEMPTS", 5, 1, 10)),
        otp_resend_cooldown_s=_bounded("SHS_OTP_RESEND_COOLDOWN_S", 60.0, 15.0, 600.0),
        otp_max_sends=int(_bounded("SHS_OTP_MAX_SENDS", 3, 1, 5)),
        otp_phone_hourly_limit=int(_bounded("SHS_OTP_PHONE_HOURLY_LIMIT", 5, 1, 20)),
        visitor_host_hourly_limit=int(_bounded("SHS_VISITOR_HOST_HOURLY_LIMIT", 10, 1, 100)),
        visitor_approval_timeout_s=_bounded("SHS_VISITOR_APPROVAL_TIMEOUT_S", 1800.0, 60.0, 86400.0),
    )


NOTIFY_CHANNELS = ("whatsapp_then_sms", "whatsapp", "sms")


def _channel(v: str | None) -> str:
    v = (v or "whatsapp_then_sms").strip().lower()
    if v not in NOTIFY_CHANNELS:
        raise ValueError(f"SHS_NOTIFY_CHANNEL must be one of {', '.join(NOTIFY_CHANNELS)}")
    return v


def _strip_whatsapp(v: str | None) -> str | None:
    """'whatsapp:+14155238886' -> '+14155238886' (the code adds the prefix itself; a doubled prefix made every send fail)."""
    v = (v or "").strip()
    return (v[len("whatsapp:"):] if v.lower().startswith("whatsapp:") else v) or None


def _bounded(name: str, default: float, lo: float, hi: float) -> float:
    v = _f(name, default)
    if not lo <= v <= hi:
        raise ValueError(f"{name} must be between {lo:g} and {hi:g}")
    return v


def _https_or_none(v: str | None) -> str | None:
    v = (v or "").strip().rstrip("/")
    if not v:
        return None
    if not v.startswith("https://"):
        raise ValueError("SHS_PUBLIC_BASE_URL must start with https://")
    return v
