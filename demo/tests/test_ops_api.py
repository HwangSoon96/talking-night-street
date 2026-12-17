from fastapi import FastAPI
from fastapi.testclient import TestClient

from api.ops.deps import OpsSession, ops_session
from api.ops.router import router
from core.ports import Ctx
from core.samples import NIGHT
from tests.test_ops_store import NOW, SPACE, Port, db, open_all

HEADERS = {"X-Space-Id": SPACE, "X-Device-Id": "g1", "Authorization": "Bearer t"}
__all__ = ["db"]


def client(conn, port, role="guest", shop=None, device="g1", version=1):
    app = FastAPI()
    app.include_router(router, prefix="/api")
    ctx = Ctx(SPACE, 1, NIGHT["night"], NOW, role, shop, device, version)
    app.dependency_overrides[ops_session] = lambda: OpsSession(conn, ctx, port, "https://x/s")
    return TestClient(app)


def write(request_id, **body):
    return {"request_id": request_id, "epoch": 1, **body}


def test_first_integration_goal_through_http(db):
    port = Port()
    open_all(db, port)
    guest = client(db, port)
    owner = client(db, port, "owner", "H", "owner-h")
    office = client(db, port, "office", device="office")

    assert guest.post("/api/link", headers=HEADERS,
                      json=write("g-select", step="select", to_shop="H", **{"from": "Y01"})
                      ).json()["data"]["counted"]
    changed = owner.post("/api/shop-state", headers=HEADERS,
                         json=write("o-full", state="full", expected_version=1))
    assert changed.status_code == 200, changed.text
    assert changed.json()["version"] == 2
    assert changed.json()["data"]["state"] == "full"

    found = guest.get("/api/guide", headers=HEADERS, params={"from": "Y01"}).json()["data"]
    assert "H" not in [i["id"] for i in found["items"]]
    guest.post("/api/link", headers=HEADERS,
               json=write("g-route", step="route", to_shop="N", **{"from": "Y01"}))
    for n in range(2):
        guest.post("/api/link", headers=HEADERS,
                   json=write(f"g-arrive-{n}", step="arrive", to_shop="N", **{"from": "N"}))

    report = office.get("/api/night-summary", headers=HEADERS,
                        params={"night": NIGHT["night"]}).json()["data"]
    assert report["unmet"] == {"korean": 1}
    assert (report["arrivals"], report["alternative_arrivals"]) == (1, 1)
    assert report["share_url"] == "https://x/s"
    assert report["night_crowd_summary"]["subway_ratio"] == NIGHT["candidate"]["ratio"]


def test_stale_version_returns_409_with_code(db):
    owner = client(db, Port(), "owner", "H")
    owner.post("/api/shop-state", headers=HEADERS, json=write("a", state="open",
                                                             expected_version=1))
    stale = owner.post("/api/shop-state", headers=HEADERS,
                       json=write("b", state="full", expected_version=1))
    assert stale.status_code == 409
    assert stale.json()["code"] == "STALE_VERSION"


def test_repeated_request_does_not_change_twice(db):
    owner = client(db, Port(), "owner", "H")
    body = write("same", state="open", expected_version=1)
    first = owner.post("/api/shop-state", headers=HEADERS, json=body)
    again = owner.post("/api/shop-state", headers=HEADERS, json=body)
    assert (first.status_code, again.status_code) == (200, 200)
    assert again.json()["data"]["state"] == "open"


def test_invalid_transition_and_wrong_role(db):
    owner = client(db, Port(), "owner", "H")
    bad = owner.post("/api/shop-state", headers=HEADERS,
                     json=write("x", state="full", expected_version=1))
    assert (bad.status_code, bad.json()["code"]) == (422, "INVALID_TRANSITION")
    guest = client(db, Port())
    denied = guest.post("/api/shop-state", headers=HEADERS,
                        json=write("y", state="open", expected_version=1))
    assert (denied.status_code, denied.json()["code"]) == (403, "FORBIDDEN_ROLE")
    report = guest.get("/api/night-summary", headers=HEADERS, params={"night": NIGHT["night"]})
    assert report.status_code == 403


def test_old_epoch_write_is_rejected(db):
    guest = client(db, Port())
    old = guest.post("/api/link", headers=HEADERS,
                     json={"request_id": "z", "epoch": 2, "step": "route", "to_shop": "N",
                           "from": "Y01"})
    assert (old.status_code, old.json()["code"]) == (409, "STALE_EPOCH")


def test_stopped_route_returns_code(db):
    guest = client(db, Port(stopped=True))
    blocked = guest.post("/api/link", headers=HEADERS,
                         json=write("r", step="route", to_shop="N", **{"from": "Y01"}))
    assert (blocked.status_code, blocked.json()["code"]) == (409, "GUIDE_STOPPED")


def version_of(conn):
    return conn.execute("SELECT version FROM app.nights WHERE space_id=%s", (SPACE,)).fetchone()[0]


def test_failed_change_keeps_version_and_request_id(db):
    owner = client(db, Port(), "owner", "H")
    body = write("retry", state="full", expected_version=1)
    assert owner.post("/api/shop-state", headers=HEADERS, json=body).status_code == 422
    assert version_of(db) == 1
    owner.post("/api/shop-state", headers=HEADERS, json=write("o", state="open",
                                                             expected_version=1))
    retried = client(db, Port(), "owner", "H", version=2).post(
        "/api/shop-state", headers=HEADERS, json=dict(body, expected_version=2))
    assert retried.status_code == 200
    assert retried.json()["data"]["state"] == "full"


def test_turned_away_counts_up_down_and_never_below_zero(db):
    owner = client(db, Port(), "owner", "H")
    totals = [owner.post("/api/turned-away", headers=HEADERS, json=write(f"t{i}", delta=d)
                         ).json()["data"]["total"] for i, d in enumerate([1, 1, -1, -1, -1])]
    assert totals == [1, 2, 1, 0, 0]
    repeat = owner.post("/api/turned-away", headers=HEADERS, json=write("t0", delta=1))
    assert repeat.json()["data"]["total"] == 0
    guest = client(db, Port()).post("/api/turned-away", headers=HEADERS, json=write("x", delta=1))
    assert guest.status_code == 403
