"""The WhatsApp bridge process (backend/whatsapp_bridge/bridge.js) driven by app/whatsapp.py, with the bridge's own
TEST DOUBLE for whatsapp-web.js (BRIDGE_FAKE=1, fake-client.js): the real Node process, HTTP API, secret check,
session folder, QR / ready / disconnect states, sending text and photos, acks and logout. Nothing reaches WhatsApp.

Linking a real WhatsApp account and real delivery can only be checked on the homeowner's computer and phone.
"""

from __future__ import annotations

import json
import shutil
import time
import urllib.error
import urllib.request

import pytest

from app.whatsapp import ACK_STATE, NoWhatsApp, WhatsAppBridge

pytestmark = pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed for the WhatsApp bridge")
PHOTO = b"\xff\xd8" + b"visitor" * 100 + b"\xff\xd9"


def wait_for(bridge, state, timeout=10.0):
    end = time.time() + timeout
    while time.time() < end:
        st = bridge.status()
        if st["state"] == state:
            return st
        time.sleep(0.05)
    raise AssertionError(f"bridge state {bridge.status()} instead of {state}")


def fake(bridge, **cmd):
    code, out = bridge._post("/__fake", cmd)
    assert code == 200, out


def outbox(bridge):
    p = bridge.session_dir / "fake-outbox.jsonl"
    return [json.loads(x) for x in p.read_text().splitlines()] if p.is_file() else []


@pytest.fixture
def bridge(tmp_path):
    b = WhatsAppBridge(tmp_path, fake=True)
    yield b
    b.stop()


def test_qr_then_scan_then_ready(bridge):
    assert bridge.status()["state"] == "off" and not bridge.has_session
    bridge.start()
    st = wait_for(bridge, "qr")
    assert st["qr"].startswith("data:") and st["test_double"] is True and st["me"] is None
    assert not bridge.ready()
    fake(bridge, scan=True, me="919900011122")
    st = wait_for(bridge, "ready")
    assert st["me"] == "919900011122" and st["qr"] is None and bridge.ready() and bridge.has_session


def test_send_text_and_photo_and_acks(bridge):
    bridge.start()
    wait_for(bridge, "qr")
    fake(bridge, scan=True)
    wait_for(bridge, "ready")
    r = bridge.send("+91 98123 45678", "Smart Home Security: test")
    assert r.ok and r.ref.startswith("true_919812345678@c.us_")
    r2 = bridge.send("+919812345678", "SMART HOME SECURITY ALERT\nAPPROVE ACCESS: https://x/#/approval/t?a=approve", PHOTO)
    assert r2.ok
    box = outbox(bridge)
    assert box[0]["text"] == "Smart Home Security: test" and box[0]["to"] == "919812345678@c.us"
    assert box[1]["media"] == {"mime": "image/jpeg", "bytes": len(PHOTO), "filename": "visitor.jpg"}  # the real photo, attached
    assert box[1]["caption"].startswith("SMART HOME SECURITY ALERT") and "APPROVE ACCESS" in box[1]["caption"]
    assert bridge.acks([r.ref, r2.ref]) == {r.ref: "pending", r2.ref: "pending"}
    fake(bridge, ack=[r.ref, 1])
    fake(bridge, ack=[r2.ref, 3])
    assert bridge.acks([r.ref, r2.ref, "unknown-id"]) == {r.ref: "sent", r2.ref: "read"}
    assert ACK_STATE[2] == "delivered" and ACK_STATE[-1] == "failed"


def test_refusals_say_whether_a_retry_is_safe(bridge):
    bridge.start()
    wait_for(bridge, "qr")
    r = bridge.send("+919812345678", "x")  # not linked yet: nothing sent, so waiting and trying again is safe
    assert not r.ok and r.retry_safe and "not connected" in r.error
    fake(bridge, scan=True)
    wait_for(bridge, "ready")
    r = bridge.send("+9999 1234 5678", "x")
    assert not r.ok and not r.retry_safe and "not a WhatsApp number" in r.error
    r = bridge.send("123", "x")
    assert not r.ok and "country code" in r.error
    fake(bridge, fail_send="Evaluation failed: something broke")
    r = bridge.send("+919812345678", "x")  # WhatsApp Web failed mid-send: it may have gone, never resent automatically
    assert not r.ok and not r.retry_safe and "Evaluation failed" in r.error
    assert outbox(bridge) == []


def test_the_bridge_answers_only_with_the_secret_and_only_on_this_computer(bridge):
    bridge.start()
    wait_for(bridge, "qr")
    for headers in ({}, {"x-bridge-secret": "wrong"}, {"x-bridge-secret": bridge.secret[:-1] + "x"}):
        req = urllib.request.Request(f"http://127.0.0.1:{bridge.port}/status", headers=headers)
        with pytest.raises(urllib.error.HTTPError) as e:
            urllib.request.urlopen(req, timeout=5)
        assert e.value.code == 403
    assert len(bridge.secret) >= 32
    import socket

    s = socket.socket()
    s.settimeout(1)
    host_ip = socket.gethostbyname(socket.gethostname())
    if host_ip.startswith("127."):
        pytest.skip("no non-loopback address to probe")
    assert s.connect_ex((host_ip, bridge.port)) != 0  # bound to 127.0.0.1 only
    s.close()


def test_session_survives_a_restart_and_logout_deletes_it(bridge, tmp_path):
    bridge.start()
    wait_for(bridge, "qr")
    fake(bridge, scan=True)
    wait_for(bridge, "ready")
    old_port, old_secret = bridge.port, bridge.secret
    bridge.restart()
    st = wait_for(bridge, "ready")  # linked before: no new QR code
    assert st["qr"] is None and (bridge.port, bridge.secret) != (old_port, old_secret)
    # a new backend process (the computer restarted): same session folder
    bridge.stop()
    b2 = WhatsAppBridge(tmp_path, fake=True)
    try:
        assert b2.has_session and b2.status()["state"] == "off"
        b2.start()
        wait_for(b2, "ready")
        b2.logout()
        assert not b2.has_session and not b2.session_dir.exists() and b2.status()["state"] == "off"
    finally:
        b2.stop()


def test_whatsapp_unlinking_the_device_is_reported(bridge):
    bridge.start()
    wait_for(bridge, "qr")
    fake(bridge, scan=True)
    wait_for(bridge, "ready")
    fake(bridge, disconnect="LOGOUT")  # unlinked on the phone (WhatsApp > Linked devices > Log out)
    st = wait_for(bridge, "disconnected")
    assert "disconnected this device" in st["error"] and not bridge.ready()
    r = bridge.send("+919812345678", "x")
    assert not r.ok and r.retry_safe


def test_a_stopped_bridge_is_off_and_sends_nothing(bridge):
    r = bridge.send("+919812345678", "x")
    assert not r.ok and r.retry_safe and "did not answer" in r.error  # never started: certainly not sent
    assert bridge.acks(["a"]) == {}


def test_missing_node_or_packages_are_explained(tmp_path):
    b = WhatsAppBridge(tmp_path, node="/nonexistent/node", fake=True)
    b.start()
    st = b.status()
    assert st["state"] == "unavailable" and "Node.js is not installed" in st["error"]
    real = WhatsAppBridge(tmp_path)  # no npm install here: whatsapp-web.js is missing
    from app import whatsapp as w

    if not (w.BRIDGE_DIR / "node_modules" / "whatsapp-web.js").is_dir():
        assert "npm install" in real.installed()
    off = NoWhatsApp()
    assert off.status()["state"] == "off" and not off.ready() and not off.send("+91", "x").ok


def test_session_folder_is_never_committed():
    import subprocess
    from pathlib import Path

    root = Path(__file__).resolve().parents[2]
    if shutil.which("git") is None or not (root / ".git").exists():
        pytest.skip("not a git checkout")
    for path in ("backend/data/whatsapp-session/session/Default/Cookies", "backend/data/approval.key",
                 "backend/whatsapp_bridge/node_modules/whatsapp-web.js/index.js", "backend/whatsapp_bridge/.wwebjs_auth/x"):
        assert subprocess.run(["git", "check-ignore", "-q", path], cwd=root).returncode == 0, path
