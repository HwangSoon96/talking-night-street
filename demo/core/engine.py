from decimal import Decimal, ROUND_CEILING
from datetime import date, timedelta

from core.schemas import Cost


def minutes(clock):
    h, m = map(int, str(clock).split(":")[:2])
    return h * 60 + m


def extra_labor(cost: Cost):
    duration = 1440 - minutes(cost.close) if minutes(cost.close) else 0
    return Decimal(cost.staff * cost.wage * duration * (10000 + cost.premium_bp))


def labor_cost(cost: Cost):
    return int((extra_labor(cost) / 600000).to_integral_value(rounding=ROUND_CEILING))


def break_even(cost: Cost):
    labor = extra_labor(cost)
    amount = labor / (60 * (10000 - cost.food_bp))
    target = int(amount.to_integral_value(rounding=ROUND_CEILING))
    teams = (target + cost.ticket - 1) // cost.ticket if cost.ticket else None
    return target, teams


def settle(rows, withdrawn=()):
    unique = {r["id"]: r for r in rows}
    reasons = {}
    eligible = []
    for key, row in unique.items():
        if row["no_show_count"] >= 2:
            reasons[key] = "excluded_no_show"
        elif key in withdrawn or row.get("resting"):
            reasons[key] = "withdrawn"
        elif not minutes(row["close"]) or minutes(row["close"]) >= minutes(row["last_order"]):
            reasons[key] = "already_open"
        else:
            eligible.append(row)
    eligible.sort(key=lambda r: r["need"])
    count = max((i for i, r in enumerate(eligible, 1) if r["need"] < i), default=0)
    return [r["id"] for r in eligible[:count]], reasons


def estimate(rows, shop, pledge, saved=False):
    updated = [
        dict(r, need=pledge.need, last_order=pledge.last_order, close=pledge.cost.close, resting=False)
        if r["id"] == shop else r for r in rows
    ]
    ids, reasons = settle(updated)
    target, teams = break_even(pledge.cost)
    return dict(eligible=shop in ids, count=len(ids), target=target, teams=teams,
                saved=saved, reason=None if shop in ids else reasons.get(shop, "insufficient"))


def others_ready(rows, shop):
    _, reasons = settle(rows)
    return len({r["id"] for r in rows} - {shop} - reasons.keys())


def recent_nights(night, history):
    day = date.fromisoformat(night)
    return sorted((h for h in history if day - timedelta(weeks=4) <=
                   date.fromisoformat(h["night"]) < day), key=lambda h: h["night"])


def short_twice(recent):
    return len(recent) >= 2 and all(h["high"] < h["target"] for h in recent[-2:])


def opening(night, history, last_night):
    if short_twice(recent_nights(night, history)):
        return "short_twice"
    if last_night is None:
        return "no_record"
    return "turned_away" if last_night["turned_away"] else "all_served"


def briefing(night, rainy, history, unmet):
    if rainy:
        return "강수 예보가 있어요. 참여 여부를 다시 확인해 주세요."
    recent = recent_nights(night, history)
    if not recent:
        return "최근 4주간 종료된 공동 영업 기록이 없어 판단을 보류해요."
    if short_twice(recent):
        return "최근 두 번 모두 매출 상한이 추가 비용 기준보다 낮았어요."
    return f"지난밤 미충족 수요는 {unmet}건이에요." if unmet is not None else "지난밤 수요는 확인되지 않았어요."
