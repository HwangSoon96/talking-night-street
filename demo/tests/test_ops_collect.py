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
