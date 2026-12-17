from __future__ import annotations

import csv
import io
import sys
from datetime import date, datetime
from pathlib import Path

from psycopg.types.json import Jsonb

SOURCE_ID = "OA-21224"
HWAYANG = "11050530"
NIGHT_HOURS = (21, 22, 23)
PROVIDER = "서울특별시"
NAME = "행정동별 지하철 총 승차 승객수"


def decode(data: bytes) -> str:
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp949")


def parse(data: bytes, area_id: str = HWAYANG) -> dict[date, dict]:
    rows = {}
    for r in csv.DictReader(io.StringIO(decode(data))):
        if r["행정동_ID"] != area_id or not r["지하철_승객_수"]:
            continue
        day = datetime.strptime(r["기준_날짜"], "%Y%m%d").date()
        rows[day] = {
            "night": sum(float(r[f"지하철_승객_수_{h}시"] or 0) for h in NIGHT_HOURS),
            "total": float(r["지하철_승객_수"]),
        }
    return rows


def load(conn, rows: dict[date, dict], mode: str = "snapshot", area_id: str = HWAYANG) -> int:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO public_data.seoul_subway (source_id, area_id, observed_at, row_key, "
            "mode, payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
            "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
            "payload = EXCLUDED.payload, collected_at = now()",
            [(SOURCE_ID, area_id, f"{day.isoformat()}T00:00:00+09:00", area_id, mode,
              Jsonb(payload)) for day, payload in sorted(rows.items())])
    days = sorted(rows)
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
        (SOURCE_ID, area_id, f"{days[-1].isoformat()}T00:00:00+09:00", mode, days[-1], len(days)))
    return len(days)


def manifest_entry(rows: dict[date, dict], collected_at: str) -> dict:
    days = sorted(rows)
    return {"source_id": SOURCE_ID, "name": NAME, "provider": PROVIDER,
            "table": "public_data.seoul_subway", "area_id": HWAYANG,
            "period": {"from": days[0].isoformat(), "to": days[-1].isoformat()},
            "collected_at": collected_at, "rows": len(days), "errors": []}


def main(csv_path: str, database_url: str) -> None:
    import psycopg
    rows = parse(Path(csv_path).read_bytes())
    with psycopg.connect(database_url) as conn:
        count = load(conn, rows)
    print(f"{SOURCE_ID} 화양동 {count}일 적재 ({min(rows)} ~ {max(rows)})")


if __name__ == "__main__":
    main(*sys.argv[1:3])
