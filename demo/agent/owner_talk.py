import re
from dataclasses import dataclass
from datetime import date

from api.ops.candidate import CANDIDATE_RATIO, is_candidate
from core.engine import labor_cost
from core.samples import NIGHT
from core.schemas import Cost

NEED_RANGE = (2, 4)
STAFF_RANGE = (0, 3)
MAX_SENTENCES = 3
SAVED_VALUE = "저장된 시연값"
SAVED_NOTE = " 이 숫자는 저장해 둔 시연값이에요."
WEEKDAYS = "월화수목금토일"
RANKS = ("가장", "두 번째로", "세 번째로", "네 번째로", "다섯 번째로", "여섯 번째로", "일곱 번째로")
KIND_OBJECT = {"korean": "한식을", "noodle": "국수를", "snack": "분식을", "cafe": "카페를"}
STARTED = ("operating", "finished")

PATTERNS = {
    "candidates": r"후보[^?]*(?:어떻게|기준|정해|정하|고르|골라|뽑)|(?:어떻게|기준|무슨)[^?]*후보",
    "friday": r"이번\s*금요일|왜[^?]*(?:요일|날)|후보|승차|지하철|행사|무슨\s*요일|언제\s*열",
    "dropout": r"빠지|빠져|철회|취소",
    "settle": r"성사|조건|참여|(?:몇|\d+)\s*(?:곳|집)|모이|모여|해볼\s*만|낮추|함께\s*열",
    "cost": r"손익|본전|알바|직원|인건비|비용|시급|재료비",
    "ticket": r"객단가|결제\s*(?:한\s*)?건",
    "forecast": r"손님[^?]*(?:올까|올지|오나|늘까|많이\s*오)|장사[^?]*될까|열어야|다음\s*주",
    "destination": r"어디로",
    "turned_away": r"돌려보",
    "unmet": r"미충족|돌아간|못\s*먹|못\s*찾|수요|놓친",
    "report": r"결과",
    "history": r"이력|영업\s*기록|매출",
    "arrivals": r"오는\s*손님|길\s*찾기|도착",
    "last_order": r"마지막\s*주문|몇\s*시까지|마감",
    "full": r"만석|다\s*찼|자리[^?]*없",
    "weather": r"날씨|비\s*예보|비\s*(?:와|오)|강수|눈\s*예보",
    "crowd": r"혼잡|붐비|붐벼",
}
DESCRIPTIONS = {
    "candidates": "함께 여는 밤의 후보 날짜를 정하는 기준",
    "friday": "왜 그 요일에 여는지, 지하철 승차",
    "dropout": "가게가 빠지거나 철회하면 어떻게 되는지",
    "settle": "몇 곳이 모이면 함께 열 수 있는지",
    "cost": "추가 비용과 더 팔아야 할 금액",
    "ticket": "결제 한 건의 평균 금액",
    "forecast": "손님이 올지, 또 열어야 할지",
    "destination": "만석으로 돌아간 손님의 다음 안내",
    "turned_away": "우리 가게가 돌려보낸 팀 수",
    "unmet": "우리 업종을 찾다 못 찾은 손님 수",
    "report": "결과를 언제 보는지",
    "history": "우리 가게의 지난 매출 기록",
    "arrivals": "지금 우리 가게로 오는 손님",
    "last_order": "마지막 주문 시각",
    "full": "만석으로 바꾸는 방법",
    "weather": "비 예보",
    "crowd": "야장 혼잡도",
}
TOOLS = {
    "candidates": "get_candidate_nights",
    "friday": "get_candidate_nights", "forecast": "get_candidate_nights",
    "settle": "simulate_pledge", "cost": "calculate_break_even", "ticket": "get_market_ticket",
    "unmet": "get_unmet_demand", "turned_away": "get_turned_away", "history": "get_store_history",
    "arrivals": "get_store_visits", "last_order": "get_last_order",
    "weather": "get_weather_forecast", "crowd": "get_crowd_status",
}
SMALL_TALK = (
    (r"배고|배가\s*고|출출|밥\s*먹", "끼니 챙기기 어려우시죠."),
    (r"피곤|힘들|졸려|지친", "늦은 시간까지 고생이 많으세요."),
    (r"고마|감사", "도움이 됐다니 다행이에요."),
    (r"안녕|반가", "안녕하세요, 사장님."),
    (r"심심|재밌|농담|사랑해", "말 걸어 주셔서 고마워요."),
)
GUIDANCE = ("저는 함께 여는 밤 이야기만 도와드릴 수 있어요. "
            "여는 조건, 비용, 지난 금요일 손님에 대해 물어봐 주세요.")


@dataclass(frozen=True)
class Records:
    kind: str
    need: int
    cost: Cost
    last_order: str
    phase: str
    night: str
    confirmed: int
    result: dict
    candidate: dict
    weekday_ratios: list[float] | None
    unmet: int | None
    unmet_is_virtual: bool
    turned_away: int
    history: list[dict]
    routes: int
    arrivals: int
    market_ticket: dict
    crowd: str
    rainy: bool
    last_turned_away: int | None = None


def topics_of(question):
    found = [topic for topic, pattern in PATTERNS.items() if re.search(pattern, question)]
    if not found and "얼마" in question:
        return ["cost"]
    if "destination" in found:
        return ["destination"]
    if "candidates" in found and "friday" in found:
        found.remove("friday")
    if "forecast" in found and "friday" in found:
        found.remove("friday")
    return found


def small_talk_reply(question):
    return next((reply for pattern, reply in SMALL_TALK if re.search(pattern, question)), None)


def worth_asking_model(question):
    return small_talk_reply(question) is None and len(set(re.findall(r"[가-힣]", question))) >= 4


def guidance(question):
    lead = small_talk_reply(question)
    return f"{lead} {GUIDANCE}" if lead else GUIDANCE


def out_of_range(need, staff):
    if NEED_RANGE[0] <= need <= NEED_RANGE[1] and STAFF_RANGE[0] <= staff <= STAFF_RANGE[1]:
        return None
    return (f"그 조건은 계산할 수 없어요. 함께 열 곳은 {NEED_RANGE[0]}곳에서 {NEED_RANGE[1]}곳, "
            f"직원은 {STAFF_RANGE[0]}명에서 {STAFF_RANGE[1]}명 사이로 말씀해 주세요.")


def weekday_of(records):
    return WEEKDAYS[date.fromisoformat(records.night).weekday()]


def month_day(day):
    parsed = date.fromisoformat(str(day))
    return f"{parsed.month}월 {parsed.day}일"


def ride_clause(records):
    ratio = records.candidate.get("ratio")
    return f"{weekday_of(records)}요일 밤 지하철 승차는 평소의 {ratio}배" if ratio is not None else None


def friday(records, alone):
    clause = ride_clause(records)
    if clause is None:
        return "지하철 승차 자료가 아직 없어서 그날을 고른 이유를 숫자로 말씀드릴 수 없어요."
    if not alone:
        return f"{clause}예요."
    ranked = records.weekday_ratios
    if ranked is None:
        note = SAVED_NOTE if SAVED_VALUE in records.candidate.get("source", "") else ""
        return f"화양동 {clause}라서 후보로 골랐어요. 동네 전체 승차라 우리 골목 손님 수는 아니에요.{note}"
    index = date.fromisoformat(records.night).weekday()
    rank = RANKS[sum(value > ranked[index] for value in ranked)]
    return (f"화양동 {clause}로 일주일 중 {rank} 높아요. "
            "동네 전체 승차라 우리 골목 손님 수는 아니에요.")


def candidates(records, alone):
    rule = (f"밤 9시부터 자정까지 화양동 지하철 승차(서울특별시 자료)가 평소의 {CANDIDATE_RATIO}배 "
            "이상인 요일과, 근처에 하루짜리 행사가 있는 날을 후보로 올려요.")
    if not alone:
        return rule
    saved = records.weekday_ratios is None
    ratios = NIGHT["weekday_ratios"] if saved else records.weekday_ratios
    chosen = ", ".join(f"{WEEKDAYS[index]}요일 {ratio:.2f}배" for index, ratio in enumerate(ratios)
                       if is_candidate(ratio, False))
    period = f"{month_day(records.candidate['as_of'])}까지 8주"
    basis = f"{period}를 저장해 둔 시연값으로는" if saved else f"{period} 자료로는"
    found = f"{basis} {chosen}예요." if chosen else f"{basis} 기준을 넘은 요일이 없어요."
    return f"{rule} {found} 동네 전체 승차라 우리 골목 손님 수는 아니에요."


def dropout(records, alone):
    return "한 곳이 빠지면 남은 가게의 조건으로 다시 세고, 조건이 맞지 않게 된 가게는 함께 열지 않아요."


def settle(records, alone):
    if records.phase != "collecting":
        return (f"이번 밤은 이미 {records.confirmed}곳이 함께 열기로 정해졌어요." if records.confirmed
                else "이번 밤은 조건이 맞지 않아 함께 열지 않기로 정해졌어요.")
    result = records.result
    if result["eligible"]:
        return (f"{records.need}곳 조건이면 지금 {result['count']}곳이 함께 열 수 있고, "
                "아직 확정은 아니에요.")
    if result["reason"] == "excluded_no_show":
        return "약속한 밤에 여러 번 열지 않으셔서 이번 셈에서는 빠져 있어요."
    if result["reason"] == "already_open":
        return "그 시간에 원래 열려 있어서 함께 여는 셈에는 들어가지 않아요."
    return f"{records.need}곳 조건이면 우리 가게 말고도 {records.need}곳이 더 모여야 해서 아직 모자라요."


def cost(records, alone):
    staff, target, teams = records.cost.staff, records.result["target"], records.result["teams"]
    if target == 0:
        return "직원을 더 쓰지 않으면 추가 인건비가 없어서, 공과금 같은 다른 비용만 따져 보시면 돼요."
    payments = f"(결제 {teams}건)" if teams is not None else ""
    if not alone:
        return (f"직원 {staff}명을 더 쓰면 {target:,}원{payments}을 더 파셔야 추가 인건비가 채워지고, "
                "수수료·공과금·사장님 노동은 뺀 계산이에요.")
    return (f"{records.cost.close}부터 자정까지 직원 {staff}명을 더 쓰면 인건비가 "
            f"{labor_cost(records.cost):,}원이에요. 재료비까지 생각하면 {target:,}원{payments}을 더 파셔야 "
            "채워져요. 수수료·공과금·사장님 노동은 뺀 계산이에요.")


def ticket(records, alone):
    found = records.market_ticket
    quarter = found.get("quarter")
    when = f"{quarter[:4]}년 {quarter[4]}분기 " if quarter else ""
    return (f"서울시 추정매출로 보면 화양사거리 밤 시간 결제 한 건은 {when}평균 "
            f"{found['ticket']:,}원이에요.{'' if quarter else SAVED_NOTE}")


def forecast(records, alone):
    clause = ride_clause(records)
    if clause is None:
        return "손님이 얼마나 오실지는 지금 자료로 알 수 없어요."
    first = f"손님이 얼마나 오실지는 장담할 수 없지만, {clause}예요."
    return f"{first} {unmet(records, alone)}" if alone and records.unmet is not None else first


def destination(records, alone):
    return "만석이면 그 손님이 싫다고 한 업종을 빼고, 지금 주문할 수 있는 다른 가게를 한 번만 권해요."


def turned_away(records, alone):
    if records.phase in STARTED:
        return f"이번 밤에 돌려보냈다고 적으신 손님은 {records.turned_away}팀이에요."
    if records.last_turned_away is None:
        return "돌려보낸 손님 기록이 아직 없어요."
    return f"지난 금요일에 돌려보내신 손님은 {records.last_turned_away}팀이었어요. 시연용 가상 자료예요."


def unmet(records, alone):
    wanted = KIND_OBJECT.get(records.kind, "우리 업종을")
    if records.unmet is None:
        return f"{wanted} 찾다 돌아간 손님 기록이 아직 없어요."
    if records.unmet_is_virtual:
        return f"지난 금요일에 {wanted} 찾다 돌아간 손님은 {records.unmet}팀이었고, 시연용 가상 자료예요."
    return f"이번 밤에 {wanted} 찾다 돌아간 손님은 {records.unmet}팀이에요."


def report(records, alone):
    return "밤이 끝난 뒤 매출을 골라 주시면 추가 비용을 채웠는지 이 화면에 바로 나와요."


def history(records, alone):
    if not records.history:
        return "우리 가게가 함께 연 밤의 매출 기록이 아직 없어요."
    last = records.history[-1]
    outcome = ("기준을 채우지 못했어요" if last["high"] < last["target"]
               else "기준을 채웠어요" if last["low"] >= last["target"]
               else "기준을 채웠는지는 확실하지 않아요")
    return (f"{month_day(last['night'])} 매출은 {last['low']:,}원에서 {last['high']:,}원 사이로, "
            f"추가 비용 {last['target']:,}원 {outcome}.")


def arrivals(records, alone):
    if records.phase not in STARTED:
        return "아직 손님을 받는 밤이 아니라서 길 찾기 기록이 없어요."
    return (f"지금까지 우리 가게로 길 찾기를 누른 휴대폰은 {records.routes}대이고, "
            f"가게 QR을 찍은 휴대폰은 {records.arrivals}대예요.")


def last_order(records, alone):
    return f"지금 조건의 마지막 주문은 {records.last_order}이에요."


def full(records, alone):
    return "영업 중 화면에서 만석 버튼을 누르시면 새 손님 안내가 바로 멈춰요."


def weather(records, alone):
    return "시연 기준 비 예보가 있어요." if records.rainy else "시연 기준 비 예보가 없어요."


def crowd(records, alone):
    return f"야장 혼잡도는 {records.crowd}예요."


SENTENCES = {
    "candidates": candidates,
    "friday": friday, "dropout": dropout, "settle": settle, "cost": cost, "ticket": ticket,
    "forecast": forecast, "destination": destination, "turned_away": turned_away, "unmet": unmet,
    "report": report, "history": history, "arrivals": arrivals, "last_order": last_order,
    "full": full, "weather": weather, "crowd": crowd,
}


def answer(topics, records):
    if len(topics) == 1:
        return SENTENCES[topics[0]](records, True)
    clause = ride_clause(records) if "friday" in topics else None
    rest = [topic for topic in topics if topic != "friday" or clause is None]
    sentences = [SENTENCES[topic](records, False) for topic in rest[:MAX_SENTENCES]]
    if clause:
        sentences[0] = f"{clause}이고, {sentences[0]}"
    return " ".join(sentences)


def evidence(topics, records):
    found = {
        "get_candidate_nights": {**records.candidate, "weekday_ratios": records.weekday_ratios},
        "simulate_pledge": {"need": records.need, "staff": records.cost.staff, **records.result},
        "calculate_break_even": {"staff": records.cost.staff, "labor": labor_cost(records.cost),
                                 "target": records.result["target"], "teams": records.result["teams"]},
        "get_market_ticket": records.market_ticket,
        "get_unmet_demand": {"count": records.unmet, "virtual": records.unmet_is_virtual},
        "get_turned_away": {"tonight": records.turned_away, "last_friday": records.last_turned_away},
        "get_store_history": records.history,
        "get_store_visits": {"routes": records.routes, "arrivals": records.arrivals},
        "get_last_order": records.last_order,
        "get_weather_forecast": records.rainy,
        "get_crowd_status": records.crowd,
    }
    names = dict.fromkeys(TOOLS[topic] for topic in topics if topic in TOOLS)
    return {name: found[name] for name in names}


def fact_codes(topics, records):
    codes = {
        "candidates": f"candidate.threshold_{CANDIDATE_RATIO}",
        "friday": f"candidate.ratio_{records.candidate.get('ratio')}",
        "forecast": f"candidate.ratio_{records.candidate.get('ratio')}",
        "cost": f"break_even.{records.result['target']}",
    }
    if records.result["eligible"]:
        codes["settle"] = f"settle.count_{records.result['count']}"
    if records.unmet is not None:
        codes["unmet"] = f"unmet.{records.kind}_{records.unmet}"
    return list(dict.fromkeys(codes[topic] for topic in topics if topic in codes))
