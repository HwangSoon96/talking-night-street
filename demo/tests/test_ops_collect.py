import json
from datetime import date

from api.collect import subway
from tests.test_ops_store import db

__all__ = ["db"]


def test_parse_reads_night_hours_of_one_dong():
    header = "기준_날짜,행정동_ID,지하철_승객_수," + ",".join(
        f"지하철_승객_수_{h:02d}시" for h in range(24))
    hours = ["1"] * 21 + ["10", "20", "30"]
    lines = [header, "20261127,11050530,51," + ",".join(hours),
             "20261127,99999999,51," + ",".join(hours)]
    rows = subway.parse("\n".join(lines).encode("cp949"))
    assert rows == {date(2026, 11, 27): {"night": 60.0, "total": 51.0}}


def test_load_upserts_rows_and_writes_manifest(db):
    rows = {date(2026, 11, 27): {"night": 60.0, "total": 51.0}}
    assert subway.load(db, rows) == 1
    assert subway.load(db, {date(2026, 11, 27): {"night": 61.0, "total": 51.0}}) == 1
    stored = db.execute("SELECT payload FROM public_data.seoul_subway "
                        "WHERE area_id = %s", (subway.HWAYANG,)).fetchall()
    assert stored == [({"night": 61.0, "total": 51.0},)]
    manifest = db.execute("SELECT source_id, as_of, row_count FROM public_data.ingest_manifest "
                          "ORDER BY id DESC LIMIT 1").fetchone()
    assert manifest == ("OA-21224", date(2026, 11, 27), 1)


from api.collect import sales
from api.ops import rules, store

SALES_HEADER = ("기준_년분기_코드,상권_코드,서비스_업종_코드,서비스_업종_코드_명,"
                "시간대_21~24_매출_금액,시간대_건수~24_매출_건수,시간대_17~21_매출_금액,"
                "시간대_건수~21_매출_건수")


def sales_csv(*lines):
    return "\n".join([SALES_HEADER, *lines]).encode("cp949")


def test_sales_parse_keeps_only_dining_in_the_alley():
    rows = sales.parse(sales_csv("20262,3110142,CS100001,한식음식점,411123963,6138,1,1",
                                 "20262,3110142,CS200001,일반교습학원,9,9,1,1",
                                 "20262,3120053,CS100001,한식음식점,9,9,1,1"),
                       sales.SALES_COLUMNS)
    assert [(r["service"], r["night_count"]) for r in rows] == [("CS100001", 6138.0)]


def test_b01_ticket_without_night_payments_is_none():
    assert rules.ticket(411123963, 6138) == 66980
    assert rules.ticket(0, 0) is None
    assert rules.ticket(5000, 0) is None


def test_ticket_evidence_from_latest_quarter(db):
    old = sales.parse(sales_csv("20261,3110142,CS100001,한식음식점,100000,2,1,1"),
                      sales.SALES_COLUMNS)
    new = sales.parse(sales_csv("20262,3110142,CS100001,한식음식점,411123963,6138,1,1"),
                      sales.SALES_COLUMNS)
    sales.load(db, old + new, sales.SALES[1], sales.SALES[0])
    found = store.ticket_evidence(db)
    assert (found["ticket"], found["quarter"]) == (66980, "20262")
    assert "2026년 2분기" in found["source"]


def test_ticket_evidence_falls_back_when_no_payments(db):
    zero = sales.parse(sales_csv("20262,3110142,CS100001,한식음식점,0,0,1,1"),
                       sales.SALES_COLUMNS)
    sales.load(db, zero, sales.SALES[1], sales.SALES[0])
    found = store.ticket_evidence(db)
    assert found["ticket"] == 67000 and "저장된 시연값" in found["source"]


from api.collect import events


def event_row(lat="37.5410", lot="127.0710", start="2026-12-25", end="2026-12-25", title="골목 공연"):
    return {"TITLE": title, "GUNAME": "광진구", "LAT": lat, "LOT": lot,
            "STRTDATE": f"{start} 00:00:00.0", "END_DATE": f"{end} 00:00:00.0",
            "HMPG_ADDR": f"https://culture.seoul.go.kr/x?{title}"}


def test_only_single_day_events_near_konkuk_count():
    assert events.nearby_single_day(event_row())
    assert not events.nearby_single_day(event_row(end="2026-12-27"))
    assert not events.nearby_single_day(event_row(lat="37.5812", lot="127.0040"))
    assert not events.nearby_single_day(event_row(lat="", lot="0"))


def test_nearby_event_marks_the_night_as_candidate(db):
    from datetime import date as day
    from core.ports import Ctx
    from core.samples import NIGHT
    events.load(db, day(2026, 12, 25), [event_row(), event_row(lat="37.58", lot="127.00",
                                                               title="먼 공연")])
    ctx = Ctx("x", 1, NIGHT["night"], NIGHT["now"], "owner", "H", "o", 1)
    found = store.candidate(db, ctx)
    assert found["event"] is True and "골목 공연" in found["source"]
    assert "먼 공연" not in found["source"]


from api.collect import citydata

CITY = {"AREA_NM": "건대입구역", "AREA_CD": "POI015", "AREA_CONGEST_LVL": "보통",
        "AREA_CONGEST_MSG": "", "AREA_PPLTN_MIN": "16000", "AREA_PPLTN_MAX": "18000",
        "PPLTN_TIME": "2026-12-25 22:10", "FCST_PPLTN": []}


def test_city_observation_is_fresh_only_for_30_minutes(db):
    from core.ports import Ctx
    citydata.load(db, CITY)
    at = lambda clock: Ctx("x", 1, "2026-12-25", f"2026-12-25T{clock}+09:00", "guest", None, "g", 1)
    fresh = store.crowd_status(db, at("22:40:00"))
    stale = store.crowd_status(db, at("22:40:01"))
    assert (fresh["level"], fresh["fresh"], stale["fresh"]) == ("보통", True, False)
    assert fresh["population"] == [16000, 18000] and "서울특별시·KT" in fresh["source"]
    assert store.crowd_status(db, at("22:00:00")) is None


from api.collect import licenses


def license_row(x, y, state="01", name="골목식당"):
    return {"MGTNO": f"3040000-101-{name}", "BPLCNM": name, "UPTAENM": "한식", "TRDSTATEGBN": state,
            "RDNWHLADDR": "서울특별시 광진구 능동로", "X": f"{x}    ", "Y": f"{y}    "}


def test_epsg5174_point_lands_in_gwangjin():
    lat, lon = licenses.lat_lon(license_row(207899.107692971, 449654.377255719))
    assert 37.53 < lat < 37.56 and 127.07 < lon < 127.10


def test_only_operating_stores_within_200m_are_kept():
    import pyproj
    back = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:5174", always_xy=True)
    x, y = back.transform(127.0683, 37.5464)
    far_x, far_y = back.transform(127.0800, 37.5400)
    assert licenses.alley_store(license_row(x, y), "OA-18656")["name"] == "골목식당"
    assert licenses.alley_store(license_row(x, y, state="03"), "OA-18656") is None
    assert licenses.alley_store(license_row(far_x, far_y), "OA-18656") is None
    assert licenses.alley_store(license_row("", ""), "OA-18656") is None


def test_alley_stores_are_listed_once(db):
    import pyproj
    back = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:5174", always_xy=True)
    x, y = back.transform(127.0683, 37.5464)
    found = licenses.alley_store(license_row(x, y), "OA-18656")
    licenses.load(db, [found], "OA-18656", "2026-12-17")
    licenses.load(db, [found], "OA-18656", "2026-12-18")
    assert [s["name"] for s in store.alley_stores(db)] == ["골목식당"]


def test_duplicated_license_rows_count_once():
    import pyproj
    back = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:5174", always_xy=True)
    x, y = back.transform(127.0683, 37.5464)
    row = license_row(x, y)
    assert len(licenses.alley_stores([row, dict(row), license_row(x, y, name="옆집")], "OA-18656")) == 2


def test_unstable_paging_is_repeated_until_every_license_is_seen(monkeypatch):
    monkeypatch.setattr(licenses.time, "sleep", lambda _: None)
    passes = iter([([{"MGTNO": "a"}, {"MGTNO": "a"}], 3), ([{"MGTNO": "b"}, {"MGTNO": "c"}], 3)])
    rows = licenses.fetch_all("k", "S", fetch=lambda *_: next(passes))
    assert sorted(r["MGTNO"] for r in rows) == ["a", "b", "c"]


def test_incomplete_paging_raises_without_the_key(monkeypatch):
    import pytest
    monkeypatch.setattr(licenses.time, "sleep", lambda _: None)
    grow = iter([[{"MGTNO": str(i)}] for i in range(licenses.MAX_PASSES)])
    with pytest.raises(licenses.FetchError) as error:
        licenses.fetch_all("secret-key", "S", fetch=lambda *_: (next(grow), 9))
    assert "secret-key" not in str(error.value)


def test_genuine_duplicates_stop_after_two_unchanged_passes(monkeypatch):
    monkeypatch.setattr(licenses.time, "sleep", lambda _: None)
    calls = []
    page = [{"MGTNO": str(i)} for i in range(99)] * 2
    rows = licenses.fetch_all("k", "S", fetch=lambda *_: calls.append(1) or (page, 100))
    assert len(rows) == 99 and len(calls) == 3


from api.collect import living


def living_rows(day="20260731", area="11215710", hours=range(24)):
    return [{"STDR_DE_ID": day, "TMZON_PD_SE": f"{h:02d}", "ADSTRD_CODE_SE": area,
             "TOT_LVPOP_CO": f"{1000 + h}.5"} for h in hours]


def test_living_population_keeps_hwayang_night_hours():
    days = living.parse(living_rows() + living_rows(area="11110515"))
    [(day, payload)] = days.items()
    assert day.isoformat() == "2026-07-31"
    assert payload["night"] == 1021.5 + 1022.5 + 1023.5
    assert living.parse(living_rows(hours=range(22))) == {}


def test_living_population_loads_once_per_day(db):
    days = living.parse(living_rows())
    assert living.load(db, days) == 1
    living.load(db, days)
    assert db.execute("SELECT count(*) FROM public_data.seoul_living_pop").fetchone()[0] == 1


from api.collect import areas, events


HWAYANG_ROW = {"TRDAR_SE_CD_NM": "골목상권", "TRDAR_CD": "3110142", "TRDAR_CD_NM": "화양사거리",
               "XCNTS_VALUE": "206028", "YDNTS_VALUE": "449645", "SIGNGU_CD_NM": "광진구",
               "ADSTRD_CD": "11215710", "ADSTRD_CD_NM": "화양동", "RELM_AR": "116892"}


def test_area_center_is_the_license_radius_center():
    found = areas.area(HWAYANG_ROW)
    assert events.distance_km((found["lat"], found["lon"]), licenses.HWAYANG_CROSSING) < 0.001
    assert found["dong_code"] == living.HWAYANG_DONG
    assert areas.area({**HWAYANG_ROW, "XCNTS_VALUE": ""}) is None


def test_areas_load_by_code(db):
    assert areas.load(db, [areas.area(HWAYANG_ROW)], "2026-12-18") == 1
    payload = db.execute("SELECT payload FROM public_data.seoul_area").fetchone()[0]
    assert payload["name"] == "화양사거리"


from api.collect import stay


def stay_row(dong="11215710", hour="21", stay_min="060", total="12.5", x=958125.0, y=1949625.0):
    return {"ETL_YMD": "20261212", "ADMDONG_CD": dong, "CELL_ID": "다사58004962",
            "UTM250_X": x, "UTM250_Y": y, "ST_TIMEZN_CD": hour, "STAY_MNUT_CD": stay_min, "TOTAL": total}


def test_dong_range_is_found_by_binary_search():
    dongs = ["11215700"] * 5 + ["11215710"] * 7 + ["11215720"] * 3
    read = lambda i: {"ADMDONG_CD": dongs[i - 1]}
    assert stay.dong_range("11215710", len(dongs), read) == (6, 12)


def test_stay_cells_keep_hwayang_evening_and_mark_the_alley():
    import pyproj
    back = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:5179", always_xy=True)
    x, y = back.transform(127.0683, 37.5464)
    found = stay.cell(stay_row(x=x, y=y))
    assert found["in_alley"] and found["total"] == 12.5 and found["start_hour"] == 21
    assert stay.cell(stay_row(total="*"))["total"] is None
    assert stay.cell(stay_row(hour="14")) is None
    assert stay.cell(stay_row(dong="11110515")) is None
    far_x, far_y = back.transform(127.0800, 37.5400)
    assert not stay.cell(stay_row(x=far_x, y=far_y))["in_alley"]


def test_stay_cells_load_once(db):
    cells = [stay.cell(stay_row()), stay.cell(stay_row(stay_min="120"))]
    assert stay.load(db, cells) == 2
    stay.load(db, cells)
    assert db.execute("SELECT count(*) FROM public_data.seoul_stay_pop").fetchone()[0] == 2


from api.collect import manifest


def test_manifest_lists_all_ten_sources_with_loaded_periods(db):
    living.load(db, living.parse(living_rows()))
    found = manifest.build(db)
    assert [s["source_id"] for s in found["sources"]] == [s[0] for s in manifest.SOURCES]
    assert len(found["sources"]) == 10
    [pop] = [s for s in found["sources"] if s["source_id"] == "OA-23016"]
    assert pop["period"] == {"from": "2026-07-31", "to": "2026-07-31"} and pop["rows"] == 1
    [empty] = [s for s in found["sources"] if s["source_id"] == "OA-22892"]
    assert empty["rows"] == 0 and empty["period"]["from"] is None


from api.collect import seoul_api


class FakeResponse:
    def __init__(self, body):
        self.body = body

    def __enter__(self):
        import io
        return io.BytesIO(json.dumps(self.body).encode())

    def __exit__(self, *_):
        return False


def serve(monkeypatch, bodies):
    pages = iter(bodies)
    monkeypatch.setattr(seoul_api, "opener", lambda url, timeout: FakeResponse(next(pages)))
    monkeypatch.setattr(licenses.time, "sleep", lambda _: None)


def test_error_body_on_a_later_page_is_not_treated_as_the_end(monkeypatch):
    import pytest
    first = {"S": {"list_total_count": 2000, "RESULT": {"CODE": "INFO-000"},
                   "row": [{"MGTNO": str(i)} for i in range(1000)]}}
    serve(monkeypatch, [first, {"RESULT": {"CODE": "ERROR-500", "MESSAGE": "서버 오류"}}])
    with pytest.raises(licenses.FetchError) as error:
        licenses.fetch_pass("secret-key", "S")
    assert "ERROR-500" in str(error.value) and "secret-key" not in str(error.value)


def test_no_data_code_is_an_empty_day_but_errors_raise(monkeypatch):
    import pytest
    serve(monkeypatch, [{"RESULT": {"CODE": "INFO-200"}}, {"RESULT": {"CODE": "ERROR-500"}}])
    assert living.fetch_day("k", date(2026, 8, 1)) == []
    with pytest.raises(living.FetchError):
        living.fetch_day("k", date(2026, 8, 2))


def test_alley_stores_show_only_the_latest_snapshot(db):
    import pyproj
    back = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:5174", always_xy=True)
    x, y = back.transform(127.0683, 37.5464)
    stays, closes = license_row(x, y, name="남는집"), license_row(x, y, name="닫은집")
    licenses.load(db, licenses.alley_stores([stays, closes], "OA-18656"), "OA-18656", "2026-12-17")
    licenses.load(db, licenses.alley_stores([stays], "OA-18656"), "OA-18656", "2026-12-18")
    assert [s["name"] for s in store.alley_stores(db)] == ["남는집"]


def test_reloading_the_same_day_replaces_that_snapshot(db):
    import pyproj
    back = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:5174", always_xy=True)
    x, y = back.transform(127.0683, 37.5464)
    licenses.load(db, licenses.alley_stores([license_row(x, y, name="갑")], "OA-18656"), "OA-18656", "2026-12-18")
    licenses.load(db, licenses.alley_stores([license_row(x, y, name="을")], "OA-18656"), "OA-18656", "2026-12-18")
    assert [s["name"] for s in store.alley_stores(db)] == ["을"]


def test_an_empty_latest_snapshot_does_not_fall_back_to_older_shops(db):
    import pyproj
    back = pyproj.Transformer.from_crs("EPSG:4326", "EPSG:5174", always_xy=True)
    x, y = back.transform(127.0683, 37.5464)
    licenses.load(db, licenses.alley_stores([license_row(x, y)], "OA-18681"), "OA-18681", "2026-12-17")
    licenses.load(db, [], "OA-18681", "2026-12-18")
    assert store.alley_stores(db) == []


def test_stable_passes_need_nearly_every_row(monkeypatch):
    import pytest
    monkeypatch.setattr(licenses.time, "sleep", lambda _: None)
    with pytest.raises(licenses.FetchError):
        licenses.fetch_all("k", "S", fetch=lambda *_: ([{"MGTNO": "a"}], 18354))


def test_nan_coordinates_are_dropped():
    assert licenses.lat_lon({"X": "NaN", "Y": "1"}) is None
    assert licenses.lat_lon({"X": None, "Y": None}) is None


def test_short_pages_and_no_data_after_the_first_page_raise(monkeypatch):
    import pytest
    full = {"S": {"list_total_count": 2000, "RESULT": {"CODE": "INFO-000"},
                  "row": [{"MGTNO": str(i)} for i in range(1000)]}}
    serve(monkeypatch, [{"S": {"list_total_count": 2000, "RESULT": {"CODE": "INFO-000"}, "row": []}}])
    with pytest.raises(licenses.FetchError, match="short page"):
        licenses.fetch_pass("k", "S")
    serve(monkeypatch, [full, {"RESULT": {"CODE": "INFO-200"}}])
    with pytest.raises(licenses.FetchError, match="INFO-200"):
        licenses.fetch_pass("k", "S")
    serve(monkeypatch, [full, {"S": {"list_total_count": 1500, "RESULT": {"CODE": "INFO-000"},
                                     "row": [{"MGTNO": "x"}] * 500}}])
    with pytest.raises(licenses.FetchError, match="total changed"):
        licenses.fetch_pass("k", "S")


def test_odd_bodies_raise_fetch_errors(monkeypatch):
    import pytest
    for body in ([1, 2], {"RESULT": None}, {"S": {"RESULT": {"CODE": "INFO-000"}, "list_total_count": "abc", "row": []}}):
        serve(monkeypatch, [body])
        with pytest.raises(seoul_api.FetchError):
            seoul_api.page("k", "S", 1, 10)


def test_living_days_need_all_24_hours():
    assert living.parse(living_rows(hours=[21, 22, 23])) == {}


def test_dong_range_handles_longer_codes_and_missing_dongs():
    import pytest
    dongs = ["11215710", "1121571000", "11215720"]
    read = lambda i: {"ADMDONG_CD": dongs[i - 1]}
    assert stay.dong_range("11215710", len(dongs), read) == (1, 1)
    with pytest.raises(stay.FetchError, match="not found"):
        stay.dong_range("11215715", len(dongs), read)


def test_stay_collect_reads_only_the_dong_range_and_stops_when_complete(monkeypatch):
    monkeypatch.setattr(stay.time, "sleep", lambda _: None)
    monkeypatch.setattr(stay, "PAGE", 4)
    table = ([stay_row(dong="11215700", hour=str(h)) for h in range(5)]
             + [stay_row(hour=str(h)) for h in range(18, 24)]
             + [stay_row(dong="11215720", hour=str(h)) for h in range(5)])
    calls = []

    def request(key, start, end):
        calls.append((start, end))
        assert 1 <= start <= end <= len(table)
        return table[start - 1:end], len(table)

    monkeypatch.setattr(stay, "request", request)
    rows = stay.collect("k")
    assert sorted(int(r["ST_TIMEZN_CD"]) for r in rows) == list(range(18, 24))
    assert max(end for _, end in calls) <= len(table)


def test_stay_load_rejects_mixed_days(db):
    import pytest
    other = {**stay_row(), "ETL_YMD": "20261213"}
    with pytest.raises(stay.FetchError):
        stay.load(db, [stay.cell(stay_row()), stay.cell(other)])


def test_manifest_counts_only_its_mode_and_known_tables(db):
    import pytest
    living.load(db, living.parse(living_rows()), mode="live")
    [pop] = [s for s in manifest.build(db)["sources"] if s["source_id"] == "OA-23016"]
    assert pop["rows"] == 0
    with pytest.raises(ValueError):
        manifest.source_entry(db, "x", "x", "x", "seoul_area WHERE false")


def test_manifest_counts_realtime_citydata_in_live_mode(db):
    [city] = [s for s in manifest.build(db)["sources"] if s["source_id"] == "OA-21285"]
    assert city["mode"] == "live"
