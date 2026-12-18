from types import SimpleNamespace

from agent.advice import unmet_last_friday
from core.engine import break_even, estimate, settle, briefing, opening
from core.samples import NIGHT
from core.schemas import Cost, Pledge


def test_A_01():
    rows = [dict(id=str(i), need=n, no_show_count=0, close="22:00", last_order="23:30")
            for i, n in enumerate([2, 3, 3, 4, 8, 3])]
    extra = dict(rows[0], id="X", no_show_count=2)
    ids, reasons = settle(rows + [extra, rows[0]])
    assert len(ids) == 5 and reasons == {"X": "excluded_no_show"}
    assert not settle(rows, ["0"])[0]
    rows[-1]["need"] = 5
    assert settle(rows)[0] == []


def test_resting_shop_is_left_out_until_it_pledges_again():
    rows = [dict(id=sid, need=n, no_show_count=0, close="22:00", last_order="23:30")
            for sid, n in zip("NSCH", [2, 2, 3, 3])]
    assert len(settle(rows)[0]) == 4
    rows[-1]["resting"] = True
    ids, reasons = settle(rows)
    assert "H" not in ids and reasons == {"H": "withdrawn"}
    pledge = Pledge(need=3, last_order="23:30", cost=NIGHT["cost"], expected_version=1)
    assert estimate(rows, "H", pledge)["count"] == 4


def test_cost_and_briefing():
    cost = Cost(**NIGHT["cost"])
    assert break_even(cost) == (36088, 1)
    cost.ticket = None
    assert break_even(cost) == (36088, None)
    cost.close = "23:30"
    assert break_even(cost) == (9022, None)
    assert "두 번" in briefing(NIGHT["night"], False, NIGHT["history"], 1)
    assert "강수" in briefing(NIGHT["night"], True, NIGHT["history"], 1)


def test_opening_follows_last_night_and_warns_first_about_cost():
    night, history = NIGHT["night"], NIGHT["history"]
    korean = NIGHT["last_night"]["H"]
    assert opening(night, [], korean) == "turned_away"
    assert opening(night, [], {**korean, "turned_away": 0}) == "all_served"
    assert opening(night, [], None) == "no_record"
    assert opening(night, history, korean) == "short_twice"
    old = [{**h, "night": h["night"].replace("2026", "2025")} for h in history]
    assert opening(night, old, None) == "no_record"


def test_chat_uses_the_same_last_friday_record_as_the_first_word():
    before = SimpleNamespace(shop_id="H", now=NIGHT["now"], night=NIGHT["night"])
    assert unmet_last_friday(before) == NIGHT["last_night"]["H"]["unmet"]
    assert unmet_last_friday(SimpleNamespace(**{**vars(before), "shop_id": "N"})) is None
    after = SimpleNamespace(**{**vars(before), "now": "2026-12-26T00:01:00+09:00"})
    assert unmet_last_friday(after) is None
