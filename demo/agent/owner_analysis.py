from dataclasses import dataclass, field

from agent.owner_talk import KIND_OBJECT, NEED_RANGE, month_day, needed_sales, settle
from core.engine import break_even

SITUATION, FINDING, ASSUMPTION, STEPS, NOTE = "지금 상황", "따져 보면", "가정해 보면", "이렇게 해 보세요", "알아 두세요"
VIRTUAL = "가게 기록은 시연용 가상 자료예요."
NO_PROMISE = "손님이 온다고 장담할 수는 없어요. 수수료·공과금·사장님 노동은 뺀 계산이에요."


@dataclass(frozen=True)
class Analysis:
    headline: str
    sections: tuple[tuple[str, list[str]], ...]
    take: dict = field(default_factory=dict)

    def as_sections(self):
        return [dict(title=title, lines=lines) for title, lines in self.sections if lines]


def short_twice(records):
    nights = records.history[-2:]
    return len(nights) == 2 and all(night["high"] < night["target"] for night in nights)


def need_to_take(records):
    if records.result["eligible"]:
        return records.need
    ready = [option["need"] for option in records.need_options
             if option["eligible"] and option["need"] < records.need]
    return max(ready, default=None)


def option_of(options, key, value):
    return next(option for option in options if option[key] == value)


def staff_cost(records, staff):
    spoken = next((option for option in records.staff_options if option["staff"] == staff), None)
    if spoken:
        return spoken
    target, teams = break_even(records.cost.model_copy(update={"staff": staff}))
    return dict(staff=staff, target=target, teams=teams)


def collecting(records):
    if not records.result["eligible"] and records.result["reason"] != "insufficient":
        return Analysis(settle(records, True), ())
    need, staff = need_to_take(records), records.cost.staff
    fewer = staff - 1 if short_twice(records) and staff else staff
    cost = staff_cost(records, fewer)
    situation, title, finding = circumstances(records, cost, fewer)
    steps = []
    if need is None:
        headline = "지금은 함께 열 가게가 모자라니, 조건을 저장해 두고 기다려 보세요."
        steps.append(f"함께 열 곳은 가장 낮은 {NEED_RANGE[0]}곳까지 낮춰도 아직 모자라요.")
    else:
        count = option_of(records.need_options, "need", need)["count"]
        changed = [f"함께 열 곳을 {need}곳으로"] if need != records.need else []
        changed += [f"직원을 {fewer}명으로"] if fewer != staff else []
        headline = (f"{', '.join(changed)} 바꿔서 계산해 보시길 권해요." if changed
                    else "지금 조건 그대로 열어 보시길 권해요.")
        steps.append(f"함께 열 곳을 {records.need}곳에서 {need}곳으로 낮추세요. 우리까지 {count}곳이 열 수 있어요."
                     if need != records.need else f"{need}곳 조건은 그대로 두세요. 우리까지 {count}곳이 열 수 있어요.")
    if fewer != staff:
        steps.append(f"직원을 {staff}명에서 {fewer}명으로 줄이세요. 사장님이 더 일하시는 몫은 따로 생각하셔야 해요.")
    elif staff:
        steps.append(f"직원은 {staff}명으로 시작하고, 늘리기 전에 비용부터 비교해 보세요.")
    steps.append("연 날에는 돌려보낸 손님과 매출을 적어 두세요. 다음 조건을 정할 때 써요.")
    note = [VIRTUAL, NO_PROMISE] if records.history or records.last_turned_away is not None else [NO_PROMISE]
    take = dict(need=need or records.need, staff=fewer)
    return Analysis(headline, ((SITUATION, situation), (title, finding), (STEPS, steps), (NOTE, note)),
                    take if need and (need, fewer) != (records.need, staff) else {})


def circumstances(records, cost, staff):
    need_more = (f"직원 {staff}명을 더 쓰면 {needed_sales(cost['target'], cost['teams'])}을 더 파셔야 해요."
                 if cost["target"] else "직원을 더 쓰지 않으면 추가 인건비가 없어요.")
    if short_twice(records):
        past = [f"{month_day(night['night'])} 매출은 많아야 {night['high']:,}원으로, 기준 {night['target']:,}원에 못 미쳤어요."
                for night in records.history[-2:]]
        return past, FINDING, [f"지금대로면 {records.result['target']:,}원을 더 파셔야 해요.", need_more]
    if records.last_turned_away is not None:
        seen = [f"지난 금요일에 {records.last_turned_away}팀을 돌려보내셨어요."]
        if records.unmet is not None and records.unmet_is_virtual:
            seen.append(f"{KIND_OBJECT.get(records.kind, '우리 업종을')} 찾다 돌아간 손님도 {records.unmet}팀이었어요.")
        enough = cost["target"] and cost["teams"] is not None and cost["teams"] <= records.last_turned_away
        covered = [f"돌려보내신 {records.last_turned_away}팀 가운데 {cost['teams']}팀만 평균만큼 결제해도 채워지는 "
                   "금액이에요."] if enough else []
        return seen, FINDING, [need_more, *covered]
    if not records.cost.ticket:
        return ["우리 가게의 손님 기록이 아직 없어요."], FINDING, [need_more]
    teams = max(cost["teams"] or 0, 1) + 1
    sold = teams * records.cost.ticket
    return (["우리 가게의 손님 기록이 아직 없어요."], ASSUMPTION,
            [f"손님 {teams}팀이 더 와서 평균 {records.cost.ticket:,}원씩 결제한다고 가정하면 {sold:,}원이에요.", need_more])


def confirmed(records):
    if not records.joined:
        return Analysis("이번 밤은 함께 열지 않으니, 평소대로 닫으시면 돼요.", (
            (SITUATION, ["이번 밤은 함께 열 조건이 맞지 않았어요."]),
            (STEPS, ["다음에는 함께 열 곳을 낮추면 되는지 먼저 비교해 보세요."])))
    sales = needed_sales(records.result["target"], records.result["teams"])
    steps = [f"마지막 주문 {records.last_order}까지 팔 재료와 일할 분을 확인하세요.",
             "못 열게 되면 화면 아래 버튼으로 미리 알려 주세요.", "문을 여시면 “열었어요”를 눌러야 손님에게 보여요."]
    if records.rainy:
        steps.insert(0, "비 예보가 있으니 그래도 여실지 먼저 정하세요.")
    return Analysis(f"{records.confirmed}곳이 함께 열기로 정해졌으니, 이제 준비만 하시면 돼요.", (
        (SITUATION, [f"우리 가게까지 {records.confirmed}곳이 함께 열어요."]),
        (FINDING, [f"직원 {records.cost.staff}명을 더 쓰면 {sales}을 더 파셔야 해요."] if records.result["target"] else []),
        (STEPS, steps), (NOTE, [NO_PROMISE])))


OPERATING_STEPS = {
    "unknown": ("문을 여셨으면 먼저 “열었어요”를 눌러 주세요.", "눌러야 손님 화면에 우리 가게가 보여요."),
    "open": ("지금처럼 손님을 받으시면 돼요.", "자리가 차면 “만석이에요”를 누르세요. 새 손님 안내가 바로 멈춰요."),
    "full": ("돌아가는 손님께 다른 가게를 안내해 주세요.", "QR을 보여 주시고, 자리가 나면 “다시 손님 받기”를 누르세요."),
    "soldout": ("돌아가는 손님께 다른 가게를 안내해 주세요.", "QR을 보여 주시고, 다시 팔 수 있으면 “다시 손님 받기”를 누르세요."),
    "closed": ("오늘 영업은 마치셨어요.", "밤이 끝나면 매출을 골라 주세요. 비용을 채웠는지 바로 나와요."),
    "cancelled": ("오늘은 쉬시는 날이에요.", "손님 화면에는 우리 가게가 나오지 않아요."),
}


def operating(records):
    if not records.joined:
        return confirmed(records)
    headline, step = OPERATING_STEPS[records.shop_state]
    return Analysis(headline, (
        (SITUATION, [f"길 찾기를 누른 휴대폰은 {records.routes}대, 가게 QR을 찍은 휴대폰은 {records.arrivals}대예요.",
                     f"돌려보냈다고 적으신 손님은 {records.turned_away}팀이에요."]),
        (STEPS, [step, *([f"마지막 주문은 {records.last_order}이에요."] if records.shop_state == "open" else [])])))


def finished(records):
    if not records.joined:
        return confirmed(records)
    tonight = next((night for night in records.history if night["night"] == records.night), None)
    seen = [f"길 찾기를 누른 휴대폰은 {records.routes}대, 가게 QR을 찍은 휴대폰은 {records.arrivals}대였어요.",
            f"돌려보냈다고 적으신 손님은 {records.turned_away}팀이에요."]
    if tonight is None:
        return Analysis("매출을 먼저 골라 주시면 다음 조건을 정할 수 있어요.", (
            (SITUATION, seen), (STEPS, ["이 화면에서 매출을 골라 주세요. 추가 비용을 채웠는지 바로 나와요."])))
    if tonight["high"] < tonight["target"]:
        headline, judged = "다음에는 직원 수나 닫는 시간을 바꿔서 계산해 보세요.", "못 미쳤어요"
        step = "직원 수별로 비용을 비교해서, 더 파셔야 할 금액을 줄여 보세요."
    elif tonight["low"] >= tonight["target"]:
        headline, judged = "다음에도 같은 조건으로 먼저 계산해 보세요.", "채웠어요"
        step = ("돌려보낸 손님이 있었으니 자리를 더 받을 수 있는지 살펴보세요." if records.turned_away
                else "조건을 늘리기 전에 같은 조건으로 한 번 더 견주어 보세요.")
    else:
        headline, judged = "한 번 더 열면 금액을 또 적어 보고 정하세요.", "채웠는지 확실하지 않아요"
        step = "다음에는 매출을 적어 두셨다가 기준 금액과 견주어 보세요."
    return Analysis(headline, (
        (SITUATION, seen), (FINDING, [f"추가 비용 기준 {tonight['target']:,}원을 {judged}."
                                      if judged != "못 미쳤어요" else f"추가 비용 기준 {tonight['target']:,}원에 {judged}."]),
        (STEPS, [step]), (NOTE, [NO_PROMISE])))


PHASES = {"collecting": collecting, "confirmed": confirmed, "operating": operating, "finished": finished}


def analyze(records):
    return PHASES[records.phase](records)
