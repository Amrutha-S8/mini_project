"""TEST DOUBLE for the TextBee API (https://api.textbee.dev/api/v1): answers like the documented endpoints, sends nothing.

  POST /gateway/send-sms         {"data": {"success": true, "smsBatchId": "..."}}
  GET  /gateway/messages?smsBatchId=   {"data": [{"status": "<pending|dispatched|sent|delivered|failed>"}]}
  GET  /gateway/devices          {"data": [...devices]}
`offline = True` makes every request fail like a computer without internet (DNS lookup fails).
"""

from __future__ import annotations

import json
import socket
import urllib.error
import urllib.parse

API_KEY = "tbk_live_9f3c2a1b7d6e5f4a3b2c1d0e"
DEVICE = "6650f1a2d6fc05ab12cd34ef"


class FakeTextBee:
    def __init__(self, *replies):
        self.replies = list(replies)  # for send-sms: (status, body dict) or an exception; default: accepted
        self.calls: list[tuple[str, str, dict | None, dict]] = []
        self.sms: list[dict] = []  # accepted messages: {"to", "text", "batch", "device"}
        self.status: dict[str, str] = {}  # batch id -> status TextBee reports
        self.devices = [{"_id": DEVICE, "brand": "samsung", "model": "SM-A146B", "enabled": True, "lastHeartbeat": "2026-11-24T10:00:00Z"}]
        self.offline = False
        self.n = 0

    def __call__(self, method, url, body, headers):
        self.calls.append((method, url, body, headers))
        if self.offline:
            raise urllib.error.URLError(socket.gaierror(11001, "getaddrinfo failed"))
        path = urllib.parse.urlparse(url).path
        if headers.get("x-api-key") != API_KEY:
            return 401, json.dumps({"message": "Unauthorized", "statusCode": 401})
        if method == "POST" and path.endswith("/gateway/send-sms"):
            r = self.replies.pop(0) if self.replies else None
            if isinstance(r, BaseException):
                raise r
            if r is not None:
                return r[0], json.dumps(r[1])
            self.n += 1
            batch = f"6743b0c1d2e3f4a5b6c7{self.n:04d}"
            self.sms.append({"to": body["recipients"][0], "text": body["message"], "batch": batch, "device": body.get("deviceId")})
            self.status.setdefault(batch, "pending")
            return 201, json.dumps({"data": {"success": True, "message": "SMS added to queue for processing", "smsBatchId": batch, "recipientCount": 1}})
        if method == "GET" and path.endswith("/gateway/messages"):
            batch = urllib.parse.parse_qs(urllib.parse.urlparse(url).query).get("smsBatchId", [""])[0]
            st = self.status.get(batch)
            return 200, json.dumps({"data": [{"smsBatchId": batch, "status": st, **({"errorMessage": "RESULT_ERROR_GENERIC_FAILURE"} if st == "failed" else {})}]
                                    if st else []})
        if method == "GET" and path.endswith("/gateway/devices"):
            return 200, json.dumps({"data": self.devices})
        return 404, json.dumps({"message": "Not Found"})
