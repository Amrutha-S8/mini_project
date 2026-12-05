"""Message providers: MSG91 SMS (Flow API v5) and Email (SMTP). Standard library only.

MSG91: POST https://control.msg91.com/api/v5/flow with the `authkey` header and a JSON body
    {"template_id": ..., "short_url": "0", "recipients": [{"mobiles": "919812345678", "<var>": "..."}]}
A success answer is {"type": "success", "message": "<request id>"}: that means MSG91 accepted (submitted) it, NOT that
it was delivered. Delivery arrives later as a delivery report (DLR) on the webhook URL configured in the MSG91 panel:
    data=[{"requestId": "...", "report": [{"number": "...", "status": "1", "desc": "DELIVERED"}], ...}]
(format: MSG91 help "How does the requestbin work? How to check if the webhook for DLR is working?").

In India every SMS must use a DLT-approved template, and each DLT variable holds at most 30 characters. So the SMS
carries a short alert line; the full text goes by email.

Email: SMTP with STARTTLS (port 587), SSL (465) or none (local relay). An SMTP server accepting the message is reported
as "submitted": SMTP cannot confirm delivery to the inbox.

WhatsApp: Meta WhatsApp Cloud API, POST https://graph.facebook.com/<version>/<phone number id>/messages with
"Authorization: Bearer <token>" and a template message (business-initiated messages must use an approved template).
A message id (wamid...) in the answer means Meta ACCEPTED it. Sent / delivered / read / failed arrive later on the
webhook (statuses), and only those reports are shown as delivered or read.
"""

from __future__ import annotations

import json
import re
import smtplib
import socket
import ssl
import urllib.error
import urllib.request
from email.message import EmailMessage
from typing import Callable

MSG91_FLOW_URL = "https://control.msg91.com/api/v5/flow"
DLT_VAR_MAX = 30

# transport(url, json_body, headers) -> (HTTP status, response text). Tests pass a fake.
Transport = Callable[[str, dict, dict], tuple[int, str]]
# mailer(settings, message) -> None, raises smtplib / OSError errors. Tests pass a fake.
Mailer = Callable[[object, EmailMessage], None]


def msg91_transport(url: str, body: dict, headers: dict) -> tuple[int, str]:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={**headers, "Content-Type": "application/json", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, resp.read(2000).decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.code, e.read(2000).decode(errors="replace")


def smtp_send(s, msg: EmailMessage) -> None:
    ctx = ssl.create_default_context()
    if s.smtp_security == "ssl":
        server: smtplib.SMTP = smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=20, context=ctx)
    else:
        server = smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=20)
    try:
        if s.smtp_security == "starttls":
            server.starttls(context=ctx)
        if s.smtp_user:
            server.login(s.smtp_user, s.smtp_password or "")
        server.send_message(msg)
    finally:
        try:
            server.quit()
        except Exception:
            pass


def smtp_check(s) -> None:
    """Connect and log in without sending anything (Advanced > Check connection)."""
    ctx = ssl.create_default_context()
    server = (smtplib.SMTP_SSL(s.smtp_host, s.smtp_port, timeout=15, context=ctx) if s.smtp_security == "ssl"
              else smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=15))
    try:
        if s.smtp_security == "starttls":
            server.starttls(context=ctx)
        if s.smtp_user:
            server.login(s.smtp_user, s.smtp_password or "")
    finally:
        try:
            server.quit()
        except Exception:
            pass


class SendResult:
    """ok: the provider accepted (submitted) it. retry_safe: it certainly never reached the provider."""

    def __init__(self, ok: bool, ref: str | None = None, error: str | None = None, retry_safe: bool = False):
        self.ok, self.ref, self.error, self.retry_safe = ok, ref, error, retry_safe


def _never_reached(e: BaseException) -> bool:
    reason = getattr(e, "reason", e)
    if isinstance(reason, (TimeoutError, socket.timeout)) or "timed out" in str(reason).lower():
        return False  # may have been received: a retry could send it twice
    return isinstance(reason, (ConnectionRefusedError, socket.gaierror, ConnectionResetError))


MSG91_HINTS = (
    ("authentication", "MSG91 rejected the auth key (check the key in MSG91 panel > Authkey)"),
    ("authkey", "MSG91 rejected the auth key (check the key in MSG91 panel > Authkey)"),
    ("ip", "MSG91 blocked this computer's IP address (MSG91 panel > Authkey > IP security / whitelist)"),
    ("template", "the MSG91 template ID is wrong or the template is not approved (DLT)"),
    ("flow", "the MSG91 template ID is wrong or the template is not approved (DLT)"),
    ("mobile", "the phone number was refused: use the country code, e.g. +91 98123 45678"),
    ("balance", "the MSG91 account has no SMS balance"),
    ("credit", "the MSG91 account has no SMS balance"),
)


def explain_msg91(message: str) -> str:
    low = (message or "").lower()
    for word, hint in MSG91_HINTS:
        if word in low:
            return f"{hint} (MSG91: {message[:120]})"
    return f"MSG91 refused the message: {message[:160]}" if message else "MSG91 refused the message"


def dlt_value(v: str) -> str:
    v = " ".join(str(v or "").split())
    return v if len(v) <= DLT_VAR_MAX else v[: DLT_VAR_MAX - 1] + "…"


def send_sms(transport: Transport, s, phone: str, template_id: str, variables: dict) -> SendResult:
    recipient = {"mobiles": phone.lstrip("+"), **{k: dlt_value(v) for k, v in variables.items()}}
    body = {"template_id": template_id, "short_url": "0", "recipients": [recipient]}
    if s.msg91_sender:
        body["sender"] = s.msg91_sender
    try:
        status, text = transport(MSG91_FLOW_URL, body, {"authkey": s.msg91_authkey})
    except Exception as e:  # network
        return SendResult(False, error=f"MSG91 could not be reached ({type(getattr(e, 'reason', e)).__name__})", retry_safe=_never_reached(e))
    try:
        info = json.loads(text)
    except (TypeError, ValueError):
        info = {}
    if 200 <= status < 300 and str(info.get("type", "")).lower() == "success":
        ref = str(info.get("message") or info.get("request_id") or "")[:64] or None
        return SendResult(True, ref=ref)
    if status in (429, 502, 503, 504):
        return SendResult(False, error=f"MSG91 is busy or unavailable (HTTP {status})", retry_safe=True)
    msg = str(info.get("message") or info.get("msg") or text or "")[:200]
    return SendResult(False, error=f"HTTP {status}: {explain_msg91(msg)}" if status >= 300 else explain_msg91(msg))


def send_email(mailer: Mailer, s, to: str, subject: str, text: str) -> SendResult:
    msg = EmailMessage()
    msg["From"], msg["To"], msg["Subject"] = s.smtp_from, to, subject
    msg.set_content(text)
    try:
        mailer(s, msg)
    except smtplib.SMTPAuthenticationError:
        return SendResult(False, error="the mail server rejected the SMTP user name or password")
    except smtplib.SMTPRecipientsRefused:
        return SendResult(False, error="the mail server refused the homeowner email address")
    except smtplib.SMTPSenderRefused:
        return SendResult(False, error="the mail server refused the sender email address")
    except (ConnectionRefusedError, socket.gaierror) as e:
        return SendResult(False, error=f"the mail server could not be reached ({type(e).__name__})", retry_safe=True)
    except (TimeoutError, socket.timeout):
        return SendResult(False, error="the mail server did not answer in time (check the SMTP server and port)")
    except smtplib.SMTPException as e:
        return SendResult(False, error=f"the mail server refused the email ({type(e).__name__})")
    except OSError as e:
        return SendResult(False, error=f"the mail server could not be reached (check the SMTP server, port and internet connection; {type(e).__name__})")
    return SendResult(True)


# MSG91 delivery report status codes: 1 delivered; failed: 2 failed, 9 NDNC, 16 rejected, 17 blocked, 25/26 rejected
DLR_DELIVERED = {"1"}
DLR_FAILED = {"2", "9", "16", "17", "25", "26"}


def parse_dlr(raw) -> list[tuple[str, str, str]]:
    """[(request id, 'delivered' | 'failed' | 'pending', description)] from a MSG91 delivery report (form field `data`
    holding a JSON array, or the JSON body itself)."""
    if isinstance(raw, (bytes, str)):
        try:
            raw = json.loads(raw)
        except (TypeError, ValueError):
            return []
    if isinstance(raw, dict):
        raw = raw.get("data", raw)
        if isinstance(raw, str):
            return parse_dlr(raw)
        raw = [raw]
    out = []
    for item in raw if isinstance(raw, list) else []:
        if not isinstance(item, dict):
            continue
        rid = str(item.get("requestId") or item.get("request_id") or "")[:64]
        for r in item.get("report") or [item]:
            if not isinstance(r, dict):
                continue
            code, desc = str(r.get("status", "")).strip(), str(r.get("desc") or r.get("description") or "")[:80]
            up = desc.upper()
            st = ("delivered" if code in DLR_DELIVERED or up == "DELIVERED" else
                  "failed" if code in DLR_FAILED or any(w in up for w in ("FAIL", "REJECT", "BLOCK", "NDNC", "UNDELIV")) else "pending")
            if rid:
                out.append((rid, st, desc or code))
    return out


# ---------------------------------------------------------------- WhatsApp: Meta WhatsApp Cloud API
WHATSAPP_GRAPH = "https://graph.facebook.com"
json_transport = msg91_transport  # the same JSON POST (URL, body, headers) -> (HTTP status, text)

# Meta error codes (https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes) -> what to do
WHATSAPP_HINTS = {
    190: "the WhatsApp access token is invalid or expired (Meta's temporary test token lasts about a day: create a new one, "
         "or a permanent system user token)",
    10: "the WhatsApp access token lacks permission (it needs whatsapp_business_messaging)",
    200: "the WhatsApp access token lacks permission (it needs whatsapp_business_messaging)",
    100: "Meta refused a value: check the phone number ID, the template name and its language code",
    131030: "your phone number is not in the test number's recipient list (WhatsApp > API Setup > To: add and verify your number)",
    131026: "WhatsApp could not deliver to this number (is WhatsApp installed on it, and the number written with the country code?)",
    133010: "the sending number is not registered with the Cloud API (WhatsApp > API Setup)",
    132001: "the WhatsApp template does not exist in this language, or is not approved yet (WhatsApp Manager > Message templates)",
    132000: "the template's number of variables does not match: a custom template needs exactly {{1}} name, {{2}} alert, {{3}} time",
    132005: "the alert text is too long for the template",
    132007: "the template text breaks WhatsApp's rules (edit the template)",
    132012: "a template variable has the wrong format (it must be text)",
    131009: "Meta refused a value in the message (check the template variables)",
    131047: "more than 24 hours since your last reply to this number: only approved templates can be sent",
    131051: "WhatsApp does not support this message type",
    368: "the WhatsApp account is temporarily blocked for policy violations (WhatsApp Manager)",
    131031: "the WhatsApp business account is locked (WhatsApp Manager)",
    131042: "there is a payment problem on the WhatsApp business account (add a payment method in WhatsApp Manager)",
}
WHATSAPP_RETRY = {4, 80007, 130429, 131048, 131056, 131000, 1, 2}  # rate limits / temporary Meta errors: refused, so a retry cannot duplicate


def explain_whatsapp(code, message: str) -> str:
    hint = WHATSAPP_HINTS.get(code) if isinstance(code, int) else None
    tail = f"(Meta {code}: {message[:120]})" if message else f"(Meta {code})"
    return f"{hint} {tail}" if hint else f"WhatsApp refused the message {tail}"


def send_whatsapp(transport: Transport, s, phone: str, variables: dict) -> SendResult:
    """One template message. Meta's message id means ACCEPTED, not delivered: delivery comes later by webhook."""
    template: dict = {"name": s.whatsapp_template, "language": {"code": s.whatsapp_language}}
    if s.whatsapp_template != "hello_world":  # Meta's sample template has no variables
        template["components"] = [{"type": "body", "parameters": [
            {"type": "text", "text": " ".join(str(variables.get(k) or "-").split())[:300]} for k in ("name", "alert", "time")]}]
    body = {"messaging_product": "whatsapp", "recipient_type": "individual", "to": re.sub(r"\D", "", phone), "type": "template", "template": template}
    url = f"{WHATSAPP_GRAPH}/{s.whatsapp_api_version}/{s.whatsapp_phone_number_id}/messages"
    try:
        status, text = transport(url, body, {"Authorization": f"Bearer {s.whatsapp_token}"})
    except Exception as e:  # network
        return SendResult(False, error=f"Meta (WhatsApp) could not be reached ({type(getattr(e, 'reason', e)).__name__})", retry_safe=_never_reached(e))
    try:
        info = json.loads(text)
    except (TypeError, ValueError):
        info = {}
    msgs = info.get("messages") if isinstance(info, dict) else None
    if 200 <= status < 300 and isinstance(msgs, list) and msgs and isinstance(msgs[0], dict) and msgs[0].get("id"):
        return SendResult(True, ref=str(msgs[0]["id"])[:120])
    err = info.get("error") if isinstance(info, dict) and isinstance(info.get("error"), dict) else {}
    code = err.get("code")
    data = err.get("error_data") if isinstance(err.get("error_data"), dict) else {}
    detail = str(data.get("details") or err.get("message") or ("" if err else text) or "")[:200]
    if status in (429, 500, 502, 503, 504) or code in WHATSAPP_RETRY:
        return SendResult(False, error=f"WhatsApp is busy or limited ({explain_whatsapp(code, detail) if code else f'HTTP {status}'})", retry_safe=True)
    return SendResult(False, error=f"HTTP {status}: {explain_whatsapp(code, detail)}" if code is not None else f"HTTP {status}: WhatsApp refused the message ({detail[:120]})")


def whatsapp_signature_ok(app_secret: str, raw: bytes, header: str | None) -> bool:
    import hashlib
    import hmac

    if not header or not header.startswith("sha256="):
        return False
    want = hmac.new(app_secret.encode(), raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(want, header[7:])


def parse_whatsapp_statuses(raw) -> list[tuple[str, str, str]]:
    """[(message id, 'sent' | 'delivered' | 'read' | 'failed', description)] from a Cloud API webhook body."""
    if isinstance(raw, (bytes, str)):
        try:
            raw = json.loads(raw)
        except (TypeError, ValueError):
            return []
    out = []
    for entry in (raw or {}).get("entry") or [] if isinstance(raw, dict) else []:
        for ch in (entry or {}).get("changes") or [] if isinstance(entry, dict) else []:
            value = (ch or {}).get("value") if isinstance(ch, dict) else None
            for st in (value or {}).get("statuses") or [] if isinstance(value, dict) else []:
                if not isinstance(st, dict) or not st.get("id"):
                    continue
                state = str(st.get("status") or "").lower()
                if state not in ("sent", "delivered", "read", "failed"):
                    continue
                desc = state
                errs = st.get("errors")
                if state == "failed" and isinstance(errs, list) and errs and isinstance(errs[0], dict):
                    e = errs[0]
                    desc = explain_whatsapp(e.get("code"), str((e.get("error_data") or {}).get("details") or e.get("message") or e.get("title") or ""))
                out.append((str(st["id"])[:120], state, desc[:300]))
    return out
