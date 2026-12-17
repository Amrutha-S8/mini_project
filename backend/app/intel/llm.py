"""Language-model client for the AI Security Intelligence module.

One provider interface: the OpenAI-compatible `/chat/completions` and `/embeddings` endpoints. That covers
OpenAI, Groq, OpenRouter and a local Ollama server (`http://127.0.0.1:11434/v1`, which works offline).

* The API key comes only from backend/.env (SHS_LLM_API_KEY) and is never returned by any endpoint.
* A provider that is not on this computer must use HTTPS.
* Every call has a timeout. Failures raise LLMError; callers fall back to rule-based text.
"""

from __future__ import annotations

import ipaddress
import json
import re
import time
from typing import Callable, Optional
from urllib.parse import urlparse

import httpx

# (url, json body, headers, timeout) -> (HTTP status, parsed JSON or None)
Transport = Callable[[str, dict, dict, float], tuple[int, Optional[dict]]]


class LLMError(Exception):
    pass


def http_transport(url: str, body: dict, headers: dict, timeout: float) -> tuple[int, Optional[dict]]:
    try:
        r = httpx.post(url, json=body, headers=headers, timeout=timeout)
    except httpx.TimeoutException:
        raise LLMError(f"no answer within {timeout:.0f} s")
    except httpx.HTTPError as e:
        raise LLMError(f"cannot reach the provider ({type(e).__name__})")
    try:
        return r.status_code, r.json()
    except ValueError:
        return r.status_code, None


def is_local(base_url: str) -> bool:
    host = urlparse(base_url).hostname or ""
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


class ChatLLM:
    def __init__(self, base_url: str, model: str, api_key: str | None = None, timeout: float = 25.0,
                 embed_model: str | None = None, transport: Transport = http_transport):
        u = urlparse(base_url)
        if u.scheme not in ("http", "https") or not u.hostname:
            raise ValueError("SHS_LLM_BASE_URL must be an http(s) URL")
        if u.scheme != "https" and not is_local(base_url):
            raise ValueError("SHS_LLM_BASE_URL must use https unless the provider runs on this computer")
        self.base_url, self.model, self.timeout, self.embed_model = base_url.rstrip("/"), model, timeout, embed_model
        self.local = is_local(base_url)
        self._key = api_key
        self._transport = transport
        self.last_ok: float | None = None
        self.last_error: str | None = None
        self.calls = 0

    @property
    def provider(self) -> str:
        return urlparse(self.base_url).hostname or "provider"

    @property
    def name(self) -> str:
        return f"{self.model} via {self.provider}"

    @property
    def kind(self) -> str:
        """Which known provider this URL points at (for Settings; behaviour is the same for all)."""
        u = urlparse(self.base_url)
        host = u.hostname or ""
        if self.local and u.port == 11434:
            return "Ollama (this computer)"
        if self.local:
            return "local server (this computer)"
        for key, label in (("openai.com", "OpenAI"), ("groq.com", "Groq"), ("openrouter.ai", "OpenRouter"), ("mistral.ai", "Mistral"),
                           ("together", "Together AI"), ("azure", "Azure OpenAI")):
            if key in host:
                return label
        return "OpenAI-compatible provider"

    def test(self) -> dict:
        """One tiny call with a fixed prompt (no recorded data) and, if configured, one embedding call."""
        import time as _t

        out: dict = {"provider": self.kind, "model": self.model}
        t0 = _t.monotonic()
        try:
            text = self.complete("Reply with the single word OK.", "Connection test from Smart Home Security.", max_tokens=5)
            out["chat"] = {"ok": True, "ms": round((_t.monotonic() - t0) * 1000), "reply": _clean(text)[:40]}
        except LLMError as e:
            out["chat"] = {"ok": False, "ms": round((_t.monotonic() - t0) * 1000), "error": str(e)}
        if self.embed_model:
            t0 = _t.monotonic()
            try:
                v = self.embed(["connection test"])[0]
                out["embeddings"] = {"ok": True, "ms": round((_t.monotonic() - t0) * 1000), "model": self.embed_model, "dim": len(v)}
            except LLMError as e:
                out["embeddings"] = {"ok": False, "model": self.embed_model, "error": str(e)}
        return out

    def _headers(self) -> dict:
        h = {"Content-Type": "application/json"}
        if self._key:
            h["Authorization"] = f"Bearer {self._key}"
        return h

    def _post(self, path: str, body: dict) -> dict:
        self.calls += 1
        try:
            status, data = self._transport(self.base_url + path, body, self._headers(), self.timeout)
        except LLMError as e:
            self.last_error = str(e)
            raise
        if status != 200 or not isinstance(data, dict):
            msg = ((data or {}).get("error") or {}).get("message") if isinstance(data, dict) and isinstance(data.get("error"), dict) else None
            err = f"provider returned HTTP {status}" + (f": {_clean(msg)[:160]}" if msg else "")
            self.last_error = err
            raise LLMError(err)
        self.last_ok, self.last_error = time.time(), None
        return data

    def complete(self, system: str, user: str, max_tokens: int = 700) -> str:
        data = self._post("/chat/completions", {
            "model": self.model, "temperature": 0.1, "max_tokens": max_tokens,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
        })
        try:
            text = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError):
            self.last_error = "unexpected response format"
            raise LLMError("unexpected response format")
        if not isinstance(text, str) or not text.strip():
            raise LLMError("empty answer")
        return text

    def embed(self, texts: list[str]) -> list[list[float]]:
        if not self.embed_model:
            raise LLMError("no embedding model configured")
        data = self._post("/embeddings", {"model": self.embed_model, "input": texts})
        try:
            vecs = [d["embedding"] for d in sorted(data["data"], key=lambda d: d.get("index", 0))]
        except (KeyError, TypeError):
            raise LLMError("unexpected embeddings response")
        if len(vecs) != len(texts) or not all(isinstance(v, list) and v for v in vecs):
            raise LLMError("unexpected embeddings response")
        return [[float(x) for x in v] for v in vecs]

    def status(self) -> dict:
        return {"configured": True, "model": self.model, "provider": self.provider, "kind": self.kind, "local": self.local,
                "sends_names": None,
                "embedding_model": self.embed_model, "last_ok": self.last_ok, "last_error": self.last_error}


def from_settings(s, transport: Transport = http_transport) -> tuple[ChatLLM | None, str | None]:
    """(client, None) or (None, why not configured)."""
    if not s.llm_base_url or not s.llm_model:
        return None, "not configured (set SHS_LLM_BASE_URL and SHS_LLM_MODEL in backend/.env)"
    try:
        return ChatLLM(s.llm_base_url, s.llm_model, s.llm_api_key, s.llm_timeout_s, s.embed_model, transport), None
    except ValueError as e:
        return None, str(e)


def parse_json(text: str) -> dict:
    """The first complete JSON object in a model answer (models wrap it in prose or ``` fences, or add more text after)."""
    dec = json.JSONDecoder()
    found_brace = False
    for i, ch in enumerate(text):
        if ch != "{":
            continue
        found_brace = True
        try:
            out, _ = dec.raw_decode(text, i)
        except ValueError:
            continue
        if isinstance(out, dict):
            return out
    raise LLMError("answer was not valid JSON" if found_brace else "answer was not JSON")


def _clean(s: str) -> str:
    return re.sub(r"[\x00-\x1f]", " ", str(s))
