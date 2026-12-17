"""B · 운영 — replace each sample with its service call."""
from datetime import date
from fastapi import APIRouter, Depends, Query

from core import schemas as s
from core.samples import sample, session_headers

router = APIRouter(tags=["ops"])
protected = [Depends(session_headers)]
stale = {409: {"model": s.Error, "description": "STALE_VERSION"}}


@router.post("/shop-state", dependencies=protected, responses=stale)
def shop_state(body: s.Change) -> s.Envelope[s.Changed]:
    return sample("POST /shop-state")


@router.get("/guide", dependencies=protected)
def guide(from_code: str = Query("Y01", alias="from"), kind: str = "any") -> s.Envelope[s.Guide]:
    return sample("GET /guide")


@router.post("/search", dependencies=protected)
def search(body: s.Search) -> s.Envelope[s.Results]:
    return sample("POST /search")


@router.post("/link", dependencies=protected)
def link(body: s.Link) -> s.Envelope[s.Linked]:
    return sample("POST /link")


@router.post("/sales", dependencies=protected)
def sales(body: s.Sales) -> s.Envelope[s.Outcome]:
    return sample("POST /sales")


@router.get("/night-summary", dependencies=protected)
def night_summary(night: date) -> s.Envelope[s.Report | s.ShopSummary]:
    return sample("GET /night-summary")


@router.post("/turned-away", dependencies=protected)
def turned_away(body: s.Turn) -> s.Envelope[s.Total]:
    return sample("POST /turned-away")
