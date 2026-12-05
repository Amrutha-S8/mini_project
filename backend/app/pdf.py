"""Minimal text-only PDF writer (no third-party package): A4 pages, Helvetica, titles and wrapped lines.

Enough for analytics and incident reports. Text is limited to Latin-1 (other characters become "?").
"""

from __future__ import annotations

import textwrap

W, H, MARGIN = 595, 842, 50
LINE = 14
WRAP = 95


def _esc(s: str) -> str:
    s = s.encode("latin-1", "replace").decode("latin-1")
    return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build(title: str, lines: list[str | tuple[str, str]]) -> bytes:
    """lines: plain strings, or ("h", text) for a bold section heading. Returns the PDF bytes."""
    items: list[tuple[str, str]] = [("t", title)]
    for ln in lines:
        if isinstance(ln, tuple):
            items.append(ln)
        else:
            for part in textwrap.wrap(str(ln), WRAP) or [""]:
                items.append(("p", part))
    pages: list[list[tuple[str, str]]] = [[]]
    y = H - MARGIN
    for kind, text in items:
        step = 22 if kind == "t" else 20 if kind == "h" else LINE
        if y - step < MARGIN:
            pages.append([])
            y = H - MARGIN
        y -= step
        pages[-1].append((kind, f"{y}|{text}"))

    objs: list[bytes] = []
    def add(b: str | bytes) -> int:
        objs.append(b.encode("latin-1") if isinstance(b, str) else b)
        return len(objs)

    add("<< /Type /Catalog /Pages 2 0 R >>")
    add("")  # pages tree, filled in below
    f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
    f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
    kids = []
    for n, page in enumerate(pages, 1):
        ops = []
        for kind, yt in page:
            y, text = yt.split("|", 1)
            font, size = ("F2", 16) if kind == "t" else ("F2", 12) if kind == "h" else ("F1", 10)
            ops.append(f"BT /{font} {size} Tf {MARGIN} {y} Td ({_esc(text)}) Tj ET")
        ops.append(f"BT /F1 8 Tf {MARGIN} 25 Td ({_esc(f'Page {n} of {len(pages)}')}) Tj ET")
        stream = "\n".join(ops).encode("latin-1", "replace")
        c = add(b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream")
        kids.append(add(f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {W} {H}] /Contents {c} 0 R "
                        f"/Resources << /Font << /F1 {f1} 0 R /F2 {f2} 0 R >> >> >>"))
    objs[1] = f"<< /Type /Pages /Kids [{' '.join(f'{k} 0 R' for k in kids)}] /Count {len(kids)} >>".encode()

    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = []
    for i, o in enumerate(objs, 1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
    for off in offsets:
        out += b"%010d 00000 n \n" % off
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref)
    return bytes(out)
