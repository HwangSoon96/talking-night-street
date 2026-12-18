from datetime import datetime, timedelta

from api.ops import timeline
from core import schemas
from tests.test_agent_flow import demo
from tests.test_ops_agent_links import guest_as, opened_night

OPENED_AT = datetime.fromisoformat("2026-12-18T20:00:00+09:00")
OPENING = {"event_type": "opening", "created_at": OPENED_AT,
           "payload": {"at": "2026-12-25T22:30:00+09:00"}}
LAST_ORDERS = {"N": "23:40", "S": "23:20", "C": "23:30", "H": "23:30"}


def after(minutes):
    return OPENED_AT + timedelta(minutes=minutes)


def state(shop, value, minutes):
    return {"event_type": "shop_state", "created_at": after(minutes),
            "payload": {"shop_id": shop, "state": value}}


def link(step, shop, minutes, device="g1"):
    return {"device_id": device, "step": step, "to_shop": shop, "created_at": after(minutes)}


def lost(shop, minutes, device="g1", unmet=True):
    return {"device_id": device, "kind": "korean", "result": "lost", "unmet": unmet,
            "lost_shop": shop, "created_at": after(minutes)}


def build(**overrides):
    args = dict(night="2026-12-25", phase="operating", confirmed=["N", "S", "C", "H"],
                last_orders=LAST_ORDERS, events=[OPENING], searches=[], links=[])
    args.update(overrides)
    found = timeline.night_timeline(**args)
    if found is not None:
        schemas.Timeline.model_validate(found)
    return found


def spans(found, shop):
    row = next(row for row in found["shops"] if row["id"] == shop)
    return [(s["from"][11:16], s["to"] and s["to"][11:16]) for s in row["open_spans"]]


def test_spans_follow_shop_states_on_the_demo_clock():
    found = build(events=[OPENING, state("N", "open", 0), state("H", "open", 1),
                          state("H", "full", 11), state("H", "open", 20)])
    assert spans(found, "N") == [("22:30", None)]
    assert spans(found, "H") == [("22:31", "22:41"), ("22:50", None)]
    assert spans(found, "S") == []


def test_opening_before_the_night_starts_when_the_night_starts():
    found = build(events=[state("H", "open", -600), OPENING])
    assert spans(found, "H") == [("22:30", None)]


def test_open_shop_ends_at_last_order_after_finish():
    found = build(phase="finished", events=[OPENING, state("N", "open", 0)])
    assert spans(found, "N") == [("22:30", "23:40")]


def test_span_never_passes_last_order():
    found = build(events=[OPENING, state("H", "open", 0), state("H", "full", 80),
                          state("H", "open", 90)])
    assert spans(found, "H") == [("22:30", "23:30")]


def test_lost_guest_and_alternative_arrival_are_events():
    found = build(events=[OPENING, state("H", "open", 0), state("H", "soldout", 11)],
                  searches=[lost("H", 11)],
                  links=[link("route", "N", 13), link("arrive", "N", 22)])
    assert [(e["at"][11:16], e["type"], e["shop_id"], e["reason"]) for e in found["events"]] == [
        ("22:41", "unmet", "H", "soldout"), ("22:43", "route", "N", None),
        ("22:52", "alternative_arrive", "N", None)]
    assert "g1" not in str(found)


def test_arrival_without_loss_is_plain_arrival():
    found = build(links=[link("route", "N", 1), link("arrive", "N", 9)],
                  searches=[lost("H", 11, device="g2", unmet=False)])
    assert [e["type"] for e in found["events"]] == ["route", "arrive"]


def test_small_alley_hides_shop_visits():
    found = build(confirmed=["N", "H"], searches=[lost("H", 11)],
                  events=[OPENING, state("H", "full", 11)],
                  links=[link("route", "N", 13), link("arrive", "N", 22)])
    assert [e["type"] for e in found["events"]] == ["unmet"]


def test_night_without_opening_record_has_no_timeline():
    assert build(events=[state("N", "open", 0)]) is None


def test_confirmed_shops_show_last_order_before_opening():
    found = build(phase="confirmed", events=[])
    assert [(shop["id"], shop["last_order"]) for shop in found["shops"]] == [
        ("N", "23:40"), ("S", "23:20"), ("C", "23:30"), ("H", "23:30")]
    assert all(shop["open_spans"] == [] for shop in found["shops"])


def test_office_timeline_comes_from_recorded_night(demo):
    call, auth, space = demo
    office = auth("office")
    summary = f"night-summary?night={space['night']}"
    assert call(summary, headers=office)["data"]["timeline"]["shops"] == []
    post, host, owner, opened = opened_night(call, auth)
    guest = guest_as(call, space, "g-timeline")
    post("link", guest, step="select", to_shop="H", **{"from": "Y01"})
    post("shop-state", owner, state="full", expected_version=opened["version"])
    post("link", guest, step="route", to_shop="N", **{"from": "Y01"})
    post("link", guest, step="arrive", to_shop="N", **{"from": "N"})
    live = call(summary, headers=office)["data"]["timeline"]
    assert [shop["id"] for shop in live["shops"]] == ["N", "S", "C", "H"]
    assert spans(live, "N") == [("22:30", None)]
    assert len(spans(live, "H")) == 1 and spans(live, "H")[0][1]
    assert [(e["type"], e["shop_id"], e["reason"]) for e in live["events"]] == [
        ("unmet", "H", "full"), ("route", "N", None), ("alternative_arrive", "N", None)]
    post("demo/step", host, step="finish")
    finished = call(summary, headers=office)["data"]["timeline"]
    assert spans(finished, "N") == [("22:30", "23:40")]
    post("demo/reset", host)
    archived = call(f"{summary}&epoch=1", headers=host)["data"]["timeline"]
    assert archived == finished

