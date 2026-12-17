"""Configuration check: which settings are present, valid or missing. NEVER prints a secret or a full phone number.

    python scripts/check_config.py          (also summarised in the startup log)

Levels: OK · INFO (optional, not set) · WARN (works, but weaker or likely wrong) · ERROR (that feature will fail).
"""

from __future__ import annotations

import ipaddress
import os
import re
import ssl
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse

from .config import BACKEND_ROOT, Settings

E164 = re.compile(r"^\+[1-9]\d{7,14}$")


@dataclass(frozen=True)
class Item:
    group: str
    name: str
    level: str  # OK | INFO | WARN | ERROR
    message: str


def _mask_phone(p: str) -> str:
    digits = re.sub(r"\D", "", p or "")
    return "…" + digits[-2:] if digits else ""


def check(s: Settings, env: dict | None = None) -> list[Item]:
    env = os.environ if env is None else env
    out: list[Item] = []

    def add(group, name, level, msg):
        out.append(Item(group, name, level, msg))

    # admin
    t = s.admin_token
    if not t:
        if s.loopback_trusted:
            add("Admin", "SHS_ADMIN_TOKEN", "INFO", "not set: changes work only from this laptop's browser; other devices are refused. "
                "Set one only if you use a phone: python -c \"import secrets; print(secrets.token_urlsafe(32))\"")
        else:
            add("Admin", "SHS_ADMIN_TOKEN", "ERROR", "not set, and SHS_LOOPBACK_TRUSTED=0: every request is refused. "
                "Make one: python -c \"import secrets; print(secrets.token_urlsafe(32))\"")
    elif len(t) < 24 or t.lower() in ("changeme", "admin", "password", "test-admin-token"):
        add("Admin", "SHS_ADMIN_TOKEN", "WARN", f"set but weak ({len(t)} characters). Use at least 32 random characters (command above)")
    else:
        add("Admin", "SHS_ADMIN_TOKEN", "OK", f"set ({len(t)} characters)")
    add("Admin", "SHS_LOOPBACK_TRUSTED", "OK",
        "on: this laptop can read and change without the token (other devices need it)" if s.loopback_trusted else "off: every request needs the token")

    # Python packages the pages need to connect (a missing one makes every page say "Backend offline")
    import importlib.util  # noqa: PLC0415

    ws = next((n for n in ("websockets", "wsproto") if importlib.util.find_spec(n) is not None), None)
    add("Packages", "websockets", "OK" if ws else "ERROR",
        f"installed ({ws}): live updates and the camera can connect" if ws
        else "not installed: pages show 'Backend offline'. Run: pip install -r requirements.txt")
    mp = importlib.util.find_spec("multipart") is not None or importlib.util.find_spec("python_multipart") is not None
    add("Packages", "python-multipart", "OK" if mp else "ERROR",
        "installed: photo uploads and the face scan work" if mp else "not installed: the backend cannot start. Run: pip install -r requirements.txt")

    # face models
    from .vision.models import MODEL_FILES, problems  # noqa: PLC0415

    found = problems(Path(s.models_dir))  # missing, wrong size or wrong SHA-256
    for f, (purpose, size, _) in MODEL_FILES.items():
        bad = next((m for m in found if f in m), None)
        add("Face models", f, "OK" if not bad else "ERROR",
            f"{purpose}, {size // 1_000_000} MB, SHA-256 verified" if not bad else f"{bad}: run python scripts/download_models.py")

    # Notifications: WhatsApp (own account, linked device) + TextBee SMS backup (the homeowner's phone is in Settings)
    if not s.whatsapp_enabled:
        add("WhatsApp (linked device)", "SHS_WHATSAPP", "INFO", "turned off (SHS_WHATSAPP=0): alerts go by SMS only")
    else:
        import shutil

        bridge = Path(__file__).resolve().parent.parent / "whatsapp_bridge"
        if shutil.which(s.whatsapp_node) is None and not Path(s.whatsapp_node).is_file():
            add("WhatsApp (linked device)", "SHS_WHATSAPP_NODE", "WARN", "Node.js not found: install Node.js 18+ from nodejs.org (needed for WhatsApp)")
        elif not (bridge / "node_modules" / "whatsapp-web.js").is_dir():
            add("WhatsApp (linked device)", "whatsapp_bridge", "WARN", "packages not installed: run  npm install  in backend/whatsapp_bridge "
                "(start-windows.bat does it)")
        else:
            linked = (s.data_dir / "whatsapp-session").is_dir()
            add("WhatsApp (linked device)", "whatsapp_bridge", "OK" if linked else "INFO",
                "installed; linked before (reconnects at start)" if linked else "installed; not linked yet: Settings > WhatsApp > Connect, scan the QR code")
    if s.whatsapp_cloud_enabled:
        cloud_required = (
            ("SHS_WHATSAPP_CLOUD_PHONE_NUMBER_ID", s.whatsapp_cloud_phone_number_id),
            ("SHS_WHATSAPP_CLOUD_ACCESS_TOKEN", s.whatsapp_cloud_access_token),
            ("SHS_WHATSAPP_CLOUD_APP_SECRET", s.whatsapp_cloud_app_secret),
            ("SHS_WHATSAPP_CLOUD_VERIFY_TOKEN", s.whatsapp_cloud_verify_token),
            ("SHS_WHATSAPP_CLOUD_TEMPLATE_NAME", s.whatsapp_cloud_template_name),
        )
        cloud_missing = [name for name, value in cloud_required if not value]
        if cloud_missing:
            add("WhatsApp Cloud API", "Cloud credentials and template", "ERROR", "missing: " + ", ".join(cloud_missing))
        else:
            add("WhatsApp Cloud API", "Cloud credentials and template", "OK",
                "values set; Meta template approval and delivery have not been checked")
        if not s.public_base_url:
            add("WhatsApp Cloud API", "Webhook HTTPS URL", "ERROR",
                "set a stable SHS_PUBLIC_BASE_URL with a valid public TLS certificate; Meta must reach /api/notifications/whatsapp/cloud/webhook")
        if not re.fullmatch(r"v\d+\.\d+", s.whatsapp_cloud_api_version):
            add("WhatsApp Cloud API", "SHS_WHATSAPP_CLOUD_API_VERSION", "ERROR", "must look like v27.0")
        if not re.fullmatch(r"\d{5,30}", s.whatsapp_cloud_phone_number_id or ""):
            add("WhatsApp Cloud API", "SHS_WHATSAPP_CLOUD_PHONE_NUMBER_ID", "ERROR", "must be the numeric Cloud API phone-number ID")
        if not re.fullmatch(r"[a-z0-9_]{1,512}", s.whatsapp_cloud_template_name or ""):
            add("WhatsApp Cloud API", "SHS_WHATSAPP_CLOUD_TEMPLATE_NAME", "ERROR", "must be a lowercase template name")
        if not re.fullmatch(r"[a-z]{2,3}_[A-Z]{2,3}", s.whatsapp_cloud_template_language):
            add("WhatsApp Cloud API", "SHS_WHATSAPP_CLOUD_TEMPLATE_LANGUAGE", "ERROR", "must be a supported template language code such as en_US")
    if not s.textbee_enabled:
        add("SMS (TextBee)", "TEXTBEE_ENABLED", "INFO", "turned off (TEXTBEE_ENABLED=0): no SMS backup")
    elif not s.textbee_api_key:
        add("SMS (TextBee)", "TEXTBEE_API_KEY", "INFO", "not set: the SMS backup is recorded as 'not configured' and nothing is sent")
    else:
        add("SMS (TextBee)", "TEXTBEE_API_KEY", "OK" if re.fullmatch(r"[A-Za-z0-9_.-]{16,200}", s.textbee_api_key) else "ERROR",
            "set" if re.fullmatch(r"[A-Za-z0-9_.-]{16,200}", s.textbee_api_key) else "looks wrong (copy it from the TextBee dashboard)")
        add("SMS (TextBee)", "TEXTBEE_DEVICE_ID", "OK" if s.textbee_device_id else "INFO",
            "set" if s.textbee_device_id else "not set: TextBee uses the account's default Android phone")

    # public https (WhatsApp approval links)
    if s.public_base_url:
        add("Public https", "SHS_PUBLIC_BASE_URL", "OK", "set: approval links work from anywhere")
    elif s.tunnel == "quick":
        import shutil

        found = shutil.which(os.environ.get("SHS_CLOUDFLARED") or "cloudflared") is not None
        add("Public https", "SHS_TUNNEL", "OK" if found else "ERROR",
            "Cloudflare quick tunnel: a new https://*.trycloudflare.com address on every start (links sent before a restart stop working)"
            if found else "cloudflared not found: on Windows run  winget install --id Cloudflare.cloudflared")
    else:
        add("Public https", "SHS_TUNNEL", "INFO", "not set: WhatsApp alerts carry no approval links, so visitor requests cannot be approved; "
            "set SHS_TUNNEL=quick to answer from anywhere")
    if s.admin_token is None and (s.public_base_url or s.tunnel == "quick"):
        add("Public https", "SHS_ADMIN_TOKEN", "ERROR", "approval links need the admin token: set SHS_ADMIN_TOKEN in backend/.env")

    # AI
    if not s.llm_base_url and not s.llm_model:
        add("AI", "SHS_LLM_BASE_URL / SHS_LLM_MODEL", "INFO", "not set: investigations use rule-based summaries")
    else:
        u = urlparse(s.llm_base_url or "")
        local = (u.hostname or "") in ("localhost", "127.0.0.1", "::1")
        if not s.llm_base_url or u.scheme not in ("http", "https") or not u.hostname:
            add("AI", "SHS_LLM_BASE_URL", "ERROR", "missing or not an http(s) URL, e.g. http://127.0.0.1:11434/v1")
        elif u.scheme != "https" and not local:
            add("AI", "SHS_LLM_BASE_URL", "ERROR", "a provider on another computer must use https")
        elif not u.path.rstrip("/").endswith("/v1") and "openai" not in (u.path or ""):
            add("AI", "SHS_LLM_BASE_URL", "WARN", "usually ends in /v1 (Ollama: http://127.0.0.1:11434/v1)")
        else:
            add("AI", "SHS_LLM_BASE_URL", "OK", ("this computer" if local else u.hostname))
        add("AI", "SHS_LLM_MODEL", "OK" if s.llm_model else "ERROR", "set" if s.llm_model else "missing, e.g. llama3.1:8b")
        if not local and s.llm_base_url:
            add("AI", "SHS_LLM_API_KEY", "OK" if s.llm_api_key else "ERROR", "set" if s.llm_api_key else "missing: cloud providers need a key")
        if s.llm_share_names not in ("auto", "yes", "no"):
            add("AI", "SHS_LLM_SHARE_NAMES", "ERROR", "must be auto, yes or no")
    if s.embed_model:
        add("AI", "SHS_EMBED_MODEL", "OK" if s.llm_base_url else "ERROR", "set" if s.llm_base_url else "needs SHS_LLM_BASE_URL (same provider)")

    # HTTPS and network (scripts/serve.py)
    cert, key = (env.get("SHS_SSL_CERTFILE") or "").strip(), (env.get("SHS_SSL_KEYFILE") or "").strip()
    bind = (env.get("SHS_BIND_HOST") or "127.0.0.1").strip()
    if cert or key:
        cp, kp = (BACKEND_ROOT / cert if cert else None), (BACKEND_ROOT / key if key else None)
        if not (cert and key):
            add("HTTPS", "SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "ERROR", "set both or neither")
        elif not (cp.is_file() or Path(cert).is_file()) or not (kp.is_file() or Path(key).is_file()):
            add("HTTPS", "SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "ERROR", "file not found: python scripts/make_cert.py <laptop IP>")
        else:
            try:
                ssl.create_default_context(ssl.Purpose.CLIENT_AUTH).load_cert_chain(cp if cp.is_file() else cert, kp if kp.is_file() else key)
                add("HTTPS", "SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "OK", "certificate and key load")
            except (ssl.SSLError, OSError) as e:
                add("HTTPS", "SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "ERROR", f"cannot load: {type(e).__name__}")
    else:
        add("HTTPS", "SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "INFO" if bind in ("127.0.0.1", "localhost", "::1") else "WARN",
            "not set: HTTP" + ("" if bind in ("127.0.0.1", "localhost", "::1") else " on the home network; the token travels unencrypted"))
    lan_hosts = [h for h in s.allowed_hosts if h not in ("127.0.0.1", "localhost", "::1")]
    if bind not in ("127.0.0.1", "localhost", "::1"):
        add("Network", "SHS_ALLOWED_HOSTS", "OK" if lan_hosts else "ERROR",
            f"home-network names: {', '.join(lan_hosts)}" if lan_hosts else "SHS_BIND_HOST opens the network but no laptop address is allowed: phones get 'Invalid host header'")
        scheme = "https" if cert and key else "http"
        want = [f"{scheme}://{h}:{env.get('SHS_PORT', '8000')}" for h in lan_hosts]
        missing = [w for w in want if w not in s.allowed_origins]
        add("Network", "SHS_ALLOWED_ORIGINS", "OK" if not missing else "ERROR",
            "matches the allowed hosts" if not missing else f"add {', '.join(missing)} (live updates and changes need the exact origin)")
    for h in lan_hosts:
        try:
            ipaddress.ip_address(h)
        except ValueError:
            if h.startswith("*.") and re.fullmatch(r"\*\.[A-Za-z0-9.-]+", h):
                continue
            if not re.fullmatch(r"[A-Za-z0-9.-]+", h):
                add("Network", "SHS_ALLOWED_HOSTS", "ERROR", f"'{h}' is not a host name or IP address")
    for o in s.allowed_origins:
        if not re.fullmatch(r"https?://[^/\s]+", o):
            add("Network", "SHS_ALLOWED_ORIGINS", "ERROR", f"'{o}' must look like https://192.168.1.20:8000 (no path, no trailing slash)")
    if env.get("SHS_MIN_SHARPNESS"):
        add("Face recognition", "SHS_MIN_SHARPNESS", "WARN",
            "no longer used (it measured blur on a brightness-dependent scale); remove it. SHS_MIN_FACE_SHARPNESS replaces it (default 0.02)")
    if not 0.0 < s.min_sharpness < 1.0:
        add("Face recognition", "SHS_MIN_FACE_SHARPNESS", "ERROR", f"{s.min_sharpness} is outside 0..1 (default 0.02)")
    add("Liveness", "SHS_LIVENESS", "WARN" if s.policy.liveness == "hold" else "INFO",
        "on: make sure scripts/liveness_probe.py showed separation on this camera" if s.policy.liveness == "hold" else "off")
    return out


def summary(items: list[Item]) -> str:
    return ", ".join(f"{sum(1 for i in items if i.level == lvl)} {lvl}" for lvl in ("ERROR", "WARN", "OK", "INFO"))


def report(items: list[Item]) -> str:
    lines, group = [], None
    for i in items:
        if i.group != group:
            group = i.group
            lines.append(f"\n[{group}]")
        lines.append(f"  {i.level:5} {i.name}: {i.message}")
    lines.append(f"\n{summary(items)}")
    return "\n".join(lines)
