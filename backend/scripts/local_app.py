"""The app's local address and whether it is already running (used by start-windows.bat and stop-windows.bat).

    python scripts\\local_app.py url        prints the address the browser opens (http or https, port from backend\\.env)
    python scripts\\local_app.py status     exit 0: this app answers there · 1: nothing listens · 2: another program uses the port
    python scripts\\local_app.py pid        prints the process id of THIS app's server (only if /api/health answers as this app)

Reads backend\\.env with the app's own parser (BOM, CRLF and trailing comments are fine). Standard library only.
"""

from __future__ import annotations

import json
import socket
import ssl
import subprocess
import sys
import urllib.request
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))
from app.config import parse_dotenv  # noqa: E402


def settings() -> tuple[str, str, int]:
    env = parse_dotenv((BACKEND / ".env").read_text(encoding="utf-8", errors="replace")) if (BACKEND / ".env").is_file() else {}
    try:
        port = int(env.get("SHS_PORT", "8000").strip() or 8000)
    except ValueError:
        port = 8000
    host = env.get("SHS_BIND_HOST", "127.0.0.1").strip() or "127.0.0.1"
    local = "127.0.0.1" if host in ("0.0.0.0", "127.0.0.1", "localhost", "::", "") else host
    scheme = "https" if env.get("SHS_SSL_CERTFILE", "").strip() else "http"
    return scheme, local, port


def url() -> str:
    scheme, host, port = settings()
    return f"{scheme}://{host}:{port}"


def listening() -> bool:
    _, host, port = settings()
    with socket.socket() as s:
        s.settimeout(1.5)
        return s.connect_ex((host, port)) == 0


def ours() -> bool:
    ctx = ssl.create_default_context()
    ctx.check_hostname, ctx.verify_mode = False, ssl.CERT_NONE  # our own self-signed certificate on this laptop
    try:
        with urllib.request.urlopen(url() + "/api/health", timeout=3, context=ctx) as r:
            body = json.loads(r.read().decode())
        return body.get("ok") is True and "version" in body
    except Exception:  # noqa: BLE001
        return False


def pid() -> int | None:
    """Process listening on the app's port (Windows netstat), only when it answers as this app."""
    if not ours():
        return None
    _, _, port = settings()
    try:
        out = subprocess.run(["netstat", "-ano", "-p", "TCP"], capture_output=True, text=True, timeout=10).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    for line in out.splitlines():
        parts = line.split()
        if len(parts) >= 5 and parts[1].endswith(f":{port}") and parts[3].upper() == "LISTENING" and parts[4].isdigit():
            return int(parts[4])
    return None


def main() -> int:
    cmd = sys.argv[1] if len(sys.argv) > 1 else "url"
    if cmd == "url":
        print(url())
        return 0
    if cmd == "status":
        return 0 if ours() else (2 if listening() else 1)
    if cmd == "pid":
        p = pid()
        if p is None:
            return 1
        print(p)
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
