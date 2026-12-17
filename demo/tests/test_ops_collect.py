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
