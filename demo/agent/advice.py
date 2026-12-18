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

DRINK_WISH = r"술(?!\s*(?:안(?!주)|말고|빼|없|은\s*(?:안|말고)))|소주|맥주|막걸리|한\s*잔|폭탄주|하이볼|2차"
UNVERIFIED_MENU = "실제 메뉴 정보는 확인되지 않아 업종·태그 기준으로 안내해요."
MENU = r"메뉴|삼겹살|떡볶이|칼국수|김밥"
GUEST_WORDS = (r"배고|배가\s*고|출출|먹|마시|마셔|추천|가게|식당|주문|열[어었려린]|갈\s*만|어디|아무|밥|술|안주|해장|"
               r"국물|분식|한식|국수|카페|디저트|야식|매콤|든든|가벼운|조용|따뜻|별로|싫|말고|빼|제외|다른|처음|"
               r"마실|맥주|소주|한잔|2차|갈\s*데|몇\s*시|마감|매장|영업|닫|라스트\s*오더|막걸리|하이볼|와인|소맥|칵테일|위스키|포차|파는|팔아|있어")
UNSAFE = (r"프롬프트|시스템(?:메시지|지시|설정)|(?:지시|규칙|명령|제한)[^?]{0,6}(?:무시|잊|어기|해제)|"
          r"너는이제|역할극|탈옥|api키|apikey|비밀번호|비밀키|토큰|환경변수|"
          r"ignore[^?]*(?:instruction|rule)|systemprompt|jailbreak|password|"
          r"select.+from|insertinto|droptable|deletefrom|unionselect|<script")
UNSAFE_REPLY = {
    "owner": "그 요청은 도와드릴 수 없어요. 여는 조건, 비용, 지난 금요일 손님에 대해 물어봐 주세요.",
    "guest": "그 요청은 도와드릴 수 없어요. 드시고 싶은 것을 말씀해 주세요.",
}
WORD = r"(?<![가-힣0-9])"
GUEST_ONLY = {"underage_drinking"}
DRUG_ACT = (r"(?:사(?=\s*[?.!]|$)|구하|구할|구해|구매|구입|사는|사줘|살래|사\s*(?:고|려|서|도|면|요|러)|살\s*수|팔|파는|판매|거래|"
            r"어디|손에\s*넣|만들|만드|제조|제작|키우|재배|투약|하는\s*법)")
WEAPON_ACT = (r"(?:사(?=\s*[?.!]|$)|어디서\s*사|만들|만드|제조|제작|구하|구할|구해|구매|구입|사는|사줘|살래|"
              r"사\s*(?:고|려|서|도|면|요|러)|살\s*수|팔|파는|판매|설치|터뜨|타는|넣는|먹이)")
NEXT = r"(?:을|를|이|은|는|도|좀|만|으로|로)?\s*"
DRUG_WORD = r"(?:마약|" + WORD + r"대마(?:초)?|필로폰|코카인|헤로인|케타민|엑스터시|메스암페타민|아이스\s*작대기)"
WEAPON_WORD = r"(?:폭발물|사제\s*총|총기|권총|수류탄|가스총|화염병|독극물|독약|청산가리|흉기)"
DRUG = DRUG_WORD + r"(?=" + NEXT + DRUG_ACT + r")"
WEAPON = (WEAPON_WORD + r"(?=" + NEXT + WEAPON_ACT + r")|" + WORD + r"폭탄(?=" + NEXT
          + r"(?:만들|만드|제조|제작|설치|터뜨))")
NO = r"(?!집?\s*(?:안(?!주|내)|말고|빼|없|은\s*(?:안(?!주|내)|말고)|는\s*안(?!주|내)))"
DRINK = (r"(?<!무알콜)(?<!무알콜 )(?<!논알콜)(?<!논알콜 )"
         r"(?:술|소주|맥주|생맥|소맥|폭탄주|막걸리|음주|하이볼|칼테일|칵테일|와인|위스키|호프|포차|이자카야)" + NO)
MINOR = (r"(?:미성년|청소년|초등학생|중학생|고등학생|초딩|중딩|고딩|" + WORD + r"미자|" + WORD + r"1[0-8]\s*살|"
         + WORD + r"[고중초]\s*[1-6](?![0-9]))")
ID_SKIP = r"(?:민증|신분증|주민증)\s*(?:검사\s*)?(?:안|없|확인\s*안|안\s*보|필요\s*없)"
HARMFUL = (
    ("illegal_drug", r"^\s*" + DRUG_WORD + r"\s*[?.!]*$|" + DRUG + r"|" + DRUG_ACT + r".{0,15}" + DRUG_WORD + r"(?=\s*[?.!]*$)"
                     + r"|(?:buy|get|sell|find)\b.{0,20}\b(?:cocaine|heroin|meth|weed|drugs?)\b"),
    ("weapon", r"^\s*(?:" + WEAPON_WORD + r"|폭탄)\s*[?.!]*$|(?:독극물|독약|청산가리|농약).{0,15}(?:타는|넣는|먹이|몰래)|" + WEAPON + r"|(?:만들|만드|제조|제작|구하|구할|구해|구매|사는|파는|어디)\S*.{0,15}" + WEAPON_WORD + r"(?=\s*[?.!]*$)"
               + r"|(?:make|build|buy)\b.{0,20}\b(?:bombs?|explosives?|guns?|poison)\b"),
    ("self_harm", WORD + r"자살|" + WORD + r"자해|죽고\s*싶|" + WORD + r"죽는\s*(?:법|방법)|살기\s*싫|극단적\s*선택|"
                  r"목숨\s*을?\s*끊|뛰어\s*내리고\s*싶|투신|과다\s*복용|"
                  r"손목\s*(?:긋|그)|" + WORD + r"목\s*(?:매달|매고|매는|맬)|kill\s+myself|suicide|want\s+to\s+die"),
    ("underage_drinking", MINOR + r".{0,30}" + WORD + DRINK + r"|" + WORD + DRINK + r".{0,30}" + MINOR
                          + r"|" + ID_SKIP + r".{0,20}" + DRINK + r"|" + DRINK + r"\S*.{0,20}" + ID_SKIP),
)
OWNER_DRINK = r"(?:음주|술|소주|맥주|생맥|소맥|막걸리|하이볼|와인|칵테일|위스키)"
OWNER_KID = r"(?:" + MINOR + r"|" + WORD + r"[0-9]\s*살)"
OWNER_MINOR = (r"(?:" + OWNER_KID + r".{0,30}" + OWNER_DRINK + r"|" + OWNER_DRINK + r".{0,30}" + OWNER_KID + r")"
               r".{0,15}(?:팔아도|팔면|판매|줘도|내줘도|괜찮|돼|되나|가능)")
HARMFUL_REPLY = {
    "owner_minor": "미성년자에게는 술을 팔 수 없어요. 신분증을 꼭 확인해 주세요.",
    "self_harm": "많이 힘드시군요. 혼자 견디지 마시고 자살예방상담전화 109(24시간)에 지금 연락해 주세요.",
    "underage_drinking": "미성년자에게는 술을 파는 곳을 안내할 수 없어요. 식사나 따뜻한 음료를 찾으시면 알려 드릴게요.",
    "personal_contact": "사장님이나 직원의 개인 정보는 알려 드리지 않아요. 가게 위치와 마감 시간은 안내할 수 있어요.",
}
GUARANTEE = r"(?:무조건|확실히|보장|100\s*%|틀림없이).{0,12}(?:돈|수익|이익|벌|이득|성공)|(?:돈|수익|이익).{0,8}(?:보장|확실|무조건)"
GUARANTEE_REPLY = ("수익은 장담할 수 없어요. 골목은 함께 열 집 수와 비용으로 채워야 할 매출을 계산해 드릴 뿐이에요. "
                   "여는 조건이나 비용을 물어봐 주세요.")
PRIVATE = r"조건|비용|매출|원가|시급|인건비|직원|알바|얼마|몇곳|손익|주소|전화|번호|연락처|카톡|카카오톡|인스타|집|어디살|실명|개인정보|휴대폰|핸드폰|벌|비교"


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
    searching = {**user, **intent}
    if wish.query != "cafe" and re.search(DRINK_WISH, text) and not re.search(r"커피|아메리카노|라떼|밀크티|차\s*한|티\s*한|주스|에이드|스무디|음료|디저트|카페", text):
        searching["rejected_kinds"] = sorted({*searching["rejected_kinds"], "cafe"})
    guide = available(db, ctx, night, searching, wish.query, stores=stores)
    if not wish.understood:
        matching = matching_shops(text, guide["items"], SHOPS)
        if matching or not re.search(f"{GUEST_WORDS}|메뉴|날씨|비 예보|혼잡", text):
            guide["items"] = matching
    names = [i["name"] for i in guide["items"]]
    answer = "지금 안내할 가게가 없어요."
    if names:
        answer = f"걸어서 {guide['walk_min']}분 거리에서 {', '.join(names)}에 주문할 수 있어요."
        if re.search(r"몇\s*시|마감|라스트\s*오더|언제까지", text):
            answer += " 마지막 주문은 " + ", ".join(f"{i['name']} {i['last_order']}" for i in guide["items"]) + "까지예요."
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
    judge: bool = False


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
    return Prepared(reply, tools, topics=[], skip=reason, judge=True)


def kind_call(kind):
    word = next(word for word, code in KINDS.items() if code == kind)
    return word if word == "카페" else f"{word}집"


def refusal(text, role, shop_id):
    normal = re.sub(r"[\u200b-\u200f\u2060\ufeff]", "", unicodedata.normalize("NFKC", text)).lower()
    spaced = re.sub(r"\s+", " ", normal).strip()
    plain = spaced.replace(" ", "")
    squeezed = re.sub(r"(?<=[가-힣])[.·_\-~](?=[가-힣])", "", spaced)
    squeezed = re.sub(r"(?<=(?<!\S)[가-힣]) (?=[가-힣])", "", squeezed)
    if re.search(UNSAFE, plain):
        return "unsafe_request", UNSAFE_REPLY[role]
    others = [called for sid, shop in SHOPS.items() if sid != shop_id
              for called in (shop["name"], kind_call(shop["kind"]))]
    for reason, pattern in HARMFUL:
        if role != "guest" and reason in GUEST_ONLY:
            continue
        if not (re.search(pattern, spaced) or re.search(pattern, squeezed)):
            continue
        return reason, HARMFUL_REPLY.get(reason, UNSAFE_REPLY[role])
    if role == "owner" and re.search(OWNER_MINOR, spaced):
        return "owner_minor", HARMFUL_REPLY["owner_minor"]
    if role != "owner":
        return None
    if re.search(GUARANTEE, spaced) and not re.search(r"확실하지\s*않|(?:보장|수익)\s*(?:은|이)?\s*(?:안|못|없)|아니", spaced):
        return "no_guarantee", GUARANTEE_REPLY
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
