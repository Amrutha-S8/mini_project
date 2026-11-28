"""HTTP API for the AI Security Intelligence module (documented in docs/api.md)."""

from __future__ import annotations

from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel

from ..db import audit


class InvestigateRequest(BaseModel):
    fingerprint: Optional[str] = None
    event_id: Optional[int] = None


class ReviewRequest(BaseModel):
    review_state: str


class ReportRequest(BaseModel):
    period: str


def register(app: FastAPI, svc, require_admin, require_reader, actor) -> None:
    @app.get("/api/intel/status", dependencies=[Depends(require_reader)])
    def intel_status():
        return svc.status()

    @app.post("/api/intel/test", dependencies=[Depends(require_admin)])
    async def intel_test(request: Request):
        """Admin-requested connection test: the only way a provider call is made on demand. No recorded data is sent."""
        if svc.llm is None:
            raise HTTPException(409, f"language model {svc.llm_reason}")
        r = await run_in_threadpool(svc.llm.test)
        ok = r["chat"]["ok"] and r.get("embeddings", {"ok": True})["ok"]
        audit(svc.db, actor(request), "llm_connection_test", "ok" if ok else "error", r["model"],
              r["chat"].get("error") or r.get("embeddings", {}).get("error"))
        return r

    @app.get("/api/intel/investigations", dependencies=[Depends(require_reader)])
    def investigations(limit: int = Query(20, ge=1, le=100), fingerprint: Optional[str] = Query(None, max_length=120),
                       event_id: Optional[int] = Query(None, ge=1)):
        return {"items": svc.list(limit, fingerprint, event_id)}

    @app.get("/api/intel/investigations/{inv_id}", dependencies=[Depends(require_reader)])
    def investigation(inv_id: int):
        r = svc.get(inv_id)
        if r is None:
            raise HTTPException(404, "investigation not found")
        return r

    @app.post("/api/intel/investigations", status_code=202, dependencies=[Depends(require_admin)])
    async def investigate(body: InvestigateRequest):
        if body.fingerprint is not None and (not body.fingerprint or len(body.fingerprint) > 120):
            raise HTTPException(422, "invalid fingerprint")
        try:
            return await run_in_threadpool(svc.request, body.fingerprint, body.event_id)
        except LookupError as e:
            raise HTTPException(404, str(e))

    @app.patch("/api/intel/investigations/{inv_id}", dependencies=[Depends(require_admin)])
    def review(inv_id: int, body: ReviewRequest, request: Request):
        if body.review_state not in ("open", "reviewed", "dismissed"):
            raise HTTPException(422, "review_state must be open, reviewed or dismissed")
        r = svc.review(inv_id, body.review_state, actor(request))
        if r is None:
            raise HTTPException(404, "investigation not found or still running")
        return r

    @app.get("/api/intel/reports", dependencies=[Depends(require_reader)])
    def reports(limit: int = Query(10, ge=1, le=50)):
        return {"items": svc.reports(limit)}

    @app.post("/api/intel/reports", status_code=202, dependencies=[Depends(require_admin)])
    def make_report(body: ReportRequest):
        if body.period not in ("daily", "weekly"):
            raise HTTPException(422, "period must be daily or weekly")
        return svc.request_report(body.period)

    @app.get("/api/intel/kb", dependencies=[Depends(require_reader)])
    def kb():
        return svc.kb.status()

    @app.get("/api/intel/kb/search", dependencies=[Depends(require_reader)])
    def kb_search(q: str = Query(..., min_length=2, max_length=300), k: int = Query(4, ge=1, le=8)):
        return {"query": q, "hits": [h.to_dict() for h in svc.kb.search(q, k=k)]}

    @app.post("/api/intel/kb/reindex", dependencies=[Depends(require_admin)])
    async def kb_reindex(request: Request):
        st = await run_in_threadpool(svc.kb.reindex)
        audit(svc.db, actor(request), "reindex_knowledge_base", "ok", None, f"{st['documents']} documents, {st['chunks']} chunks")
        return st

    @app.get("/api/intel/kb/eval", dependencies=[Depends(require_reader)])
    async def kb_eval():
        svc.last_eval = await run_in_threadpool(svc.kb.evaluate)
        return svc.last_eval
