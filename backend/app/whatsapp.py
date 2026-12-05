"""WhatsApp through your own WhatsApp account (linked device): starts and talks to backend/whatsapp_bridge.

UNOFFICIAL. The bridge runs WhatsApp Web (whatsapp-web.js) logged in to your account. It is not a WhatsApp product:
WhatsApp may disconnect it at any time or restrict a number that is automated. No Facebook / Meta account is used.

The bridge listens on 127.0.0.1 on a random free port and only answers requests carrying a per-start random secret.
The login session lives in <data_dir>/whatsapp-session (never in the repository; delete it to unlink). This module
never decides access: it sends messages and reports what WhatsApp reported.
"""

from __future__ import annotations

import base64
import json
import logging
import os
import secrets
import shutil
import socket
import subprocess
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

from .providers import SendResult

log = logging.getLogger("shs.whatsapp")

BRIDGE_DIR = Path(__file__).resolve().parent.parent / "whatsapp_bridge"
# ack values from WhatsApp: -1 error, 0 pending (on this computer), 1 sent (WhatsApp's server), 2 delivered, 3 read, 4 played
ACK_STATE = {-1: "failed", 0: "pending", 1: "sent", 2: "delivered", 3: "read", 4: "read"}


class WhatsAppBridge:
    def __init__(self, data_dir: Path, node: str = "node", chrome: str | None = None, fake: bool = False):
        self.session_dir = Path(data_dir) / "whatsapp-session"
        self.node, self.chrome, self.fake = node, chrome, fake
        self.port: int | None = None
        self.secret = ""
        self.proc: subprocess.Popen | None = None
        self.problem: str | None = None  # why the bridge cannot run (no Node.js, packages missing, crashed)
        self._lock = threading.Lock()
        self._log_tail: list[str] = []

    # ------------------------------------------------------------ process
    @property
    def has_session(self) -> bool:
        return self.session_dir.is_dir() and any(self.session_dir.iterdir())

    def installed(self) -> str | None:
        """None when the bridge can start, else what is missing (in plain words)."""
        if shutil.which(self.node) is None and not Path(self.node).is_file():
            return "Node.js is not installed (needed for the WhatsApp bridge): install it from nodejs.org, then restart"
        if not self.fake and not (BRIDGE_DIR / "node_modules" / "whatsapp-web.js").is_dir():
            return "the WhatsApp bridge packages are not installed: run start-windows.bat (it runs npm install in backend\\whatsapp_bridge)"
        return None

    def running(self) -> bool:
        return self.proc is not None and self.proc.poll() is None

    def start(self) -> None:
        with self._lock:
            if self.running():
                return
            missing = self.installed()
            if missing:
                self.problem = missing
                return
            s = socket.socket()
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
            s.close()
            self.secret = secrets.token_urlsafe(32)
            self.session_dir.mkdir(parents=True, exist_ok=True)
            try:
                os.chmod(self.session_dir, 0o700)
            except OSError:
                pass
            env = {**os.environ, "BRIDGE_PORT": str(self.port), "BRIDGE_SECRET": self.secret, "SESSION_DIR": str(self.session_dir)}
            if self.chrome:
                env["CHROME_PATH"] = self.chrome
            if self.fake:
                env["BRIDGE_FAKE"] = "1"
            try:
                self.proc = subprocess.Popen([self.node, str(BRIDGE_DIR / "bridge.js")], cwd=str(BRIDGE_DIR), env=env,
                                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True,
                                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            except OSError as e:
                self.problem = f"the WhatsApp bridge could not start ({type(e).__name__})"
                return
            self.problem = None
            threading.Thread(target=self._pump, args=(self.proc,), name="whatsapp-bridge-log", daemon=True).start()
            for _ in range(50):  # the HTTP server is up within a second; WhatsApp Web itself takes longer
                if self._get("/status", quiet=True) is not None or self.proc.poll() is not None:
                    break
                time.sleep(0.1)
            log.info("WhatsApp bridge started (%s)", "TEST DOUBLE" if self.fake else "whatsapp-web.js")

    def _pump(self, proc: subprocess.Popen) -> None:
        for line in proc.stdout or []:
            line = line.rstrip()[:300]
            self._log_tail = (self._log_tail + [line])[-20:]
            log.info("whatsapp: %s", line)
        code = proc.wait()
        if code not in (0, None, -15) and self.proc is proc:
            self.problem = f"the WhatsApp bridge stopped (exit code {code}); last message: {self._log_tail[-1] if self._log_tail else 'none'}"

    def stop(self) -> None:
        with self._lock:
            p, self.proc = self.proc, None
        if p and p.poll() is None:
            p.terminate()
            try:
                p.wait(10)
            except subprocess.TimeoutExpired:
                p.kill()

    def restart(self) -> None:
        self.stop()
        self.start()

    def logout(self) -> None:
        """Disconnect: unlink this device on WhatsApp and delete the session on this computer."""
        if self.running():
            self._post("/logout", {}, timeout=30)
        self.stop()
        shutil.rmtree(self.session_dir, ignore_errors=True)

    # ------------------------------------------------------------ API
    def _request(self, method: str, path: str, body: dict | None = None, timeout: float = 10, quiet: bool = False):
        if not self.port or not self.running():
            return None
        req = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", method=method, data=json.dumps(body).encode() if body is not None else None,
                                     headers={"x-bridge-secret": self.secret, "content-type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            try:
                return e.code, json.loads(e.read() or b"{}")
            except ValueError:
                return e.code, {"error": f"HTTP {e.code}"}
        except (OSError, ValueError) as e:
            if not quiet:
                log.warning("WhatsApp bridge %s %s failed: %s", method, path, type(e).__name__)
            return None

    def _get(self, path: str, quiet: bool = False):
        r = self._request("GET", path, quiet=quiet)
        return r[1] if r and r[0] == 200 else None

    def _post(self, path: str, body: dict, timeout: float = 10):
        return self._request("POST", path, body, timeout=timeout)

    def status(self) -> dict:
        """{state, qr, me, error, since, session}. state adds 'off' (bridge not running) and 'unavailable' (cannot run)."""
        if not self.running():
            missing = self.installed()
            return {"state": "unavailable" if missing else "off", "qr": None, "me": None, "error": missing or self.problem,
                    "since": None, "session": self.has_session, "test_double": self.fake}
        st = self._get("/status", quiet=True) or {"state": "starting", "qr": None, "me": None, "error": None, "since": None}
        return {**st, "session": self.has_session, "test_double": self.fake}

    def ready(self) -> bool:
        return self.running() and self.status().get("state") == "ready"

    def send(self, to: str, text: str, image: bytes | None = None) -> SendResult:
        body: dict = {"to": to, "text": text}
        if image:
            body["image"] = {"mime": "image/jpeg", "data": base64.b64encode(image).decode(), "filename": "visitor.jpg"}
        r = self._post("/send", body, timeout=60)
        if r is None:
            # the request may or may not have reached WhatsApp: never retried automatically (a resend could duplicate it)
            return SendResult(False, error="the WhatsApp bridge did not answer" + (f" ({self.problem})" if self.problem else ""),
                              retry_safe=not self.running())
        code, data = r
        if code == 200 and data.get("id"):
            return SendResult(True, ref=str(data["id"])[:200])
        why = str(data.get("error") or f"HTTP {code}")[:300]
        # not connected yet / reconnecting: nothing was sent, so waiting and trying again cannot duplicate it
        return SendResult(False, error=f"WhatsApp: {why}", retry_safe=data.get("code") == "not_ready")

    def acks(self, ids: list[str]) -> dict[str, str]:
        if not ids:
            return {}
        from urllib.parse import quote

        data = self._get("/acks?ids=" + quote(",".join(ids[:100]), safe=","), quiet=True) or {}
        return {k: ACK_STATE.get(v, "pending") for k, v in (data.get("acks") or {}).items()}


class NoWhatsApp:
    """Used when WhatsApp is turned off (SHS_WHATSAPP=0) and in tests that do not need it."""

    fake = False
    has_session = False

    def status(self) -> dict:
        return {"state": "off", "qr": None, "me": None, "error": "WhatsApp is turned off (SHS_WHATSAPP=0)", "since": None, "session": False,
                "test_double": False}

    def ready(self) -> bool:
        return False

    def start(self) -> None: ...
    def stop(self) -> None: ...
    def restart(self) -> None: ...
    def logout(self) -> None: ...

    def send(self, to, text, image=None) -> SendResult:
        return SendResult(False, error="WhatsApp is turned off")

    def acks(self, ids) -> dict:
        return {}
