"""Cloudflare quick tunnel (SHS_TUNNEL=quick): a public https address for the WhatsApp approval links.

Runs `cloudflared tunnel --url http://127.0.0.1:<port>`. No Cloudflare account is needed; Cloudflare gives a random
https://<words>.trycloudflare.com address that changes on every start (approval links sent before a restart stop
working). For a fixed address use a named tunnel on your own domain and set SHS_PUBLIC_BASE_URL instead.

Everything that arrives through the tunnel carries Cloudflare's forwarding headers (cf-connecting-ip), so the backend
treats it as the internet, never as this laptop: every page and every change needs the admin token.
"""

from __future__ import annotations

import logging
import os
import re
import shutil
import subprocess
import threading

log = logging.getLogger("shs.tunnel")

URL_RE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")
HOST_PATTERN = "*.trycloudflare.com"


class QuickTunnel:
    def __init__(self, port: int, https: bool = False, binary: str | None = None):
        self.port, self.https = port, https
        self.binary = binary or os.environ.get("SHS_CLOUDFLARED") or "cloudflared"
        self.url: str | None = None
        self.problem: str | None = None
        self.proc: subprocess.Popen | None = None
        self._ready = threading.Event()
        self._stopping = False
        self._restarts = 0

    def installed(self) -> bool:
        return shutil.which(self.binary) is not None or os.path.isfile(self.binary)

    def start(self) -> None:
        self._stopping = False
        if self.proc is not None and self.proc.poll() is None:
            return
        if not self.installed():
            self.problem = ("cloudflared is not installed: on Windows run  winget install --id Cloudflare.cloudflared  then restart "
                            "(approval links are not sent until then)")
            log.warning("tunnel: %s", self.problem)
            return
        origin = f"{'https' if self.https else 'http'}://127.0.0.1:{self.port}"
        cmd = [self.binary, "tunnel", "--no-autoupdate", "--url", origin] + (["--no-tls-verify"] if self.https else [])
        try:
            self.proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True,
                                         creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        except OSError as e:
            self.problem = f"cloudflared could not start ({type(e).__name__})"
            return
        threading.Thread(target=self._pump, args=(self.proc,), name="tunnel-log", daemon=True).start()

    def _pump(self, proc: subprocess.Popen) -> None:
        for line in proc.stdout or []:
            m = URL_RE.search(line)
            if m and not self.url:
                self.url, self.problem = m.group(0), None
                self._ready.set()
                log.info("public address (Cloudflare quick tunnel): %s  - it changes on every start", self.url)
            elif " ERR " in line or "error" in line.lower():
                log.info("cloudflared: %s", line.rstrip()[:200])
        code = proc.wait()
        if self.proc is proc:
            self.url = None
            if self._stopping:
                return
            self._restarts += 1
            delay = min(30.0, 3.0 * (2 ** min(self._restarts - 1, 3)))
            self.problem = f"the Cloudflare tunnel stopped (exit code {code}); restarting in {delay:.0f} s"
            log.warning("tunnel: %s", self.problem)
            self._ready.clear()
            self.proc = None
            timer = threading.Timer(delay, self.start)
            timer.daemon = True
            timer.start()

    def wait(self, timeout: float = 20.0) -> str | None:
        self._ready.wait(timeout)
        return self.url

    def stop(self) -> None:
        self._stopping = True
        p, self.proc = self.proc, None
        if p and p.poll() is None:
            p.terminate()
            try:
                p.wait(5)
            except subprocess.TimeoutExpired:
                p.kill()

    def status(self) -> dict:
        return {"mode": "quick", "url": self.url, "problem": self.problem, "running": self.proc is not None and self.proc.poll() is None}


def backend_port() -> tuple[int, bool]:
    """The port and scheme scripts/serve.py uses (backend/.env: SHS_PORT, SHS_SSL_CERTFILE)."""
    try:
        port = int(os.environ.get("SHS_PORT", "8000"))
    except ValueError:
        port = 8000
    return port, bool(os.environ.get("SHS_SSL_CERTFILE", "").strip())

