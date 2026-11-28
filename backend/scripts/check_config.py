"""Check backend/.env without starting the backend. Prints names and problems only, never secret values.

    python scripts/check_config.py

Exit code 1 when there is an ERROR, 0 otherwise.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import load_settings  # noqa: E402
from app.config_check import check, report  # noqa: E402


def main() -> int:
    try:
        s = load_settings()  # also reads backend/.env
    except ValueError as e:
        print(f"ERROR  backend/.env cannot be loaded: {e}")
        return 1
    items = check(s, dict(os.environ))
    print(f"Settings file: {Path(__file__).resolve().parent.parent / '.env'}")
    print(report(items))
    return 1 if any(i.level == "ERROR" for i in items) else 0


if __name__ == "__main__":
    raise SystemExit(main())
