from __future__ import annotations

import csv
import io
import sys
from datetime import date
from pathlib import Path

from psycopg.types.json import Jsonb

from api.collect.subway import decode

HWAYANG_ALLEY = "3110142"
DINING_PREFIX = "CS1000"
SALES = ("OA-15572", "public_data.seoul_sales_qq", "서울시 상권분석서비스(추정매출-상권)")
STORES = ("OA-15577", "public_data.seoul_stores_qq", "서울시 상권분석서비스(점포-상권)")
SALES_COLUMNS = {
    "night_amount": "시간대_21~24_매출_금액",
    "night_count": "시간대_건수~24_매출_건수",
    "evening_amount": "시간대_17~21_매출_금액",
    "evening_count": "시간대_건수~21_매출_건수",
}
STORE_COLUMNS = {"stores": "전체_점포_수"}


def quarter_start(code: str) -> date:
    return date(int(code[:4]), (int(code[4]) - 1) * 3 + 1, 1)


def parse(data: bytes, columns: dict[str, str], area: str = HWAYANG_ALLEY) -> list[dict]:
    found = []
    for r in csv.DictReader(io.StringIO(decode(data))):
        if r["상권_코드"] != area or not r["서비스_업종_코드"].startswith(DINING_PREFIX):
            continue
        found.append({
            "quarter": r["기준_년분기_코드"], "area": area,
            "service": r["서비스_업종_코드"], "service_name": r["서비스_업종_코드_명"],
            **{key: float(r.get(col) or 0) for key, col in columns.items()},
        })
    return found


def load(conn, rows: list[dict], table: str, source_id: str, mode: str = "snapshot") -> int:
    with conn.cursor() as cur:
        cur.executemany(
            f"INSERT INTO {table} (source_id, area_id, observed_at, row_key, mode, payload) "
            "VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
            "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
            "payload = EXCLUDED.payload, collected_at = now()",
            [(source_id, r["area"], f"{quarter_start(r['quarter']).isoformat()}T00:00:00+09:00",
              r["service"], mode, Jsonb(r)) for r in rows])
    latest = max(quarter_start(r["quarter"]) for r in rows)
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
        (source_id, rows[0]["area"], f"{latest.isoformat()}T00:00:00+09:00", mode, latest,
         len(rows)))
    return len(rows)


def main(sales_csv: str, stores_csv: str, database_url: str) -> None:
    import psycopg
    sales = parse(Path(sales_csv).read_bytes(), SALES_COLUMNS)
    stores = parse(Path(stores_csv).read_bytes(), STORE_COLUMNS)
    with psycopg.connect(database_url) as conn:
        print(SALES[0], load(conn, sales, SALES[1], SALES[0]), "행")
        print(STORES[0], load(conn, stores, STORES[1], STORES[0]), "행")


if __name__ == "__main__":
    main(*sys.argv[1:4])
