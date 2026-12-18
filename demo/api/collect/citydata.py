from __future__ import annotations

import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from psycopg.types.json import Jsonb

SOURCE_ID = "OA-21285"
NAME = "서울시 실시간 도시데이터(인구)"
SERVICE = "citydata_ppltn"
KONKUK = "POI015"
SEOUL = ZoneInfo("Asia/Seoul")
STALE_AFTER = timedelta(minutes=30)
RETRY_SECONDS = 5
KEEP = ("AREA_NM", "AREA_CD", "AREA_CONGEST_LVL", "AREA_CONGEST_MSG", "AREA_PPLTN_MIN",
        "AREA_PPLTN_MAX", "PPLTN_TIME", "FCST_PPLTN")


class FetchError(Exception):
    pass


def observed_at(row: dict) -> datetime:
    return datetime.strptime(row["PPLTN_TIME"], "%Y-%m-%d %H:%M").replace(tzinfo=SEOUL)


def fetch(key: str, area: str = KONKUK, attempts: int = 3) -> dict:
    for attempt in range(attempts):
        try:
            return fetch_once(key, area)
        except FetchError:
            if attempt == attempts - 1:
                raise
            time.sleep(RETRY_SECONDS)
    raise FetchError(f"{SERVICE} {area}: no attempt")


def fetch_once(key: str, area: str) -> dict:
    url = f"http://openapi.seoul.go.kr:8088/{key}/json/{SERVICE}/1/5/{area}"
    try:
        with urllib.request.urlopen(url, timeout=30) as response:
            body = json.load(response)
    except Exception as error:
        raise FetchError(f"{SERVICE} {area}: {type(error).__name__}") from None
    found = body.get(f"SeoulRtd.{SERVICE}") or []
    if not found:
        raise FetchError(f"{SERVICE} {area}: empty")
    return found[0]


def load(conn, row: dict, mode: str = "live") -> datetime:
    at = observed_at(row)
    conn.execute(
        "INSERT INTO public_data.seoul_citydata (source_id, area_id, observed_at, row_key, mode, "
        "payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
        "(source_id, area_id, observed_at, row_key, mode) DO NOTHING",
        (SOURCE_ID, row["AREA_CD"], at, row["AREA_CD"], mode, Jsonb({k: row.get(k) for k in KEEP})))
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, 1)",
        (SOURCE_ID, row["AREA_CD"], at, mode, at.date()))
    return at


def latest_view(row: dict | None, now: datetime) -> dict | None:
    if row is None:
        return None
    at = observed_at(row)
    return {"area": row["AREA_NM"], "level": row["AREA_CONGEST_LVL"],
            "population": [int(row["AREA_PPLTN_MIN"]), int(row["AREA_PPLTN_MAX"])],
            "observed_at": at.isoformat(), "fresh": timedelta(0) <= now - at <= STALE_AFTER,
            "source": f"서울특별시·KT 실시간 도시데이터(OA-21285), {row['AREA_NM']}"}


def main(database_url: str) -> None:
    import psycopg
    row = fetch(os.environ["SEOUL_OPENDATA_KEY"])
    with psycopg.connect(database_url) as conn:
        print(SOURCE_ID, row["AREA_NM"], row["AREA_CONGEST_LVL"], load(conn, row).isoformat())


if __name__ == "__main__":
    main(*sys.argv[1:2])
