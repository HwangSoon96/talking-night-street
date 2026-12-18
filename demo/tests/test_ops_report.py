from datetime import datetime, timedelta

from api.ops import report
from core import schemas
from core.samples import CASES

NAMES = {"N": "밤골국수", "S": "골목분식점", "C": "늦은밤카페", "H": "달밤한식당"}
NIGHT = {"phase": "operating", "confirmed_ids": ["N", "S", "C", "H"]}
TIMELINE = CASES["GET /night-summary"]["response"]["data"]["timeline"]
CROWD = {"crowd_level": "보통", "subway_ratio": 1.25, "as_of": "2026-12-25T22:30:00+09:00"}
T6_LINKS = [
    {"device_id": "g1", "step": "select", "to_shop": "H"},
    {"device_id": "g1", "step": "route", "to_shop": "N"},
    {"device_id": "g1", "step": "arrive", "to_shop": "N"},
]
T4_SEARCHES = [{"device_id": "g1", "kind": "korean", "result": "lost", "unmet": True,
                "lost_shop": "H"}]
SALES = [{"low": 60000, "high": 80000}] * 3


def build(**overrides):
    args = dict(night=NIGHT, shop_names=NAMES, states={s: "open" for s in NAMES},
                searches=T4_SEARCHES, links=T6_LINKS, sales=SALES,
                share_url="https://demo.example.com/guest?space=demo01&from=Y01", crowd=CROWD,
                timeline=TIMELINE)
    args.update(overrides)
    return report.office_report(**args)


def test_t6_report_matches_office_example():
    result = build()
    expected = CASES["GET /night-summary"]["response"]["data"]
    assert result == expected
    schemas.Report.model_validate(result)


def test_route_to_the_lost_shop_itself_is_not_alternative():
    links = [{"device_id": "g1", "step": "route", "to_shop": "H"},
             {"device_id": "g1", "step": "arrive", "to_shop": "H"}]
    result = build(links=links)
    assert (result["lost_sessions"], result["alternative_arrivals"]) == (1, 0)
    assert result["alternative_rate"] == 0


def test_arrival_without_route_is_not_alternative():
    links = [{"device_id": "g1", "step": "arrive", "to_shop": "N"}]
    assert build(links=links)["alternative_arrivals"] == 0


def test_rates_are_null_not_zero_without_denominator():
    result = build(searches=[], links=[])
    assert result["alternative_rate"] is None
    assert result["fulfillment_rate"] is None
    assert result["unmet"] == {}


def test_small_alley_hides_shop_counts_and_single_sales():
    result = build(night=dict(NIGHT, confirmed_ids=["N", "H"]), sales=SALES[:2])
    assert result["by_shop"] is None
    assert result["alley_sales_total"] is None


def test_fulfillment_counts_confirmed_shops_that_opened_after_finish():
    states = {"N": "closed", "S": "closed", "C": "cancelled", "H": "unknown"}
    assert build(night=dict(NIGHT, phase="finished"), states=states)["fulfillment_rate"] == 0.5


def test_owner_sees_only_own_shop():
    result = report.owner_report("N", T6_LINKS)
    assert result == {"shop_id": "N", "routes": 1, "arrivals": 1}
    schemas.ShopSummary.model_validate(result)


def test_route_before_the_shop_became_full_is_not_alternative():
    lost_at = datetime.fromisoformat("2026-12-18T03:00:00+09:00")
    searches = [dict(T4_SEARCHES[0], created_at=lost_at)]
    links = [{"device_id": "g1", "step": "route", "to_shop": "N",
              "created_at": lost_at - timedelta(seconds=1)},
             {"device_id": "g1", "step": "arrive", "to_shop": "N",
              "created_at": lost_at + timedelta(seconds=5)}]
    assert build(searches=searches, links=links)["alternative_arrivals"] == 0
    links[0]["created_at"] = lost_at + timedelta(seconds=1)
    assert build(searches=searches, links=links)["alternative_arrivals"] == 1


def test_repeated_route_from_one_phone_counts_once_per_shop():
    links = [{"device_id": "g1", "step": "route", "to_shop": "N"}] * 2 + [
        {"device_id": "g2", "step": "route", "to_shop": "N"},
        {"device_id": "g1", "step": "route", "to_shop": "C"}]
    assert report.owner_report("N", links)["routes"] == 2
    assert report.owner_report("C", links)["routes"] == 1
    assert build(links=links)["routes"] == 2


def test_phone_that_visits_two_shops_is_one_arrival_for_the_alley():
    links = [{"device_id": "g1", "step": "arrive", "to_shop": "N"},
             {"device_id": "g1", "step": "arrive", "to_shop": "C"}]
    result = build(links=links)
    assert result["arrivals"] == 1
    assert result["by_shop"] == {"N": 1, "S": 0, "C": 1, "H": 0}
