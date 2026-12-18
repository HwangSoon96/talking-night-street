from api.ops import store
from tests.test_agent_flow import demo
from tests.test_ops_agent_links import opened_night
from tests.test_ops_store import Port, ctx, db


def owner_as(call, space, shop):
    device = "owner-" + shop
    token = call("demo/join", dict(invite=space["owner_invites"][shop], role="owner",
                                   shop_id=shop), {"X-Device-Id": device})["data"]["role_token"]
    return {"X-Space-Id": space["space"], "X-Device-Id": device, "Authorization": "Bearer " + token}


def test_finished_night_shows_alley_total_and_keeps_cafe_warning(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    cafe = owner_as(call, space, "C")
    summary = f"night-summary?night={space['night']}"
    assert call(summary, headers=host)["data"]["alley_sales_total"] is None
    post("demo/step", host, step="finish")
    assert call(summary, headers=host)["data"]["alley_sales_total"] == {
        "low": 180000, "high": 240000}
    seen = call("owner", headers=cafe)["data"]
    assert "두 번" in seen["briefing"]
    assert space["night"] not in [row["night"] for row in seen["history"]]


def test_owner_record_replaces_the_virtual_one(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    cafe = owner_as(call, space, "C")
    post("demo/step", host, step="finish")
    post("sales", cafe, low=10000, high=20000)
    total = call(f"night-summary?night={space['night']}", headers=host)["data"]["alley_sales_total"]
    assert total == {"low": 130000, "high": 180000}
    assert space["night"] in [row["night"] for row in call("owner", headers=cafe)["data"]["history"]]


def test_only_confirmed_shops_that_opened_get_virtual_sales(db):
    port = Port()
    for sid in ("N", "S"):
        store.set_state(db, ctx("host", "host"), port, sid, "open")
    store.fill_virtual_sales(db, ctx("host", "host"), ["N", "C", "H"])
    assert db.execute("SELECT shop_id FROM app.sales_logs WHERE space_id = 'ops-test'").fetchall() == [("N",)]
