from datetime import datetime
from zoneinfo import ZoneInfo

import pytest

from api.ops import rules

SEOUL = ZoneInfo("Asia/Seoul")


def at(clock: str, day: int = 25) -> datetime:
    return datetime.fromisoformat(f"2026-12-{day:02d}T{clock}").replace(tzinfo=SEOUL)


def test_b01_last_order_boundary_from_yajang():
    walk = rules.walk_minutes("Y01")
    assert walk == 8
    assert rules.can_order(at("23:07:00"), walk, "23:20")
    assert not rules.can_order(at("23:08:00"), walk, "23:20")


def test_b01_seconds_are_not_truncated():
    assert not rules.can_order(at("23:07:01"), 8, "23:20")


def test_walk_minutes_by_origin():
    assert rules.walk_minutes("N", frozenset({"N", "S", "C", "H"})) == 2
    assert rules.walk_minutes(None) == 8
    assert rules.walk_minutes("unknown-qr") == 8


def test_margin_matches_guide_fixture():
    assert rules.margin_minutes(at("22:30:00"), 8, "23:40") == 62
    assert rules.margin_minutes(at("22:30:00"), 8, "23:30") == 52


def test_last_order_after_midnight_belongs_to_same_night():
    assert rules.can_order(at("23:50:00"), 8, "00:30")
    assert rules.can_order(at("00:10:00", day=26), 8, "00:30")
    assert not rules.can_order(at("00:20:00", day=26), 8, "00:30")


@pytest.mark.parametrize("clock, open_", [
    ("17:59:59", False), ("18:00:00", True), ("23:29:59", True), ("23:30:00", False),
])
def test_guide_hours(clock, open_):
    assert rules.guide_hours(at(clock)) is open_


@pytest.mark.parametrize("current, requested", [
    ("unknown", "open"), ("unknown", "cancelled"),
    ("open", "full"), ("open", "soldout"), ("open", "closed"),
    ("full", "open"), ("full", "closed"), ("soldout", "open"), ("soldout", "closed"),
])
def test_allowed_shop_transitions(current, requested):
    rules.check_transition(current, requested)


@pytest.mark.parametrize("current, requested", [
    ("unknown", "full"), ("open", "open"), ("open", "unknown"), ("full", "soldout"),
    ("closed", "open"), ("cancelled", "open"), ("closed", "closed"),
])
def test_rejected_shop_transitions(current, requested):
    with pytest.raises(rules.TransitionError):
        rules.check_transition(current, requested)


@pytest.mark.parametrize("low, high, outcome", [
    (10000, 20000, "below"), (36088, 50000, "above"), (30000, 40000, "uncertain"),
    (0, 36087, "below"), (0, 36088, "uncertain"),
])
def test_sales_outcome_against_break_even(low, high, outcome):
    assert rules.sales_outcome(low, high, 36088) == outcome
