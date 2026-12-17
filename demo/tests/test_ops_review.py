import os
from datetime import datetime, timedelta

import psycopg
import pytest
from psycopg.rows import dict_row

from api.ops import report, service, store
from core.ports import Ctx
from core.samples import NIGHT
from tests.test_ops_api import HEADERS, client, write
from tests.test_ops_store import NOW, SPACE, Port, ctx, db, open_all

__all__ = ["db"]


def select_h(conn, port, device="g1"):
    store.link(conn, ctx(device), port, step="select", from_code="Y01", to_shop="H")


def office(conn, port):
    return store.night_summary(conn, ctx("office", "office"), port)


def test_finish_closing_an_open_shop_does_not_lose_guests(db):
    port = Port()
    open_all(db, port)
    select_h(db, port)
    port.night["phase"] = "finished"
    store.set_state(db, ctx("host", "host"), port, "H", "closed")
    summary = office(db, port)
    assert (summary["unmet"], summary["lost_sessions"]) == ({}, 0)
    assert port.events[-1][2]["lost"] == []


@pytest.mark.parametrize("night, now", [({"stopped": True}, NOW),
                                        ({}, "2026-12-25T23:31:00+09:00")])
def test_no_loss_while_guidance_is_off(db, night, now):
    port = Port(**night)
    open_all(db, port)
    select_h(db, port)
    late = Ctx(SPACE, 1, NIGHT["night"], now, "host", None, "host", 1)
    store.set_state(db, late, port, "H", "full")
    assert office(db, port)["lost_sessions"] == 0


def test_dict_row_connection_works(db):
    db.row_factory = dict_row
    port = Port()
    open_all(db, port)
    select_h(db, port)
    store.change_state(db, ctx("o", "owner", "H"), port, shop_id="H", state="full",
                       expected_version=1)
    store.link(db, ctx(), port, step="route", from_code="Y01", to_shop="N")
    assert store.link(db, ctx(), port, step="arrive", from_code="N", to_shop="N")["counted"]


def test_idle_connection_is_not_committed_by_ops():
    if not os.getenv("TEST_DATABASE_URL"):
        pytest.skip("Set TEST_DATABASE_URL for PostgreSQL")
    with psycopg.connect(os.environ["TEST_DATABASE_URL"]) as conn:
        conn.execute("INSERT INTO app.spaces VALUES ('idle-test', 1, 'h', '{}')")
        conn.execute("INSERT INTO app.nights (space_id, epoch, night, demo_now) "
                     "VALUES ('idle-test', 1, %s, %s)", (NIGHT["night"], NOW))
        conn.commit()
        try:
            idle = Ctx("idle-test", 1, NIGHT["night"], NOW, "host", None, "h", 1)
            store.set_state(conn, idle, Port(), "N", "open")
            conn.rollback()
            assert store.load_states(conn, idle)["N"].state == "unknown"
        finally:
            conn.rollback()
            conn.execute("DELETE FROM app.spaces WHERE space_id = 'idle-test'")
            conn.commit()


def test_second_loss_without_alternative_upgrades_unmet(db):
    shops = dict(store.shop_infos())
    port = Port()
    open_all(db, port)
    store.mark_lost(db, ctx(), "g1", shops["H"], unmet=False)
    store.mark_lost(db, ctx(), "g1", shops["H"], unmet=True)
    assert office(db, port)["unmet"] == {"korean": 1}


def test_search_found_then_unmet_is_counted(db):
    port = Port()
    open_all(db, port)
    assert store.search(db, ctx(), port, "Y01", "korean")["result"] == "found"
    store.set_state(db, ctx("host", "host"), port, "H", "full")
    again = store.search(db, ctx(), port, "Y01", "korean")
    assert (again["result"], again["counted"]) == ("unmet", True)
    assert office(db, port)["unmet"] == {"korean": 1}


def test_unknown_shop_past_last_order_is_unmet_not_unknown(db):
    port = Port()
    late = Ctx(SPACE, 1, NIGHT["night"], "2026-12-25T23:20:00+09:00", "guest", None, "g1", 1)
    assert store.search(db, late, port, "Y01", "korean")["result"] == "unmet"


def test_guest_who_arrived_elsewhere_is_not_lost_again(db):
    port = Port()
    open_all(db, port)
    select_h(db, port)
    store.set_state(db, ctx("h", "host"), port, "H", "full")
    store.link(db, ctx(), port, step="route", from_code="Y01", to_shop="N")
    store.link(db, ctx(), port, step="arrive", from_code="N", to_shop="N")
    store.set_state(db, ctx("h", "host"), port, "H", "open")
    store.set_state(db, ctx("h", "host"), port, "H", "full")
    assert port.events[-1][2]["lost"] == []
    assert office(db, port)["alternative_arrivals"] == 1


def test_arrival_before_the_alternative_route_does_not_count():
    lost_at = datetime.fromisoformat("2026-12-18T03:00:00+09:00")
    loss = [{"device_id": "g1", "kind": "korean", "result": "lost", "unmet": True,
             "lost_shop": "H", "created_at": lost_at}]
    links = [{"device_id": "g1", "step": "arrive", "to_shop": "N",
              "created_at": lost_at - timedelta(minutes=30)},
             {"device_id": "g1", "step": "route", "to_shop": "N",
              "created_at": lost_at + timedelta(minutes=1)}]
    assert report.alternative_sessions(loss, links) == (1, 0)


def test_two_losses_of_one_device_count_one_session_recovered_once():
    at = datetime.fromisoformat("2026-12-18T03:00:00+09:00")
    loss = [{"device_id": "g1", "lost_shop": "H", "created_at": at},
            {"device_id": "g1", "lost_shop": "S", "created_at": at + timedelta(minutes=5)}]
    links = [{"device_id": "g1", "step": "route", "to_shop": "C",
              "created_at": at + timedelta(minutes=1)},
             {"device_id": "g1", "step": "arrive", "to_shop": "C",
              "created_at": at + timedelta(minutes=2)}]
    assert report.alternative_sessions(loss, links) == (1, 1)


def test_http_search_sales_and_validation(db):
    port = Port()
    guest = client(db, port)
    found = guest.post("/api/search", headers=HEADERS,
                       json=write("s1", kind="korean", **{"from": "Y01"}))
    assert found.status_code == 200 and found.json()["data"]["result"] == "unknown"
    owner = client(db, port, "owner", "C")
    first = owner.post("/api/sales", headers=HEADERS, json=write("m1", low=1, high=2))
    owner.post("/api/sales", headers=HEADERS, json=write("m2", low=3, high=4))
    late_retry = owner.post("/api/sales", headers=HEADERS, json=write("m1", low=1, high=2))
    assert first.status_code == late_retry.status_code == 200
    assert db.execute("SELECT low, high FROM app.sales_logs WHERE space_id = %s",
                      (SPACE,)).fetchall() == [(3, 4)]
    nobody = client(db, port, "owner", None).post("/api/sales", headers=HEADERS,
                                                   json=write("m3", low=1, high=2))
    assert (nobody.status_code, nobody.json()["code"]) == (403, "NO_SHOP")
    bad = guest.post("/api/link", headers=HEADERS,
                     json=write("l1", step="route", to_shop="NOPE", **{"from": "Y01"}))
    assert (bad.status_code, bad.json()["code"]) == (422, "UNKNOWN_SHOP")


class NoNight(Port):
    def get_night(self, conn, ctx):
        return None


def test_missing_night_is_404(db):
    missing = client(db, NoNight(), "office", device="office").get(
        "/api/night-summary", headers=HEADERS, params={"night": "2026-12-11"})
    assert (missing.status_code, missing.json()["code"]) == (404, "NIGHT_NOT_FOUND")


def test_repeated_state_request_returns_current_version(db):
    owner = client(db, Port(), "owner", "H")
    body = write("same", state="open", expected_version=1)
    owner.post("/api/shop-state", headers=HEADERS, json=body)
    again = owner.post("/api/shop-state", headers=HEADERS, json=body)
    assert again.json()["version"] == 2


def test_service_functions_follow_prd_signatures(db, monkeypatch):
    monkeypatch.setattr(service, "PORT", Port())
    open_all(db, service.PORT)
    guide = service.available(db, ctx(), "Y01", "any", exclude_id="H", exclude_kinds=["snack"])
    assert [i["id"] for i in guide["items"]] == ["N", "C"]
    assert service.candidate(db, ctx())["ratio"] == NIGHT["candidate"]["ratio"]
    summary = service.summary(db, ctx("office", "office"))
    assert summary["night_crowd_summary"]["crowd_level"] == "보통"
    assert service.set_state(db, ctx("h", "host"), "H", "full")["state"] == "full"
