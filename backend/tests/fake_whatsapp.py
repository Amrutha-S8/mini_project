"""TEST DOUBLE for the WhatsApp bridge (app/whatsapp.py WhatsAppBridge): same methods, no Node.js, no WhatsApp.

It records what would have been sent and lets a test set the link state and the acks WhatsApp would report.
It exists only under tests/ and is never used by the running app (the app's own fake for browser tests is
backend/whatsapp_bridge/fake-client.js, started with BRIDGE_FAKE=1).
"""

from __future__ import annotations

from app.providers import SendResult


class FakeWhatsApp:
    fake = True

    def __init__(self, state: str = "ready", me: str = "919900011122"):
        self.state, self.me = state, me
        self.has_session = state == "ready"
        self.sent: list[dict] = []
        self.ack: dict[str, str] = {}  # message id -> failed | pending | sent | delivered | read
        self.replies: list[SendResult] = []  # next send results (default: accepted)
        self.calls: list[str] = []
        self.qr = "data:image/png;base64,iVBORw0KGgo="

    # process
    def start(self) -> None:
        self.calls.append("start")
        if self.state in ("off", "disconnected"):
            self.state = "ready" if self.has_session else "qr"

    def stop(self) -> None:
        self.calls.append("stop")

    def restart(self) -> None:
        self.calls.append("restart")
        self.state = "ready" if self.has_session else "qr"

    def logout(self) -> None:
        self.calls.append("logout")
        self.state, self.has_session = "off", False

    def scan(self) -> None:
        """The homeowner scanned the QR code on the phone."""
        self.state, self.has_session = "ready", True

    # API
    def status(self) -> dict:
        return {"state": self.state, "qr": self.qr if self.state == "qr" else None, "me": self.me if self.state == "ready" else None,
                "error": None, "since": None, "session": self.has_session, "test_double": True}

    def ready(self) -> bool:
        return self.state == "ready"

    def send(self, to: str, text: str, image: bytes | None = None) -> SendResult:
        if self.replies:
            r = self.replies.pop(0)
            if not r.ok:
                return r
        if not self.ready():
            return SendResult(False, error="WhatsApp: not connected", retry_safe=True)
        mid = f"true_{to.lstrip('+')}@c.us_3EB0{len(self.sent) + 1:08d}"
        self.sent.append({"id": mid, "to": to, "text": text, "image": image})
        self.ack[mid] = "pending"
        return SendResult(True, ref=mid)

    def acks(self, ids) -> dict[str, str]:
        return {i: self.ack[i] for i in ids if i in self.ack}
