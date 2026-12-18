from tests.test_agent_flow import demo, write


def guest_as(call, space, device):
    token = call("demo/join", dict(invite=space["guest_invite"], role="guest", shop_id=None),
                 {"X-Device-Id": device})["data"]["role_token"]
    return {"X-Space-Id": space["space"], "X-Device-Id": device, "Authorization": "Bearer " + token}


def opened_night(call, auth):
    host, owner = auth("host"), auth("owner", "H")

    def post(path, actor, **payload):
        return call(path, write(**payload), actor)

    data = call("owner", headers=owner)
    post("pledge", owner, need=3, expected_version=data["version"], cost=data["data"]["cost"],
         last_order="23:30", perk="음료 1잔")
    post("demo/step", host, step="settle")
    post("demo/step", host, step="open")
    crowd = post("demo/step", host, step="crowd")
    opened = post("shop-state", owner, state="open", expected_version=crowd["version"])
    return post, host, owner, opened


def cards(call, headers):
    return [m for m in call("agent/messages", headers=headers)["data"]["items"]
            if "show_alternative" in m["actions"]]


def test_only_selector_gets_alert(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    picker, bystander = guest_as(call, space, "g-pick"), guest_as(call, space, "g-other")
    call("guide", headers=bystander)
    post("link", picker, step="select", to_shop="H", **{"from": "Y01"})
    post("shop-state", owner, state="full", expected_version=opened["version"])
    card, = cards(call, picker)
    assert card["facts"] == ["H.full", "N.open", "N.shared_따뜻한 국물", "N.shared_해장"]
    assert cards(call, bystander) == []


def test_switched_selection_gets_no_alert(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    switcher, keeper = guest_as(call, space, "g-switch"), guest_as(call, space, "g-keep")
    post("link", switcher, step="select", to_shop="H", **{"from": "Y01"})
    post("link", switcher, step="select", to_shop="N", **{"from": "Y01"})
    post("link", keeper, step="select", to_shop="H", **{"from": "Y01"})
    post("shop-state", owner, state="full", expected_version=opened["version"])
    assert len(cards(call, keeper)) == 1
    assert cards(call, switcher) == []


def test_stop_blocks_select(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    guest = guest_as(call, space, "g-stop")
    post("demo/step", host, step="stop")
    blocked = call("link", write(step="select", to_shop="N", **{"from": "Y01"}), guest, status=409)
    assert blocked["code"] == "GUIDE_STOPPED"


def test_share_url_only_for_office_and_host(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    summary = f"night-summary?night={space['night']}"
    assert call(summary, headers=auth("office"))["data"]["share_url"]
    assert call(summary, headers=host)["data"]["share_url"]
    assert "share_url" not in call(summary, headers=owner)["data"]
    call(summary, headers=guest_as(call, space, "g-summary"), status=403)


def test_link_and_search_are_guest_only(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    for path, body in (("link", dict(step="select", to_shop="H")), ("search", dict(kind="any"))):
        refused = call(path, write(**body, **{"from": "Y01"}), owner, status=403)
        assert refused["code"] == "FORBIDDEN"


def test_reselected_after_reopen_gets_alert_again(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    guest = guest_as(call, space, "g-again")
    post("link", guest, step="select", to_shop="H", **{"from": "Y01"})
    full = post("shop-state", owner, state="full", expected_version=opened["version"])
    reopened = post("shop-state", owner, state="open", expected_version=full["version"])
    post("link", guest, step="select", to_shop="H", **{"from": "Y01"})
    post("shop-state", owner, state="full", expected_version=reopened["version"])
    assert len(cards(call, guest)) == 2


def test_reopen_without_reselect_gets_no_extra_alert(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    guest = guest_as(call, space, "g-once")
    post("link", guest, step="select", to_shop="H", **{"from": "Y01"})
    full = post("shop-state", owner, state="full", expected_version=opened["version"])
    reopened = post("shop-state", owner, state="open", expected_version=full["version"])
    post("link", guest, step="select", to_shop="H", **{"from": "Y01"})
    full = post("shop-state", owner, state="full", expected_version=reopened["version"])
    reopened = post("shop-state", owner, state="open", expected_version=full["version"])
    post("shop-state", owner, state="full", expected_version=reopened["version"])
    assert len(cards(call, guest)) == 2


def test_alternative_rate_counts_after_latest_loss(demo):
    call, auth, space = demo
    post, host, owner, opened = opened_night(call, auth)
    guest = guest_as(call, space, "g-back")
    post("link", guest, step="select", to_shop="H", **{"from": "Y01"})
    full = post("shop-state", owner, state="full", expected_version=opened["version"])
    post("link", guest, step="route", to_shop="N", **{"from": "Y01"})
    post("link", guest, step="arrive", to_shop="N", **{"from": "N"})
    reopened = post("shop-state", owner, state="open", expected_version=full["version"])
    post("link", guest, step="select", to_shop="H", **{"from": "N"})
    post("shop-state", owner, state="full", expected_version=reopened["version"])
    report = call(f"night-summary?night={space['night']}", headers=host)["data"]
    assert (report["alternative_arrivals"], report["alternative_rate"]) == (0, 0.0)
