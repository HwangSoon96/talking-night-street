import os

import psycopg
import pytest

from api.ops import store
from core.ports import Ctx
from core.samples import FakeNight, NIGHT

SPACE = "ops-test"
NOW = "2026-12-25T22:30:00+09:00"


class Port(FakeNight):
    def __init__(self, **night):
        super().__init__()
        self.night = {"phase": "operating", "confirmed_ids": ["N", "S", "C", "H"],
                      "stopped": False, "rainy": False, "crowd_level": "보통", **night}

    def get_night(self, conn, ctx):
        return {**self.night, "version": ctx.version}


@pytest.fixture
def db():
    if not os.getenv("TEST_DATABASE_URL"):
        pytest.skip("Set TEST_DATABASE_URL for PostgreSQL")
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as conn:
        with conn.transaction(force_rollback=True):
            conn.execute("INSERT INTO app.spaces VALUES (%s, 1, 'hash', '{}')", (SPACE,))
            conn.execute("INSERT INTO app.nights (space_id, epoch, night, demo_now, phase) "
                         "VALUES (%s, 1, %s, %s, 'operating')", (SPACE, NIGHT["night"], NOW))
            yield conn


def ctx(device="g1", role="guest", shop=None):
    return Ctx(SPACE, 1, NIGHT["night"], NOW, role, shop, device, 1)


def open_all(conn, port):
    for sid in "NSCH":
        store.set_state(conn, ctx("host", "host"), port, sid, "open")


def test_b02_full_after_select_records_unmet_without_search(db):
    port = Port()
    open_all(db, port)
    store.link(db, ctx(), port, step="select", from_code="Y01", to_shop="H")
    store.change_state(db, ctx("owner-h", "owner", "H"), port, shop_id="H", state="full",
                       expected_version=1)
    summary = store.night_summary(db, ctx("office", "office"), port)
    assert summary["unmet"] == {"korean": 1}
    assert summary["lost_sessions"] == 1
    event = port.events[-1]
    assert event[1] == "shop_state"
    assert event[2]["lost"] == [{"device_id": "g1", "from": "Y01", "unmet_kind": "korean"}]


def test_t5_t6_alternative_arrival_counts_once(db):
    port = Port()
    open_all(db, port)
    store.link(db, ctx(), port, step="select", from_code="Y01", to_shop="H")
    store.change_state(db, ctx("o", "owner", "H"), port, shop_id="H", state="full",
                       expected_version=1)
    alternative = store.available(db, ctx(), port, "Y01", "any", exclude_id="H",
                                  exclude_kinds=["snack"])
    assert [i["id"] for i in alternative["items"]] == ["N", "C"]
    store.link(db, ctx(), port, step="route", from_code="Y01", to_shop="N")
    first = store.link(db, ctx(), port, step="arrive", from_code="N", to_shop="N")
    second = store.link(db, ctx(), port, step="arrive", from_code="N", to_shop="N")
    assert (first["counted"], second["counted"]) == (True, False)
    assert first["attributed_from"] == "Y01"
    summary = store.night_summary(db, ctx("office", "office"), port)
    assert (summary["routes"], summary["arrivals"]) == (1, 1)
    assert (summary["alternative_arrivals"], summary["alternative_rate"]) == (1, 1.0)
    assert summary["by_shop"] == {"N": 1, "S": 0, "C": 0, "H": 0}


def test_stale_version_is_rejected_without_change(db):
    port = Port()
    store.change_state(db, ctx("o", "owner", "H"), port, shop_id="H", state="open",
                       expected_version=1)
    with pytest.raises(store.StaleVersion) as stale:
        store.change_state(db, ctx("o", "owner", "H"), port, shop_id="H", state="full",
                           expected_version=1)
    assert stale.value.current == 2
    assert store.load_states(db, ctx())["H"].state == "open"


def test_new_version_is_returned(db):
    _, version = store.change_state(db, ctx("o", "owner", "H"), Port(), shop_id="H",
                                    state="open", expected_version=1)
    assert version == 2


def test_search_once_per_night_and_unknown_is_separate(db):
    port = Port()
    first = store.search(db, ctx(), port, "Y01", "korean")
    again = store.search(db, ctx(), port, "Y01", "korean")
    assert (first["result"], first["counted"], again["counted"]) == ("unknown", True, False)
    summary = store.night_summary(db, ctx("office", "office"), port)
    assert (summary["unknown"], summary["unmet"]) == (1, {})


def test_blocked_search_is_not_counted(db):
    result = store.search(db, ctx(), Port(stopped=True), "Y01", "any")
    assert (result["result"], result["counted"]) == ("blocked", False)


def test_route_is_blocked_when_residents_stop(db):
    with pytest.raises(store.RouteBlocked):
        store.link(db, ctx(), Port(stopped=True), step="route", from_code="Y01", to_shop="N")


def test_arrival_without_route_has_unknown_origin(db):
    linked = store.link(db, ctx("other"), Port(), step="arrive", from_code="N", to_shop="N")
    assert (linked["counted"], linked["attributed_from"]) == (True, None)


def test_request_is_claimed_once(db):
    assert store.claim_request(db, ctx(), "r1")
    assert not store.claim_request(db, ctx(), "r1")


def test_owner_summary_shows_only_own_shop(db):
    port = Port()
    store.link(db, ctx(), port, step="route", from_code="Y01", to_shop="N")
    owner = store.night_summary(db, ctx("o", "owner", "N"), port)
    assert owner == {"shop_id": "N", "routes": 1, "arrivals": 0}


def test_sales_without_target_is_uncertain_and_upserts(db):
    port = Port()
    assert store.record_sales(db, ctx("o", "owner", "C"), port, low=1, high=2) == {
        "outcome": "uncertain"}
    store.record_sales(db, ctx("o", "owner", "C"), port, low=3, high=4)
    assert db.execute("SELECT low, high FROM app.sales_logs WHERE space_id=%s",
                      (SPACE,)).fetchall() == [(3, 4)]


def test_epochs_are_isolated(db):
    port = Port()
    store.link(db, ctx(), port, step="route", from_code="Y01", to_shop="N")
    db.execute("INSERT INTO app.spaces VALUES (%s, 2, 'hash', '{}')", (SPACE,))
    db.execute("INSERT INTO app.nights (space_id, epoch, night, demo_now) VALUES (%s, 2, %s, %s)",
               (SPACE, NIGHT["night"], NOW))
    fresh = Ctx(SPACE, 2, NIGHT["night"], NOW, "office", None, "office", 1)
    assert store.night_summary(db, fresh, port)["routes"] == 0


def run_t4_to_t6(conn, port):
    open_all(conn, port)
    store.link(conn, ctx(), port, step="select", from_code="Y01", to_shop="H")
    store.change_state(conn, ctx("o", "owner", "H"), port, shop_id="H", state="full",
                       expected_version=1)
    store.link(conn, ctx(), port, step="route", from_code="Y01", to_shop="N")
    store.link(conn, ctx(), port, step="arrive", from_code="N", to_shop="N")


def test_t7_closing_shops_keeps_the_nights_alternative_visit(db):
    port = Port()
    run_t4_to_t6(db, port)
    port.night["phase"] = "finished"
    for sid in ("H", "N"):
        store.set_state(db, ctx("host", "host"), port, sid, "closed")
    summary = store.night_summary(db, ctx("office", "office"), port)
    assert summary["unmet"] == {"korean": 1}
    assert (summary["lost_sessions"], summary["alternative_arrivals"]) == (1, 1)


def test_guest_who_already_arrived_is_not_lost_when_shop_fills(db):
    port = Port()
    open_all(db, port)
    store.link(db, ctx(), port, step="select", from_code="Y01", to_shop="H")
    store.link(db, ctx(), port, step="arrive", from_code="H", to_shop="H")
    store.set_state(db, ctx("host", "host"), port, "H", "full")
    assert store.night_summary(db, ctx("office", "office"), port)["lost_sessions"] == 0


class TimePort(Port):
    def get_pledges(self, conn, ctx):
        from datetime import time
        return [{**p, "last_order": time.fromisoformat(p["last_order"] + ":00")}
                for p in super().get_pledges(conn, ctx)]


def test_pledge_times_and_utc_clock_from_a_are_normalized(db):
    port = TimePort()
    open_all(db, port)
    utc = Ctx(SPACE, 1, NIGHT["night"], "2026-12-25T13:30:00+00:00", "guest", None, "g1", 1)
    guide = store.available(db, utc, port, "Y01", "any")
    assert guide["status"] == "active"
    assert guide["items"][0]["last_order"] == "23:40"
