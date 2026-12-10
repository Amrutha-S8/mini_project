"""Measure recognition on YOUR camera with the app's own pipeline, before changing any threshold.

    python scripts/evaluate_recognition.py <folder>

<folder>/<person>/*.jpg   two or more photos (or saved webcam frames) per registered person, different days, light, angles
<folder>/unknown/*.jpg     photos of people who are NOT registered (visitors, neighbours, other photos)

Prints, for frames that pass the quality checks: same-person similarities (genuine), the best score of every other
person and every unknown face (impostor), and how many of each a threshold would accept. Choose SHS_MATCH_THRESHOLD
clearly above the highest impostor score; never lower it just to accept more frames. Nothing is stored.
"""
from __future__ import annotations

import sys
from itertools import combinations
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.config import load_settings  # noqa: E402
from app.vision.runtime import load_analyzer  # noqa: E402


def main() -> int:
    if len(sys.argv) != 2 or not Path(sys.argv[1]).is_dir():
        print(__doc__)
        return 2
    analyzer, reason = load_analyzer(load_settings())
    if analyzer is None:
        print("face recognition unavailable:", reason)
        return 1
    emb: dict[str, list[tuple[str, list[float]]]] = {}
    rejected = 0
    for d in sorted(p for p in Path(sys.argv[1]).iterdir() if p.is_dir()):
        for f in sorted(d.iterdir()):
            if f.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
                continue
            faces = analyzer.analyze(f.read_bytes()).faces
            face = faces[0] if faces else None  # largest face
            if face is None or not face.quality_ok:
                rejected += 1
                print(f"  skipped {d.name}/{f.name}: {face.quality_reason if face else 'no face found'}")
                continue
            emb.setdefault(d.name, []).append((f.name, face.embedding))
    dot = lambda a, b: sum(x * y for x, y in zip(a, b))
    people = [p for p in emb if p != "unknown"]
    genuine = [dot(a, b) for p in people for (_, a), (_, b) in combinations(emb[p], 2)]
    impostor = [dot(a, b) for p, q in combinations(people, 2) for _, a in emb[p] for _, b in emb[q]]
    impostor += [dot(a, b) for p in people for _, a in emb[p] for _, b in emb.get("unknown", [])]
    print(f"\n{sum(len(v) for v in emb.values())} usable faces, {rejected} rejected by the quality checks")
    if not genuine or not impostor:
        print("need at least two photos of one registered person and one other person or unknown photo")
        return 1
    genuine.sort(), impostor.sort()
    print(f"same person   n={len(genuine):4d}  lowest {genuine[0]:.3f}  median {genuine[len(genuine) // 2]:.3f}")
    print(f"other people  n={len(impostor):4d}  highest {impostor[-1]:.3f}  median {impostor[len(impostor) // 2]:.3f}")
    for th in (0.35, 0.40, 0.45, 0.50, 0.55, 0.60):
        g = sum(s >= th for s in genuine) / len(genuine)
        i = sum(s >= th for s in impostor) / len(impostor)
        print(f"  threshold {th:.2f}: same person accepted {g:6.1%}   other people accepted {i:6.2%}")
    print("Current SHS_MATCH_THRESHOLD:", load_settings().policy.match_threshold)
    return 0


if __name__ == "__main__":
    sys.exit(main())
