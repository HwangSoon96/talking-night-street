import os
from importlib.util import find_spec
from urllib.parse import urlencode

from fastapi import Depends, Request

from core import ports
from core.samples import NIGHT, session_headers
from core.schemas import Link
from core.storage import Problem, SCOPE, digest, guest_invite, session


def share_url(ctx, row):
    if ctx.role not in ("host", "office") or not row["confirmed_ids"]:
        return None
    invite = guest_invite(ctx.space, ctx.epoch, row["host_token_hash"])
    if digest(invite) != row["invites"]["guest"]:
        return None
    query = urlencode({"space": ctx.space, "from": NIGHT["from"], "invite": invite})
    base = os.getenv("WEB_BASE_URL", "http://localhost:3000").rstrip("/")
    return f"{base}/guest?{query}"


def install(app):
    if find_spec("api.ops.deps") is None:
        return
    from api.ops.deps import OpsSession, ops_session
    from api.ops import service

    async def read_link(request: Request):
        if request.url.path == "/api/link":
            try:
                return Link.model_validate(await request.json())
            except ValueError:
                raise Problem("INVALID_LINK", 422)

    def authenticated(request: Request, headers=Depends(session_headers), link=Depends(read_link)):
        with session(headers, {"host", "guest", "office", "owner"}) as (db, ctx, row):
            if request.url.path in ("/api/link", "/api/search") and ctx.role != "guest":
                raise Problem("FORBIDDEN", 403)
            if link and link.epoch != ctx.epoch:
                raise Problem("STALE_EPOCH", 409)
            if link and link.step in ("select", "route"):
                if row["stopped"]:
                    raise Problem("GUIDE_STOPPED", 409)
                guide = service.available(db, ctx, link.from_code, "any")
                if not any(shop["id"] == link.to_shop for shop in guide["items"]):
                    raise Problem("SHOP_UNAVAILABLE", 409)
            yield OpsSession(db, ctx, ports, share_url(ctx, row))
            if link and link.step == "select":
                db.execute(f"""UPDATE app.agent_sessions SET selected_shop=(
                    SELECT to_shop FROM app.link_logs WHERE {SCOPE} AND device_id=%s
                    AND step='select' ORDER BY id DESC LIMIT 1)
                    WHERE {SCOPE} AND device_id=%s AND role='guest'""",
                    (*ports.key(ctx), ctx.device_id, *ports.key(ctx), ctx.device_id))

    app.dependency_overrides[ops_session] = authenticated
