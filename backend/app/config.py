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
    """Load backend/.env. Existing environment variables win, except empty ones (an empty TEXTBEE_* set in Windows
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
    hold_timeout_s: float = 120.0  # an approval request (HOLD) waits 2 minutes for the administrator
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
    unlock_seconds: float = 10.0
    notify_cooldown_s: float = 120.0
    snapshot_retention_days: int = 30
    # SMS backup: TextBee (https://textbee.dev), an Android phone with the TextBee app sends the SMS from its own SIM.
    # The API key and device id stay in backend/.env only; they are never returned by the API or logged.
    textbee_enabled: bool = True  # TEXTBEE_ENABLED=0 turns SMS off whatever the Settings switch says
    textbee_api_key: str | None = None
    textbee_device_id: str | None = None  # optional: which registered phone sends (default: TextBee picks the account's device)
    textbee_base_url: str = "https://api.textbee.dev/api/v1"  # TEXTBEE_BASE_URL only for a self-hosted TextBee server
    # WhatsApp: your own WhatsApp account as a linked device (whatsapp-web.js bridge, backend/whatsapp_bridge). UNOFFICIAL:
    # not supported by WhatsApp, may disconnect, and may get the number restricted. The session stays in data_dir.
    whatsapp_enabled: bool = True  # start the bridge when a linked session exists (Settings > Connect starts it otherwise)
    whatsapp_node: str = "node"  # Node.js 18+ executable
    whatsapp_chrome: str | None = None  # optional: a Chrome/Edge executable instead of the one puppeteer downloads
    # visitor alerts with real APPROVE / DENY buttons through a SEPARATE linked device (Baileys, backend/baileys_bridge).
    # UNOFFICIAL and off by default; whatsapp-web.js with the signed links stays the fallback.
    whatsapp_buttons: bool = False
    # Official WhatsApp Business Cloud API for image-header approval templates and signed quick replies.
    whatsapp_cloud_enabled: bool = False
    whatsapp_cloud_phone_number_id: str | None = None
    whatsapp_cloud_access_token: str | None = None
    whatsapp_cloud_app_secret: str | None = None
    whatsapp_cloud_verify_token: str | None = None
    whatsapp_cloud_template_name: str | None = None
    whatsapp_cloud_template_language: str = "en_US"
    whatsapp_cloud_api_version: str = "v27.0"
    # recipients when the homeowner profile has none (older installs kept them in .env)
    homeowner_phone: str | None = None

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
    # public https address (a named tunnel on your own domain): used for the WhatsApp approval links.
    public_base_url: str | None = None
    # "quick": run a Cloudflare quick tunnel (cloudflared, no account) at start and use its https address for approval
    # links. Its address changes on every start. "off" (default): only SHS_PUBLIC_BASE_URL (e.g. a named tunnel).
    tunnel: str = "off"
    # first-time visitors: request limits and the homeowner's approval window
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
        hold_timeout_s=_f("SHS_HOLD_TIMEOUT_S", 120.0),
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
        allowed_hosts=(tuple(h.strip() for h in hosts.split(",") if h.strip()) if hosts else Settings.allowed_hosts + ((lan_ip,) if (lan_ip := _lan_ipv4()) else ()))
        + (("*.trycloudflare.com", "*.tunnelmole.net", "*.tunnelmole.com", "*.serveousercontent.com", "*.lhr.life")
           if _tunnel(os.environ.get("SHS_TUNNEL")) == "quick" else ())
        + _public_host(os.environ.get("SHS_PUBLIC_BASE_URL")),
        policy=policy,
        det_size=_i("SHS_DET_SIZE", 640),
        min_det_score=_f("SHS_MIN_DET_SCORE", 0.60),
        min_face_px=_i("SHS_MIN_FACE_PX", 48),
        # SHS_MIN_SHARPNESS (old raw Laplacian scale, default 40) is ignored: on the new scale it would reject every face
        min_sharpness=_f("SHS_MIN_FACE_SHARPNESS", 0.02),
        unlock_seconds=_f("SHS_UNLOCK_SECONDS", 10.0),
        notify_cooldown_s=_f("SHS_NOTIFY_COOLDOWN_S", 120.0),
        snapshot_retention_days=_i("SHS_SNAPSHOT_RETENTION_DAYS", 30),
        textbee_enabled=(os.environ.get("TEXTBEE_ENABLED", "1").strip().lower() not in ("0", "false", "no", "off")),
        textbee_api_key=(os.environ.get("TEXTBEE_API_KEY") or "").strip() or None,
        textbee_device_id=(os.environ.get("TEXTBEE_DEVICE_ID") or "").strip() or None,
        textbee_base_url=_https_or_none(os.environ.get("TEXTBEE_BASE_URL"), "TEXTBEE_BASE_URL") or Settings.textbee_base_url,
        homeowner_phone=os.environ.get("HOMEOWNER_PHONE") or None,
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
        tunnel=_tunnel(os.environ.get("SHS_TUNNEL")),
        whatsapp_enabled=(os.environ.get("SHS_WHATSAPP", "1").strip().lower() not in ("0", "false", "no", "off")),
        whatsapp_node=(os.environ.get("SHS_WHATSAPP_NODE") or "").strip() or "node",
        whatsapp_chrome=(os.environ.get("SHS_WHATSAPP_CHROME") or "").strip() or None,
        whatsapp_buttons=(os.environ.get("SHS_WHATSAPP_BUTTONS", "0").strip().lower() in ("1", "true", "yes", "on")),
        whatsapp_cloud_enabled=(os.environ.get("SHS_WHATSAPP_CLOUD", "0").strip().lower() in ("1", "true", "yes", "on")),
        whatsapp_cloud_phone_number_id=(os.environ.get("SHS_WHATSAPP_CLOUD_PHONE_NUMBER_ID") or "").strip() or None,
        whatsapp_cloud_access_token=(os.environ.get("SHS_WHATSAPP_CLOUD_ACCESS_TOKEN") or "").strip() or None,
        whatsapp_cloud_app_secret=(os.environ.get("SHS_WHATSAPP_CLOUD_APP_SECRET") or "").strip() or None,
        whatsapp_cloud_verify_token=(os.environ.get("SHS_WHATSAPP_CLOUD_VERIFY_TOKEN") or "").strip() or None,
        whatsapp_cloud_template_name=(os.environ.get("SHS_WHATSAPP_CLOUD_TEMPLATE_NAME") or "shs_home_access_request").strip() or None,
        whatsapp_cloud_template_language=(os.environ.get("SHS_WHATSAPP_CLOUD_TEMPLATE_LANGUAGE") or "en_US").strip(),
        whatsapp_cloud_api_version=(os.environ.get("SHS_WHATSAPP_CLOUD_API_VERSION") or "v27.0").strip(),
        visitor_host_hourly_limit=int(_bounded("SHS_VISITOR_HOST_HOURLY_LIMIT", 10, 1, 100)),
        visitor_approval_timeout_s=_bounded("SHS_VISITOR_APPROVAL_TIMEOUT_S", 1800.0, 60.0, 86400.0),
    )


def _tunnel(v: str | None) -> str:
    v = (v or "off").strip().lower()
    if v not in ("off", "quick"):
        raise ValueError("SHS_TUNNEL must be off or quick")
    return v


def _bounded(name: str, default: float, lo: float, hi: float) -> float:
    v = _f(name, default)
    if not lo <= v <= hi:
        raise ValueError(f"{name} must be between {lo:g} and {hi:g}")
    return v


def _lan_ipv4() -> str | None:
    """Return this machine's active non-loopback LAN IPv4 address (no packets sent), or None."""
    import socket

    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        return ip if ip and not ip.startswith("127.") else None
    except OSError:
        return None
    finally:
        s.close()


def _public_host(v: str | None) -> tuple[str, ...]:
    """The public address's host name is accepted as a Host header (requests through it still need the admin token)."""
    from urllib.parse import urlparse

    u = _https_or_none(v)
    return (urlparse(u).hostname,) if u and urlparse(u).hostname else ()


def _https_or_none(v: str | None, name: str = "SHS_PUBLIC_BASE_URL") -> str | None:
    v = (v or "").strip().rstrip("/")
    if not v:
        return None
    if not v.startswith("https://"):
        raise ValueError(f"{name} must start with https://")
    return v
