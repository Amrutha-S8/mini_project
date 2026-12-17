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


def _mask_to(to: str) -> str:
    digits = "".join(ch for ch in str(to or "") if ch.isdigit())
    return f"••••{digits[-4:]}" if len(digits) >= 4 else "••••"


def _valid_message_id(raw_id) -> str | None:
    if not isinstance(raw_id, str):
        return None
    clean = raw_id.strip()
    if not clean or clean.lower() in ("true", "false", "null", "undefined", "none"):
        return None
    return clean[:200]


class WhatsAppBridge:
    # what to run (ButtonBridge runs the Baileys bridge with its own session instead)
    bridge_dir = BRIDGE_DIR
    script = "bridge.js"
    package = "whatsapp-web.js"
    session_name = "whatsapp-session"
    label = "whatsapp-web.js"
    install_hint = "the WhatsApp bridge packages are not installed: run start-windows.bat (it runs npm install in backend\\whatsapp_bridge)"

    def __init__(self, data_dir: Path, node: str = "node", chrome: str | None = None, fake: bool = False):
        self.data_dir = Path(data_dir)
        self.session_dir = Path(data_dir) / self.session_name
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
        if not self.fake and not (self.bridge_dir / "node_modules" / self.package).is_dir():
            return self.install_hint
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
            env = {**os.environ, "BRIDGE_PORT": str(self.port), "BRIDGE_SECRET": self.secret, "SESSION_DIR": str(self.session_dir), **self._extra_env()}
            if self.chrome:
                env["CHROME_PATH"] = self.chrome
            if self.fake:
                env["BRIDGE_FAKE"] = "1"
            try:
                self.proc = subprocess.Popen([self.node, str(self.bridge_dir / self.script)], cwd=str(self.bridge_dir), env=env,
                                             stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True,
                                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            except OSError as e:
                self.problem = f"the WhatsApp bridge could not start ({type(e).__name__})"
                return
            self.problem = None
            threading.Thread(target=self._pump, args=(self.proc,), name="whatsapp-bridge-log", daemon=True).start()
            for _ in range(100):  # wait up to 10 seconds for the HTTP server to respond
                if self._get("/status", quiet=True) is not None or self.proc.poll() is not None:
                    break
                time.sleep(0.1)
            if self.proc.poll() is not None:
                self.problem = f"the WhatsApp bridge exited immediately"
                return
            log.info("WhatsApp bridge started (%s) on port %d", "TEST DOUBLE" if self.fake else self.label, self.port)

    def _extra_env(self) -> dict:
        return {}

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
            p = self.proc
        if self.running() and self.port and not self.fake:
            # Ask the Node bridge to close Puppeteer/Baileys cleanly before terminating so session locks are released.
            self._request("POST", "/shutdown", {}, timeout=3, quiet=True)
            if p and p.poll() is None:
                try:
                    p.wait(4)
                except subprocess.TimeoutExpired:
                    pass
        with self._lock:
            p, self.proc = self.proc, None
        if p and p.poll() is None:
            if os.name == "nt":
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], capture_output=True, check=False)
            else:
                p.terminate()
                try:
                    p.wait(4)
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
        if code == 200:
            msg_id = _valid_message_id(data.get("id"))
            if msg_id:
                return SendResult(True, ref=msg_id)
            return SendResult(False, error="WhatsApp bridge returned a missing or invalid message id", retry_safe=False)
        why = str(data.get("error") or f"HTTP {code}")[:300]
        # not connected yet / reconnecting: nothing was sent, so waiting and trying again cannot duplicate it
        return SendResult(False, error=f"WhatsApp: {why}", retry_safe=data.get("code") == "not_ready")

    def acks(self, ids: list[str]) -> dict[str, str]:
        if not ids:
            return {}
        from urllib.parse import quote

        data = self._get("/acks?ids=" + quote(",".join(ids[:100]), safe=","), quiet=True) or {}
        return {k: ACK_STATE.get(v, "pending") for k, v in (data.get("acks") or {}).items()}


class ButtonBridge(WhatsAppBridge):
    """The visitor alert with real APPROVE / DENY buttons (backend/baileys_bridge, Baileys, UNOFFICIAL).

    A SEPARATE linked device with its own session (<data_dir>/baileys-session): the whatsapp-web.js session is never
    read or changed, and the two never share a session. It decides nothing: replies() hands over the button taps
    (button id + sender number) and the backend checks and decides (main.py, _button_reply)."""

    bridge_dir = Path(__file__).resolve().parent.parent / "baileys_bridge"
    script = "bridge.mjs"
    package = "baileys"
    session_name = "baileys-session"
    label = "Baileys buttons"
    install_hint = "the WhatsApp buttons packages are not installed: run  npm install  in backend\\baileys_bridge"

    def __init__(self, data_dir: Path, node: str = "node", fake: bool = False):
        super().__init__(data_dir, node=node, fake=fake)
        self.qr_file = Path(data_dir) / "baileys-qr.png"  # scan this file's QR code: WhatsApp > Linked devices > Link a device
        self._after = 0
        self._boot = None  # the bridge process's boot id: a restarted bridge numbers its taps from 1 again

    def _extra_env(self) -> dict:
        return {"QR_FILE": str(self.qr_file)}

    def send(self, to: str, text: str, image: bytes | None = None, buttons: dict | None = None) -> SendResult:
        body: dict = {"to": to, "text": text}
        target_mask = _mask_to(to)

        # Diagnostic logging - message structure (never log phone numbers or tokens)
        msg_type = "button_message" if buttons is not None else ("image_message" if image else "text_message")
        image_size = len(image) if image else 0
        button_count = len([k for k in (buttons or {}).keys() if k in ("approve", "deny")]) if isinstance(buttons, dict) else 0

        log.info(
            "ButtonBridge.send() | type=%s | to=%s | has_image=%s | image_bytes=%d | button_count=%d | text_len=%d",
            msg_type, target_mask, image is not None, image_size, button_count, len(text),
        )

        if buttons is not None:
            if (not isinstance(buttons, dict)
                    or not isinstance(buttons.get("approve"), str) or not buttons["approve"].strip()
                    or not isinstance(buttons.get("deny"), str) or not buttons["deny"].strip()):
                return SendResult(False, error="WhatsApp buttons require valid approve and deny action ids", retry_safe=False)
            body["buttons"] = {"approve": buttons["approve"], "deny": buttons["deny"]}
            if "template_data" in buttons:
                body["buttons"]["template_data"] = buttons["template_data"]
            if buttons.get("render_mode") in ("direct", "md", "view_once"):
                body["render_mode"] = buttons["render_mode"]

        if image:
            body["image"] = {"mime": "image/jpeg", "data": base64.b64encode(image).decode()}

        r = self._post("/send", body, timeout=60)

        if r is None:
            log.error("ButtonBridge.send() | BRIDGE_NO_RESPONSE | bridge_running=%s | bridge_problem=%s",
                      self.running(), self.problem)
            return SendResult(False, error="the WhatsApp buttons bridge did not answer", retry_safe=not self.running())

        code, data = r
        if code == 200:
            msg_id = _valid_message_id(data.get("id"))
            if not msg_id:
                log.error("ButtonBridge.send() | INVALID_ID | raw_type=%s", type(data.get("id")).__name__)
                return SendResult(False, error="WhatsApp buttons bridge returned a missing or invalid message id", retry_safe=False)
            log.info("ButtonBridge.send() | SUCCESS | message_id=%s | to=%s | buttons=%s",
                     msg_id[:30], target_mask, data.get("buttons"))
            return SendResult(True, ref=msg_id)

        error_msg = str(data.get("error") or f"HTTP {code}")
        log.error("ButtonBridge.send() | FAILED | code=%s | error=%s", code, error_msg[:200])
        return SendResult(False, error=f"WhatsApp buttons: {error_msg[:300]}", retry_safe=data.get("code") == "not_ready")

    def ack_errors(self, ids: list[str]) -> dict[str, str]:
        if not ids:
            return {}
        from urllib.parse import quote

        data = self._get("/acks?ids=" + quote(",".join(ids[:100]), safe=","), quiet=True) or {}
        return {k: str(v)[:200] for k, v in (data.get("errors") or {}).items() if v}

    def replies(self) -> list[dict]:
        """Button taps received since the last call (each handed over once)."""
        data = self._get(f"/replies?after={self._after}", quiet=True)
        if not data:
            return []
        if data.get("boot") != self._boot:
            self._boot, self._after = data.get("boot"), 0  # new bridge process: read its taps from the start
            data = self._get("/replies?after=0", quiet=True) or {}
        items = [r for r in data.get("replies") or [] if isinstance(r, dict) and int(r.get("seq") or 0) > self._after]
        if items:
            self._after = max(int(r["seq"]) for r in items)
        return items


BUTTONS_REF = "b:"  # delivery refs of messages sent by the buttons bridge


class CombinedWhatsApp:
    """Linked-device WhatsApp for ordinary messages and a separate provider for approval-button alerts."""

    def __init__(self, main, buttons: ButtonBridge):
        self.main, self.buttons = main, buttons

    @property
    def fake(self):
        return getattr(self.main, "fake", False)

    @property
    def has_session(self):
        return bool(getattr(self.main, "has_session", False)) or bool(getattr(self.buttons, "has_session", False))

    def status(self) -> dict:
        return {**self.main.status(), "buttons": self.buttons.status()}

    def ready(self) -> bool:
        return self.main.ready() or self.buttons.ready()

    def start(self) -> None:
        self.main.start()
        self.buttons.start()

    def stop(self) -> None:
        self.main.stop()
        self.buttons.stop()

    def restart(self) -> None:
        self.main.restart()

    def restart_buttons(self) -> None:
        self.buttons.restart()

    def logout(self) -> None:
        self.main.logout()  # the buttons device is unlinked from the phone (Linked devices) or logout_buttons()

    def logout_buttons(self) -> None:
        self.buttons.logout()
        self.buttons.start()

    def send(self, to, text, image=None, buttons=None) -> SendResult:
        if buttons is not None:
            r = self.buttons.send(to, text, image, buttons)
            if r.ok:
                prefix = getattr(self.buttons, "ref_prefix", BUTTONS_REF)
                return SendResult(True, ref=prefix + (r.ref or ""))
            log.warning("visitor alert with native buttons was not sent: %s", r.error)
            return r
        return self.main.send(to, text, image)

    def acks(self, ids: list[str]) -> dict[str, str]:
        prefix = getattr(self.buttons, "ref_prefix", BUTTONS_REF)
        mine = [i[len(prefix):] for i in ids if i.startswith(prefix)]
        rest = [i for i in ids if not i.startswith(prefix)]
        out = self.main.acks(rest) if rest else {}
        if mine:
            out.update({prefix + k: v for k, v in self.buttons.acks(mine).items()})
        return out

    def ack_errors(self, ids: list[str]) -> dict[str, str]:
        prefix = getattr(self.buttons, "ref_prefix", BUTTONS_REF)
        mine = [i[len(prefix):] for i in ids if i.startswith(prefix)]
        if mine and hasattr(self.buttons, "ack_errors"):
            return {prefix + k: v for k, v in self.buttons.ack_errors(mine).items()}
        return {}

    def replies(self) -> list[dict]:
        return self.buttons.replies() if self.buttons.running() else []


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
