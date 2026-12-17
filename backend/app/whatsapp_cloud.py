"""Official WhatsApp Business Cloud API sender for image-header approval templates."""

from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import urllib.error
import urllib.request

from .config import Settings
from .providers import SendResult

CLOUD_REF = "c:"
_PHONE_NUMBER_ID = re.compile(r"^\d{5,30}$")
_API_VERSION = re.compile(r"^v\d+\.\d+$")
_TEMPLATE_NAME = re.compile(r"^[a-z0-9_]{1,512}$")
_TEMPLATE_LANGUAGE = re.compile(r"^[a-z]{2,3}_[A-Z]{2,3}$")
_MAX_IMAGE_BYTES = 5_000_000


class WhatsAppCloudAPI:
    """Meta-hosted WhatsApp sender; it never falls back to a linked-device or plain-text approval."""

    ref_prefix = CLOUD_REF
    provider = "meta_cloud_api"

    def __init__(self, settings: Settings, opener=None, timeout: float = 20.0):
        self.settings = settings
        self.opener = opener or urllib.request.urlopen
        self.timeout = timeout
        self._statuses: dict[str, str] = {}

    def missing(self) -> list[str]:
        if not self.settings.whatsapp_cloud_enabled:
            return ["SHS_WHATSAPP_CLOUD=1"]
        required = (
            ("SHS_WHATSAPP_CLOUD_PHONE_NUMBER_ID", self.settings.whatsapp_cloud_phone_number_id),
            ("SHS_WHATSAPP_CLOUD_ACCESS_TOKEN", self.settings.whatsapp_cloud_access_token),
            ("SHS_WHATSAPP_CLOUD_APP_SECRET", self.settings.whatsapp_cloud_app_secret),
            ("SHS_WHATSAPP_CLOUD_VERIFY_TOKEN", self.settings.whatsapp_cloud_verify_token),
            ("SHS_WHATSAPP_CLOUD_TEMPLATE_NAME", self.settings.whatsapp_cloud_template_name),
        )
        return [name for name, value in required if not value]

    def _valid_configuration(self) -> bool:
        return (
            not self.missing()
            and bool(_PHONE_NUMBER_ID.fullmatch(self.settings.whatsapp_cloud_phone_number_id or ""))
            and bool(_API_VERSION.fullmatch(self.settings.whatsapp_cloud_api_version))
            and bool(_TEMPLATE_NAME.fullmatch(self.settings.whatsapp_cloud_template_name or ""))
            and bool(_TEMPLATE_LANGUAGE.fullmatch(self.settings.whatsapp_cloud_template_language))
        )

    def status(self) -> dict:
        if not self.settings.whatsapp_cloud_enabled:
            return {"state": "off", "provider": "meta_cloud_api", "error": None, "session": False, "test_double": False}
        if not self._valid_configuration():
            missing = self.missing()
            error = ("missing configuration: " + ", ".join(missing)) if missing else "invalid Cloud API configuration"
            return {"state": "unavailable", "provider": "meta_cloud_api", "error": error, "session": False, "test_double": False}
        return {
            "state": "ready",
            "provider": "meta_cloud_api",
            "error": None,
            "note": "configuration is present; Meta delivery is confirmed only by webhook status",
            "session": False,
            "test_double": False,
        }

    def ready(self) -> bool:
        return self._valid_configuration()

    def start(self) -> None:
        return None

    def stop(self) -> None:
        return None

    def running(self) -> bool:
        return False

    def logout(self) -> None:
        return None

    def verify_token(self, token: str | None) -> bool:
        expected = self.settings.whatsapp_cloud_verify_token or ""
        return bool(expected and token is not None and hmac.compare_digest(token.encode(), expected.encode()))

    def verify_signature(self, body: bytes, signature: str | None) -> bool:
        secret = self.settings.whatsapp_cloud_app_secret
        if not secret or not signature or not signature.startswith("sha256="):
            return False
        supplied = signature[7:]
        if not re.fullmatch(r"[0-9a-fA-F]{64}", supplied):
            return False
        expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(supplied.lower(), expected)

    def record_status(self, message_id: str, status: str) -> None:
        if message_id and status in ("sent", "delivered", "read", "failed"):
            self._statuses[message_id] = status

    def acks(self, ids: list[str]) -> dict[str, str]:
        return {message_id: self._statuses[message_id] for message_id in ids if message_id in self._statuses}

    def _url(self, endpoint: str) -> str:
        version = self.settings.whatsapp_cloud_api_version
        phone_number_id = self.settings.whatsapp_cloud_phone_number_id or ""
        return f"https://graph.facebook.com/{version}/{phone_number_id}/{endpoint}"

    def _request(self, endpoint: str, data: bytes, content_type: str) -> tuple[int | None, dict, str | None]:
        if not self.ready():
            return None, {}, "WhatsApp Cloud API is not configured"
        request = urllib.request.Request(
            self._url(endpoint),
            data=data,
            headers={
                "Authorization": f"Bearer {self.settings.whatsapp_cloud_access_token}",
                "Content-Type": content_type,
            },
            method="POST",
        )
        try:
            with self.opener(request, timeout=self.timeout) as response:
                status = int(response.status)
                raw = response.read(1_000_000)
        except urllib.error.HTTPError as exc:
            status = exc.code
            raw = exc.read(1_000_000)
        except (OSError, TimeoutError, ValueError) as exc:
            return None, {}, f"Meta WhatsApp API request failed ({type(exc).__name__})"
        try:
            payload = json.loads(raw.decode("utf-8")) if raw else {}
        except (UnicodeDecodeError, json.JSONDecodeError):
            payload = {}
        if status < 200 or status >= 300:
            api_error = payload.get("error") if isinstance(payload, dict) else None
            code = api_error.get("code") if isinstance(api_error, dict) else None
            suffix = f" (Meta error {code})" if code is not None else ""
            return status, payload if isinstance(payload, dict) else {}, f"Meta WhatsApp API HTTP {status}{suffix}"
        return status, payload if isinstance(payload, dict) else {}, None

    def _upload_image(self, image: bytes) -> tuple[str | None, str | None]:
        if not image or len(image) > _MAX_IMAGE_BYTES or not image.startswith(b"\xff\xd8\xff"):
            return None, "visitor image must be a JPEG no larger than 5 MB"
        boundary = "----shs-" + secrets.token_hex(16)
        parts = [
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"messaging_product\"\r\n\r\nwhatsapp\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"type\"\r\n\r\nimage/jpeg\r\n".encode(),
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"visitor.jpg\"\r\n"
            "Content-Type: image/jpeg\r\n\r\n".encode(),
            image,
            f"\r\n--{boundary}--\r\n".encode(),
        ]
        _status, response, error = self._request("media", b"".join(parts), f"multipart/form-data; boundary={boundary}")
        media_id = response.get("id") if response else None
        return (str(media_id), None) if not error and media_id else (None, error or "Meta did not return an uploaded image ID")

    @staticmethod
    def _template_data(buttons: dict) -> tuple[list[str] | None, str | None]:
        if not isinstance(buttons, dict):
            return None, "button payload is invalid"
        data = buttons.get("template_data")
        if not isinstance(data, dict):
            return None, "template message details are missing"
        keys = ("subject", "request_id", "date_line", "status")
        values = [data.get(key) for key in keys]
        if any(not isinstance(value, str) or not value.strip() or len(value) > 1024 for value in values):
            return None, "template message details are invalid"
        if any("\r" in value or "\n" in value for value in values):
            return None, "template message details must each be a single line"
        return values, None

    def send(self, to: str, text: str, image: bytes | None = None, buttons: dict | None = None) -> SendResult:
        if not self.ready():
            missing = ", ".join(self.missing()) or "invalid Cloud API configuration"
            return SendResult(False, error=f"WhatsApp Cloud API is not ready ({missing})")
        recipient = re.sub(r"\D", "", to if isinstance(to, str) else "")
        if not 8 <= len(recipient) <= 15:
            return SendResult(False, error="administrator WhatsApp number must include its country code")
        if buttons is None:
            payload = {
                "messaging_product": "whatsapp",
                "recipient_type": "individual",
                "to": recipient,
                "type": "text",
                "text": {"preview_url": False, "body": (text or "")[:4096]},
            }
            return self._send_message(payload)

        if not isinstance(buttons, dict):
            return SendResult(False, error="both signed APPROVE and DENY button payloads are required")
        approve, deny = buttons.get("approve"), buttons.get("deny")
        if not isinstance(approve, str) or not approve or len(approve) > 256 or not isinstance(deny, str) or not deny or len(deny) > 256:
            return SendResult(False, error="both signed APPROVE and DENY button payloads are required")
        template_values, error = self._template_data(buttons)
        if error:
            return SendResult(False, error=error)
        if image is None:
            return SendResult(False, error="the approved Cloud API request template requires a visitor image")
        media_id, error = self._upload_image(image)
        if error:
            return SendResult(False, error=error)
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": recipient,
            "type": "template",
            "template": {
                "name": self.settings.whatsapp_cloud_template_name,
                "language": {"code": self.settings.whatsapp_cloud_template_language},
                "components": [
                    {"type": "header", "parameters": [{"type": "image", "image": {"id": media_id}}]},
                    {"type": "body", "parameters": [{"type": "text", "text": value} for value in template_values]},
                    {"type": "button", "sub_type": "quick_reply", "index": "0",
                     "parameters": [{"type": "payload", "payload": approve}]},
                    {"type": "button", "sub_type": "quick_reply", "index": "1",
                     "parameters": [{"type": "payload", "payload": deny}]},
                ],
            },
        }
        return self._send_message(payload)

    def _send_message(self, payload: dict) -> SendResult:
        _status, response, error = self._request("messages", json.dumps(payload).encode("utf-8"), "application/json")
        messages = response.get("messages") if response else None
        message_id = messages[0].get("id") if isinstance(messages, list) and messages and isinstance(messages[0], dict) else None
        if error or not message_id:
            return SendResult(False, error=error or "Meta accepted no message ID; delivery is unconfirmed")
        return SendResult(True, ref=str(message_id)[:200])
