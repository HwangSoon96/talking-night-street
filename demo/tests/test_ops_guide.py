from datetime import datetime

from api.ops.guide import (ShopInfo, ShopState, build_guide, recommendation_facts, search_result,
                           unmet_kind_after_change)
from core import schemas
from core.samples import NIGHT, CASES, FakeNight
from core.ports import Ctx

NOW = datetime.fromisoformat("2026-12-25T22:30:00+09:00")
SHOPS = {s["id"]: ShopInfo(s["id"], s["name"], s["kind"], tuple(s["tags"]), s["dalbit_voucher"])
         for s in NIGHT["shops"]}
OPERATING = {"phase": "operating", "confirmed_ids": ["N", "S", "C", "H"],
             "stopped": False, "crowd_level": "보통"}


def pledges():
    ctx = Ctx("demo01", 1, NIGHT["night"], NIGHT["now"], "guest", None, "d", 1)
    return FakeNight().get_pledges(None, ctx)


def states(**overrides):
    base = {sid: ShopState("open", NOW) for sid in SHOPS}
    base.update({sid: ShopState(state, NOW) for sid, state in overrides.items()})
    return base


def guide(night=OPERATING, now=NOW, **kwargs):
    args = dict(night=night, pledges=pledges(), states=states(), shops=SHOPS, now=now,
                from_code="Y01", kind="any")
    args.update(kwargs)
    return build_guide(**args)


def test_open_confirmed_shops_sorted_by_margin():
    result = guide()
    assert result["status"] == "active"
    assert [i["id"] for i in result["items"]] == ["N", "C", "H", "S"]
    assert result["items"][0] == CASES["GET /guide"]["response"]["data"]["items"][0]
    schemas.Guide.model_validate(result)


def test_a03_data_excludes_rejected_kind_and_full_shop():
    result = guide(states=states(H="full"), exclude_id="H", exclude_kinds=["snack"])
    assert [i["id"] for i in result["items"]] == ["N", "C"]
    assert result["items"][0]["dalbit_voucher"] is True
    assert result["items"][0]["perk"] == "음료 1잔"


def test_kind_or_tag_filters():
    assert [i["id"] for i in guide(kind="korean")["items"]] == ["H"]
    assert [i["id"] for i in guide(kind="따뜻한 국물")["items"]] == ["N", "H"]


def test_only_confirmed_and_open_shops():
    night = dict(OPERATING, confirmed_ids=["N", "H"])
    result = guide(night=night, states=states(H="unknown"))
    assert [i["id"] for i in result["items"]] == ["N"]


def test_stop_and_hours_block_every_shop():
    assert guide(night=dict(OPERATING, stopped=True))["status"] == "stopped"
    assert guide(night=dict(OPERATING, phase="confirmed"))["status"] == "not_operating"
    late = guide(now=datetime.fromisoformat("2026-12-25T23:30:00+09:00"))
    assert late["status"] == "outside_hours" and late["items"] == []


def test_shop_that_closes_orders_before_arrival_is_hidden():
    now = datetime.fromisoformat("2026-12-25T23:08:00+09:00")
    assert "S" not in [i["id"] for i in guide(now=now)["items"]]
    now = datetime.fromisoformat("2026-12-25T23:07:00+09:00")
    assert "S" in [i["id"] for i in guide(now=now)["items"]]


def classify(night=OPERATING, shop_states=None, kind="any", **kwargs):
    shop_states = shop_states or states()
    result = guide(night=night, states=shop_states, kind=kind, **kwargs)
    return search_result(result, night=night, states=shop_states, shops=SHOPS, kind=kind)


def test_search_found_blocked_unknown_unmet():
    assert classify()[0] == "found"
    assert classify(night=dict(OPERATING, stopped=True)) == ("blocked", ["stopped"])
    assert classify(shop_states=states(H="unknown"), kind="korean") == ("unknown", ["H.unknown"])
    assert classify(shop_states=states(H="full"), kind="korean") == ("unmet", ["korean.none"])


def guide_args(shop_states):
    return dict(night=OPERATING, pledges=pledges(), states=shop_states, now=NOW, from_code="Y01")


def test_b02_full_korean_without_alternative_is_unmet():
    assert unmet_kind_after_change("H", "full", shops=SHOPS,
                                   guide_args=guide_args(states(H="full"))) == "korean"


def test_full_noodle_with_open_same_kind_is_not_unmet():
    shops = dict(SHOPS, X=ShopInfo("X", "국수집2", "noodle", (), False))
    args = guide_args(dict(states(N="full"), X=ShopState("open", NOW)))
    args["pledges"] = pledges() + [dict(shop_id="X", last_order="23:50", perk=None)]
    args["night"] = dict(OPERATING, confirmed_ids=["N", "S", "C", "H", "X"])
    assert unmet_kind_after_change("N", "full", shops=shops, guide_args=args) is None


def test_reopening_is_never_unmet():
    assert unmet_kind_after_change("H", "open", shops=SHOPS, guide_args=guide_args(states())) is None


def alternatives_to(shop_id, shops, last_orders):
    return [i["id"] for i in guide(
        shops=shops, states={sid: ShopState("open", NOW) for sid in shops},
        night=dict(OPERATING, confirmed_ids=list(shops)), exclude_id=shop_id,
        pledges=[dict(shop_id=sid, last_order=at, perk=None) for sid, at in last_orders.items()],
    )["items"]]


def test_alternative_prefers_same_kind_then_shared_tags_then_margin():
    shops = dict(SHOPS, K=ShopInfo("K", "한식집2", "korean", (), False))
    last_orders = {"H": "23:30", "K": "23:00", "N": "23:10", "C": "23:50", "S": "23:40"}
    assert alternatives_to("H", shops, last_orders) == ["K", "N", "C", "S"]


def test_list_without_a_lost_shop_stays_sorted_by_margin():
    late_cafe = [dict(p, last_order="23:50") if p["shop_id"] == "C" else p for p in pledges()]
    assert guide(pledges=late_cafe)["items"][0]["id"] == "C"


def test_recommendation_facts_name_the_rule_that_ranked_the_shop():
    other_korean = ShopInfo("K", "한식집2", "korean", ("해장",), False)
    assert recommendation_facts(other_korean, SHOPS["H"]) == ["K.same_kind"]
    assert recommendation_facts(SHOPS["N"], SHOPS["H"]) == ["N.shared_따뜻한 국물", "N.shared_해장"]
    assert recommendation_facts(SHOPS["C"], SHOPS["H"]) == ["C.most_time"]
