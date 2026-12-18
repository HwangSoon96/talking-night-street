import os
from importlib.util import find_spec
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from api.main import app
from core.ports import emit, get_night, get_pledges, key
from core.samples import NIGHT
from core.storage import SCOPE, database, pool, session
from agent.events import tick
from agent import replay, trace


def write(**body):
    return dict(epoch=1, request_id=str(uuid4()), **body)


@pytest.fixture
def demo(monkeypatch):
    if not os.getenv("TEST_DATABASE_URL"):
        pytest.skip("TEST_DATABASE_URL required")
    monkeypatch.setenv("DATABASE_URL", os.environ["TEST_DATABASE_URL"])
    monkeypatch.setenv("AGENT_MODE", "template")
    client = TestClient(app)

    def request(path, data=None, headers=None, status=200):
        res = client.request("GET" if data is None else "POST", "/api/" + path,
                             json=data, headers=headers)
        assert res.status_code == status, res.text
        return res.json()

    space = request("demo/spaces", {}, status=201)["data"]

    def auth(role, shop=None):
        if role == "host":
            token = space["host_token"]
        else:
            invite = space["owner_invites"][shop] if shop else space[role + "_invite"]
            token = request("demo/join", dict(invite=invite, role=role, shop_id=shop),
                            {"X-Device-Id": role})["data"]["role_token"]
        return {"X-Space-Id": space["space"], "X-Device-Id": role,
                "Authorization": "Bearer " + token}
    try:
        yield request, auth, space
    finally:
        with database() as db:
            db.execute("DELETE FROM app.spaces WHERE space_id=%s", (space["space"],))
        client.close()


def test_A_02(demo):
    call, auth, space = demo
    host, owner = auth("host"), auth("owner", "H")
    call("demo/state", headers=owner, status=403)
    call("demo/join", dict(role="owner", invite=space["guest_invite"], shop_id="H"), status=403)
    assert call("owner", headers=owner)["data"]["shop"]["need"] == 4
    chat = call("agent/chat", write(text="3곳으로 낮추고 알바 1명 쓰면?"), owner)["data"]
    assert chat["fallback"] and "36,088" in chat["text"]
    assert chat["extracted_intent"] == {"need": 3, "staff": 1}
    body = dict(cost=NIGHT["cost"], need=3, last_order="23:30", expected_version=1)
    assert call("pledge/preview", body, owner)["data"]["count"] == 4
    assert call("owner", headers=owner)["data"]["shop"]["need"] == 4
    assert call("demo/state", headers=auth("host"))["data"]["expected_count"] == 0
    assert call("pledge", write(**body), owner)["version"] == 2
    assert call("demo/state", headers=auth("host"))["data"]["expected_count"] == 4
    assert call("pledge", write(**body), owner, 409)["code"] == "STALE_VERSION"
    assert call("demo/reset", write(), host)["epoch"] == 2
    call("owner", headers=owner, status=403)
    call("demo/join", dict(role="guest", invite=space["guest_invite"]), status=403)
    assert call("demo/step", write(step="crowd"), host, 409)["code"] == "STALE_EPOCH"
    assert call("demo/state", headers=host)["data"]["shops"] == NIGHT["shops"]


def test_trace_replays_template_without_credentials(demo, tmp_path, monkeypatch):
    monkeypatch.setenv("DEMO_MODE", "1")
    monkeypatch.setenv("AGENT_TRACE", "1")
    monkeypatch.setattr(trace, "DIRECTORY", tmp_path)
    call, auth, space = demo
    owner = auth("owner", "H")
    question = "3곳으로 낮추고 알바 1명 쓰면?"
    response = call("agent/chat", write(text=question), owner)
    path, = tmp_path.glob("*.md")
    raw = path.read_text("utf8")
    assert space["host_token"] not in raw and owner["Authorization"].split()[1] not in raw
    result = replay.review(replay.read(path))
    assert result["question"] == question
    assert result["search"]["need"] == 3
    assert result["evidence"]["calculate_break_even"]["target"] == 36088
    assert result["final"] == response["data"]["text"]
    assert not result["sent"] and result["failure_or_skip"]["reason"] == "template_mode"


def test_A_03(demo, monkeypatch):
    call, auth, space = demo
    host, owner, guest = auth("host"), auth("owner", "H"), auth("guest")
    call("pledge", write(cost=NIGHT["cost"], need=3, last_order="23:30", expected_version=1), owner)
    assert len(call("demo/step", write(step="settle"), host)["data"]["confirmed_ids"]) == 4
    call("demo/step", write(step="open"), host)
    crowd = write(step="crowd")
    assert call("demo/step", crowd, host)["data"]["crowd_level"] == "보통"
    call("demo/step", crowd, host, 409)
    headers = (space["space"], "guest", guest["Authorization"].split()[1])
    with session(headers, {"guest"}) as (db, ctx, row):
        assert get_night(db, ctx)["phase"] == "operating"
        pledges = get_pledges(db, ctx)
        assert len(pledges) == 4
        assert all(p["target"] == 36088 and "cost" not in p for p in pledges)
        db.execute(f"UPDATE app.shop_states SET state='open' WHERE {SCOPE} AND shop_id='H'", key(ctx))
    chat = call("agent/chat", write(text="따뜻한 국물 먹고 싶은데 분식은 별로야"), guest)["data"]
    assert chat["extracted_intent"]["rejected_kinds"] == ["snack"]
    unknown = call("agent/chat", write(text="김밥 가격은 얼마야?"), guest)["data"]
    assert unknown["fallback"] and "확인되지 않아" in unknown["text"]
    assert {i["id"] for i in chat["guide_items"]} == {"N", "H"}
    assert chat["focus_id"] in {"N", "H"}
    with session(headers, {"guest"}) as (db, ctx, row):
        db.execute(f"UPDATE app.shop_states SET state='full' WHERE {SCOPE} AND shop_id='H'", key(ctx))
    partial = call("agent/chat", write(text="골"), guest)["data"]
    assert [i["id"] for i in partial["guide_items"]] == ["N"] and partial["focus_id"] == "N"
    unmatched = call("agent/chat", write(text="치킨"), guest)["data"]
    assert unmatched["guide_items"] == [] and unmatched["focus_id"] == "N"
    nothing = call("agent/chat", write(text="한식 먹고 싶어"), guest)["data"]
    assert nothing["guide_items"] == [] and nothing["focus_id"] == "N"
    with session(headers, {"guest"}) as (db, ctx, row):
        db.execute(f"UPDATE app.shop_states SET state='open' WHERE {SCOPE} AND shop_id='H'", key(ctx))
    with session(headers, {"guest"}) as (db, ctx, row):
        emit(db, ctx, "select", {"to_shop": "H"})
        db.execute(f"""UPDATE app.shop_states SET state='full',changed_at=%s::timestamptz-interval '30 minutes'
                       WHERE {SCOPE} AND shop_id='H'""", (ctx.now, *key(ctx)))
        emit(db, ctx, "shop_state", {"shop_id": "H", "state": "full"})
    tick(space["space"])
    tick(space["space"])
    reminders = call("agent/messages", headers=owner)["data"]["items"]
    assert len([i for i in reminders if "30분" in i["text"]]) == 1
    messages = call("agent/messages", headers=guest)["data"]
    card, = [i for i in messages["items"] if i["actions"]]
    assert "밤골국수" in card["text"]
    body = write(message_id=card["message_id"], action="show_alternative")
    result = call("agent/respond", body, guest)["data"]
    assert result["fallback"]
    assert [i["id"] for i in result["guide"]["items"]] == ["N", "C"]
    assert not call(f"agent/messages?after={messages['next_seq']}", headers=guest)["data"]["items"]
    call("demo/step", write(step="stop"), host)
    monkeypatch.setattr("agent.claude.build", lambda *a: pytest.fail("stop must bypass Claude"))
    assert "중단" in call("agent/chat", write(text="국수"), guest)["data"]["text"]
    assert call("demo/step", write(step="finish"), host)["data"]["phase"] == "finished"


def test_A1_restart_restores_confirmed_and_stopped(demo):
    call, auth, space = demo
    host, owner = auth("host"), auth("owner", "H")
    call("pledge", write(cost=NIGHT["cost"], need=3, last_order="23:30", expected_version=1), owner)
    confirmed = call("demo/step", write(step="settle"), host)["data"]["confirmed_ids"]
    call("demo/step", write(step="open"), host)
    call("demo/step", write(step="stop"), host)
    before = call("demo/state", headers=host)["data"]
    pool(os.environ["DATABASE_URL"]).close()
    pool.cache_clear()
    with TestClient(app) as restarted:
        res = restarted.get("/api/demo/state", headers=host)
        assert res.status_code == 200, res.text
        after = res.json()["data"]
        guest = restarted.post("/api/demo/join", json=dict(role="guest", invite=space["guest_invite"]),
                               headers={"X-Device-Id": "guest"})
        assert guest.status_code == 200, guest.text
    assert after == before
    assert after["confirmed_ids"] == confirmed and len(confirmed) == 4
    assert after["stopped"] is True


def test_rain_withdraw_and_isolation(demo):
    call, auth, space = demo
    host, owner = auth("host"), auth("owner", "H")
    call("pledge", write(cost=NIGHT["cost"], need=3, last_order="23:30", expected_version=1), owner)
    before = call("owner", headers=owner)["data"]
    assert before["confirmed_ids"] == [] and before["rainy"] is False
    confirmed = call("demo/step", write(step="settle"), host)["data"]["confirmed_ids"]
    settled = call("owner", headers=owner)["data"]
    assert settled["confirmed_ids"] == confirmed and len(confirmed) == 4
    call("demo/step", write(step="rain"), host)
    assert call("owner", headers=owner)["data"]["rainy"] is True
    card = call("agent/messages", headers=owner)["data"]["items"][-1]
    assert card["actions"] == ["keep", "withdraw"]
    guest = auth("guest")
    call("agent/respond", write(message_id=card["message_id"], action="withdraw"), guest, 403)
    call("agent/respond", write(message_id=card["message_id"], action="withdraw"), owner)
    assert not call("demo/state", headers=host)["data"]["confirmed_ids"]
    assert call("owner", headers=owner)["data"]["confirmed_ids"] == []
    call("agent/respond", write(message_id=card["message_id"], action="keep"), owner, 409)


def test_host_knows_which_shops_saved_their_pledge(demo):
    call, auth, space = demo
    host, owner = auth("host"), auth("owner", "H")
    assert call("demo/state", headers=host)["data"]["pledged_ids"] == []
    for version in (1, 2):
        call("pledge", write(cost=NIGHT["cost"], need=4, last_order="23:30",
                             expected_version=version), owner)
    assert call("demo/state", headers=host)["data"]["pledged_ids"] == ["H"]
    assert call("demo/step", write(step="settle"), host)["data"]["confirmed_ids"] == []
    call("demo/reset", write(), host)
    assert call("demo/state", headers=host)["data"]["pledged_ids"] == []


def test_owner_sees_a_pledge_only_after_saving_and_resting_cancels_it(demo):
    call, auth, space = demo
    host, owner = auth("host"), auth("owner", "H")
    first = call("owner", headers=owner)["data"]
    assert first["pledge"] is None and first["resting"] is False
    call("pledge", write(cost=NIGHT["cost"], need=3, last_order="23:30", expected_version=1), owner)
    assert call("owner", headers=owner)["data"]["pledge"]["need"] == 3
    call("pledge/rest", write(expected_version=1), owner, 409)
    assert call("pledge/rest", write(expected_version=2), owner)["data"] == {"resting": True}
    rested = call("owner", headers=owner)["data"]
    assert rested["pledge"] is None and rested["resting"] is True
    assert call("demo/state", headers=host)["data"]["pledged_ids"] == []
    assert "H" not in call("demo/step", write(step="settle"), host)["data"]["confirmed_ids"]
    assert call("pledge/rest", write(expected_version=4), owner, 400)["code"] == "PLEDGE_CLOSED"


def test_waiting_half_an_hour_asks_a_full_shop_once(demo):
    call, auth, space = demo
    host, owner = auth("host"), auth("owner", "H")
    call("demo/step", write(step="wait"), host, 400)
    call("pledge", write(cost=NIGHT["cost"], need=3, last_order="23:30", expected_version=1), owner)
    for step in ("settle", "open"):
        version = call("demo/step", write(step=step), host)["version"]
    version = call("shop-state", write(state="open", expected_version=version), owner)["version"]
    call("shop-state", write(state="full", expected_version=version), owner)
    assert call("demo/step", write(step="wait"), host)["now"] == "2026-12-25T23:00:00+09:00"
    tick(space["space"])
    asked = [m for m in call("agent/messages", headers=owner)["data"]["items"] if "30분" in m["text"]]
    assert len(asked) == 1
    call("demo/step", write(step="wait"), host, 400)


def test_owner_knows_when_guiding_is_stopped(demo):
    call, auth, space = demo
    host, owner = auth("host"), auth("owner", "H")
    assert call("owner", headers=owner)["data"]["stopped"] is False
    call("demo/step", write(step="stop"), host)
    assert call("owner", headers=owner)["data"]["stopped"] is True


def test_join_without_device_and_cafe_warning(demo):
    call, auth, space = demo
    joined = call("demo/join", dict(role="owner", shop_id="C", invite=space["owner_invites"]["C"]))
    headers = {"X-Space-Id": space["space"], "X-Device-Id": "browser",
               "Authorization": "Bearer " + joined["data"]["role_token"]}
    assert "두 번" in call("owner", headers=headers)["data"]["briefing"]
    call("agent/chat", write(text="조건"), headers)
    headers["X-Device-Id"] = "another"
    call("owner", headers=headers, status=403)


@pytest.mark.skipif(find_spec("api.ops.deps") is None, reason="requires B operations router")
def test_ABC_01_two_nights_with_operations(demo):
    call, auth, space = demo
    host = auth("host")
    summary = f"night-summary?night={space['night']}"
    for epoch in (1, 2):
        def post(path, actor, **payload):
            return call(path, {**write(**payload), "epoch": epoch}, actor)

        owner, guest, office = auth("owner", "H"), auth("guest"), auth("office")
        if epoch == 2:
            assert call(f"{summary}&epoch=1", headers=office)["data"]["arrivals"] == 1
            call(f"{summary}&epoch=2", headers=office, status=404)
        data = call("owner", headers=owner)
        estimate = post("pledge", owner, need=3, expected_version=data["version"],
                        cost=data["data"]["cost"], last_order="23:30", perk="음료 1잔")
        assert estimate["data"]["target"] == 36088
        post("demo/step", host, step="settle")
        shared = call(summary, headers=office)["data"]["share_url"]
        assert parse_qs(urlsplit(shared).query)["invite"] == [space["guest_invite"]]
        assert space["host_token"] not in shared
        post("demo/step", host, step="open")
        crowd = post("demo/step", host, step="crowd")
        opened = post("shop-state", owner, state="open", expected_version=crowd["version"])
        listings = call("guide", headers=guest)["data"]["items"]
        assert len(listings) == 4
        assert all("target" not in item and "cost" not in item for item in listings)
        post("agent/chat", guest, text="따뜻한 국물, 분식은 별로")
        origin = {"from": "Y01"}
        post("link", guest, step="select", to_shop="H", **origin)
        post("shop-state", owner, state="full", expected_version=opened["version"])
        blocked = call("link", dict(write(step="route", to_shop="H", **origin), epoch=epoch),
                       guest, status=409)
        assert blocked["code"] == "SHOP_UNAVAILABLE"
        messages = call("agent/messages", headers=guest)["data"]["items"]
        card, = [m for m in messages if "show_alternative" in m["actions"]]
        guide = post("agent/respond", guest, message_id=card["message_id"],
                     action="show_alternative")["data"]["guide"]
        assert [i["id"] for i in guide["items"]] == ["N", "C"]
        assert guide["items"][0]["dalbit_voucher"]
        for step, counted in [("route", True), ("arrive", True), ("arrive", False)]:
            assert post("link", guest, step=step, to_shop="N", **origin)["data"]["counted"] is counted
        assert post("sales", owner, low=40000, high=50000)["data"]["outcome"] == "above"
        post("demo/step", host, step="finish")
        report = call(summary, headers=office)["data"]
        assert report["phase"] == "finished"
        assert report["unmet"] == {"korean": 1}
        assert report["routes"] == report["arrivals"] == report["alternative_arrivals"] == 1
        assert report["alternative_rate"] == 1
        assert report["alley_sales_total"] == {"low": 220000, "high": 290000}
        assert report["fulfillment_rate"] == 1
        assert "1건" in call("owner", headers=owner)["data"]["briefing"]
        assert "by_shop" not in call(summary, headers=owner)["data"]
        call(summary, headers=guest, status=403)
        archive = call("night-reports", headers=office)["data"]["items"]
        assert archive == [{"epoch": n, "night": space["night"]} for n in range(epoch, 0, -1)]
        archived = call(f"{summary}&epoch=1", headers=office)["data"]
        assert archived["arrivals"] == 1
        assert archived["unmet"] == {"korean": 1}
        assert archived["share_url"] is None
        call(f"{summary}&epoch=3", headers=office, status=404)
        call(f"{summary}&epoch=1", headers=owner, status=403)
        if epoch == 1:
            space.update(post("demo/reset", host)["data"])
            call("guide", headers=guest, status=403)
