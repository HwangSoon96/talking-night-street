from dataclasses import replace
from datetime import date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query, Response
from fastapi.concurrency import run_in_threadpool
from psycopg.types.json import Jsonb

from agent import advice, claude
from agent.events import consume, notify, send
from agent.owner_talk import DESCRIPTIONS
from agent.trace import event, finish, recording, snapshot
from api.ops import service
from core import schemas as s
from core.engine import briefing, estimate, opening, settle
from core.ports import emit, key
from core.samples import NIGHT, session_headers
from core.storage import (
    Problem, SCOPE, bump, context, database, digest, envelope, join,
    latest, public_shop, seed, session, shops, token,
)

router = APIRouter(tags=["agent"])
Headers = Annotated[tuple, Depends(session_headers)]
stale = {409: {"model": s.Error, "description": "STALE_VERSION"}}
host = {"host"}
owners = {"owner"}
users = {"owner", "guest"}


WAIT = timedelta(minutes=30)


def guiding_ends_at(night):
    return datetime.fromisoformat(f"{night}T23:30:00+09:00")


def progress(row):
    return {k: row[k] for k in s.Progress.model_fields}


@router.post("/demo/spaces", status_code=201)
def demo_spaces(body: s.Model) -> s.Envelope[s.Space]:
    space, secret = token(), token()
    with database() as db:
        data = seed(db, space, 1, digest(secret))
        ctx = context(latest(db, space))
        return envelope(ctx, dict(data, space=space, host_token=secret, night=ctx.night))


@router.post("/demo/join")
def demo_join(body: s.Join, x_device_id: str | None = Header(None, min_length=1)) -> s.Envelope[s.Joined]:
    with database() as db:
        ctx, data = join(db, body, x_device_id)
        if ctx.role in users and x_device_id:
            if ctx.role == "guest":
                send(db, ctx, ctx.device_id, ctx.role, "원하는 업종이나 분위기를 알려 주세요.")
            else:
                send(db, ctx, ctx.device_id, ctx.role, "영업 조건과 비용이 궁금하시면 계산해 드릴게요.",
                     ["ask_estimate"])
        return envelope(ctx, data)


@router.get("/demo/state")
def demo_state(headers: Headers) -> s.Envelope[s.Snapshot]:
    with session(headers, host) as (db, ctx, row):
        codes = db.execute(f"SELECT * FROM app.guide_qrs WHERE {SCOPE}", key(ctx)).fetchall()
        rows = shops(db, ctx)
        return envelope(ctx, dict(progress(row), night=ctx.night,
            pledged_ids=sorted(r["id"] for r in rows if r["pledged"]),
            expected_count=len(settle(rows)[0]) if row["phase"] == "collecting" else None,
            shops=[public_shop(r) for r in rows],
            guide_codes=[r["code"] for r in codes if r["purpose"] == "guide"],
            arrival_codes={r["shop_id"]: r["code"] for r in codes if r["purpose"] == "arrive"}))


@router.post("/demo/reset")
def demo_reset(body: s.Write, headers: Headers) -> s.Envelope[s.Reset]:
    with session(headers, host, body) as (db, ctx, row):
        data = seed(db, ctx.space, ctx.epoch + 1, row["host_token_hash"])
        return envelope(context(latest(db, ctx.space)), dict(data, epoch=ctx.epoch + 1))


@router.post("/demo/step")
def demo_step(body: s.Step, headers: Headers) -> s.Envelope[s.Progress]:
    with session(headers, host, body) as (db, ctx, row):
        step = body.step
        day = date.fromisoformat(ctx.night)
        phases = {"settle": ("collecting", "confirmed", -2, "21:00"),
                  "open": ("confirmed", "operating", 0, "22:30"),
                  "finish": ("operating", "finished", 1, "00:01")}
        if step in phases:
            previous, phase, offset, clock = phases[step]
            if row["phase"] != previous:
                raise Problem("INVALID_PHASE")
            row["phase"] = phase
            ctx = replace(ctx, now=f"{day + timedelta(days=offset)}T{clock}:00+09:00")
        if step == "settle":
            row["confirmed_ids"], _ = settle(shops(db, ctx))
        elif step == "open":
            if not row["confirmed_ids"]:
                raise Problem("NO_CONFIRMED_SHOPS")
            emit(db, ctx, "opening", {"at": ctx.now})
            for shop in shops(db, ctx):
                sid = shop["id"]
                if sid == "H" or sid not in row["confirmed_ids"] or shop["state"] != "unknown":
                    continue
                if hasattr(service, "set_state"):
                    service.set_state(db, ctx, sid, "open")
                else:
                    db.execute(f"""UPDATE app.shop_states SET state='open',changed_at=%s
                        WHERE {SCOPE} AND shop_id=%s""", (ctx.now, *key(ctx), sid))
        elif step == "finish":
            db.execute(f"""UPDATE app.pledges SET no_show_count=no_show_count+1 WHERE {SCOPE}
                AND shop_id=ANY(%s) AND shop_id IN (SELECT shop_id FROM app.shop_states
                WHERE {SCOPE} AND state='unknown')""", (*key(ctx), row["confirmed_ids"], *key(ctx)))
            service.fill_virtual_sales(db, ctx, row["confirmed_ids"])
        elif step == "crowd":
            row["crowd_level"] = "보통" if row["crowd_level"] == "여유" else "여유"
        elif step == "rain":
            if row["phase"] != "confirmed" or row["rainy"]:
                raise Problem("INVALID_PHASE")
            row["rainy"] = True
            emit(db, ctx, "rain", {})
        elif step == "wait":
            later = datetime.fromisoformat(ctx.now) + WAIT
            if row["phase"] != "operating" or later >= guiding_ends_at(ctx.night):
                raise Problem("INVALID_PHASE")
            ctx = replace(ctx, now=later.isoformat())
        elif step == "stop":
            row["stopped"] = True
            notify(db, ctx, "stop", {})
        db.execute(f"""UPDATE app.nights SET phase=%s,confirmed_ids=%s,rainy=%s,stopped=%s,
                   crowd_level=%s,demo_now=%s WHERE {SCOPE}""",
                   (row["phase"], row["confirmed_ids"], row["rainy"], row["stopped"],
                    row["crowd_level"], ctx.now, *key(ctx)))
        return envelope(bump(db, ctx), progress(row))


@router.get("/owner")
def owner(headers: Headers) -> s.Envelope[s.Owner]:
    with session(headers, owners) as (db, ctx, row):
        shop = next(r for r in shops(db, ctx) if r["id"] == ctx.shop_id)
        history = advice.history(db, ctx)
        reference_day = ctx.now[:10] if row["phase"] == "finished" else ctx.night
        last_night = NIGHT["last_night"].get(ctx.shop_id)
        return envelope(ctx, dict(shop=public_shop(shop), cost=shop["cost"],
            candidate=advice.candidate(db, ctx), pledge=advice.pledge_for(shop, ctx) if shop["pledged"] else None,
            night=ctx.night, candidate_nights=service.candidate_nights(db, ctx),
            resting=shop["resting"],
            phase=row["phase"], history=history, last_night=last_night,
            opening=opening(ctx.night, history, last_night),
            confirmed_ids=row["confirmed_ids"], rainy=row["rainy"], stopped=row["stopped"],
            briefing=briefing(reference_day, row["rainy"] and row["phase"] != "finished",
                              history, advice.demand(db, ctx, shop["kind"]))))


@router.post("/pledge/preview")
def pledge_preview(body: s.Pledge, headers: Headers) -> s.Envelope[s.Estimate]:
    with session(headers, owners) as (db, ctx, row):
        return envelope(ctx, estimate(shops(db, ctx), ctx.shop_id, body))


@router.post("/pledge", responses=stale)
def pledge(body: s.Save, headers: Headers) -> s.Envelope[s.Estimate]:
    with session(headers, owners, body, body.expected_version) as (db, ctx, row):
        if row["phase"] != "collecting":
            raise Problem("PLEDGE_CLOSED")
        result = estimate(shops(db, ctx), ctx.shop_id, body, True)
        db.execute(f"""UPDATE app.pledges SET need=%s,last_order=%s,close=%s,cost=%s,perk=%s
                       WHERE {SCOPE} AND shop_id=%s""",
                   (body.need, body.last_order, body.cost.close, Jsonb(body.cost.model_dump()),
                    body.perk, *key(ctx), ctx.shop_id))
        emit(db, ctx, "pledge", {"shop_id": ctx.shop_id})
        return envelope(bump(db, ctx), result)


@router.post("/pledge/rest", responses=stale)
def pledge_rest(body: s.Rest, headers: Headers) -> s.Envelope[s.Rested]:
    with session(headers, owners, body, body.expected_version) as (db, ctx, row):
        if row["phase"] != "collecting":
            raise Problem("PLEDGE_CLOSED")
        emit(db, ctx, "pledge_rest", {"shop_id": ctx.shop_id})
        return envelope(bump(db, ctx), {"resting": True})


def prepare_chat(body, headers):
    with session(headers, users, body) as (db, ctx, row):
        snapshot(ctx, row)
        if row["stopped"]:
            return ctx, advice.Prepared(stopped_reply(), skip="resident_stop")
        return ctx, advice.prepare(db, ctx, row, body.text)


def checked_reply(headers, ctx, reply):
    with session(headers, users) as (db, current, row):
        event("recheck", version=current.version, stopped=row["stopped"], epoch=current.epoch)
        if current.epoch != ctx.epoch:
            raise Problem("STALE_EPOCH", 409)
        if row["stopped"]:
            return envelope(current, stopped_reply())
        if ctx.role == "guest" and current.version != ctx.version:
            return envelope(current, s.Reply(text="영업 상태가 바뀌었어요. 다시 조회해 주세요.",
                facts=[], actions=[], extracted_intent={}, fallback=True))
        return envelope(ctx, reply)


@router.post("/agent/chat")
async def agent_chat(body: s.Chat, headers: Headers, response: Response) -> s.Envelope[s.Reply]:
    with recording(body.text, response, "chat"):
        ctx, prepared = await run_in_threadpool(prepare_chat, body, headers)
        reply = await reply_to(body.text, prepared)
        if prepared.skip == "resident_stop":
            return finish(envelope(ctx, reply))
        return finish(await run_in_threadpool(checked_reply, headers, ctx, reply))


async def reply_to(question, prepared):
    if prepared.choices:
        topic = await claude.pick_topic(question, {k: DESCRIPTIONS[k] for k in prepared.choices})
        if topic:
            return prepared.choices[topic].model_copy(update={"fallback": False})
    if prepared.skip:
        event("skip", reason=prepared.skip)
        if prepared.judge and (screened := await claude.screen(question, prepared.reply)):
            return screened
        return prepared.reply
    return await claude.render(question, prepared.reply, prepared.evidence, topics=prepared.topics,
                               judge=prepared.judge)


def stopped_reply():
    return s.Reply(text="주민 요청으로 오늘 안내를 중단했어요.", facts=["stop"],
                   actions=[], extracted_intent={}, fallback=True)


@router.get("/agent/messages")
def agent_messages(headers: Headers, after: int = Query(0, ge=0)) -> s.Envelope[s.Messages]:
    with session(headers, users) as (db, ctx, row):
        consume(db, ctx)
        records = db.execute(f"""SELECT * FROM app.agent_messages WHERE {SCOPE}
            AND device_id=%s AND role=%s AND seq>%s ORDER BY seq LIMIT 100""",
            (*key(ctx), ctx.device_id, ctx.role, after)).fetchall()
        items = [dict(r["content"], message_id=r["message_id"], seq=r["seq"]) for r in records]
        if row["stopped"]:
            items = [i for i in items if not i["actions"]]
        return envelope(ctx, dict(items=items, next_seq=records[-1]["seq"] if records else after))


def respond(body, headers):
    with session(headers, users, body) as (db, ctx, row):
        snapshot(ctx, row)
        args = (*key(ctx), body.message_id)
        msg = db.execute(f"""SELECT content FROM app.agent_messages WHERE {SCOPE}
            AND message_id=%s AND device_id=%s AND role=%s""",
            (*args, ctx.device_id, ctx.role)).fetchone()
        if not msg or body.action not in msg["content"]["actions"] or row["stopped"]:
            raise Problem("ACTION_UNAVAILABLE", 403)
        if db.execute(f"SELECT 1 FROM app.agent_actions WHERE {SCOPE} AND message_id=%s", args).fetchone():
            raise Problem("ALREADY_RESPONDED", 409)
        result = dict(status="ok", text="유지했어요.", actions=[], facts=[], guide=None)
        if body.action == "show_alternative":
            user = advice.memory(db, ctx)
            guide = advice.available(db, ctx, row, user, exclude=user["selected_shop"])
            result.update(guide=guide, text="지금 가능한 대안이 없어요.")
            if guide["items"]:
                item = guide["items"][0]
                perk = f" {item['perk']} 혜택이 있어요." if item["perk"] else ""
                voucher = " 달빛상품권을 쓸 수 있어요." if item["dalbit_voucher"] else ""
                result.update(text=f"{item['name']}까지 걸어서 {guide['walk_min']}분이에요.{voucher}{perk}",
                              facts=[f"{item['id']}.open"])
        elif body.action == "withdraw":
            if row["phase"] != "confirmed" or ctx.shop_id not in row["confirmed_ids"]:
                raise Problem("INVALID_PHASE")
            ids, _ = settle([r for r in shops(db, ctx) if r["id"] in row["confirmed_ids"]],
                            [ctx.shop_id])
            db.execute(f"UPDATE app.nights SET confirmed_ids=%s WHERE {SCOPE}", (ids, *key(ctx)))
            ctx = bump(db, ctx)
            result["text"] = "참여를 철회했어요."
        db.execute("INSERT INTO app.agent_actions VALUES (%s,%s,%s,%s,%s,%s)",
                   (*args, body.action, Jsonb(result)))
        return ctx, result


@router.post("/agent/respond")
async def agent_respond(body: s.Respond, headers: Headers, response: Response) -> s.Envelope[s.Answer]:
    with recording(body.action, response, "respond"):
        return finish(await resolve_action(body, headers))


async def resolve_action(body, headers):
    ctx, result = await run_in_threadpool(respond, body, headers)
    if result["guide"] and result["guide"]["items"]:
        reply = s.Reply(text=result["text"], facts=result["facts"], actions=[],
                        extracted_intent={}, fallback=True)
        rendered = await claude.render("다른 가게를 알려 주세요.", reply,
                                       {"get_alternative_store": result["guide"]}, alternative=True)
        checked = await run_in_threadpool(checked_reply, headers, ctx, rendered)
        if checked["version"] != ctx.version or checked["data"] is not rendered:
            return {**checked, "data": dict(status="blocked", text=checked["data"].text,
                                             facts=[], actions=[], guide=None)}
        result["text"] = rendered.text
        result["fallback"] = rendered.fallback
    return envelope(ctx, result)
