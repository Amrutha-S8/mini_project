"""Why are messages not arriving? Checks the Twilio set-up step by step, with real Twilio API reads.

Read only: it never sends a message. Each check is OK / PROBLEM / WARN / INFO with a plain-language fix.
Credentials are never returned; numbers are masked.
"""

from __future__ import annotations

import json
import re
import urllib.parse

from .notify import explain

E164 = re.compile(r"^\+[1-9]\d{7,14}$")
SANDBOX_WA = "+14155238886"


def _mask(n: str | None) -> str:
    return (n[:3] + "•" * max(0, len(n) - 6) + n[-3:]) if n else "not set"


def diagnose(s, transport, db) -> dict:
    checks: list[dict] = []

    def add(name: str, level: str, text: str) -> None:
        checks.append({"name": name, "level": level, "text": text})

    sid, tok = s.twilio_account_sid or "", s.twilio_auth_token or ""
    # 1. local values
    if not sid or not tok:
        add("Twilio account", "PROBLEM", "TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are not set, so nothing is sent: every alert is recorded as "
            "'not configured'. Enter them in Settings > WhatsApp / SMS > Configure (Twilio Console > Account info).")
    elif not re.fullmatch(r"AC[0-9a-f]{32}", sid) or not re.fullmatch(r"[0-9a-f]{32}", tok):
        add("Twilio account", "PROBLEM", "the Account SID must be AC + 32 hex characters and the Auth Token 32 hex characters "
            "(an API Key SID 'SK…' does not work here).")
    phone = s.homeowner_phone
    if not phone:
        add("Homeowner number", "PROBLEM", "HOMEOWNER_PHONE is not set: there is nobody to send alerts to.")
    elif not E164.match(phone):
        add("Homeowner number", "PROBLEM", f"{_mask(phone)} is not in international format: use + and the country code, e.g. +919812345678.")
    else:
        add("Homeowner number", "OK", f"{_mask(phone)}")
    for name, v in (("SMS sender", s.twilio_sms_from), ("WhatsApp sender", s.twilio_whatsapp_from)):
        if v and not E164.match(v):
            add(name, "PROBLEM", f"{_mask(v)} is not an international number (+ and country code, no spaces).")
    if not s.twilio_sms_from and not s.twilio_whatsapp_from:
        add("Senders", "PROBLEM", "neither TWILIO_SMS_FROM nor TWILIO_WHATSAPP_FROM is set.")
    mode = getattr(s, "notify_channel", "whatsapp_then_sms")
    if mode == "sms" and not s.twilio_sms_from:
        add("Channel", "PROBLEM", "alerts are set to SMS only, but no SMS sender is set.")
    if mode == "whatsapp" and not s.twilio_whatsapp_from:
        add("Channel", "PROBLEM", "alerts are set to WhatsApp only, but no WhatsApp sender is set.")
    if not s.public_base_url:
        add("Delivery reports", "INFO", "no SHS_PUBLIC_BASE_URL: Twilio cannot call back, so the app asks Twilio for each message's status for up to "
            "90 s instead. 'Delivered' is shown only when Twilio reports it.")
    if any(c["level"] == "PROBLEM" for c in checks if c["name"] == "Twilio account"):
        return {"checks": checks, "online": False}

    base = f"https://api.twilio.com/2010-04-01/Accounts/{sid}"

    def get(path: str) -> tuple[int, dict]:
        try:
            st, body = transport(base + path, None, (sid, tok))
        except Exception as e:  # network
            return 0, {"error": type(e).__name__}
        try:
            return st, json.loads(body)
        except ValueError:
            return st, {}

    # 2. credentials and account type
    st, acct = get(".json")
    if st == 0:
        add("Twilio account", "PROBLEM", "api.twilio.com could not be reached from this computer (no internet, firewall or proxy). "
            "Nothing can be sent until it can.")
        return {"checks": checks, "online": False}
    if st == 401:
        add("Twilio account", "PROBLEM", "Twilio rejected the Account SID / Auth Token (error 20003). Copy both again from the Twilio Console; "
            "a regenerated token replaces the old one.")
        return {"checks": checks, "online": True}
    if st != 200:
        add("Twilio account", "PROBLEM", f"Twilio answered HTTP {st} for the account.")
        return {"checks": checks, "online": True}
    trial = str(acct.get("type", "")).lower() == "trial"
    status = str(acct.get("status", ""))
    add("Twilio account", "OK" if status == "active" else "PROBLEM",
        f"credentials accepted · account {status or '?'} · {'TRIAL' if trial else 'paid'} account")
    if trial and phone:
        q = urllib.parse.urlencode({"PhoneNumber": phone})
        st2, ids = get(f"/OutgoingCallerIds.json?{q}")
        verified = st2 == 200 and bool(ids.get("outgoing_caller_ids"))
        add("Trial account", "OK" if verified else "PROBLEM",
            "the homeowner number is a verified caller ID, so the trial account may send SMS to it" if verified else
            "trial accounts can only send SMS to verified numbers, and this homeowner number is not verified (Twilio error 21608). "
            "Verify it in Twilio Console > Phone Numbers > Verified Caller IDs, or upgrade the account.")
    # 3. SMS sender belongs to the account and can send SMS
    if s.twilio_sms_from and E164.match(s.twilio_sms_from):
        q = urllib.parse.urlencode({"PhoneNumber": s.twilio_sms_from})
        st3, nums = get(f"/IncomingPhoneNumbers.json?{q}")
        found = (nums.get("incoming_phone_numbers") or []) if st3 == 200 else []
        if not found:
            add("SMS sender", "PROBLEM", f"{_mask(s.twilio_sms_from)} is not a phone number in this Twilio account (error 21606/21659). "
                "Use a number from Twilio Console > Phone Numbers > Active numbers.")
        elif not (found[0].get("capabilities") or {}).get("sms"):
            add("SMS sender", "PROBLEM", f"{_mask(s.twilio_sms_from)} cannot send SMS (its capabilities have no SMS).")
        else:
            add("SMS sender", "OK", f"{_mask(s.twilio_sms_from)} belongs to this account and can send SMS")
    # 4. WhatsApp sender
    wa = s.twilio_whatsapp_from
    if wa:
        if wa == SANDBOX_WA:
            add("WhatsApp sender", "WARN", "this is the Twilio WhatsApp SANDBOX number. It only delivers to phones that joined it: from the "
                "homeowner's WhatsApp, send 'join <your sandbox code>' (Twilio Console > Messaging > Try it out > WhatsApp) to +1 415 523 8886. "
                "The join expires after 72 hours without messages.")
        else:
            add("WhatsApp sender", "INFO", f"{_mask(wa)}: must be an approved WhatsApp sender in this Twilio account.")
        if not s.twilio_whatsapp_content_sid:
            add("WhatsApp template", "WARN", "no approved template (TWILIO_WHATSAPP_CONTENT_SID). WhatsApp then only delivers alerts within 24 hours "
                "of the homeowner's last message to the sender (error 63016). Send any message to the sender to open the window, or set a template.")
    # 5. what happened to the last messages Twilio has for the homeowner
    if phone and E164.match(phone):
        for ch, to in (("SMS", phone), ("WhatsApp", f"whatsapp:{phone}")):
            q = urllib.parse.urlencode({"To": to, "PageSize": 3})
            st4, msgs = get(f"/Messages.json?{q}")
            items = msgs.get("messages") or [] if st4 == 200 else []
            if not items:
                add(f"Recent {ch}", "INFO", f"Twilio has no {ch} messages to the homeowner number.")
                continue
            m = items[0]
            code = m.get("error_code")
            why = explain(code)
            ok = str(m.get("status")) in ("delivered", "read")
            add(f"Recent {ch}", "OK" if ok else ("PROBLEM" if code else "INFO"),
                f"latest: {m.get('status')}" + (f", error {code}" if code else "") + (f": {why}" if why else "")
                + f" ({str(m.get('date_created') or '')[:25]})")
    return {"checks": checks, "online": True}
