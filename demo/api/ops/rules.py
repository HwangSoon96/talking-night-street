from __future__ import annotations

from datetime import datetime, time, timedelta

YAJANG_WALK_MIN = 8
ALLEY_WALK_MIN = 2
UNKNOWN_FROM_WALK_MIN = YAJANG_WALK_MIN
ORDER_BUFFER = timedelta(minutes=5)
GUIDE_OPENS = time(18, 0)
GUIDE_CLOSES = time(23, 30)
NEXT_DAY_BEFORE = time(6, 0)


def walk_minutes(from_code: str | None, alley_codes: frozenset[str] = frozenset()) -> int:
    if from_code and from_code in alley_codes:
        return ALLEY_WALK_MIN
    if from_code and from_code.upper().startswith("Y"):
        return YAJANG_WALK_MIN
    return UNKNOWN_FROM_WALK_MIN


def last_order_at(now: datetime, last_order: str) -> datetime:
    clock = time.fromisoformat(last_order)
    night_day = now.date() - timedelta(days=1) if now.time() < NEXT_DAY_BEFORE else now.date()
    day = night_day + timedelta(days=1) if clock < NEXT_DAY_BEFORE else night_day
    return datetime.combine(day, clock, tzinfo=now.tzinfo)


def arrival_at(now: datetime, walk_min: int) -> datetime:
    return now + timedelta(minutes=walk_min)


def can_order(now: datetime, walk_min: int, last_order: str) -> bool:
    return arrival_at(now, walk_min) + ORDER_BUFFER <= last_order_at(now, last_order)


def margin_minutes(now: datetime, walk_min: int, last_order: str) -> int:
    left = last_order_at(now, last_order) - arrival_at(now, walk_min)
    return int(left.total_seconds() // 60)


def guide_hours(now: datetime) -> bool:
    return GUIDE_OPENS <= now.time() < GUIDE_CLOSES


SHOP_TRANSITIONS: dict[str, frozenset[str]] = {
    "unknown": frozenset({"open", "cancelled"}),
    "open": frozenset({"full", "soldout", "closed"}),
    "full": frozenset({"open", "closed"}),
    "soldout": frozenset({"open", "closed"}),
    "closed": frozenset(),
    "cancelled": frozenset(),
}
UNAVAILABLE_STATES = frozenset({"full", "soldout", "closed"})


class TransitionError(ValueError):
    def __init__(self, current: str, requested: str):
        super().__init__(f"{current} -> {requested}")
        self.current = current
        self.requested = requested


def check_transition(current: str, requested: str) -> None:
    if requested not in SHOP_TRANSITIONS.get(current, frozenset()):
        raise TransitionError(current, requested)


def sales_outcome(low: int, high: int, target: int) -> str:
    if high < target:
        return "below"
    if low >= target:
        return "above"
    return "uncertain"


def ticket(amount: float, count: float) -> int | None:
    if count <= 0:
        return None
    return round(amount / count)
