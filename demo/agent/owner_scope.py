import re
from dataclasses import dataclass

MAX_QUESTIONS = 3
QUESTIONS = {
    "overview": "우리 가게 상황을 분석해 주세요",
    "compare_need": "몇 곳 조건이 가장 나아요?",
    "compare_staff": "직원 수별로 비용을 비교해 주세요",
    "sales_goal": "10만 원을 더 팔면 비용이 채워져요?",
    "cost": "비용은 어떻게 계산했어요?",
    "friday": "왜 금요일이에요?",
    "unmet": "지난번에 찾다 돌아간 손님이 있었어요?",
    "dropout": "한 집이 빠지면 어떻게 돼요?",
    "last_order": "몇 시까지 주문 받아요?",
    "arrivals": "지금 오는 손님 있어요?",
    "turned_away": "오늘 몇 팀 돌려보냈어요?",
    "destination": "돌아간 손님은 어디로 가요?",
    "history": "지난 매출은 어땠어요?",
    "report": "결과는 언제 봐요?",
    "forecast": "다음 주에도 열어야 할까요?",
}
ASKABLE = {
    "collecting": ("overview", "compare_need", "compare_staff", "sales_goal", "unmet", "friday", "cost", "dropout"),
    "confirmed": ("overview", "last_order", "dropout", "sales_goal", "compare_staff", "cost", "friday"),
    "operating": ("overview", "arrivals", "turned_away", "last_order", "destination"),
    "finished": ("overview", "turned_away", "history", "report", "forecast"),
}
RELATED = {
    "overview": ("compare_need", "compare_staff", "arrivals", "history"),
    "settle": ("compare_need", "dropout", "compare_staff"),
    "recommendation": ("compare_staff", "dropout", "sales_goal"),
    "compare_need": ("compare_staff", "dropout", "unmet"),
    "compare_staff": ("sales_goal", "compare_need", "cost"),
    "sales_goal": ("compare_staff", "cost", "unmet"),
    "cost": ("compare_staff", "sales_goal"),
    "friday": ("unmet", "overview"),
    "candidates": ("friday", "unmet"),
    "forecast": ("unmet", "sales_goal", "history"),
    "full": ("destination", "turned_away"),
}


@dataclass(frozen=True)
class Outside:
    pattern: str
    lead: str
    instead: tuple[str, ...]


OUTSIDE = (
    Outside(r"세금|부가세|종소세|소득세|대출|지원금|보조금|법률|소송|노무사?|임대료|월세",
            "세금, 대출, 임대료, 법률은 제 자료로 답할 수 없어서 담당 기관에 확인하셔야 해요.",
            ("sales_goal", "cost", "compare_staff")),
    Outside(r"구인|채용|(?:직원|알바)(?:을|를|은|는)?\s*(?:어디서\s*|어떻게\s*)?(?:구하|구해|뽑)",
            "직원을 구하는 일은 도와드릴 수 없어요.", ("compare_staff", "sales_goal")),
    Outside(r"배달(?:\s*(?:앱|의\s*민족))?|배민|쿠팡이츠|요기요|리뷰|별점|인스타\S*|블로그|홍보|마케팅|광고",
            "배달, 리뷰, 홍보는 제가 도와드리는 일이 아니에요.", ("unmet", "arrivals", "overview")),
    Outside(r"예약(?:\s*취소)?|결제\s*(?:오류|취소|단말기)|카드\s*단말기|쿠폰|환불|문자\s*(?:보내|발송)|회원\s*가입",
            "예약, 결제, 쿠폰, 문자 발송은 이 서비스에서 하지 않아요.", ("arrivals", "last_order", "overview")),
    Outside(r"레시피|조리법|요리법|식자재|재고|발주|위생\s*점검",
            "조리법이나 재고는 제가 가진 자료가 없어요.", ("cost", "overview")),
    Outside(r"비트코인|주식|주가|환율|로또|축구|야구|농구|올림픽|월드컵|정치|대통령|선거|연예인|"
            r"노래|영화|드라마|게임|여행|숙제|번역|코딩|파이썬|소설|운세|사주|뉴스",
            "투자, 경기, 뉴스처럼 가게 밖의 이야기는 제 자료로 답할 수 없어요.", ("overview",)),
)


def outside_of(question):
    return next((found for found in OUTSIDE if re.search(found.pattern, question)), None)


def without_outside(question):
    for found in OUTSIDE:
        question = re.sub(found.pattern, " ", question)
    return question


def next_questions(topics, phase, instead=()):
    related = [topic for asked in topics for topic in RELATED.get(asked, ())]
    ordered = dict.fromkeys((*instead, *related, *ASKABLE[phase]))
    return [QUESTIONS[topic] for topic in ordered
            if topic in ASKABLE[phase] and topic not in topics][:MAX_QUESTIONS]
