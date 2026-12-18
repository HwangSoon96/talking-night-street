import json
import re
from datetime import datetime, timedelta

from agent import guest_graph, owner_graph
from agent.trace import event
from api.ops import service
from core.engine import break_even, estimate, minutes
from core.ports import key
from core.samples import NIGHT
from core.schemas import Cost, Guide, Pledge, Reply
from core.storage import SCOPE, SHOPS, shops

KINDS = {"분식": "snack", "한식": "korean", "국수": "noodle", "카페": "cafe"}


def candidate(db, ctx, stores=service):
    try:
        result = stores.candidate(db, ctx)
        source = "api.ops.service.candidate"
    except NotImplementedError:
        result = {**NIGHT["candidate"], "source": "night.json (시연)"}
        source = "fixtures/night.json"
    event("candidate", night=ctx.night, source=source, result=result)
    return result


def demand(db, ctx, kind, stores=service):
    try:
        summary = stores.summary(db, ctx)
        if summary and "unmet" in summary:
            event("demand", source="api.ops.service.summary", night=ctx.night,
                  kind=kind, count=summary["unmet"].get(kind))
            return summary["unmet"].get(kind)
    except NotImplementedError:
        pass
    record = db.execute("""SELECT max(night) AS observed, count(*) FILTER (WHERE unmet) AS total FROM app.search_logs
            WHERE space_id=%s AND epoch=%s AND kind=%s AND night=(
              SELECT max(night) FROM app.nights WHERE space_id=%s AND epoch=%s AND night<=%s
              AND phase='finished' AND cardinality(confirmed_ids)>0)
            HAVING count(*)>0""", (ctx.space, ctx.epoch, kind, *key(ctx))).fetchone()
    event("demand", source="app.search_logs", kind=kind, latest_finished_by=ctx.night,
          observed=record["observed"] if record else None, count=record["total"] if record else None)
    return record["total"] if record else None


def history(db, ctx):
    records = {h["night"]: h for h in NIGHT["history"] if h["shop"] == ctx.shop_id}
    sources = {day: "fixtures/night.json" for day in records}
    rows = db.execute("""SELECT night,low,high,cost FROM app.sales_logs
        JOIN app.pledges USING(space_id,epoch,night,shop_id)
        JOIN app.nights USING(space_id,epoch,night)
        WHERE space_id=%s AND epoch=%s AND night<=%s AND shop_id=%s
        AND phase='finished' AND shop_id=ANY(confirmed_ids)
        AND outcome IS DISTINCT FROM 'virtual'""", (*key(ctx), ctx.shop_id))
    for row in rows:
        day = str(row["night"])
        sources[day] = "app.sales_logs + app.pledges"
        records[day] = dict(shop=ctx.shop_id, night=day, low=row["low"], high=row["high"],
                            target=break_even(Cost(**row["cost"]))[0])
    event("history", shop=ctx.shop_id, through=ctx.night, sources=sources, records=records)
    return [records[d] for d in sorted(records)]


def pledge_for(row, ctx):
    return Pledge(**{k: row[k] for k in ("need", "last_order", "cost", "perk")},
                  expected_version=ctx.version)


def memory(db, ctx):
    return db.execute(f"""SELECT * FROM app.agent_sessions WHERE {SCOPE}
                          AND device_id=%s AND role='guest'""", (*key(ctx), ctx.device_id)).fetchone()


def available(db, ctx, night, user, kind="any", exclude=None, stores=service):
    event("search", kind_or_tag=kind, from_code=NIGHT["from"], exclude_id=exclude,
          exclude_kinds=user["rejected_kinds"], rejected_shops=user["rejected_shops"])
    now = datetime.fromisoformat(ctx.now)
    result = dict(status="blocked", kind=kind, walk_min=8, crowd=night["crowd_level"],
                  items=[], **{"from": NIGHT["from"]})
    if (night["stopped"] or night["phase"] != "operating" or
            not 1080 <= now.hour * 60 + now.minute < 1410 or str(now.date()) != ctx.night):
        event("search_result", source="availability_gate", guide=result)
        return result
    rejected = user["rejected_kinds"]
    try:
        guide = stores.available(db, ctx, NIGHT["from"], kind, exclude, rejected)
        source = "api.ops.service.available"
    except NotImplementedError:
        result["status"] = "active"
        for row in shops(db, ctx):
            if row["id"] not in night["confirmed_ids"] or row["state"] != "open":
                continue
            if kind not in ("any", row["kind"], *row["tags"]):
                continue
            deadline = now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(
                minutes=minutes(row["last_order"]))
            margin = (deadline - now - timedelta(minutes=8)).total_seconds()
            if margin >= 300:
                result["items"].append(dict(
                    {k: row[k] for k in ("id", "name", "kind", "last_order", "perk", "dalbit_voucher")},
                    confirmed_at="22:30", margin_min=int(margin // 60)))
        result["items"].sort(key=lambda item: -item["margin_min"])
        guide = result
        source = "fixtures/night.json + app.pledges + app.shop_states"
    guide = Guide.model_validate(guide).model_dump(by_alias=True)
    event("search_result", source=source, guide=guide)
    guide["items"] = [s for s in guide["items"] if s["kind"] not in rejected
                      and s["id"] not in [exclude, *user["rejected_shops"]]]
    return guide


def guest(db, ctx, night, text, stores):
    user = memory(db, ctx)
    rejected = set(user["rejected_kinds"])
    tags = set(user["preferred_tags"])
    kind = "any"
    for word, code in KINDS.items():
        if re.search(word + r"(?:집)?(?:은|는|이|가)?\s*(별로|싫|빼|말고|제외)", text):
            rejected.add(code)
        elif word in text:
            kind = code
    for shop in SHOPS.values():
        tags.update(t for t in shop["tags"] if t in text)
    intent = dict(preferred_tags=sorted(tags), rejected_kinds=sorted(rejected))
    event("intent", previous_tags=user["preferred_tags"], previous_rejections=user["rejected_kinds"],
          matched=[word for word in KINDS if word in text], **intent)
    db.execute(f"""UPDATE app.agent_sessions SET preferred_tags=%s,rejected_kinds=%s
                   WHERE {SCOPE} AND device_id=%s AND role='guest'""",
               (*intent.values(), *key(ctx), ctx.device_id))
    query = next((tag for tag in sorted(tags) if tag in text), kind) if kind == "any" else kind
    guide = available(db, ctx, night, {**user, **intent}, query, stores=stores)
    names = [i["name"] for i in guide["items"]]
    answer = "지금 안내할 가게가 없어요."
    if names:
        answer = f"걸어서 {guide['walk_min']}분 거리에서 {', '.join(names)}에 주문할 수 있어요."
    if re.search("메뉴|가격|얼마|원짜리|팔아|파나요|라면|김밥|칼국수|떡볶이|삼겹살|아메리카노", text):
        answer = "실제 메뉴 정보는 확인되지 않아 업종·태그 기준으로 안내해요."
    return answer, {"find_available_stores": guide}, intent, guide["items"]


def owner(db, ctx, text, stores):
    rows = shops(db, ctx)
    row = next(r for r in rows if r["id"] == ctx.shop_id)
    proposal = pledge_for(row, ctx)
    need = re.search(r"(\d{1,3})\s*곳", text)
    staff = re.search(r"(?:알바|직원)\s*(\d{1,3})\s*명", text)
    if need and int(need[1]):
        proposal.need = int(need[1])
    if staff:
        proposal.cost.staff = int(staff[1])
    event("simulation", shop=ctx.shop_id, parsed_need=need[1] if need else None,
          parsed_staff=staff[1] if staff else None, need=proposal.need, staff=proposal.cost.staff,
          conditions=[{k: r[k] for k in ("id","need","close","last_order","no_show_count")} for r in rows])
    result = estimate(rows, ctx.shop_id, proposal)
    event("calculation", source="core.engine.estimate", result=result)
    unmet = demand(db, ctx, row["kind"], stores)
    source = candidate(db, ctx, stores)
    facts = dict(get_candidate_nights=source,
                 calculate_break_even={k: result[k] for k in ("target", "teams")},
                 simulate_pledge=result, get_unmet_demand=unmet, get_store_history=history(db, ctx))
    ratio = source.get("ratio")
    lead = f"승차 비율은 {ratio}배이고 " if ratio is not None else ""
    answer = lead + f"추가 매출 기준은 {result['target']:,}원"
    if result["teams"] is not None:
        answer += f"({result['teams']}건)"
    answer += f"이고 예상 성사는 {result['count']}곳이에요. 수수료·공과금·사장님 노동은 제외했어요."
    answer += f" 직전 밤 미충족은 {unmet}건이에요." if unmet is not None else " 직전 밤 미충족은 확인되지 않았어요."
    return answer, facts, dict(need=proposal.need, staff=proposal.cost.staff), None


def prepare(db, ctx, night, text):
    graph = owner_graph if ctx.role == "owner" else guest_graph
    evidence = {}

    def handle(state, stores):
        answer, tools, intent, items = (owner(db, ctx, text, stores) if ctx.role == "owner"
                                        else guest(db, ctx, night, text, stores))
        tools.update(get_crowd_status=night["crowd_level"], get_weather_forecast=night["rainy"])
        evidence.update(tools)
        if "메뉴" in text or "메뉴 가격" in text:
            answer = "실제 메뉴 정보는 확인되지 않아 업종·태그 기준으로 안내해요."
        elif "날씨" in text or "비 예보" in text:
            answer = "시연 기준 비 예보가 있어요." if night["rainy"] else "시연 기준 비 예보가 없어요."
        elif "혼잡" in text:
            answer = f"야장 혼잡도는 {night['crowd_level']}예요."
        return Reply(text=answer, facts=[f"{k}={json.dumps(v, ensure_ascii=False, default=str)}"
                                         for k, v in tools.items()], actions=[],
                     extracted_intent=intent, guide_items=items, fallback=True)

    reply = graph.build(service, handle).invoke({"ctx": ctx, "text": text})["reply"]
    return reply, evidence
