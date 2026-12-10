"""Open the app in the browser as soon as the backend answers GET /api/health (used by start-windows.bat).

    python scripts\\open_when_ready.py http://127.0.0.1:8000 [seconds]
"""

from __future__ import annotations

import json
import sys
import time
import urllib.request
import webbrowser


def ready(url: str) -> bool:
    try:
        with urllib.request.urlopen(url.rstrip("/") + "/api/health", timeout=2) as r:
            body = json.loads(r.read().decode())
        return body.get("ok") is True and "version" in body
    except Exception:  # noqa: BLE001 - not up yet
        return False


def main() -> int:
    url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
    limit = float(sys.argv[2]) if len(sys.argv) > 2 else 90
    end = time.monotonic() + limit
    while time.monotonic() < end:
        if ready(url):
            webbrowser.open(url)
            return 0
        time.sleep(1)
    print(f"The backend did not answer at {url} within {limit:.0f} s: see the backend window.")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
