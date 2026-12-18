import json
from datetime import date, timedelta
from pathlib import Path

from api.collect import subway
from api.ops import candidate, store
from core import schemas
from core.ports import Ctx
from core.samples import NIGHT
from tests.test_ops_store import NOW, SPACE, Port, db

__all__ = ["db"]
SAVED = json.loads((Path(__file__).parent / "data" /
                    "hwayang_subway_2026-10-01_11-29.json").read_text("utf-8"))
ROWS = {date.fromisoformat(d): v for d, v in SAVED.items()}
NIGHTS = {d: v["night"] for d, v in ROWS.items()}


def test_presentation_ratios_are_reproduced_from_subway_rows():
    ratios = candidate.weekday_ratios(NIGHTS, date(2026, 11, 29))
    assert (round(ratios[4], 3), round(ratios[5], 3)) == (1.247, 1.236)
    assert candidate.night_ratio(NIGHTS, date(2026, 12, 25), date(2026, 11, 29)) == 1.247


def test_window_with_too_many_missing_days_has_no_ratio():
    thin = {d: v for d, v in NIGHTS.items() if d.day % 10}
    assert candidate.weekday_ratios(thin, date(2026, 11, 29)) is None
    assert candidate.weekday_ratios({}, date(2026, 11, 29)) is None


def test_candidate_threshold_or_event():
    assert candidate.is_candidate(1.10, False)
    assert not candidate.is_candidate(1.09, False)
    assert candidate.is_candidate(None, True)


def ctx():
    return Ctx(SPACE, 1, NIGHT["night"], NOW, "owner", "H", "o", 1)


def test_snapshot_candidate_from_loaded_rows(db):
    subway.load(db, ROWS)
    found = store.candidate(db, ctx())
    assert (found["ratio"], found["as_of"], found["mode"]) == (1.247, "2026-11-29", "snapshot")
    assert "OA-21224" in found["source"] and "2026-10-05~2026-11-29" in found["source"]
    schemas.Candidate.model_validate(found)


def test_live_candidate_uses_latest_day_not_after_demo_time(db):
    subway.load(db, ROWS, mode="live")
    found = store.candidate(db, ctx(), mode="live")
    assert found["as_of"] == "2026-11-29" and found["mode"] == "live"


def test_empty_public_data_falls_back_to_saved_candidate(db):
    found = store.candidate(db, ctx(), mode="live")
    assert found["ratio"] == NIGHT["candidate"]["ratio"]
    assert "저장된 시연값" in found["source"]


def test_crowd_summary_for_office(db):
    subway.load(db, ROWS)
    crowd = store.crowd_summary(db, ctx(), Port())
    assert crowd == {"crowd_level": "보통", "subway_ratio": 1.247, "as_of": NOW}
    schemas.Crowd.model_validate(crowd)


def test_candidate_nights_cover_this_week_and_next():
    days = candidate.calendar_days(date(2026, 12, 23))
    assert (days[0], days[-1], len(days)) == (date(2026, 12, 21), date(2027, 1, 3), 14)
    assert candidate.candidate_nights(days, NIGHT["weekday_ratios"], set()) == [
        date(2026, 12, 25), date(2026, 12, 26), date(2027, 1, 1), date(2027, 1, 2)]


def test_candidate_nights_follow_ratio_boundary_and_events():
    days = candidate.calendar_days(date(2026, 12, 23))
    ratios = [1.10, 1.099, 0.9, 0.9, 0.9, 0.9, 0.9]
    assert candidate.candidate_nights(days, ratios, {date(2026, 12, 30)}) == [
        date(2026, 12, 21), date(2026, 12, 28), date(2026, 12, 30)]


def test_saved_weekday_ratios_match_measured_candidates():
    measured = candidate.weekday_ratios(NIGHTS, date(2026, 11, 29))
    days = candidate.calendar_days(date(2026, 12, 23))
    assert candidate.candidate_nights(days, [round(r, 3) for r in measured], set()) == (
        candidate.candidate_nights(days, NIGHT["weekday_ratios"], set()))
    assert [round(measured[k], 2) for k in (4, 5)] == NIGHT["weekday_ratios"][4:6]
