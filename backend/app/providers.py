"""SMS provider: TextBee (https://textbee.dev). Standard library only. WhatsApp is in whatsapp.py.

TextBee turns an Android phone with the TextBee app into an SMS gateway: the message leaves from the phone's own SIM.
From TextBee's documentation (API reference, "Send an SMS with the API", "Message history and polling"):

  base URL   https://api.textbee.dev/api/v1, every request with the header  x-api-key: <API key from the dashboard>
  send       POST /gateway/send-sms  {"recipients": ["+919812345678"], "message": "...", "deviceId": "<optional>"}
             The answer carries an smsBatchId. A 2xx answer means TextBee ACCEPTED the message, not that the phone
             sent it (TextBee says so itself).
  status     GET /gateway/messages?smsBatchId=<id>  statuses: pending, dispatched, sent, delivered, failed, unknown
  devices    GET /gateway/devices  the phones registered on the account

The phone needs internet (and the TextBee app running) to receive the message from TextBee; without it the message
waits at TextBee as pending. Errors are explained in plain words; the API key never appears in a message.
"""

from __future__ import annotations

import json
import socket
import urllib.error
import urllib.parse
import urllib.request
from typing import Callable

TEXTBEE_BASE_URL = "https://api.textbee.dev/api/v1"
SMS_MAX = 800  # long alerts are cut (several SMS parts at most; keeps approval URLs intact)

# transport(method, url, json body or None, headers) -> (HTTP status, response text). Tests pass a fake.
Transport = Callable[[str, str, "dict | None", dict], tuple[int, str]]


def http_transport(method: str, url: str, body: dict | None, headers: dict) -> tuple[int, str]:
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, method=method,
                                 headers={**headers, "Content-Type": "application/json", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return resp.status, resp.read(20000).decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read(4000).decode(errors="replace")


class SendResult:
    """ok: the provider accepted (submitted) it. retry_safe: it certainly never reached the provider, or the provider
    refused it only for now (busy, rate limit, not connected), so sending it again cannot make a duplicate."""

    def __init__(self, ok: bool, ref: str | None = None, error: str | None = None, retry_safe: bool = False):
        self.ok, self.ref, self.error, self.retry_safe = ok, ref, error, retry_safe


def _never_reached(e: BaseException) -> bool:
    reason = getattr(e, "reason", e)
    if isinstance(reason, (TimeoutError, socket.timeout)) or "timed out" in str(reason).lower():
        return False  # may have been received: a retry could send it twice
    if isinstance(reason, (ConnectionRefusedError, socket.gaierror, ConnectionResetError)):
        return True
    # Windows / Linux "network is unreachable" / "no route to host": the request never left this computer
    return isinstance(reason, OSError) and getattr(reason, "errno", None) in (51, 65, 101, 113, 10050, 10051, 10065)


def _json(text: str):
    try:
        return json.loads(text)
    except (TypeError, ValueError):
        return None


def _find(obj, key: str, depth: int = 0):
    """The first value of `key` anywhere in a JSON answer (TextBee wraps answers in {"data": ...})."""
    if depth > 4:
        return None
    if isinstance(obj, dict):
        if key in obj:
            return obj[key]
        for v in obj.values():
            r = _find(v, key, depth + 1)
            if r is not None:
                return r
    elif isinstance(obj, list):
        for v in obj:
            r = _find(v, key, depth + 1)
            if r is not None:
                return r
    return None


def _message(info, text: str) -> str:
    m = _find(info, "message") if info is not None else None
    if isinstance(m, list):
        m = "; ".join(str(x) for x in m)
    return " ".join(str(m or _find(info, "error") or text or "").split())[:200]


def explain_textbee(status: int, message: str, device_id: str | None) -> str:
    low = (message or "").lower()
    if status in (401, 403) or "api key" in low or "apikey" in low or "unauthorized" in low:
        return "TextBee rejected the API key (create a new key in the TextBee dashboard and save it again)"
    if "verify" in low and "email" in low:
        return "TextBee: verify the email address of your TextBee account first (TextBee refuses SMS until then)"
    if "device" in low or status == 404:
        if device_id:
            return ("TextBee device not available: check the device ID, and that the TextBee app on the Android phone is "
                    f"signed in, enabled and online (TextBee: {message[:120]})")
        return f"No TextBee device is available: register the Android phone in the TextBee app (TextBee: {message[:120]})"
    if "recipient" in low or "phone" in low or "number" in low:
        return f"TextBee refused the phone number: use the country code, e.g. +91 98123 45678 (TextBee: {message[:120]})"
    if "limit" in low or "quota" in low or "plan" in low:
        return f"TextBee: the account's SMS limit is reached (TextBee: {message[:120]})"
    return f"TextBee refused the message: {message[:160]}" if message else f"TextBee refused the message (HTTP {status})"


def _headers(s) -> dict:
    return {"x-api-key": s.textbee_api_key or ""}


def _base(s) -> str:
    return (getattr(s, "textbee_base_url", None) or TEXTBEE_BASE_URL).rstrip("/")


def send_sms(transport: Transport, s, phone: str, message: str) -> SendResult:
    """One SMS through TextBee. The smsBatchId in the answer is kept to follow delivery; accepted is not delivered."""
    text = str(message or "").strip()[:SMS_MAX]
    body: dict = {"recipients": [phone], "message": text}
    if s.textbee_device_id:
        body["deviceId"] = s.textbee_device_id
    try:
        status, raw = transport("POST", f"{_base(s)}/gateway/send-sms", body, _headers(s))
    except Exception as e:  # network
        safe = _never_reached(e)
        return SendResult(False, error=f"TextBee could not be reached ({'no internet connection' if safe else type(getattr(e, 'reason', e)).__name__})",
                          retry_safe=safe)
    info = _json(raw)
    if 200 <= status < 300 and _find(info, "success") is not False:
        ref = _find(info, "smsBatchId")
        return SendResult(True, ref=str(ref)[:80] if ref else None)
    if status == 429:
        return SendResult(False, error="TextBee: too many requests right now (rate limit); trying again later", retry_safe=True)
    if status in (502, 503, 504):
        return SendResult(False, error=f"TextBee is busy or unavailable (HTTP {status})", retry_safe=True)
    return SendResult(False, error=f"HTTP {status}: {explain_textbee(status, _message(info, raw), s.textbee_device_id)}")


# TextBee message statuses -> what notify.py shows. pending / dispatched: at TextBee or on its way to the phone.
TEXTBEE_STATES = {"pending": "submitted", "dispatched": "dispatched", "sent": "sent", "delivered": "delivered", "failed": "failed",
                  "unknown": "unknown"}


def sms_status(transport: Transport, s, batch_id: str) -> tuple[str | None, str | None]:
    """(state, error text) for one batch from GET /gateway/messages?smsBatchId=. (None, "unreachable") without an answer
    (no internet), (None, None) when the answer says nothing usable yet."""
    url = f"{_base(s)}/gateway/messages?" + urllib.parse.urlencode({"smsBatchId": batch_id, "direction": "sent"})
    try:
        status, raw = transport("GET", url, None, _headers(s))
    except Exception:
        return None, "unreachable"
    if not 200 <= status < 300:
        return None, None
    info = _json(raw)
    st = str(_find(info, "status") or "").lower()
    if st not in TEXTBEE_STATES:
        return None, None
    err = _find(info, "errorMessage") or _find(info, "error")
    return TEXTBEE_STATES[st], (" ".join(str(err).split())[:200] if err and st == "failed" else None)


def check_devices(transport: Transport, s) -> dict:
    """Settings > Check TextBee: is the key accepted, and is the phone registered (and, when TextBee says, enabled)?"""
    if not s.textbee_api_key:
        return {"ok": False, "status": "DISCONNECTED", "detail": "TextBee API key missing"}
    try:
        status, raw = transport("GET", f"{_base(s)}/gateway/devices", None, _headers(s))
    except Exception as e:
        return {"ok": False, "status": "ERROR", "detail": "TextBee could not be reached (" + ("no internet connection" if _never_reached(e) else type(getattr(e, "reason", e)).__name__) + ")"}
    info = _json(raw)
    if not 200 <= status < 300:
        return {"ok": False, "status": "ERROR", "detail": explain_textbee(status, _message(info, raw), s.textbee_device_id)}
    data = info.get("data", info) if isinstance(info, dict) else info
    devices = [d for d in (data if isinstance(data, list) else []) if isinstance(d, dict)]
    if not devices:
        return {"ok": False, "status": "ERROR", "devices": 0, "device_list": [],
                "detail": "The API key works, but no Android phone is registered: sign in to the TextBee app on the phone"}
    device_list = []
    for d in devices[:10]:
        dname = " ".join(str(x) for x in (d.get("brand"), d.get("model")) if x) or d.get("name") or "Android phone"
        dseen = next((d[k] for k in ("lastHeartbeat", "heartbeatAt", "lastSeen", "updatedAt") if d.get(k)), None)
        did = str(d.get("_id") or d.get("id") or "")
        device_list.append({
            "name": str(dname)[:60],
            "enabled": d.get("enabled"),
            "id_tail": did[-4:] if len(did) >= 4 else None,
            "last_seen": str(dseen)[:40] if dseen else None,
        })
    pick = devices[0]
    if s.textbee_device_id:
        pick = next((d for d in devices if s.textbee_device_id in (str(d.get("_id")), str(d.get("id")))), None)
        if pick is None:
            return {"ok": False, "status": "ERROR", "devices": len(devices), "device_list": device_list,
                    "detail": "The API key works, but TEXTBEE_DEVICE_ID is not one of your registered phones"}
    enabled = pick.get("enabled")
    seen = next((pick[k] for k in ("lastHeartbeat", "heartbeatAt", "lastSeen", "updatedAt") if pick.get(k)), None)
    name = " ".join(str(x) for x in (pick.get("brand"), pick.get("model")) if x) or pick.get("name") or "Android phone"
    ok = enabled is not False
    out = {"ok": ok, "status": "CONNECTED" if ok else "ERROR", "devices": len(devices), "device_list": device_list,
           "device": str(name)[:60], "enabled": enabled, "last_seen": str(seen)[:40] if seen else None}
    out["detail"] = (f"Connected: {out['device']}" + (f", last seen {out['last_seen']}" if out["last_seen"] else "")
                     if ok else f"{out['device']} is disabled in TextBee: enable it in the TextBee app")
    return out
