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
import socket
import subprocess
import threading
import time
from urllib.parse import urlparse

log = logging.getLogger("shs.tunnel")

URL_RE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")
TM_URL_RE = re.compile(r"https://(?!dashboard\.|www\.|api\.)[a-z0-9-]+\.tunnelmole\.net")
SERVEO_URL_RE = re.compile(r"https://[a-z0-9.-]+\.serveousercontent\.com")
LHR_URL_RE = re.compile(r"https://[a-z0-9-]+\.(?:[a-z0-9-]+\.)*lhr\.life")
HOST_PATTERN = "*.trycloudflare.com"
HOST_PATTERNS = ("*.trycloudflare.com", "*.tunnelmole.net", "*.tunnelmole.com", "*.serveousercontent.com", "*.lhr.life")


def _kill_proc_tree(proc: subprocess.Popen | None) -> None:
    if proc is None or proc.poll() is not None:
        return
    if os.name == "nt":
        try:
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                capture_output=True,
                timeout=5,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            return
        except (OSError, subprocess.SubprocessError):
            pass
    try:
        proc.terminate()
        proc.wait(3)
    except (OSError, subprocess.TimeoutExpired):
        try:
            proc.kill()
        except OSError:
            pass


class QuickTunnel:
    def __init__(
        self,
        port: int,
        https: bool = False,
        binary: str | None = None,
        ssh_binary: str | None = None,
        dns_grace_s: float = 10.0,
        tm_binary: str | None = None,
    ):
        self.port, self.https = port, https
        self._explicit_binary = binary is not None
        self._explicit_ssh = ssh_binary is not None
        self.binary = binary or os.environ.get("SHS_CLOUDFLARED") or "cloudflared"
        self.ssh_binary = ssh_binary if ssh_binary is not None else (os.environ.get("SHS_SSH") or "ssh")
        if tm_binary is not None:
            self.tm_binary: str | None = tm_binary
        elif self._explicit_ssh:
            self.tm_binary = None
        else:
            self.tm_binary = os.environ.get("SHS_TUNNELMOLE") or shutil.which("bunx") or shutil.which("npx")
        self.dns_grace_s = dns_grace_s
        self.url: str | None = None
        self.problem: str | None = None
        self.proc: subprocess.Popen | None = None
        self._provider: str = "cloudflare"
        self._ssh_target_idx: int = 0  # 0 = serveo.net (fast), 1 = nokey@localhost.run (backup)
        self._ready = threading.Event()
        self._stop_event = threading.Event()
        self._lock = threading.Lock()
        self._stopping = False
        self._restarts = 0
        self._url_at = 0.0

    def installed(self) -> bool:
        return shutil.which(self.binary) is not None or os.path.isfile(self.binary)

    def _ssh_installed(self) -> bool:
        return bool(self.ssh_binary) and (shutil.which(self.ssh_binary) is not None or os.path.isfile(self.ssh_binary))

    def _tm_installed(self) -> bool:
        return bool(self.tm_binary) and (shutil.which(self.tm_binary) is not None or os.path.isfile(self.tm_binary))

    def start(self) -> None:
        self._stopping = False
        self._stop_event.clear()
        with self._lock:
            if self.proc is not None and self.proc.poll() is None:
                return
            if not self.installed():
                if not self._explicit_binary and not self.https and self._tm_installed():
                    self._start_tm_locked()
                    return
                if not self._explicit_binary and not self.https and self._ssh_installed():
                    self._start_ssh_locked()
                    return
                self.problem = ("cloudflared is not installed: on Windows run  winget install --id Cloudflare.cloudflared  then restart "
                                "(approval links are not sent until then)")
                log.warning("tunnel: %s", self.problem)
                return
            self._start_cf_locked()

    def _start_cf_locked(self) -> None:
        origin = f"{'https' if self.https else 'http'}://127.0.0.1:{self.port}"
        cmd = [self.binary, "tunnel", "--no-autoupdate", "--url", origin] + (["--no-tls-verify"] if self.https else [])
        allowed_mail = (os.environ.get("SHS_CLOUDFLARED_ALLOWED_MAIL") or "").strip()
        if allowed_mail:
            cmd += ["--allowed-mail", allowed_mail]
        try:
            proc = subprocess.Popen(
                cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
        except OSError as e:
            self.problem = f"cloudflared could not start ({type(e).__name__})"
            return
        self.proc = proc
        self._provider = "cloudflare"
        threading.Thread(target=self._pump, args=(proc,), name="tunnel-log", daemon=True).start()

    def _start_tm_locked(self) -> bool:
        if self.https or not self._tm_installed():
            return False
        cmd = [str(self.tm_binary), "tunnelmole", str(self.port)]
        try:
            proc = subprocess.Popen(
                cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
        except OSError as e:
            log.warning("tunnel: tunnelmole failed to start (%s)", type(e).__name__)
            return False
        old, self.proc = self.proc, proc
        self._provider = "tunnelmole"
        if old is not None and old is not proc:
            _kill_proc_tree(old)
        threading.Thread(target=self._pump_tm, args=(proc,), name="tunnel-tm-log", daemon=True).start()
        return True

    def _pump_tm(self, proc: subprocess.Popen) -> None:
        got_url = False
        for line in proc.stdout or []:
            m = TM_URL_RE.search(line)
            if m and self.proc is proc:
                got_url = True
                url = m.group(0)
                if self.url != url:
                    self.url, self.problem = url, None
                    self._url_at = time.monotonic()
                    self._restarts = 0
                    self._ready.set()
                    log.info("public address (Tunnelmole free HTTPS fallback): %s", self.url)
        code = proc.wait()
        with self._lock:
            if self.proc is not proc:
                return
            self.url = None
            if self._stopping:
                return
            self._restarts += 1
            delay = min(30.0, 3.0 * (2 ** min(self._restarts - 1, 3)))
            self.problem = f"the Tunnelmole HTTPS tunnel stopped (exit code {code}); restarting in {delay:.0f} s"
            log.warning("tunnel: %s", self.problem)
            self._ready.clear()
            self.proc = None
            if not got_url and self._ssh_installed():
                log.warning("tunnel: Tunnelmole exited before publishing URL; falling back to SSH tunnel")
                self._start_ssh_locked()
                return
        timer = threading.Timer(delay, self.start)
        timer.daemon = True
        timer.start()

    def _start_ssh_locked(self) -> bool:
        if self.https or not self._ssh_installed():
            return False
        targets = ("serveo.net", "nokey@localhost.run")
        target = targets[self._ssh_target_idx % len(targets)]
        cmd = [
            self.ssh_binary,
            "-T",
            "-o", "StrictHostKeyChecking=no",
            "-o", f"UserKnownHostsFile={os.devnull}",
            "-o", "BatchMode=yes",
            "-o", "ExitOnForwardFailure=yes",
            "-o", "ServerAliveInterval=25",
            "-o", "ServerAliveCountMax=3",
            "-R", f"80:127.0.0.1:{self.port}",
            target,
        ]
        try:
            proc = subprocess.Popen(
                cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, text=True,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
        except OSError as e:
            log.warning("tunnel: ssh fallback failed to start (%s)", type(e).__name__)
            return False
        old, self.proc = self.proc, proc
        self._provider = target
        if old is not None and old is not proc:
            try:
                old.terminate()
            except OSError:
                pass
        threading.Thread(target=self._pump_ssh, args=(proc, target), name="tunnel-ssh-log", daemon=True).start()
        return True

    def _pump(self, proc: subprocess.Popen) -> None:
        for line in proc.stdout or []:
            m = URL_RE.search(line)
            if m and self.proc is proc and not self.url:
                self.url, self.problem = m.group(0), None
                self._url_at = time.monotonic()
                self._ready.set()
                log.info("public address (Cloudflare quick tunnel): %s  - it changes on every start", self.url)
                threading.Thread(target=self._watch_dns, args=(proc,), name="tunnel-dns", daemon=True).start()
            elif " ERR " in line or "error" in line.lower():
                log.info("cloudflared: %s", line.rstrip()[:200])
        code = proc.wait()
        with self._lock:
            if self.proc is not proc:
                return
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

    def _pump_ssh(self, proc: subprocess.Popen, target: str) -> None:
        got_url = False
        for line in proc.stdout or []:
            m = SERVEO_URL_RE.search(line) or LHR_URL_RE.search(line)
            if m and self.proc is proc:
                got_url = True
                url = m.group(0)
                if self.url != url:
                    self.url, self.problem = url, None
                    self._url_at = time.monotonic()
                    self._restarts = 0
                    self._ready.set()
                    log.info("public address (HTTPS tunnel via %s): %s", target, self.url)
        code = proc.wait()
        with self._lock:
            if self.proc is not proc:
                return
            self.url = None
            if self._stopping:
                return
            if not got_url:
                self._ssh_target_idx = (self._ssh_target_idx + 1) % 2
            self._restarts += 1
            delay = min(30.0, 2.0 if not got_url else 3.0 * (2 ** min(self._restarts - 1, 3)))
            self.problem = f"the HTTPS tunnel ({target}) stopped (exit code {code}); restarting in {delay:.0f} s"
            log.warning("tunnel: %s", self.problem)
            self._ready.clear()
            self.proc = None
        timer = threading.Timer(delay, self.start)
        timer.daemon = True
        timer.start()

    def _switch_to_fallback_or_restart(self, proc: subprocess.Popen, reason: str) -> None:
        with self._lock:
            if self._stopping or self.proc is not proc:
                return
            self.url = None
            self._ready.clear()
            if not self.https and self._tm_installed():
                log.warning("tunnel: %s; switching to free Tunnelmole HTTPS tunnel", reason)
                self.problem = "Cloudflare DNS did not resolve; starting backup HTTPS tunnel (Tunnelmole)..."
                if self._start_tm_locked():
                    return
            if not self.https and self._ssh_installed():
                log.warning("tunnel: %s; switching to free SSH HTTPS tunnel", reason)
                self.problem = "Cloudflare DNS did not resolve; starting backup HTTPS tunnel..."
                if self._start_ssh_locked():
                    return
            log.warning("tunnel: %s; restarting Cloudflare tunnel", reason)
            self.problem = "Cloudflare quick tunnel stopped resolving; restarting..."
            self._restarts = 0
            try:
                proc.terminate()
            except OSError:
                pass

    def _watch_dns(self, proc: subprocess.Popen) -> None:
        """Verify quick-tunnel DNS resolves; switch to backup SSH HTTPS tunnel if trycloudflare.com stays NXDOMAIN."""
        if self._stop_event.wait(self.dns_grace_s):
            return
        misses = 0
        while not self._stopping and self.proc is proc and proc.poll() is None:
            url = self.url
            if url and host_resolves(url):
                misses = 0
                self._restarts = 0
                if self._stop_event.wait(30.0):
                    return
                continue
            misses += 1
            if misses >= 3 and self.proc is proc and not self._stopping:
                self._switch_to_fallback_or_restart(proc, f"{url} is not resolving in DNS")
                return
            if self._stop_event.wait(2.0):
                return

    def refresh_if_stale(self) -> None:
        """Trigger fallback/restart when an active Cloudflare URL fails DNS resolution past startup grace."""
        p = self.proc
        if p is None or p.poll() is not None or self._stopping or not self.url:
            return
        if self._provider != "cloudflare" or time.monotonic() - self._url_at < self.dns_grace_s:
            return
        if not host_resolves(self.url):
            self._switch_to_fallback_or_restart(p, f"{self.url} failed DNS check on request")

    def wait(self, timeout: float = 20.0) -> str | None:
        self._ready.wait(timeout)
        return self.url

    def stop(self) -> None:
        self._stopping = True
        self._stop_event.set()
        with self._lock:
            p, self.proc = self.proc, None
        _kill_proc_tree(p)

    def status(self) -> dict:
        return {"mode": "quick", "url": self.url, "problem": self.problem, "running": self.proc is not None and self.proc.poll() is None}


def host_resolves(url: str | None) -> bool:
    """True when the hostname in `url` resolves via DNS (prevents handing out NXDOMAIN quick-tunnel links)."""
    if not url:
        return False
    try:
        host = urlparse(url).hostname
        if not host:
            return False
        socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
        return True
    except OSError:
        return False


def backend_port() -> tuple[int, bool]:
    """The port and scheme scripts/serve.py uses (backend/.env: SHS_PORT, SHS_SSL_CERTFILE), or SHS_TUNNEL_TARGET_PORT."""
    try:
        override = os.environ.get("SHS_TUNNEL_TARGET_PORT", "").strip()
        port = int(override) if override else int(os.environ.get("SHS_PORT", "8000"))
    except ValueError:
        port = 8000
    return port, bool(os.environ.get("SHS_SSL_CERTFILE", "").strip()) and not bool(os.environ.get("SHS_TUNNEL_TARGET_PORT", "").strip())

