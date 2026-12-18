import re
from dataclasses import dataclass
from datetime import date

from agent.owner_scope import outside_of, without_outside
from api.ops.candidate import CANDIDATE_RATIO, is_candidate
from core.engine import labor_cost
from core.samples import NIGHT
from core.schemas import Cost

NEED_RANGE = (2, 4)
STAFF_RANGE = (0, 3)
WAGE_RANGE = (5000, 50000)
MAX_SENTENCES = 3
SAVED_VALUE = "저장된 시연값"
SAVED_NOTE = " 이 숫자는 저장해 둔 시연값이에요."
WEEKDAYS = "월화수목금토일"
RANKS = ("가장", "두 번째로", "세 번째로", "네 번째로", "다섯 번째로", "여섯 번째로", "일곱 번째로")
KIND_OBJECT = {"korean": "한식을", "noodle": "국수를", "snack": "분식을", "cafe": "카페를"}
STARTED = ("operating", "finished")

RECOMMENDATION = r"왜[^?]*(?:낮추|줄이|\d+\s*(?:곳|집)|(?:직원|알바)\s*\d+\s*명)"
HELP = (r"(?:뭐|뭘|무엇|무얼|어떤\s*(?:거|것|걸|질문))[^?]*(?:묻|물어|물을|도와|가능|할\s*수\s*있)|"
        r"사용법|도움말|어떻게\s*(?:써|쓰는|사용)")
OVERVIEW = (r"분석|요약|한눈에|브리핑|진단|조언|상황|열까|열지\s*말지|여는\s*게\s*(?:좋|나|맞)|추천|"
            r"어떻게\s*(?:하면|해야|하는\s*게|할까)|(?:뭐|뭘|무엇)[^?]*(?:하면|해야)")
WON = r"(?:(?P<man>\d[\d,]*)\s*만\s*(?:(?P<thousand>\d)\s*천\s*)?원?|(?P<won>\d[\d,]*)\s*원)"
SOLD = r"팔|벌|매출|찍|채[우워]|남[아는을]|본전"
TEAMS = r"(?P<teams>\d{1,3})\s*(?:팀|테이블|건)"
PATTERNS = {
    "compare_staff": (r"(?:직원|알바)[^?]*(?:비교|차이|별로|몇\s*명|낫|나아)|"
                      r"(?:직원|알바)[^?\d]*\d+\s*명[^?\d]*\d+\s*명"),
    "compare_need": (r"몇\s*(?:곳|집)[^?]*(?:좋|낫|나아|나은|적당|유리)|(?:곳|집|조건)[^?]*(?:비교|차이|별로|추천)|"
                     r"\d+\s*(?:곳|집)[^?\d]*\d+\s*(?:곳|집)"),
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
    "overview": "우리 가게 상황 분석, 열지 말지 정하는 데 볼 것",
    "compare_need": "함께 열 곳 수를 바꿔 가며 비교",
    "compare_staff": "직원 수를 바꿔 가며 비용 비교",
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
    "overview": "simulate_pledge", "compare_need": "simulate_pledge",
    "compare_staff": "calculate_break_even", "sales_goal": "calculate_break_even",
    "candidates": "get_candidate_nights",
    "friday": "get_candidate_nights", "forecast": "get_candidate_nights",
    "recommendation": "simulate_pledge", "settle": "simulate_pledge", "cost": "calculate_break_even", "ticket": "get_market_ticket",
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
ABILITIES = {
    "collecting": "우리 가게 상황을 분석하고, 함께 열 곳과 직원 수를 바꿔 비교하고, 더 파셔야 할 금액을 계산해 드려요.",
    "confirmed": "함께 여는 가게 수, 마지막 주문 시각, 직원 수에 따른 비용을 알려 드려요.",
    "operating": "지금 오는 손님, 돌려보낸 손님, 마지막 주문 시각을 알려 드려요.",
    "finished": "이번 밤의 손님 기록과 지난 매출을 추가 비용과 견주어 알려 드려요.",
}
NOT_ABILITIES = "다른 가게의 조건과 매출, 세금이나 배달 같은 일은 답해 드리지 못해요."
ANSWERED_BY_RULES = {"overview", "compare_need", "compare_staff", "sales_goal"}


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
    saved_need: int | None = None
    saved_staff: int | None = None
    saved_target: int | None = None
    others: int | None = None
    saved_wage: int | None = None
    shop_state: str = "unknown"
    joined: bool = True
    need_options: tuple = ()
    staff_options: tuple = ()
    goal: int | None = None


def amount_sold(question, ticket):
    if "시급" in question or not re.search(SOLD, question):
        return None
    if found := re.search(WON, question):
        if found["won"]:
            return int(found["won"].replace(",", ""))
        return int(found["man"].replace(",", "")) * 10000 + int(found["thousand"] or 0) * 1000
    found = re.search(TEAMS, question)
    return int(found["teams"]) * ticket if found and ticket else None


def asks_sales_goal(question):
    return amount_sold(question, 1) is not None and re.search(r"면|남|채[우워]|본전", question) is not None


def topics_of(question):
    if re.search(RECOMMENDATION, question):
        return ["recommendation"]
    outside = outside_of(question)
    question = without_outside(question)
    found = [topic for topic, pattern in PATTERNS.items() if re.search(pattern, question)]
    if outside:
        return [topic for topic in narrowed(found, question) if topic not in ("report", "overview")]
    if not found and "얼마" in question and not asks_sales_goal(question):
        return ["cost"]
    return narrowed(found, question)


def narrowed(found, question):
    if "destination" in found:
        return ["destination"]
    if asks_sales_goal(question):
        found = ["sales_goal", *(topic for topic in found if topic not in ("cost", "history", "ticket"))]
    if {"compare_staff", "compare_need"} & set(found):
        found = [topic for topic in found if topic not in ("settle", "cost")]
    if "candidates" in found and "friday" in found:
        found.remove("friday")
    if "forecast" in found and "friday" in found:
        found.remove("friday")
    if set(found) <= {"friday"} and not re.search("왜", question) and re.search(OVERVIEW, question):
        return ["overview"]
    return found


def asks_for_help(question):
    return re.search(HELP, question) is not None


def abilities(phase):
    return f"{ABILITIES[phase]} {NOT_ABILITIES}"


def small_talk_reply(question):
    return next((reply for pattern, reply in SMALL_TALK if re.search(pattern, question)), None)


def worth_asking_model(question):
    return small_talk_reply(question) is None and len(set(re.findall(r"[가-힣]", question))) >= 4


def guidance(question):
    lead = small_talk_reply(question)
    return f"{lead} {GUIDANCE}" if lead else GUIDANCE


def out_of_range(need, staff, wage=None):
    if wage is not None and not WAGE_RANGE[0] <= wage <= WAGE_RANGE[1]:
        return (f"그 시급으로는 계산할 수 없어요. {WAGE_RANGE[0]:,}원에서 {WAGE_RANGE[1]:,}원 사이로 "
                "말씀해 주세요.")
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
    wage = f"시급 {records.cost.wage:,}원으로 " if records.cost.wage != (records.saved_wage or records.cost.wage) else ""
    return (f"{records.cost.close}부터 자정까지 {wage}직원 {staff}명을 더 쓰면 인건비가 "
            f"{labor_cost(records.cost):,}원이에요. 재료비까지 생각하면 {target:,}원{payments}을 더 파셔야 "
            "채워져요. 수수료·공과금·사장님 노동은 뺀 계산이에요.")


def shortage_of(need, records):
    if records.others is not None and records.others < need:
        return (f"{need}곳 조건은 우리 가게 말고 {need}곳이 더 모여야 하는데, 지금 함께 열 수 있는 "
                f"다른 가게는 {records.others}곳이라 다 모여도 모자라요.")
    return f"{need}곳 조건으로는 지금 조건이 맞는 곳이 모자라요."


def worth_of(records):
    staff, target, teams = records.cost.staff, records.result["target"], records.result["teams"]
    if target == 0:
        return "직원을 더 쓰지 않으면 추가 인건비가 없어요."
    amount = f"{target:,}원(결제 {teams}건)" if teams is not None else f"{target:,}원"
    covered = (f"{amount}을 더 파시면 직원 {staff}명의 추가 인건비와 재료비가 채워져요"
               "(수수료·공과금·사장님 노동은 뺀 계산).")
    if not records.last_turned_away:
        return covered
    return f"지난 금요일에 {records.last_turned_away}팀을 돌려보내셨는데, {covered}"


def why_fewer_staff(records):
    nights = records.history[-2:]
    missed = len(nights) == 2 and all(night["high"] < night["target"] for night in nights)
    past = ", ".join(f"{month_day(night['night'])} 매출은 많아야 {night['high']:,}원" for night in nights)
    lead = f"{past}으로 두 번 모두 추가 비용을 채우지 못하셨어요. " if missed else ""
    return (f"{lead}직원을 {records.saved_staff}명에서 {records.cost.staff}명으로 줄이면 더 파셔야 할 금액이 "
            f"{records.saved_target:,}원에서 {records.result['target']:,}원으로 줄어요. "
            "대신 사장님 노동은 이 계산에 들어 있지 않아요.")


def recommendation(records, alone):
    if records.phase != "collecting":
        return settle(records, alone)
    if records.saved_staff is not None and records.cost.staff < records.saved_staff:
        return why_fewer_staff(records)
    need, result = records.need, records.result
    if not result["eligible"]:
        return shortage_of(need, records) if result["reason"] == "insufficient" else settle(records, alone)
    if records.saved_need is not None and need < records.saved_need:
        return (f"{shortage_of(records.saved_need, records)} {need}곳으로 낮추면 우리까지 {result['count']}곳이 "
                f"함께 열 수 있고, 아직 확정은 아니에요. {worth_of(records)}")
    return (f"{need}곳 조건은 우리 가게 말고 {need}곳이 더 모이면 여는 조건이에요. 지금 우리까지 "
            f"{result['count']}곳이 모여서 더 낮추지 않아도 되고, 아직 확정은 아니에요. {worth_of(records)}")


def needed_sales(target, teams):
    return f"{target:,}원(결제 {teams}건)" if teams is not None else f"{target:,}원"


def compare_staff(records, alone):
    paid = [f"{option['staff']}명이면 {needed_sales(option['target'], option['teams'])}"
            for option in records.staff_options if option["target"]]
    free = "직원을 더 쓰지 않으면 추가 인건비가 없어요. " if any(
        not option["target"] for option in records.staff_options) else ""
    return (f"{free}직원 {', '.join(paid)}을 더 파셔야 추가 인건비와 재료비가 채워져요. "
            "수수료·공과금·사장님 노동은 뺀 계산이에요.")


def compare_need(records, alone):
    if records.phase != "collecting" or records.result["reason"] in ("excluded_no_show", "already_open"):
        return settle(records, alone)
    ready = [option for option in records.need_options if option["eligible"]]
    short = [f"{option['need']}곳" for option in records.need_options if not option["eligible"]]
    if not ready:
        return f"{', '.join(short)} 조건 모두 지금은 함께 열 가게가 모자라요."
    able = ", ".join(f"{option['need']}곳 조건이면 우리까지 {option['count']}곳" for option in ready)
    lacking = f" {', '.join(short)} 조건은 아직 모자라요." if short else ""
    strictest = max(option["need"] for option in ready)
    return (f"{able}이 함께 열 수 있어요.{lacking} 지금 열 수 있는 가장 높은 조건은 "
            f"{strictest}곳이고, 아직 확정은 아니에요.")


def sales_goal(records, alone):
    target, staff = records.result["target"], records.cost.staff
    if target == 0:
        return cost(records, alone)
    if records.goal >= target:
        outcome = f"직원 {staff}명의 추가 비용 기준 {target:,}원이 채워져요"
    else:
        outcome = f"직원 {staff}명의 추가 비용 기준 {target:,}원에서 {target - records.goal:,}원이 모자라요"
    return f"{records.goal:,}원을 더 파시면 {outcome}. 수수료·공과금·사장님 노동은 뺀 계산이에요."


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
    return f"지난 금요일에 돌려보내신 손님은 {records.last_turned_away}팀이었어요."


def unmet(records, alone):
    wanted = KIND_OBJECT.get(records.kind, "우리 업종을")
    if records.unmet is None:
        return f"{wanted} 찾다 돌아간 손님 기록이 아직 없어요."
    if records.unmet_is_virtual:
        return f"지난 금요일에 {wanted} 찾다 돌아간 손님은 {records.unmet}팀이었어요."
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
    return "비 예보가 있어요." if records.rainy else "비 예보가 없어요."


def crowd(records, alone):
    return f"야장 혼잡도는 {records.crowd}예요."


SENTENCES = {
    "compare_need": compare_need, "compare_staff": compare_staff, "sales_goal": sales_goal,
    "recommendation": recommendation,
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
        "get_unmet_demand": {"count": records.unmet},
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
    if "recommendation" in topics:
        topics = ["settle", "cost"]
    if "overview" in topics:
        topics = ["settle", "cost"] if records.phase == "collecting" else []
    codes = {
        "compare_staff": f"break_even.{records.result['target']}",
        "sales_goal": f"break_even.{records.result['target']}",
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


def actions_for(topics, records):
    if "full" in topics and records.phase == "operating" and records.shop_state == "open":
        return ["mark_full"]
    changed = (records.saved_need is not None and records.need != records.saved_need
               or records.saved_staff is not None and records.cost.staff != records.saved_staff)
    same_wage = records.saved_wage in (None, records.cost.wage)
    if (changed and same_wage and records.phase == "collecting"
            and {"settle", "cost", "recommendation"} & set(topics)):
        return ["apply_pledge"]
    return []
