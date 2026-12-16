"""Cloudflare quick tunnel (SHS_TUNNEL=quick): starting cloudflared, reading its address, and that requests through it
are never trusted as this laptop. cloudflared is replaced by a small script that prints what cloudflared prints."""

from __future__ import annotations

import os
import stat
import sys
from dataclasses import replace

from fastapi.testclient import TestClient

from app.main import create_app
from app.tunnel import QuickTunnel
from conftest import FakeAnalyzer
from fake_whatsapp import FakeWhatsApp

URL = "https://quiet-river-sample-words.trycloudflare.com"


def _script(tmp_path, name: str, py_body: str):
    py = tmp_path / f"{name}.py"
    py.write_text(py_body)
    if os.name == "nt":
        cmd = tmp_path / f"{name}.cmd"
        cmd.write_text(f'@echo off\r\n"{sys.executable}" "{py}" %*\r\n')
        return cmd
    py.chmod(py.stat().st_mode | stat.S_IEXEC)
    return py


def fake_cloudflared(tmp_path):
    return _script(
        tmp_path,
        "cloudflared",
        "import sys, time\n"
        "print('INF Requesting new quick Tunnel on trycloudflare.com...', flush=True)\n"
        f"print('INF |  {URL}  |', flush=True)\n"
        f"open({repr(str(tmp_path / 'cloudflared.args'))}, 'w').write(' '.join(sys.argv[1:]))\n"
        "time.sleep(30)\n",
    )


def test_quick_tunnel_reads_the_address_and_stops(tmp_path):
    exe = fake_cloudflared(tmp_path)
    args_file = tmp_path / "cloudflared.args"
    t = QuickTunnel(8001, binary=str(exe))
    t.start()
    try:
        assert t.wait(10) == URL and t.status() == {"mode": "quick", "url": URL, "problem": None, "running": True}
        for _ in range(100):
            if args_file.exists():
                break
            import time

            time.sleep(0.02)
        assert args_file.read_text() == "tunnel --no-autoupdate --url http://127.0.0.1:8001"
    finally:
        t.stop()
    assert not t.status()["running"]


def test_missing_cloudflared_is_explained(tmp_path):
    t = QuickTunnel(8000, binary=str(tmp_path / "nope"))
    t.start()
    assert t.url is None and "winget install --id Cloudflare.cloudflared" in t.problem


def test_approval_links_use_the_tunnel_address_and_its_requests_need_the_token(settings, clock, tmp_path):
    exe = fake_cloudflared(tmp_path)
    tunnel = QuickTunnel(8000, binary=str(exe))
    s = replace(settings, tunnel="quick", allowed_hosts=settings.allowed_hosts + ("*.trycloudflare.com",))
    app = create_app(s, analyzer_factory=lambda x: (FakeAnalyzer(), None), clock=clock, background=False,
                     whatsapp_bridge=FakeWhatsApp(), tunnel=tunnel)
    with TestClient(app) as c:
        assert tunnel.wait(10) == URL
        view = c.get("/api/notifications/config").json()
        assert view["public"]["url"] == URL and view["public"]["mode"] == "quick"
        assert app.state.notifier.public_url() == URL
        # a request through the tunnel: Host is the tunnel name and it comes from 127.0.0.1 (cloudflared on this laptop)
        through = TestClient(app, base_url=URL)
        assert through.get("/api/notifications/config").status_code == 401
        assert through.get("/api/settings").status_code == 401
        assert through.post("/api/access/manual-unlock", json={"note": "let me in"}).status_code == 401
        assert through.get("/api/notifications/config", headers={"Authorization": "Bearer test-admin-token"}).status_code == 200
    assert not tunnel.status()["running"]  # stopped with the backend


def test_quick_mode_accepts_the_tunnel_host_name(monkeypatch, tmp_path):
    from app import config

    monkeypatch.setenv("SHS_TUNNEL", "quick")
    monkeypatch.setenv("SHS_DATA_DIR", str(tmp_path))
    monkeypatch.delenv("SHS_ALLOWED_HOSTS", raising=False)
    s = config.load_settings()
    assert (
        "*.trycloudflare.com" in s.allowed_hosts
        and "*.tunnelmole.net" in s.allowed_hosts
        and "*.serveousercontent.com" in s.allowed_hosts
        and "*.lhr.life" in s.allowed_hosts
        and s.tunnel == "quick"
    )
    monkeypatch.setenv("SHS_TUNNEL", "off")
    monkeypatch.setenv("SHS_PUBLIC_BASE_URL", "https://door.example.net")
    s = config.load_settings()
    assert (
        "*.trycloudflare.com" not in s.allowed_hosts
        and "*.tunnelmole.net" not in s.allowed_hosts
        and "*.serveousercontent.com" not in s.allowed_hosts
        and "*.lhr.life" not in s.allowed_hosts
        and "door.example.net" in s.allowed_hosts
    )


def test_unresolvable_cloudflare_tunnel_switches_to_ssh_https_fallback(monkeypatch, settings, clock, tmp_path):
    from app import tunnel as tunnel_mod

    cf_exe = fake_cloudflared(tmp_path)
    lhr_url = "https://abc123sample.app.lhr.life"
    ssh_exe = _script(
        tmp_path,
        "ssh",
        "import time\n"
        f"print('tunneled with tls termination, {lhr_url}', flush=True)\n"
        "time.sleep(30)\n",
    )

    monkeypatch.setattr(tunnel_mod, "host_resolves", lambda u: bool(u and u.endswith(".lhr.life")))
    t = QuickTunnel(8000, binary=str(cf_exe), ssh_binary=str(ssh_exe), dns_grace_s=0.05)
    t.start()
    try:
        assert t.wait(5) == URL
        t.refresh_if_stale()
        for _ in range(100):
            if t.url == lhr_url:
                break
            import time

            time.sleep(0.05)
        assert t.url == lhr_url
        assert t.status() == {"mode": "quick", "url": lhr_url, "problem": None, "running": True}
    finally:
        t.stop()

    s = replace(settings, tunnel="quick", allowed_hosts=settings.allowed_hosts + ("*.trycloudflare.com", "*.lhr.life"))
    app = create_app(s, analyzer_factory=lambda x: (FakeAnalyzer(), None), clock=clock, background=False, whatsapp_bridge=FakeWhatsApp())
    with TestClient(app, base_url=lhr_url) as through:
        assert through.get("/api/settings").status_code == 401
        assert through.get("/api/settings", headers={"Authorization": "Bearer test-admin-token"}).status_code == 200
