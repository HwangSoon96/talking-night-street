from dataclasses import replace
from functools import wraps
from datetime import date

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from api.ops import rules, store
from api.ops.deps import OpsSession, ops_session
from api.ops.service import data_mode
from core import schemas as s
from core.samples import sample, session_headers

router = APIRouter(tags=["ops"])
protected = [Depends(session_headers)]
stale = {409: {"model": s.Error, "description": "STALE_VERSION"}}
OFFICE_ROLES = ("office", "host")


class OpsError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.response = JSONResponse({"code": code, "message": message}, status_code=status)


def fail(status: int, code: str, message: str) -> OpsError:
    return OpsError(status, code, message)


def answered(handler):
    @wraps(handler)
    def run(*args, **kwargs):
        try:
            return handler(*args, **kwargs)
        except OpsError as error:
            return error.response
    return run


def envelope(session: OpsSession, data: dict, version: int | None = None) -> dict:
    ctx = session.ctx
    return {"epoch": ctx.epoch, "version": version or ctx.version, "now": ctx.now, "data": data}


def require_role(session: OpsSession, *roles: str) -> None:
    if session.ctx.role not in roles:
        raise fail(403, "FORBIDDEN_ROLE", f"{session.ctx.role} cannot use this")


def require_owner(session: OpsSession) -> None:
    require_role(session, "owner")
    if session.ctx.shop_id not in store.shop_infos():
        raise fail(403, "NO_SHOP", "owner token has no demo shop")


def fresh_request(session: OpsSession, body: s.Write) -> bool:
    if body.epoch != session.ctx.epoch:
        raise fail(409, "STALE_EPOCH", "space was reset")
    return store.claim_request(session.conn, session.ctx, body.request_id)


@router.post("/shop-state", dependencies=protected, responses=stale)
@answered
def shop_state(body: s.Change, session: OpsSession | None = Depends(ops_session)
               ) -> s.Envelope[s.Changed]:
    if session is None:
        return sample("POST /shop-state")
    require_owner(session)
    ctx = session.ctx
    try:
        with store.savepoint(session.conn):
            if not fresh_request(session, body):
                current = store.load_states(session.conn, ctx)[ctx.shop_id]
                return envelope(session, {"shop_id": ctx.shop_id, "state": current.state,
                                          "changed_at": current.changed_at or ctx.now},
                                store.current_version(session.conn, ctx))
            changed, version = store.change_state(
                session.conn, ctx, session.port, shop_id=ctx.shop_id, state=body.state,
                expected_version=body.expected_version)
    except store.StaleVersion as error:
        raise fail(409, "STALE_VERSION", f"current version {error.current}")
    except rules.TransitionError as error:
        raise fail(422, "INVALID_TRANSITION", str(error))
    return envelope(session, changed, version)


@router.get("/guide", dependencies=protected)
@answered
def guide(from_code: str = Query("Y01", alias="from"), kind: str = "any",
          session: OpsSession | None = Depends(ops_session)) -> s.Envelope[s.Guide]:
    if session is None:
        return sample("GET /guide")
    return envelope(session, store.available(session.conn, session.ctx, session.port,
                                             from_code, kind))


@router.post("/search", dependencies=protected)
@answered
def search(body: s.Search, session: OpsSession | None = Depends(ops_session)
           ) -> s.Envelope[s.Results]:
    if session is None:
        return sample("POST /search")
    with store.savepoint(session.conn):
        fresh_request(session, body)
        found = store.search(session.conn, session.ctx, session.port, body.from_code, body.kind)
    return envelope(session, found)


@router.post("/link", dependencies=protected)
@answered
def link(body: s.Link, session: OpsSession | None = Depends(ops_session)
         ) -> s.Envelope[s.Linked]:
    if session is None:
        return sample("POST /link")
    try:
        with store.savepoint(session.conn):
            fresh = fresh_request(session, body)
            linked = store.link(session.conn, session.ctx, session.port, step=body.step,
                                from_code=body.from_code, to_shop=body.to_shop) if fresh else {
                "counted": False, "attributed_from": None, "to_shop": body.to_shop,
                "map_url": None}
    except store.RouteBlocked:
        raise fail(409, "GUIDE_STOPPED", "residents asked to stop guiding")
    except store.UnknownShop:
        raise fail(422, "UNKNOWN_SHOP", f"{body.to_shop} is not a demo shop")
    return envelope(session, linked)


@router.post("/sales", dependencies=protected)
@answered
def sales(body: s.Sales, session: OpsSession | None = Depends(ops_session)
          ) -> s.Envelope[s.Outcome]:
    if session is None:
        return sample("POST /sales")
    require_owner(session)
    with store.savepoint(session.conn):
        if fresh_request(session, body):
            result = store.record_sales(session.conn, session.ctx, session.port,
                                        low=body.low, high=body.high)
        else:
            result = store.stored_sales(session.conn, session.ctx) or {"outcome": "uncertain"}
    return envelope(session, result)


@router.get("/night-reports", dependencies=protected)
@answered
def night_reports(session: OpsSession | None = Depends(ops_session)) -> s.Envelope[s.ReportArchive]:
    if session is None:
        return sample("GET /night-reports")
    require_role(session, *OFFICE_ROLES)
    return envelope(session, {"items": store.finished_nights(session.conn, session.ctx)})


@router.get("/night-summary", dependencies=protected)
@answered
def night_summary(night: date, epoch: int | None = Query(None, ge=1),
                  session: OpsSession | None = Depends(ops_session)
                  ) -> s.Envelope[s.Report | s.ShopSummary]:
    if session is None:
        return sample("GET /night-summary")
    require_role(session, "owner", *OFFICE_ROLES)
    ctx = replace(session.ctx, night=night.isoformat())
    if epoch is not None:
        require_role(session, *OFFICE_ROLES)
        ctx = replace(ctx, epoch=epoch)
        archived = store.finished_night(session.conn, ctx)
        if archived is None:
            raise fail(404, "NIGHT_NOT_FOUND", "no finished report for this night and epoch")
        ctx = replace(ctx, now=archived["demo_now"].isoformat(), version=archived["version"])
    crowd = None
    if ctx.role in OFFICE_ROLES:
        crowd = store.crowd_summary(session.conn, ctx, session.port, data_mode())
    data = store.night_summary(session.conn, ctx, session.port, share_url=session.share_url if epoch is None else None,
                               crowd=crowd)
    if data is None:
        raise fail(404, "NIGHT_NOT_FOUND", f"no record for {ctx.night}")
    return envelope(session, data)


@router.post("/turned-away", dependencies=protected)
@answered
def turned_away(body: s.Turn, session: OpsSession | None = Depends(ops_session)
                ) -> s.Envelope[s.Total]:
    if session is None:
        return sample("POST /turned-away")
    require_owner(session)
    with store.savepoint(session.conn):
        if not fresh_request(session, body):
            return envelope(session, {"total": store.turned_away_total(session.conn,
                                                                       session.ctx)})
        return envelope(session, store.turn_away(session.conn, session.ctx, body.delta))
