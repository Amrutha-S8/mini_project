"""Update KEY=value lines in backend/.env in place (keeping comments and other lines). Used by the in-app AI
settings and by scripts/setup_wizard.py. The file is git-ignored; values are never logged."""

from __future__ import annotations

import os
from pathlib import Path

EXAMPLE = Path(__file__).resolve().parent.parent / ".env.example"


def update_env_file(path: Path, values: dict[str, str]) -> None:
    if path.is_file():
        lines = path.read_text(encoding="utf-8").splitlines()
    elif EXAMPLE.is_file():
        lines = EXAMPLE.read_text(encoding="utf-8").splitlines()
    else:
        lines = []
    left = dict(values)
    for i, line in enumerate(lines):
        bare = line.lstrip()
        commented = bare.startswith("#")
        body = bare.lstrip("# ") if commented else bare
        key = body.split("=", 1)[0].strip() if "=" in body else None
        # a live line, or a commented example "# KEY=..." (the first one is replaced, so the key stays near its comment)
        if key in left and (not commented or body.startswith(f"{key}=")):
            lines[i] = f"{key}={left.pop(key)}"
    lines += [f"{k}={v}" for k, v in left.items()]
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text("\n".join(lines) + "\n", encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)  # owner-only where the OS supports it
    except OSError:
        pass
    tmp.replace(path)
