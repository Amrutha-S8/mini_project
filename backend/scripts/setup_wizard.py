"""First-run setup: answers a few questions and writes backend\\.env, so nothing has to be edited by hand.

    python scripts\\setup_wizard.py            ask (Enter keeps the current value; secrets are typed hidden)
    python scripts\\setup_wizard.py --check    exit 0 if setup was done before, 1 if not (used by start-windows.bat)

Everything is optional: with no answers the app runs on this laptop, without WhatsApp/SMS alerts and without an AI model.
Secrets are only written to backend\\.env (git-ignored) and are never printed.
"""

from __future__ import annotations

import getpass
import re
import secrets
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND))
from app.envfile import update_env_file  # noqa: E402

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
    update_env_file(path, values)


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
    print("1. Alerts (optional): your phone number, WhatsApp and the SMS service are set in the app:")
    print("   Settings > Notifications (your details) and Settings > WhatsApp (scan the QR code) and SMS backup (TextBee).")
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
