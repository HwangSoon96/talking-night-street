from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from psycopg import sql

SEOUL = ZoneInfo("Asia/Seoul")
SOURCES = (
    ("OA-21224", "행정동별 지하철 총 승차 승객수", "서울특별시", "seoul_subway"),
    ("OA-15572", "서울시 상권분석서비스(추정매출-상권)", "서울특별시", "seoul_sales_qq"),
    ("OA-15577", "서울시 상권분석서비스(점포-상권)", "서울특별시", "seoul_stores_qq"),
    ("OA-15560", "서울시 상권분석서비스(영역-상권)", "서울특별시", "seoul_area"),
    ("OA-18656", "서울시 광진구 일반음식점 인허가 정보", "서울특별시 광진구", "seoul_licenses"),
    ("OA-18681", "서울시 광진구 휴게음식점 인허가 정보", "서울특별시 광진구", "seoul_licenses"),
    ("OA-21285", "서울시 실시간 도시데이터(인구)", "서울특별시·KT", "seoul_citydata"),
    ("OA-15486", "서울시 문화행사 정보", "서울특별시", "seoul_events"),
    ("OA-23016", "[내국인] 행정동별 서울 생활인구(250m)", "서울특별시·KT", "seoul_living_pop"),
    ("OA-22892", "[내국인] 서울 체류인구(250m)", "서울특별시·KT", "seoul_stay_pop"),
)


TABLES = {source[3] for source in SOURCES}
LIVE = {"OA-21285"}


def source_entry(conn, source_id: str, name: str, provider: str, table: str,
                 mode: str = "snapshot") -> dict:
    if table not in TABLES:
        raise ValueError(f"unknown table {table}")
    first, last, rows = conn.execute(
        sql.SQL("SELECT min(observed_at), max(observed_at), count(*) FROM {} "
                "WHERE source_id = %s AND mode = %s").format(sql.Identifier("public_data", table)),
        (source_id, mode)).fetchone()
    collected, errors = conn.execute(
        "SELECT max(collected_at), coalesce(array_agg(error ORDER BY collected_at) "
        "FILTER (WHERE error IS NOT NULL), '{}') FROM public_data.ingest_manifest "
        "WHERE source_id = %s AND mode = %s", (source_id, mode)).fetchone()
    day = lambda value: value.astimezone(SEOUL).date().isoformat() if value else None
    return {"source_id": source_id, "name": name, "provider": provider, "mode": mode,
            "table": f"public_data.{table}",
            "period": {"from": day(first), "to": day(last)},
            "collected_at": collected.astimezone(SEOUL).isoformat(timespec="seconds") if collected else None,
            "rows": rows, "errors": list(errors)}


def build(conn, mode: str = "snapshot", now: datetime | None = None) -> dict:
    now = (now or datetime.now(SEOUL)).astimezone(SEOUL)
    return {"generated_at": now.isoformat(timespec="seconds"), "mode": mode,
            "sources": [source_entry(conn, *source, mode="live" if source[0] in LIVE else mode)
                        for source in SOURCES]}


def main(database_url: str, path: str) -> None:
    import psycopg
    with psycopg.connect(database_url) as conn:
        manifest = build(conn)
    Path(path).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(path, sum(s["rows"] for s in manifest["sources"]), "행")


if __name__ == "__main__":
    main(*sys.argv[1:3])
