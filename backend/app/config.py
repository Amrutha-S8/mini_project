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
    """Load backend/.env. Existing environment variables win, except empty ones (an empty MSG91_* set in Windows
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
    min_face_px: int = 48  # shorter side of the face box in frame pixels (Live Monitoring sends 960-wide frames)
    min_sharpness: float = 0.02  # contrast-normalised sharpness of the aligned face (vision/runtime.py)
    max_frame_bytes: int = 2_000_000
    # door / notifications / retention
    unlock_seconds: float = 5.0
    notify_cooldown_s: float = 120.0
    snapshot_retention_days: int = 30
    # SMS: MSG91 Flow API (https://control.msg91.com/api/v5/flow). The auth key stays in backend/.env only.
    msg91_authkey: str | None = None
    msg91_template_id: str | None = None  # alert template; variables ##name##, ##alert##, ##time##
    msg91_otp_template_id: str | None = None  # optional visitor-code template with ##otp## (else the alert template is used)
    msg91_sender: str | None = None  # optional; only when the template uses a sender id from the API
    msg91_webhook_token: str | None = None  # secret part of the delivery-report URL (generated on save)
    # Email: SMTP. The password stays in backend/.env only.
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_from: str | None = None
    smtp_security: str = "starttls"  # starttls | ssl | none
    # WhatsApp: Meta WhatsApp Cloud API (graph.facebook.com/<version>/<phone number id>/messages). The token stays in .env only.
    whatsapp_token: str | None = None  # access token (Meta's test token expires within about a day; use a system user token)
    whatsapp_phone_number_id: str | None = None  # the sending number's ID (WhatsApp > API Setup), not the phone number itself
    whatsapp_template: str = "hello_world"  # approved template; any other template gets the body variables {{1}} name, {{2}} alert, {{3}} time
    whatsapp_language: str = "en_US"  # the template's language code
    whatsapp_api_version: str = "v26.0"
    whatsapp_webhook_token: str | None = None  # secret part of the status webhook URL and its verify token (generated on save)
    whatsapp_app_secret: str | None = None  # optional: when set, status webhooks must carry Meta's X-Hub-Signature-256
    # recipients when the homeowner profile has none (older installs kept them in .env)
    homeowner_phone: str | None = None
    homeowner_email: str | None = None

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
    # https address MSG91 can reach (e.g. a tunnel): enables SMS delivery reports (webhook). Also used for signed snapshot links.
    # 15-minute link. Unset (default) = no snapshot leaves the laptop.
    public_base_url: str | None = None
    # first-time visitors: one-time code (SMS through the same MSG91 account) and request limits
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
        min_face_px=_i("SHS_MIN_FACE_PX", 48),
        # SHS_MIN_SHARPNESS (old raw Laplacian scale, default 40) is ignored: on the new scale it would reject every face
        min_sharpness=_f("SHS_MIN_FACE_SHARPNESS", 0.02),
        unlock_seconds=_f("SHS_UNLOCK_SECONDS", 5.0),
        notify_cooldown_s=_f("SHS_NOTIFY_COOLDOWN_S", 120.0),
        snapshot_retention_days=_i("SHS_SNAPSHOT_RETENTION_DAYS", 30),
        msg91_authkey=(os.environ.get("MSG91_AUTHKEY") or "").strip() or None,
        msg91_template_id=(os.environ.get("MSG91_TEMPLATE_ID") or "").strip() or None,
        msg91_otp_template_id=(os.environ.get("MSG91_OTP_TEMPLATE_ID") or "").strip() or None,
        msg91_sender=(os.environ.get("MSG91_SENDER") or "").strip() or None,
        msg91_webhook_token=(os.environ.get("MSG91_WEBHOOK_TOKEN") or "").strip() or None,
        smtp_host=(os.environ.get("SMTP_HOST") or "").strip() or None,
        smtp_port=_i("SMTP_PORT", 587),
        smtp_user=(os.environ.get("SMTP_USER") or "").strip() or None,
        smtp_password=os.environ.get("SMTP_PASSWORD") or None,
        smtp_from=(os.environ.get("SMTP_FROM") or "").strip() or None,
        smtp_security=_security(os.environ.get("SMTP_SECURITY")),
        whatsapp_token=(os.environ.get("WHATSAPP_TOKEN") or "").strip() or None,
        whatsapp_phone_number_id=(os.environ.get("WHATSAPP_PHONE_NUMBER_ID") or "").strip() or None,
        whatsapp_template=(os.environ.get("WHATSAPP_TEMPLATE") or "").strip() or "hello_world",
        whatsapp_language=(os.environ.get("WHATSAPP_LANGUAGE") or "").strip() or "en_US",
        whatsapp_api_version=(os.environ.get("WHATSAPP_API_VERSION") or "").strip() or "v26.0",
        whatsapp_webhook_token=(os.environ.get("WHATSAPP_WEBHOOK_TOKEN") or "").strip() or None,
        whatsapp_app_secret=(os.environ.get("WHATSAPP_APP_SECRET") or "").strip() or None,
        homeowner_phone=os.environ.get("HOMEOWNER_PHONE") or None,
        homeowner_email=(os.environ.get("HOMEOWNER_EMAIL") or "").strip() or None,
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


def _security(v: str | None) -> str:
    v = (v or "starttls").strip().lower()
    if v not in ("starttls", "ssl", "none"):
        raise ValueError("SMTP_SECURITY must be starttls, ssl or none")
    return v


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
