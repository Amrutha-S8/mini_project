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

    # Notifications: MSG91 SMS + SMTP email (the homeowner's phone and email are in Settings, stored in the database)
    if not s.msg91_authkey and not s.msg91_template_id:
        add("SMS (MSG91)", "MSG91_AUTHKEY", "INFO", "not connected: SMS alerts are recorded as 'not configured' and nothing is sent")
    else:
        add("SMS (MSG91)", "MSG91_AUTHKEY", "OK" if s.msg91_authkey and re.fullmatch(r"[A-Za-z0-9_-]{8,80}", s.msg91_authkey) else "ERROR",
            "set" if s.msg91_authkey else "missing (MSG91 panel > Authkey)")
        add("SMS (MSG91)", "MSG91_TEMPLATE_ID", "OK" if s.msg91_template_id else "ERROR",
            "set (template needs ##name##, ##alert##, ##time##)" if s.msg91_template_id else "missing: SMS needs an approved (DLT) template")
    if not s.smtp_host and not s.smtp_from:
        add("Email (SMTP)", "SMTP_HOST", "INFO", "not connected: email alerts are off")
    else:
        add("Email (SMTP)", "SMTP_HOST", "OK" if s.smtp_host else "ERROR", f"{s.smtp_host}:{s.smtp_port} ({s.smtp_security})" if s.smtp_host else "missing")
        add("Email (SMTP)", "SMTP_FROM", "OK" if s.smtp_from else "ERROR", "set" if s.smtp_from else "missing: the sender address")
        if s.smtp_user and not s.smtp_password:
            add("Email (SMTP)", "SMTP_PASSWORD", "WARN", "a user name is set but no password")
    if not s.whatsapp_token and not s.whatsapp_phone_number_id:
        add("WhatsApp (Meta Cloud API)", "WHATSAPP_TOKEN", "INFO", "not connected: WhatsApp alerts are off")
    else:
        add("WhatsApp (Meta Cloud API)", "WHATSAPP_TOKEN", "OK" if s.whatsapp_token else "ERROR",
            "set (Meta's temporary test token expires within about a day)" if s.whatsapp_token else "missing (WhatsApp > API Setup)")
        add("WhatsApp (Meta Cloud API)", "WHATSAPP_PHONE_NUMBER_ID", "OK" if s.whatsapp_phone_number_id else "ERROR",
            f"set; template {s.whatsapp_template} ({s.whatsapp_language})" if s.whatsapp_phone_number_id else "missing (WhatsApp > API Setup > Phone number ID)")

    # public https (SMS delivery reports, snapshots)
    if s.public_base_url:
        add("Public https", "SHS_PUBLIC_BASE_URL", "OK" if s.msg91_webhook_token or not s.msg91_authkey else "WARN",
            "set: MSG91 delivery reports can reach the app" if s.msg91_webhook_token or not s.msg91_authkey
            else "set, but no MSG91_WEBHOOK_TOKEN yet: save the SMS settings in the app to create it")
    else:
        add("Public https", "SHS_PUBLIC_BASE_URL", "INFO", "not set: MSG91 cannot send delivery reports, so SMS stay 'Submitted' (never shown as delivered)")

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
