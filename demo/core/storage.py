import hashlib
import hmac
import os
import secrets
from contextlib import contextmanager
from dataclasses import replace
from functools import lru_cache
from zoneinfo import ZoneInfo

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import ConnectionPool

from core.ports import Ctx, key
from core.samples import NIGHT

SHOPS = {s["id"]: s for s in NIGHT["shops"]}
SEOUL = ZoneInfo("Asia/Seoul")
SCOPE = "(space_id,epoch,night)=(%s,%s,%s)"


class Problem(Exception):
    def __init__(self, code, status=400):
        self.code = code
        self.status = status


@lru_cache
def pool(url):
    return ConnectionPool(url, min_size=0, max_size=8, timeout=5,
                          kwargs={"row_factory": dict_row}, open=True)


def database():
    url = os.getenv("DATABASE_URL")
    if not url:
        raise Problem("DATABASE_NOT_CONFIGURED", 503)
    return pool(url).connection()


def token():
    return secrets.token_urlsafe(24)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def guest_invite(space, epoch, host_hash):
    signature = hmac.digest(host_hash.encode(), f"guest:{space}:{epoch}".encode(), "sha256")
    return f"{space}.{signature.hex()}"


def seed(db, space, epoch, host_hash):
    invite = {k: f"{space}.{token()}" for k in ["guest", "office", *SHOPS]}
    invite["guest"] = guest_invite(space, epoch, host_hash)
    db.execute("INSERT INTO app.spaces VALUES (%s,%s,%s,%s)",
               (space, epoch, host_hash, Jsonb({k: digest(v) for k, v in invite.items()})))
    scope = (space, epoch, NIGHT["night"])
    db.execute("""INSERT INTO app.nights(space_id,epoch,night,demo_now)
                  VALUES (%s,%s,%s,%s)""", (*scope, NIGHT["now"]))
    for sid, shop in SHOPS.items():
        db.execute("""INSERT INTO app.pledges VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                   (*scope, sid, shop["need"], shop["last_order"], NIGHT["cost"]["close"],
                    Jsonb(NIGHT["cost"]), shop["perk"], shop["no_show_count"]))
        db.execute("""INSERT INTO app.shop_states(space_id,epoch,night,shop_id,changed_at)
                      VALUES (%s,%s,%s,%s,%s)""", (*scope, sid, NIGHT["now"]))
        db.execute("INSERT INTO app.guide_qrs VALUES (%s,%s,%s,%s,%s,'arrive')",
                   (*scope, token(), sid))
    db.execute("INSERT INTO app.guide_qrs VALUES (%s,%s,%s,%s,NULL,'guide')",
               (*scope, NIGHT["from"]))
    return dict(phase="collecting", guest_invite=invite["guest"], office_invite=invite["office"],
                owner_invites={sid: invite[sid] for sid in SHOPS})


def latest(db, space):
    db.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s,0))", (space,))
    row = db.execute("""SELECT * FROM app.spaces JOIN app.nights USING(space_id,epoch)
                        WHERE space_id=%s ORDER BY epoch DESC,night DESC LIMIT 1
                        FOR UPDATE OF nights""", (space,)).fetchone()
    if not row:
        raise Problem("INVALID_SPACE", 403)
    return row


def context(row, role="host", shop=None, device="host"):
    return Ctx(row["space_id"], row["epoch"], str(row["night"]),
               row["demo_now"].astimezone(SEOUL).isoformat(), role, shop, device, row["version"])


def join(db, body, device):
    space = body.invite.partition(".")[0]
    row = latest(db, space)
    if (body.role == "owner") != (body.shop_id is not None) or (
            body.shop_id and body.shop_id not in SHOPS):
        raise Problem("INVALID_SHOP")
    if row["invites"].get(body.shop_id or body.role) != digest(body.invite):
        raise Problem("INVALID_INVITE", 403)
    secret = token()
    if device and device.startswith("pending:"):
        raise Problem("INVALID_DEVICE")
    device = device or "pending:" + token()
    ctx = context(row, body.role, body.shop_id, device)
    saved = db.execute("""INSERT INTO app.agent_sessions(space_id,epoch,night,device_id,role,shop_id,token_hash)
                  VALUES (%s,%s,%s,%s,%s,%s,%s)
                  ON CONFLICT (space_id,epoch,night,device_id,role) DO UPDATE SET
                  token_hash=excluded.token_hash
                  WHERE agent_sessions.shop_id IS NOT DISTINCT FROM excluded.shop_id""",
               (*key(ctx), device, body.role, body.shop_id, digest(secret)))
    if not saved.rowcount:
        raise Problem("DEVICE_IN_USE", 409)
    return ctx, dict(space=space, role_token=secret, role=body.role, shop_id=body.shop_id)


@contextmanager
def session(headers, roles, write=None, expected=None):
    space, device, secret = headers
    with database() as db:
        row = latest(db, space)
        ctx = context(row, device=device)
        if device.startswith("pending:"):
            raise Problem("INVALID_DEVICE")
        if row["host_token_hash"] != digest(secret):
            user = db.execute(f"""SELECT * FROM app.agent_sessions WHERE {SCOPE}
                                  AND token_hash=%s""", (*key(ctx), digest(secret))).fetchone()
            if not user:
                raise Problem("INVALID_TOKEN", 403)
            ctx = replace(ctx, role=user["role"], shop_id=user["shop_id"])
            if user["device_id"].startswith("pending:"):
                if db.execute(f"""SELECT 1 FROM app.agent_sessions WHERE {SCOPE}
                                  AND device_id=%s AND role=%s""",
                              (*key(ctx), device, ctx.role)).fetchone():
                    raise Problem("DEVICE_IN_USE", 409)
                if write or ctx.role == "guest":
                    db.execute(f"""UPDATE app.agent_sessions SET device_id=%s WHERE {SCOPE}
                                   AND token_hash=%s""", (device, *key(ctx), digest(secret)))
            elif user["device_id"] != device:
                raise Problem("INVALID_DEVICE", 403)
        if ctx.role not in roles:
            raise Problem("FORBIDDEN", 403)
        if write:
            if ctx.epoch != write.epoch:
                raise Problem("STALE_EPOCH", 409)
            if expected is not None and expected != ctx.version:
                raise Problem("STALE_VERSION", 409)
            if not db.execute("""INSERT INTO app.requests VALUES (%s,%s,%s)
                                 ON CONFLICT DO NOTHING""", (space, ctx.epoch, write.request_id)).rowcount:
                raise Problem("DUPLICATE_REQUEST", 409)
        yield db, ctx, row


def pledge_answers(db, ctx):
    rows = db.execute(f"""SELECT DISTINCT ON (payload->>'shop_id') payload->>'shop_id' AS shop_id, event_type
                          FROM app.agent_events WHERE {SCOPE} AND event_type IN ('pledge','pledge_rest')
                          ORDER BY payload->>'shop_id', id DESC""", key(ctx))
    return {r["shop_id"]: r["event_type"] for r in rows}


def shops(db, ctx):
    rows = db.execute(f"""SELECT p.*,s.state FROM app.pledges p JOIN app.shop_states s
                          USING(space_id,epoch,night,shop_id) WHERE {SCOPE}""", key(ctx))
    records = {r["shop_id"]: r for r in rows}
    answers = pledge_answers(db, ctx)
    return [dict(shop, **{k: records[sid][k] for k in
                         ("need","cost","state","perk","no_show_count")},
                 resting=answers.get(sid) == "pledge_rest", pledged=answers.get(sid) == "pledge",
                 close=records[sid]["cost"]["close"],
                 last_order=records[sid]["last_order"].strftime("%H:%M"))
            for sid, shop in SHOPS.items()]


def public_shop(row):
    return {k: row[k] for k in SHOPS[row["id"]]}


def bump(db, ctx):
    db.execute(f"UPDATE app.nights SET version=version+1 WHERE {SCOPE}", key(ctx))
    return replace(ctx, version=ctx.version + 1)


def envelope(ctx, data):
    return dict(epoch=ctx.epoch, version=ctx.version, now=ctx.now, data=data)
