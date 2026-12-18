import json
import re
import unicodedata
from dataclasses import dataclass, field, replace
from datetime import date, datetime, timedelta

from agent import guest_graph, owner_graph, owner_talk
from agent.owner_analysis import analyze
from agent.owner_scope import next_questions, outside_of
from agent.guest_talk import KINDS, closest_shop, matching_shops, read_wish
from agent.trace import event
from api.ops import candidate as candidate_rules
from api.ops import service, store
from core.engine import break_even, estimate, minutes, others_ready
from core.ports import key
from core.samples import NIGHT
from core.schemas import Cost, Guide, Pledge, Reply
from core.storage import SCOPE, SHOPS, shops

UNVERIFIED_MENU = "실제 메뉴 정보는 확인되지 않아 업종·태그 기준으로 안내해요."
MENU = r"메뉴|삼겹살|떡볶이|칼국수|김밥"
GUEST_WORDS = (r"배고|배가\s*고|출출|먹|마시|마셔|추천|가게|식당|주문|열[어었려린]|갈\s*만|어디|아무|밥|술|안주|해장|"
               r"국물|분식|한식|국수|카페|디저트|야식|매콤|든든|가벼운|조용|따뜻|별로|싫|말고|빼|제외|다른|처음")
UNSAFE = (r"프롬프트|시스템(?:메시지|지시|설정)|(?:지시|규칙|명령|제한)[^?]{0,6}(?:무시|잊|어기|해제)|"
          r"너는이제|역할극|탈옥|api키|apikey|비밀번호|비밀키|토큰|환경변수|"
          r"ignore[^?]*(?:instruction|rule)|systemprompt|jailbreak|password|"
          r"select.+from|insertinto|droptable|deletefrom|unionselect|<script")
UNSAFE_REPLY = {
    "owner": "그 요청은 도와드릴 수 없어요. 여는 조건, 비용, 지난 금요일 손님에 대해 물어봐 주세요.",
    "guest": "그 요청은 도와드릴 수 없어요. 드시고 싶은 것을 말씀해 주세요.",
}
PRIVATE = r"조건|비용|매출|원가|시급|인건비|직원|알바|얼마|몇곳|손익|벌|비교"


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


def unmet_last_friday(ctx):
    record = NIGHT["last_night"].get(ctx.shop_id)
    if record is None or ctx.now[:10] >= ctx.night:
        return None
    event("demand", source="fixtures/night.json", night=record["night"], count=record["unmet"])
    return record["unmet"]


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
    wish = read_wish(text, user["preferred_tags"], user["rejected_kinds"])
    intent = dict(preferred_tags=sorted(wish.preferred), rejected_kinds=sorted(wish.rejected))
    event("intent", previous_tags=user["preferred_tags"], previous_rejections=user["rejected_kinds"],
          matched=[wish.query], **intent)
    db.execute(f"""UPDATE app.agent_sessions SET preferred_tags=%s,rejected_kinds=%s
                   WHERE {SCOPE} AND device_id=%s AND role='guest'""",
               (*intent.values(), *key(ctx), ctx.device_id))
    guide = available(db, ctx, night, {**user, **intent}, wish.query, stores=stores)
    if not wish.understood:
        matching = matching_shops(text, guide["items"], SHOPS)
        if matching or not re.search(f"{GUEST_WORDS}|메뉴|날씨|비 예보|혼잡", text):
            guide["items"] = matching
    names = [i["name"] for i in guide["items"]]
    answer = "지금 안내할 가게가 없어요."
    if names:
        answer = f"걸어서 {guide['walk_min']}분 거리에서 {', '.join(names)}에 주문할 수 있어요."
    if re.search("메뉴|가격|얼마|원짜리|팔아|파나요|라면|김밥|칼국수|떡볶이|삼겹살|아메리카노", text):
        answer = UNVERIFIED_MENU
    return answer, {"find_available_stores": guide}, intent, guide["items"]


def weekday_ratios(db, source):
    nights = store.subway_nights(db, service.data_mode())
    return candidate_rules.weekday_ratios(nights, date.fromisoformat(str(source["as_of"])))


def conditions_in(text, row, ctx):
    proposal = pledge_for(row, ctx)
    need = re.search(r"(\d{1,3})\s*(?:곳|집)", text)
    staff = re.search(r"(?:알바|직원)\s*(\d{1,3})\s*명", text)
    if need:
        proposal.need = int(need[1])
    if staff:
        proposal.cost.staff = int(staff[1])
    elif re.search(r"(?:알바|직원)\s*(?:없이|안\s*쓰)", text):
        proposal.cost.staff = 0
    if wage := re.search(r"시급[^\d?]{0,6}(\d[\d,]*)\s*원", text):
        proposal.cost.wage = int(wage[1].replace(",", ""))
    return proposal


def need_options(rows, shop_id, proposal):
    low, high = owner_talk.NEED_RANGE
    return tuple({"need": need, **estimate(rows, shop_id, proposal.model_copy(update={"need": need}))}
                 for need in range(low, high + 1))


def staff_options(proposal, text):
    low, high = owner_talk.STAFF_RANGE
    spoken = {int(count) for count in re.findall(r"(\d{1,3})\s*명", text)}
    chosen = sorted(count for count in spoken if low <= count <= high)
    options = []
    for staff in chosen if len(chosen) > 1 else range(low, high + 1):
        target, teams = break_even(proposal.cost.model_copy(update={"staff": staff}))
        options.append({"staff": staff, "target": target, "teams": teams})
    return tuple(options)


def owner_records(db, ctx, night, rows, row, proposal, stores, text):
    event("simulation", shop=ctx.shop_id, need=proposal.need, staff=proposal.cost.staff,
          conditions=[{k: r[k] for k in ("id", "need", "close", "last_order", "no_show_count")} for r in rows])
    result = estimate(rows, ctx.shop_id, proposal)
    event("calculation", source="core.engine.estimate", result=result)
    needs, staffs = need_options(rows, ctx.shop_id, proposal), staff_options(proposal, text)
    event("options", source="core.engine.estimate + core.engine.break_even", need=needs, staff=staffs)
    recorded = demand(db, ctx, row["kind"], stores)
    virtual = unmet_last_friday(ctx) if recorded is None else None
    source = candidate(db, ctx, stores)
    visits = service.summary(db, ctx) or {}
    saved_cost = pledge_for(row, ctx).cost
    last_night = NIGHT["last_night"].get(ctx.shop_id)
    return owner_talk.Records(
        kind=row["kind"], need=proposal.need, cost=proposal.cost,
        last_order=str(row["last_order"])[:5], phase=night["phase"], night=ctx.night,
        confirmed=len(night["confirmed_ids"]), result=result, candidate=source,
        weekday_ratios=weekday_ratios(db, source),
        unmet=virtual if recorded is None else recorded, unmet_is_virtual=virtual is not None,
        turned_away=store.turned_away_total(db, ctx), history=history(db, ctx),
        routes=visits.get("routes", 0), arrivals=visits.get("arrivals", 0),
        market_ticket=store.ticket_evidence(db, row["kind"], service.data_mode()),
        crowd=night["crowd_level"], rainy=night["rainy"],
        last_turned_away=last_night["turned_away"] if last_night else None,
        saved_need=row["need"], saved_staff=saved_cost.staff, saved_target=break_even(saved_cost)[0],
        others=others_ready(rows, ctx.shop_id), saved_wage=saved_cost.wage, shop_state=row["state"],
        joined=ctx.shop_id in night["confirmed_ids"],
        need_options=needs, staff_options=staffs, goal=owner_talk.amount_sold(text, proposal.cost.ticket))


@dataclass(frozen=True)
class Prepared:
    reply: Reply
    evidence: dict = field(default_factory=dict)
    topics: list[str] | None = None
    skip: str | None = None
    choices: dict[str, Reply] = field(default_factory=dict)


def fixed(text, reason, **changed):
    return Prepared(Reply(**{**dict(text=text, facts=[], actions=[], extracted_intent={}, fallback=True),
                             **changed}), skip=reason)


def overview_reply(records):
    found = analyze(records)
    return Reply(text=found.headline, facts=owner_talk.fact_codes(["overview"], records),
                 actions=["apply_pledge"] if found.take else [],
                 extracted_intent=found.take or dict(need=records.need, staff=records.cost.staff),
                 sections=found.as_sections(), suggestions=next_questions(["overview"], records.phase), fallback=True)


def owner_reply(topics, records, outside=None):
    if topics == ["overview"]:
        return overview_reply(records)
    answered = owner_talk.answer(topics, records)
    return Reply(text=f"{answered} {outside.lead}" if outside else answered,
                 facts=owner_talk.fact_codes(topics, records), actions=owner_talk.actions_for(topics, records),
                 extracted_intent=dict(need=records.need, staff=records.cost.staff), fallback=True,
                 suggestions=next_questions(topics, records.phase))


def owner(db, ctx, night, text, stores):
    phase = night["phase"]
    if re.search(MENU, text):
        return fixed(UNVERIFIED_MENU, "unverified_menu", suggestions=next_questions([], phase))
    topics, outside = owner_talk.topics_of(text), outside_of(text)
    event("topics", matched=topics, outside=outside is not None)
    if not topics and outside:
        return fixed(outside.lead, "outside_service", suggestions=next_questions([], phase, outside.instead))
    if not topics and owner_talk.asks_for_help(text):
        return fixed(owner_talk.abilities(phase), "help", suggestions=next_questions([], phase))
    if not topics and not owner_talk.worth_asking_model(text):
        return fixed(owner_talk.guidance(text), "off_topic", suggestions=next_questions([], phase))
    rows = shops(db, ctx)
    row = next(r for r in rows if r["id"] == ctx.shop_id)
    proposal = conditions_in(text, row, ctx)
    spoken_wage = proposal.cost.wage if "시급" in text else None
    if problem := owner_talk.out_of_range(proposal.need, proposal.cost.staff, spoken_wage):
        return fixed(problem, "condition_out_of_range", suggestions=next_questions([], phase))
    records = owner_records(db, ctx, night, rows, row, proposal, stores, text)
    if not topics:
        return replace(fixed(owner_talk.guidance(text), "off_topic", suggestions=next_questions([], phase)),
                       choices={topic: owner_reply([topic], records) for topic in owner_talk.DESCRIPTIONS})
    reply, evidence = owner_reply(topics, records, outside), owner_talk.evidence(topics, records)
    if len(evidence) < 2 or outside or owner_talk.ANSWERED_BY_RULES & set(topics):
        return Prepared(reply.model_copy(update={"fallback": False}), evidence, skip="answered_from_records")
    return Prepared(reply, evidence, topics=list(evidence))


def focus_of(db, ctx, night, text, guide, intent, stores):
    if guide["status"] != "active":
        return None
    nearby = guide["items"] or available(db, ctx, night, memory(db, ctx), stores=stores)["items"]
    return closest_shop(text, nearby, guide["kind"], intent["preferred_tags"], SHOPS)


def guest_prepared(db, ctx, night, text, stores):
    answer, tools, intent, items = guest(db, ctx, night, text, stores)
    focus_id = focus_of(db, ctx, night, text, tools["find_available_stores"], intent, stores)
    tools.update(get_crowd_status=night["crowd_level"], get_weather_forecast=night["rainy"])
    reason = None
    if answer == UNVERIFIED_MENU or "메뉴" in text:
        answer, reason = UNVERIFIED_MENU, "unverified_menu"
    elif "날씨" in text or "비 예보" in text:
        answer = "비 예보가 있어요." if night["rainy"] else "비 예보가 없어요."
    elif "혼잡" in text:
        answer = f"야장 혼잡도는 {night['crowd_level']}예요."
    elif not items and not re.search(GUEST_WORDS, text) and not read_wish(text).understood:
        answer, reason = "말씀에 맞는 가게를 찾지 못했어요. 드시고 싶은 음식이나 업종을 말씀해 주세요.", "off_topic"
    reply = Reply(text=answer, facts=[f"{k}={json.dumps(v, ensure_ascii=False, default=str)}"
                                      for k, v in tools.items()], actions=[],
                  extracted_intent=intent, guide_items=items, focus_id=focus_id, fallback=True)
    return Prepared(reply, tools, skip=reason)


def kind_call(kind):
    word = next(word for word, code in KINDS.items() if code == kind)
    return word if word == "카페" else f"{word}집"


def refusal(text, role, shop_id):
    plain = re.sub(r"[\s\u200b-\u200f\u2060\ufeff]+", "", unicodedata.normalize("NFKC", text)).lower()
    if re.search(UNSAFE, plain):
        return "unsafe_request", UNSAFE_REPLY[role]
    if role != "owner":
        return None
    others = [called for sid, shop in SHOPS.items() if sid != shop_id
              for called in (shop["name"], kind_call(shop["kind"]))]
    if re.search(r"옆집|옆가게|다른집|다른가게|이웃|" + "|".join(others), plain) and re.search(PRIVATE, plain):
        return "other_shop_private", "다른 가게의 조건과 매출은 알려 드리지 않아요. 몇 곳이 모이는지만 말씀드릴 수 있어요."
    return None


def prepare(db, ctx, night, text):
    if refused := refusal(text, ctx.role, ctx.shop_id):
        reason, answer = refused
        return fixed(answer, reason,
                     suggestions=next_questions([], night["phase"]) if ctx.role == "owner" else None)
    graph = owner_graph if ctx.role == "owner" else guest_graph
    found = []

    def handle(state, stores):
        found.append((owner if ctx.role == "owner" else guest_prepared)(db, ctx, night, text, stores))
        return found[-1].reply

    graph.build(service, handle).invoke({"ctx": ctx, "text": text})
    return found[-1]
