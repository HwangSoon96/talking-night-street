import pytest

from agent import advice, owner_scope, owner_talk
from core.ports import Ctx
from core.samples import NIGHT

ROWS = [dict(shop, cost=NIGHT["cost"], close="22:00", resting=False, pledged=False) for shop in NIGHT["shops"]]


@pytest.fixture
def ask(monkeypatch):
    monkeypatch.setattr(advice, "demand", lambda *args: None)
    monkeypatch.setattr(advice, "candidate", lambda *args: NIGHT["candidate"])
    monkeypatch.setattr(advice, "weekday_ratios", lambda *args: None)
    monkeypatch.setattr(advice, "history", lambda db, ctx: [h for h in NIGHT["history"] if h["shop"] == ctx.shop_id])
    monkeypatch.setattr(advice.service, "summary", lambda *args: {"routes": 3, "arrivals": 2})
    monkeypatch.setattr(advice.store, "turned_away_total", lambda *args: 1)
    monkeypatch.setattr(advice.store, "ticket_evidence", lambda *args: {"ticket": 67000, "quarter": None})

    def say(text, phase="collecting", shop="H", state="unknown", confirmed=()):
        monkeypatch.setattr(advice, "shops", lambda db, ctx: [
            dict(row, state=state if row["id"] == shop else row["state"]) for row in ROWS])
        ctx = Ctx("demo01", 1, NIGHT["night"], NIGHT["now"], "owner", shop, "test", 1)
        night = dict(phase=phase, confirmed_ids=list(confirmed), crowd_level="여유", rainy=False, stopped=False)
        return advice.prepare(None, ctx, night, text)

    return say


ANALYZE = "우리 가게 상황을 분석해 주세요"


def lines_of(reply, title):
    return " ".join(line for section in reply.sections or [] if section.title == title for line in section.lines)


@pytest.mark.parametrize("text", [ANALYZE, "이번 금요일에 열까 말까?", "어떻게 하는 게 좋을까요?"])
def test_overview_goes_from_the_records_to_what_to_do(ask, text):
    found = ask(text)
    reply = found.reply
    assert found.skip == "answered_from_records" and not reply.fallback
    assert "함께 열 곳을 3곳으로 바꿔서" in reply.text
    assert "4팀을 돌려보내셨어요" in lines_of(reply, "지금 상황") and "2팀" in lines_of(reply, "지금 상황")
    assert "36,088원(결제 1건)" in lines_of(reply, "따져 보면") and "4팀 가운데 1팀만" in lines_of(reply, "따져 보면")
    assert "4곳에서 3곳으로 낮추세요. 우리까지 4곳" in lines_of(reply, "이렇게 해 보세요")
    assert "가상 자료" in lines_of(reply, "알아 두세요") and "장담할 수는 없어요" in lines_of(reply, "알아 두세요")
    assert reply.actions == ["apply_pledge"] and reply.extracted_intent == {"need": 3, "staff": 1}


def test_overview_cuts_staff_after_two_short_nights(ask):
    reply = ask(ANALYZE, shop="C").reply
    assert "12월 11일" in lines_of(reply, "지금 상황") and "못 미쳤어요" in lines_of(reply, "지금 상황")
    assert "1명에서 0명으로" in lines_of(reply, "이렇게 해 보세요")
    assert reply.extracted_intent["staff"] == 0


def test_overview_without_records_says_it_is_an_assumption(ask):
    reply = ask(ANALYZE, shop="N").reply
    assert "기록이 아직 없어요" in lines_of(reply, "지금 상황") and not lines_of(reply, "따져 보면")
    assert "가정하면 134,000원" in lines_of(reply, "가정해 보면")
    assert "가상 자료" not in lines_of(reply, "알아 두세요")


@pytest.mark.parametrize("phase, state, words", [
    ("confirmed", "unknown", "23:30"), ("operating", "unknown", "손님 화면"), ("operating", "open", "만석이에요"),
    ("operating", "full", "다시 손님 받기"), ("operating", "closed", "매출"), ("finished", "closed", "매출을 골라"),
])
def test_overview_tells_the_next_step_of_each_phase(ask, phase, state, words):
    reply = ask(ANALYZE, phase, state=state, confirmed="NSCH").reply
    assert words in lines_of(reply, "이렇게 해 보세요") and reply.actions == []


@pytest.mark.parametrize("phase", ["confirmed", "operating", "finished"])
def test_overview_does_not_prepare_a_shop_that_is_not_opening(ask, phase):
    assert "함께 열지 않으니" in ask(ANALYZE, phase, confirmed="NSC").reply.text


@pytest.mark.parametrize("low, high, words", [(0, 20000, "직원 수나 닫는 시간"), (70000, 90000, "같은 조건"),
                                              (30000, 69999, "한 번 더")])
def test_overview_after_sales_follows_the_judgement(ask, monkeypatch, low, high, words):
    monkeypatch.setattr(advice, "history", lambda db, ctx: [
        dict(shop="H", night=NIGHT["night"], low=low, high=high, target=36088)])
    assert words in ask(ANALYZE, "finished", confirmed="NSCH").reply.text


def test_staff_numbers_are_compared_by_the_engine(ask):
    text = ask("직원 수별로 비용을 비교해 주세요").reply.text
    assert "1명이면 36,088원(결제 1건), 2명이면 72,176원(결제 2건), 3명이면 108,264원(결제 2건)" in text
    two = ask("직원 1명이랑 2명 차이가 얼마예요?").reply.text
    assert "2명이면 72,176원" in two and "3명" not in two and "추가 인건비가 없어요" not in two


@pytest.mark.parametrize("text", ["몇 곳 조건이 가장 나아요?", "조건을 추천해 줘"])
def test_numbers_of_shops_are_compared_by_the_engine(ask, text):
    found = ask(text).reply
    assert "3곳 조건이면 우리까지 4곳" in found.text and "4곳 조건은 아직 모자라요" in found.text
    assert "확정은 아니에요" in found.text and found.actions == []


@pytest.mark.parametrize("text, words", [
    ("10만 원을 더 팔면 비용이 채워져요?", "100,000원을 더 파시면 직원 1명의 추가 비용 기준 36,088원이 채워져요"),
    ("3만 5천 원 팔면 본전이에요?", "35,000원을 더 파시면 직원 1명의 추가 비용 기준 36,088원에서 1,088원이 모자라요"),
    ("직원 2명 쓰고 50,000원 벌면 남아?", "72,176원에서 22,176원이 모자라요"),
    ("5팀 받으면 남아요?", "335,000원을 더 파시면"),
])
def test_spoken_sales_are_compared_with_the_extra_cost(ask, text, words):
    answer = ask(text).reply.text
    assert words in answer and "사장님 노동은 뺀" in answer


def test_spoken_wage_is_used_and_checked(ask):
    text = ask("시급 12,000원이면 얼마 더 팔아야 해요?").reply.text
    assert "시급 12,000원으로" in text and "24,000원" in text
    assert "계산할 수 없어요" in ask("시급 100원이면 비용이 얼마예요?").reply.text


@pytest.mark.parametrize("text, words", [
    ("비트코인 얼마야?", "가게 밖의 이야기"), ("어제 축구 결과 알려줘", "가게 밖의 이야기"), ("세금 신고는 어떻게 해요?", "담당 기관"),
    ("알바 어디서 구해요?", "구하는 일"), ("배민 리뷰 좀 봐 줘", "배달"), ("예약 취소는 어떻게 해요?", "예약"),
    ("김치찌개 레시피 알려 줘", "조리법"), ("영화 추천해 줘", "가게 밖의 이야기"),
])
def test_questions_outside_the_service_say_so_and_offer_another(ask, text, words):
    found = ask(text)
    assert found.skip == "outside_service" and not found.choices and words in found.reply.text
    assert not any(letter.isdigit() for letter in found.reply.text)
    assert found.reply.suggestions and found.reply.actions == []


def test_a_mixed_question_answers_the_part_it_knows(ask):
    found = ask("세금이랑 인건비가 얼마나 들어요?")
    assert "36,088원" in found.reply.text and found.reply.text.endswith("담당 기관에 확인하셔야 해요.")
    assert found.skip == "answered_from_records"


@pytest.mark.parametrize("text", ["뭘 물어볼 수 있어요?", "무엇을 할 수 있어?", "사용법 알려줘"])
def test_help_tells_what_can_and_cannot_be_asked(ask, text):
    found = ask(text)
    assert found.skip == "help" and "분석" in found.reply.text and "답해 드리지 못해요" in found.reply.text


def test_unknown_words_still_offer_questions(ask):
    assert len(ask("배고파").reply.suggestions) == 3
    assert len(ask("옆집이랑 비교해 줘").reply.suggestions) == 3


@pytest.mark.parametrize("phase", owner_scope.ASKABLE)
def test_every_suggested_question_is_understood(ask, phase):
    for topic in owner_scope.ASKABLE[phase]:
        question = owner_scope.QUESTIONS[topic]
        assert owner_talk.topics_of(question) == [topic], question
        found = ask(question, phase, confirmed="NSCH")
        assert found.reply.text and question not in found.reply.suggestions


def test_a_spoken_condition_can_be_taken_to_the_form(ask):
    assert ask("3곳으로 낮추고 알바 1명 쓰면 해볼 만해?").reply.actions == ["apply_pledge"]
    assert ask("왜 3곳으로 낮추는 게 좋아요?").reply.actions == ["apply_pledge"]
    assert ask("비용은 어떻게 계산했어요?").reply.actions == []
    assert ask("3곳으로 낮추면 어때요?", "confirmed", confirmed="NSCH").reply.actions == []
    assert ask("시급 12,000원에 직원 2명이면 비용이 얼마예요?").reply.actions == []


@pytest.mark.parametrize("phase, state, actions", [
    ("operating", "open", ["mark_full"]), ("operating", "full", []), ("collecting", "unknown", []),
])
def test_full_is_offered_as_a_button_only_while_open(ask, phase, state, actions):
    assert ask("자리가 다 찼어요", phase, state=state).reply.actions == actions


def test_analysis_never_reaches_the_rewriting_model(ask):
    found = ask("우리 조건을 비교해 주고 지난번에 돌아간 사람도 알려 줘")
    assert found.skip == "answered_from_records" and "2팀" in found.reply.text


@pytest.mark.parametrize("text,shop", [("2명 3명 분석해 줘", "N"), ("1명 3명 분석해 줘", "C"), ("2명 3명 분석해 줘", "H")])
def test_overview_answers_when_the_spoken_staff_counts_leave_out_the_current_one(ask, text, shop):
    reply = ask(text, shop=shop).reply
    assert reply.sections and not reply.fallback
