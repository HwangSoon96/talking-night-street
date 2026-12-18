from core.engine import break_even, settle, briefing
from core.samples import NIGHT
from core.schemas import Cost


def test_A_01():
    rows = [dict(id=str(i), need=n, no_show_count=0, close="22:00", last_order="23:30")
            for i, n in enumerate([2, 3, 3, 4, 8, 3])]
    extra = dict(rows[0], id="X", no_show_count=2)
    ids, reasons = settle(rows + [extra, rows[0]])
    assert len(ids) == 5 and reasons == {"X": "excluded_no_show"}
    assert not settle(rows, ["0"])[0]
    rows[-1]["need"] = 5
    assert settle(rows)[0] == []


def test_cost_and_briefing():
    cost = Cost(**NIGHT["cost"])
    assert break_even(cost) == (36088, 1)
    cost.ticket = None
    assert break_even(cost) == (36088, None)
    cost.close = "23:30"
    assert break_even(cost) == (9022, None)
    assert "두 번" in briefing(NIGHT["night"], False, NIGHT["history"], 1)
    assert "강수" in briefing(NIGHT["night"], True, NIGHT["history"], 1)
