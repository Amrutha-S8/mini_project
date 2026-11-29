"""First-run setup: answers a few questions and writes backend\\.env, so nothing has to be edited by hand.

    python scripts\\setup_wizard.py            ask (Enter keeps the current value; secrets are typed hidden)
    python scripts\\setup_wizard.py --check    exit 0 if setup was done before, 1 if not (used by start-windows.bat)

Everything is optional: with no answers the app runs on this laptop, without WhatsApp/SMS and without an AI model.
Secrets are only written to backend\\.env (git-ignored) and are never printed.
"""

from __future__ import annotations

import getpass
import re
import secrets
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
ENV = BACKEND / ".env"
EXAMPLE = BACKEND / ".env.example"
DONE = "SHS_SETUP_DONE"
E164 = re.compile(r"^\+[1-9]\d{7,14}$")


def read_env(path: Path) -> dict[str, str]:
    out = {}
    if path.is_file():
        for line in path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip()
    return out


def update_env(path: Path, values: dict[str, str]) -> None:
    """Set KEY=value lines in place (keeping comments and other lines); append keys that are not there yet."""
    lines = path.read_text(encoding="utf-8").splitlines() if path.is_file() else (EXAMPLE.read_text(encoding="utf-8").splitlines() if EXAMPLE.is_file() else [])
    left = dict(values)
    for i, line in enumerate(lines):
        stripped = line.lstrip("# ").strip()
        key = stripped.split("=", 1)[0].strip() if "=" in stripped else None
        if key in left and (not line.lstrip().startswith("#") or "=" in line and line.lstrip("# ").startswith(f"{key}=")):
            lines[i] = f"{key}={left.pop(key)}"
    lines += [f"{k}={v}" for k, v in left.items()]
    tmp = path.with_suffix(".tmp")
    tmp.write_text("\n".join(lines) + "\n", encoding="utf-8")
    tmp.replace(path)


def ask(prompt: str, current: str = "", secret: bool = False, check=None) -> str:
    shown = "(set, hidden)" if secret and current else current or "-"
    while True:
        raw = (getpass.getpass if secret else input)(f"  {prompt} [{shown}]: ").strip()
        if not raw:
            return current
        if raw == "-":
            return ""
        err = check(raw) if check else None
        if not err:
            return raw
        print(f"    {err}")


def main() -> int:
    cur = read_env(ENV)
    if "--check" in sys.argv:
        return 0 if cur.get(DONE) == "1" else 1
    print("\nSmart Home Security - setup")
    print("Press Enter to keep a value, type - to clear it. Everything can be changed later by running this again.\n")
    v: dict[str, str] = {}
    print("1. Phone (optional): alerts go here by WhatsApp, with SMS as fallback.")
    v["HOMEOWNER_PHONE"] = ask("Your mobile number with country code, e.g. +919812345678", cur.get("HOMEOWNER_PHONE", ""),
                               check=lambda x: None if E164.match(x) else "use the +countrycode format, digits only")
    if v["HOMEOWNER_PHONE"]:
        print("\n2. Twilio (needed to send WhatsApp/SMS; from console.twilio.com). Leave empty to skip.")
        v["TWILIO_ACCOUNT_SID"] = ask("Account SID (starts with AC)", cur.get("TWILIO_ACCOUNT_SID", ""),
                                      check=lambda x: None if re.fullmatch(r"AC[0-9a-fA-F]{32}", x) else "AC followed by 32 hex characters")
        v["TWILIO_AUTH_TOKEN"] = ask("Auth token", cur.get("TWILIO_AUTH_TOKEN", ""), secret=True)
        v["TWILIO_WHATSAPP_FROM"] = ask("WhatsApp sender, e.g. +14155238886", cur.get("TWILIO_WHATSAPP_FROM", ""),
                                        check=lambda x: None if E164.match(x) else "use the +countrycode format")
        v["TWILIO_SMS_FROM"] = ask("SMS sender number", cur.get("TWILIO_SMS_FROM", ""), check=lambda x: None if E164.match(x) else "use the +countrycode format")
    print("\n3. AI model (optional; without it the reports use rule-based summaries).")
    print("   Local Ollama: http://127.0.0.1:11434/v1 with a model such as llama3.1. Cloud: the provider's /v1 address and key.")
    v["SHS_LLM_BASE_URL"] = ask("AI address", cur.get("SHS_LLM_BASE_URL", ""),
                                check=lambda x: None if re.match(r"^https?://", x) else "must start with http:// or https://")
    if v["SHS_LLM_BASE_URL"]:
        v["SHS_LLM_MODEL"] = ask("Model name", cur.get("SHS_LLM_MODEL", ""))
        if not v["SHS_LLM_BASE_URL"].startswith(("http://127.0.0.1", "http://localhost")):
            v["SHS_LLM_API_KEY"] = ask("API key", cur.get("SHS_LLM_API_KEY", ""), secret=True)
    print("\n4. Phones and other computers (optional): they need an admin token to open the app.")
    if not cur.get("SHS_ADMIN_TOKEN"):
        if (input("  Create an admin token now? [y/N]: ").strip().lower() or "n").startswith("y"):
            v["SHS_ADMIN_TOKEN"] = secrets.token_urlsafe(32)
            print(f"    Token created and saved in {ENV}. Open that file to copy it when a phone asks for it.")
    v[DONE] = "1"
    update_env(ENV, {k: x for k, x in v.items()})
    print(f"\nSaved to {ENV}. Restart the backend if it is running.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
