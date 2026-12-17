from datetime import datetime

from api.ops.guide import ShopInfo, ShopState, build_guide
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
