import asyncio
import logging
from dataclasses import replace
from datetime import timedelta

from psycopg.types.json import Jsonb

from agent.advice import available
from api.ops.service import recommendation_facts
from core.ports import get_night, key
from core.storage import SCOPE, SHOPS, context, database, token


def send(db, ctx, device, role, text, actions=(), facts=(), identity=None):
    db.execute("""INSERT INTO app.agent_messages(space_id,epoch,night,message_id,device_id,role,content)
                  VALUES (%s,%s,%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING""",
               (*key(ctx), identity or token(), device, role,
                Jsonb(dict(text=text, actions=list(actions), facts=list(facts)))))


def notify(db, ctx, event, payload):
    sid = payload.get("shop_id") or payload.get("to_shop")
    state = payload.get("state")
    if event in ("select", "link") and payload.get("step", "select") == "select" and sid in SHOPS:
        db.execute(f"""UPDATE app.agent_sessions SET selected_shop=%s WHERE {SCOPE}
                       AND device_id=%s AND role='guest'""", (sid, *key(ctx), payload["device_id"]))
        return
    if event not in ("stop", "rain") and not state:
        return
    night = get_night(db, ctx)
    if night["stopped"] and event != "stop":
        return
    lost = {entry["device_id"] for entry in payload.get("lost", [])}
    for user in db.execute(f"SELECT * FROM app.agent_sessions WHERE {SCOPE}", key(ctx)).fetchall():
        device, role = user["device_id"], user["role"]
        if event == "stop" and role in ("guest", "owner"):
            send(db, ctx, device, role, "주민 요청으로 오늘 안내를 중단했어요.")
        elif (role == "owner" and event == "rain" and night["phase"] == "confirmed"
              and user["shop_id"] in night["confirmed_ids"]):
            send(db, ctx, device, role, "비 예보가 있어요. 영업을 유지할까요?", ["keep", "withdraw"])
        elif role == "guest" and sid in SHOPS:
            if state in ("full", "soldout", "closed") and "lost" in payload:
                if device not in lost:
                    continue
                db.execute(f"""UPDATE app.agent_sessions SET selected_shop=%s
                    WHERE {SCOPE} AND device_id=%s AND role='guest'""", (sid, *key(ctx), device))
            elif user["selected_shop"] != sid:
                continue
            guest = replace(ctx, role="guest", device_id=device, shop_id=None)
            guide = available(db, guest, night, user)
            if guide["status"] != "active":
                continue
            items = {item["id"]: item for item in guide["items"]}
            if state in ("full", "soldout", "closed") and sid not in items:
                alternatives = available(db, guest, night, user, exclude=sid)["items"]
                if alternatives:
                    first = alternatives[0]
                    send(db, ctx, device, role, f"선택한 가게는 지금 주문이 어려워요. {first['name']}도 볼까요?",
                         ["show_alternative"], [f"{sid}.{state}", f"{first['id']}.open",
                                                *recommendation_facts(first["id"], sid)])
                else:
                    send(db, ctx, device, role, "선택한 가게는 지금 주문이 어려워요.")
            elif state == "open" and sid in items:
                send(db, ctx, device, role, "선택한 가게가 다시 열었어요.", facts=[f"{sid}.open"])


def consume(db, ctx):
    events = db.execute(f"""SELECT * FROM app.agent_events WHERE {SCOPE}
                            AND processed_at IS NULL ORDER BY id FOR UPDATE SKIP LOCKED""", key(ctx))
    for event in events.fetchall():
        notify(db, ctx, event["event_type"], event["payload"])
        db.execute(f"""UPDATE app.agent_events SET processed_at=now()
                       WHERE {SCOPE} AND id=%s""", (*key(ctx), event["id"]))


def tick(space=None):
    with database() as db:
        nights = db.execute("""SELECT n.* FROM app.nights n
            WHERE (%s::text IS NULL OR n.space_id=%s)
            AND NOT EXISTS (SELECT 1 FROM app.spaces s WHERE s.space_id=n.space_id AND s.epoch>n.epoch)
            AND (phase='operating' OR EXISTS (SELECT 1 FROM app.agent_events e
            WHERE (e.space_id,e.epoch,e.night)=(n.space_id,n.epoch,n.night) AND processed_at IS NULL))
            FOR UPDATE SKIP LOCKED""", (space, space)).fetchall()
        for row in nights:
            ctx = context(row)
            consume(db, ctx)
            if row["stopped"] or row["phase"] != "operating":
                continue
            users = db.execute(f"""SELECT device_id,changed_at FROM app.agent_sessions
                JOIN app.shop_states USING(space_id,epoch,night,shop_id)
                WHERE {SCOPE} AND role='owner' AND state='full'
                AND changed_at <= %s""", (*key(ctx), row["demo_now"] - timedelta(minutes=30)))
            for user in users.fetchall():
                send(db, ctx, user["device_id"], "owner", "만석 후 30분이 지났어요. 다시 받을 수 있나요?",
                     identity=f"full:{user['device_id']}:{user['changed_at']}")


async def worker():
    while True:
        try:
            await asyncio.to_thread(tick)
        except Exception as exc:
            logging.warning("Agent worker error %s", type(exc).__name__)
        await asyncio.sleep(5)
