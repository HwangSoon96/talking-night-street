from __future__ import annotations

import json
import math
import os
import sys
import time
import urllib.request
from datetime import date, timedelta

from psycopg.types.json import Jsonb

SOURCE_ID = "OA-15486"
NAME = "서울시 문화행사 정보"
SERVICE = "culturalEventInfo"
KONKUK_STATION = (37.5404, 127.0702)
NEARBY_KM = 1.0
PAGE = 1000
PAUSE_SECONDS = 1.5
KEEP = ("TITLE", "CODENAME", "GUNAME", "PLACE", "DATE", "STRTDATE", "END_DATE", "PRO_TIME",
        "LAT", "LOT", "IS_FREE", "HMPG_ADDR")


class FetchError(Exception):
    pass


def distance_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = (math.sin((lat2 - lat1) / 2) ** 2
         + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2)
    return 6371.0 * 2 * math.asin(math.sqrt(h))


def coordinates(row: dict) -> tuple[float, float] | None:
    try:
        lat, lon = float(row["LAT"]), float(row["LOT"])
    except (KeyError, TypeError, ValueError):
        return None
    return (lat, lon) if 33 < lat < 39 and 124 < lon < 132 else None


def day_of(value: str) -> date:
    return date.fromisoformat(value[:10])


def nearby_single_day(row: dict, center: tuple[float, float] = KONKUK_STATION) -> bool:
    point = coordinates(row)
    if point is None or distance_km(point, center) > NEARBY_KM:
        return False
    return day_of(row["STRTDATE"]) == day_of(row["END_DATE"])


def event_key(row: dict) -> str:
    return row.get("HMPG_ADDR") or f"{row['TITLE']}|{row['STRTDATE']}"


def fetch_day(key: str, day: date) -> list[dict]:
    rows, start = [], 1
    while True:
        url = (f"http://openapi.seoul.go.kr:8088/{key}/json/{SERVICE}/{start}/"
               f"{start + PAGE - 1}/%20/%20/{day.isoformat()}")
        try:
            with urllib.request.urlopen(url, timeout=30) as response:
                body = json.load(response)
        except Exception as error:
            raise FetchError(f"{SERVICE} {day.isoformat()}: {type(error).__name__}") from None
        info = body.get(SERVICE) or {}
        rows += info.get("row") or []
        total = int(info.get("list_total_count") or 0)
        if start + PAGE > total:
            return rows
        start += PAGE
        time.sleep(PAUSE_SECONDS)


def load(conn, day: date, rows: list[dict], mode: str = "snapshot") -> int:
    kept = [r for r in rows if coordinates(r) is not None]
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO public_data.seoul_events (source_id, area_id, observed_at, row_key, mode, "
            "payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
            "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
            "payload = EXCLUDED.payload, collected_at = now()",
            [(SOURCE_ID, r.get("GUNAME") or "", f"{day.isoformat()}T00:00:00+09:00",
              event_key(r), mode, Jsonb({k: r.get(k) for k in KEEP})) for r in kept])
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
        (SOURCE_ID, "seoul", f"{day.isoformat()}T00:00:00+09:00", mode, day, len(kept)))
    return len(kept)


def main(first: str, last: str, database_url: str) -> None:
    import psycopg
    key = os.environ["SEOUL_OPENDATA_KEY"]
    day, end = date.fromisoformat(first), date.fromisoformat(last)
    with psycopg.connect(database_url) as conn:
        while day <= end:
            try:
                count = load(conn, day, fetch_day(key, day))
            except FetchError as error:
                print(f"{error} — 건너뜀")
            else:
                conn.commit()
                print(f"{SOURCE_ID} {day} {count}건")
            day += timedelta(days=1)
            time.sleep(PAUSE_SECONDS)


if __name__ == "__main__":
    main(*sys.argv[1:4])
