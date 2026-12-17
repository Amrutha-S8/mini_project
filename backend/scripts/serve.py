"""Start the backend with the network settings from backend/.env (HTTP or HTTPS, this computer or the home network).

    python scripts/serve.py

backend/.env:
    SHS_BIND_HOST=127.0.0.1         this computer only (default). 0.0.0.0 = also the home network
    SHS_PORT=8000
    SHS_SSL_CERTFILE=certs/shs-cert.pem      both set = HTTPS (see scripts/make_cert.py or mkcert)
    SHS_SSL_KEYFILE=certs/shs-key.pem
For the home network also add the laptop's address to SHS_ALLOWED_HOSTS and https://<address>:8000 to
SHS_ALLOWED_ORIGINS. Other devices always need the admin token.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))
os.chdir(BACKEND)

from app.config import _load_dotenv  # noqa: E402


def options() -> dict:
    _load_dotenv(BACKEND / ".env")
    host = os.environ.get("SHS_BIND_HOST", "127.0.0.1").strip()
    port = int(os.environ.get("SHS_PORT", "8000"))
    cert, key = os.environ.get("SHS_SSL_CERTFILE", "").strip(), os.environ.get("SHS_SSL_KEYFILE", "").strip()
    opts = {"host": host, "port": port, "proxy_headers": False}
    if cert or key:
        if not (cert and key):
            raise SystemExit("Set both SHS_SSL_CERTFILE and SHS_SSL_KEYFILE (or neither for HTTP).")
        for p in (cert, key):
            if not (BACKEND / p).is_file() and not Path(p).is_file():
                raise SystemExit(f"Not found: {p}. Create it with: python scripts/make_cert.py")
        opts.update(ssl_certfile=str(BACKEND / cert if (BACKEND / cert).is_file() else cert),
                    ssl_keyfile=str(BACKEND / key if (BACKEND / key).is_file() else key))
    if host not in ("127.0.0.1", "localhost", "::1") and "ssl_certfile" not in opts:
        print("WARNING: serving the home network over plain HTTP. The admin token travels unencrypted; use HTTPS.")
    return opts


def port_in_use(host: str, port: int) -> bool:
    """True when something already listens there (uvicorn would otherwise fail with a bare 'Errno 10048/98')."""
    import socket

    probe = "127.0.0.1" if host in ("0.0.0.0", "", "localhost") else host
    with socket.socket(socket.AF_INET6 if ":" in probe else socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((probe, port)) == 0


if __name__ == "__main__":
    import uvicorn

    o = options()
    scheme = "https" if "ssl_certfile" in o else "http"
    if port_in_use(o["host"], o["port"]):
        raise SystemExit(f"Port {o['port']} is already in use on {o['host']}: the backend is probably already running in another window "
                         f"(open {scheme}://127.0.0.1:{o['port']}). Otherwise close the program using it, or set SHS_PORT=8001 in backend/.env.")
    print(f"Smart Home Security on {scheme}://{o['host']}:{o['port']}")
    uvicorn.run("app.main:app", **o)
