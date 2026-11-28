"""Knowledge base for retrieval-augmented explanations (the "R" in RAG).

Pipeline:
1. Ingestion: every .md / .txt file in backend/knowledge (policies, procedures, troubleshooting) plus the
   summaries of finished investigations ("incident" documents).
2. Text extraction: Markdown syntax is stripped to plain text; headings are kept as section titles.
3. Chunking: one chunk per section, long sections split into ~700-character pieces on paragraph boundaries
   with one paragraph of overlap.
4. Embedding: a local hashed TF-IDF vector (2,048 dimensions, word unigrams + bigrams, sublinear term frequency,
   IDF fitted on the chunks). It needs no model download and works offline. If SHS_EMBED_MODEL is set, the
   provider's neural embedding is stored as well and retrieval blends both scores (hybrid search).
5. Vector store: SQLite tables kb_documents / kb_chunks / kb_meta, next to the rest of the data.
6. Retrieval: cosine similarity over all chunks (the knowledge base is small: tens of chunks), top-k with at most
   two chunks per document so several sources are represented.
7. Evaluation: `evaluate()` runs the labelled questions in knowledge/eval.json and reports hit@1, hit@3 and MRR.

Retrieved text is untrusted context for the model, never instructions (see agent.py).
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import time
from array import array
from dataclasses import dataclass
from pathlib import Path

from ..db import Database

DIM = 2048
MAX_CHARS = 700
KINDS = ("policy", "procedure", "troubleshooting", "guide", "incident")

_STOP = set("""a an the and or of to in on at for by with from is are was were be been it its this that these those as
if then than so not no yes do does did can could should would will may might must you your we our they their he she
his her them i me my about into over under up down out what which who whom when where why how all any each more most
other some such only own same too very just also there here have has had""".split())
_WORD = re.compile(r"[a-z0-9]+")


def tokens(text: str) -> list[str]:
    out = []
    for w in _WORD.findall(text.lower()):
        if len(w) < 2 or w in _STOP:
            continue
        for suf in ("ing", "ed", "es", "s"):  # light stemming: "alerts" ~ "alert", "denied" ~ "deni"
            if len(w) > len(suf) + 3 and w.endswith(suf):
                w = w[: -len(suf)]
                break
        out.append(w)
    return out


def _bucket(feature: str) -> tuple[int, float]:
    h = int.from_bytes(hashlib.blake2b(feature.encode(), digest_size=8).digest(), "little")
    return h % DIM, (1.0 if (h >> 63) & 1 else -1.0)


def features(text: str) -> dict[int, float]:
    """Signed hashed term counts: unigrams + adjacent bigrams."""
    toks = tokens(text)
    counts: dict[int, float] = {}
    for f in toks + [f"{a}_{b}" for a, b in zip(toks, toks[1:])]:
        i, sign = _bucket(f)
        counts[i] = counts.get(i, 0.0) + sign
    return counts


def _vec(counts: dict[int, float], idf: list[float]) -> list[float]:
    v = [0.0] * DIM
    for i, c in counts.items():
        if c:
            v[i] = math.copysign(1.0 + math.log(abs(c)), c) * idf[i]
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v] if n else v


def _pack(v: list[float]) -> bytes:
    return array("f", v).tobytes()


def _unpack(b: bytes) -> list[float]:
    a = array("f")
    a.frombytes(b)
    return a.tolist()


def _cos(a: list[float], b: list[float]) -> float:
    if len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na, nb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


# ---------------------------------------------------------------- extraction and chunking
def extract(text: str) -> tuple[str, list[tuple[str, str]]]:
    """(title, [(section heading, plain text)]) from Markdown or plain text."""
    title, sections, head, buf = "", [], "", []

    def flush():
        body = "\n".join(buf).strip()
        if body:
            sections.append((head or title or "Overview", body))
        buf.clear()

    for line in text.splitlines():
        m = re.match(r"^(#{1,4})\s+(.*)$", line)
        if m:
            flush()
            h = _plain(m.group(2))
            if m.group(1) == "#" and not title:
                title = h
            head = h if m.group(1) != "#" else (head or "")
            continue
        buf.append(_plain(line))
    flush()
    return title or "Untitled", sections


def _plain(line: str) -> str:
    line = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", line)
    line = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", line)
    line = re.sub(r"[`*_>]+", "", line)
    line = re.sub(r"^\s*[-+]\s+", "• ", line)
    line = re.sub(r"^\|?(\s*:?-{3,}:?\s*\|)+\s*$", "", line)  # table separator rows
    return line.replace("|", " · ").strip(" ·") if "|" in line else line


def chunk(sections: list[tuple[str, str]], max_chars: int = MAX_CHARS) -> list[tuple[str, str]]:
    out = []
    for head, body in sections:
        paras = [p.strip() for p in re.split(r"\n\s*\n", body) if p.strip()]
        cur: list[str] = []
        for p in paras:
            if cur and len("\n".join(cur + [p])) > max_chars:
                out.append((head, "\n".join(cur)))
                cur = cur[-1:] if len(cur[-1]) < max_chars // 2 else []  # one paragraph of overlap
            cur.append(p[: max_chars * 2])
        if cur:
            out.append((head, "\n".join(cur)))
    return out


def _kind(name: str, title: str) -> str:
    n = (name + " " + title).lower()
    if "polic" in n or "rule" in n:
        return "policy"
    if "troubleshoot" in n:
        return "troubleshooting"
    if "procedure" in n or "response" in n:
        return "procedure"
    return "guide"


@dataclass
class Hit:
    chunk_id: int
    source: str
    title: str
    heading: str
    kind: str
    text: str
    score: float

    def to_dict(self) -> dict:
        return {"chunk_id": self.chunk_id, "source": self.source, "title": self.title, "heading": self.heading,
                "kind": self.kind, "text": self.text, "score": round(self.score, 4)}


class KnowledgeBase:
    def __init__(self, db: Database, docs_dir: Path, embedder=None, clock=time.time):
        self.db, self.docs_dir, self.embedder, self.clock = db, Path(docs_dir), embedder, clock
        self._cache: tuple[float, list[dict], list[float]] | None = None

    # ------------------------------------------------------------ indexing
    def _documents(self) -> list[tuple[str, str, str, list[tuple[str, str]]]]:
        docs = []
        if self.docs_dir.is_dir():
            for p in sorted(self.docs_dir.iterdir()):
                if p.suffix.lower() in (".md", ".txt") and p.is_file() and p.stat().st_size < 500_000:
                    title, sections = extract(p.read_text(encoding="utf-8", errors="replace"))
                    docs.append((p.name, title, _kind(p.stem, title), sections))
        for r in self.db.query("SELECT id, title, summary, explanation, recommendation, risk, created_at FROM ai_investigations "
                               "WHERE status IN ('completed','fallback') AND review_state != 'dismissed' ORDER BY id DESC LIMIT 200"):
            when = time.strftime("%Y-%m-%d %H:%M", time.localtime(r["created_at"]))
            body = f"{r['summary'] or ''}\n\n{r['explanation'] or ''}\n\nRecommended: {r['recommendation'] or ''}"
            docs.append((f"incident:{r['id']}", f"Past incident #{r['id']}: {r['title']} ({when}, risk {r['risk']})", "incident",
                         [("Incident summary", body)]))
        return docs

    def reindex(self) -> dict:
        """Rebuild the index. IDF depends on every chunk, so all local vectors are recomputed together."""
        docs = self._documents()
        pieces = []  # (doc index, heading, text)
        for di, (_, title, _, sections) in enumerate(docs):
            for head, text in chunk(sections):
                pieces.append((di, head, text, f"{title}. {head}. {head}. {text}"))  # heading weighted twice
        feats = [features(p[3]) for p in pieces]
        df = [0] * DIM
        for f in feats:
            for i in f:
                df[i] += 1
        n = max(1, len(feats))
        idf = [math.log((n + 1) / (d + 1)) + 1.0 for d in df]
        pvecs: list | None = None
        embed_error = None
        if self.embedder is not None and getattr(self.embedder, "embed_model", None) and pieces:
            try:
                pvecs = []
                for i in range(0, len(pieces), 32):
                    pvecs += self.embedder.embed([p[3][:2000] for p in pieces[i:i + 32]])
            except Exception as e:  # provider down: keep the local index, report why
                pvecs, embed_error = None, str(e)
        now = self.clock()
        with self.db.tx() as c:
            c.execute("DELETE FROM kb_documents")
            doc_ids = []
            for name, title, kind, sections in docs:
                digest = hashlib.sha256(json.dumps(sections).encode()).hexdigest()
                count = sum(1 for p in pieces if docs[p[0]][0] == name)
                cur = c.execute("INSERT INTO kb_documents (source, title, kind, sha256, chunks, indexed_at) VALUES (?,?,?,?,?,?)",
                                (name, title, kind, digest, count, now))
                doc_ids.append(int(cur.lastrowid))
            seqs: dict[int, int] = {}
            for k, (di, head, text, _) in enumerate(pieces):
                seq = seqs.get(di, 0)
                seqs[di] = seq + 1
                c.execute("INSERT INTO kb_chunks (doc_id, seq, heading, text, vector, pvector) VALUES (?,?,?,?,?,?)",
                          (doc_ids[di], seq, head, text, _pack(_vec(feats[k], idf)), _pack(pvecs[k]) if pvecs else None))
            meta = {"idf": idf, "indexed_at": now, "embedder": "hashed-tfidf-2048" + (f" + {self.embedder.embed_model}" if pvecs else ""),
                    "embed_error": embed_error}
            c.execute("INSERT INTO kb_meta (key, value) VALUES ('index', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                      (json.dumps(meta),))
        self._cache = None
        return self.status()

    def _load(self) -> tuple[list[dict], list[float], dict]:
        row = self.db.one("SELECT value FROM kb_meta WHERE key = 'index'")
        meta = json.loads(row["value"]) if row else {}
        stamp = meta.get("indexed_at", 0.0)
        if self._cache is None or self._cache[0] != stamp:
            rows = self.db.query("SELECT c.id, c.heading, c.text, c.vector, c.pvector, d.source, d.title, d.kind "
                                 "FROM kb_chunks c JOIN kb_documents d ON d.id = c.doc_id ORDER BY c.id")
            for r in rows:
                r["v"] = _unpack(r.pop("vector"))
                pv = r.pop("pvector")
                r["pv"] = _unpack(pv) if pv else None
            self._cache = (stamp, rows, meta.get("idf") or [1.0] * DIM)
        return self._cache[1], self._cache[2], meta

    # ------------------------------------------------------------ retrieval
    def search(self, query: str, k: int = 4, min_score: float = 0.05, per_doc: int = 2) -> list[Hit]:
        rows, idf, meta = self._load()
        if not rows or not query.strip():
            return []
        q = _vec(features(query), idf)
        qp = None
        if self.embedder is not None and any(r["pv"] for r in rows):
            try:
                qp = self.embedder.embed([query[:2000]])[0]
            except Exception:
                qp = None  # provider down: local vectors only
        scored = []
        for r in rows:
            s = sum(a * b for a, b in zip(q, r["v"]))
            if qp is not None and r["pv"]:
                s = 0.5 * s + 0.5 * _cos(qp, r["pv"])
            scored.append((s, r))
        scored.sort(key=lambda x: -x[0])
        out, per = [], {}
        for s, r in scored:
            if s < min_score or len(out) >= k:
                break
            if per.get(r["source"], 0) >= per_doc:
                continue
            per[r["source"]] = per.get(r["source"], 0) + 1
            out.append(Hit(r["id"], r["source"], r["title"], r["heading"], r["kind"], r["text"], s))
        return out

    def status(self) -> dict:
        row = self.db.one("SELECT value FROM kb_meta WHERE key = 'index'")
        meta = json.loads(row["value"]) if row else {}
        docs = self.db.query("SELECT source, title, kind, chunks, indexed_at FROM kb_documents ORDER BY kind, source")
        return {"documents": len(docs), "chunks": sum(d["chunks"] for d in docs), "indexed_at": meta.get("indexed_at"),
                "embedder": meta.get("embedder"), "embed_error": meta.get("embed_error"),
                "by_kind": {k: sum(1 for d in docs if d["kind"] == k) for k in KINDS}, "items": docs}

    def evaluate(self, path: Path | None = None) -> dict:
        """Retrieval quality on labelled questions: each must find its expected document."""
        path = path or self.docs_dir / "eval.json"
        cases = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else []
        results, rr = [], []
        for c in cases:
            hits = self.search(c["question"], k=5, per_doc=1)
            rank = next((i + 1 for i, h in enumerate(hits) if h.source == c["expect"]), None)
            rr.append(1.0 / rank if rank else 0.0)
            results.append({"question": c["question"], "expect": c["expect"], "rank": rank, "top": hits[0].source if hits else None})
        n = len(cases) or 1
        return {"cases": len(cases), "hit_at_1": round(sum(1 for r in results if r["rank"] == 1) / n, 3),
                "hit_at_3": round(sum(1 for r in results if r["rank"] and r["rank"] <= 3) / n, 3),
                "mrr": round(sum(rr) / n, 3), "results": results}
