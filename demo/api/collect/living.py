from __future__ import annotations

import json
import os
import sys
import time
import urllib.request
from datetime import date, timedelta

from psycopg.types.json import Jsonb

SOURCE_ID = "OA-23016"
SERVICE = "SPOP_LOCAL_RESD_DONG"
HWAYANG_DONG = "11215710"
NIGHT_HOURS = (21, 22, 23)
PAUSE_SECONDS = 1.5
CREDIT = "서울특별시·KT, 서울시 통신데이터"


class FetchError(Exception):
    pass


def parse(rows: list[dict], area_id: str = HWAYANG_DONG) -> dict[date, dict]:
    days: dict[date, dict] = {}
    for row in rows:
        if row.get("ADSTRD_CODE_SE") != area_id:
            continue
        day = date(int(row["STDR_DE_ID"][:4]), int(row["STDR_DE_ID"][4:6]), int(row["STDR_DE_ID"][6:]))
        days.setdefault(day, {})[int(row["TMZON_PD_SE"])] = float(row["TOT_LVPOP_CO"])
    return {day: {"hours": hours, "night": round(sum(hours[h] for h in NIGHT_HOURS), 1)}
            for day, hours in days.items() if all(h in hours for h in NIGHT_HOURS)}


def fetch_day(key: str, day: date, area_id: str = HWAYANG_DONG) -> list[dict]:
    url = (f"http://openapi.seoul.go.kr:8088/{key}/json/{SERVICE}/1/24/"
           f"{day.strftime('%Y%m%d')}/%20/{area_id}")
    try:
        with urllib.request.urlopen(url, timeout=60) as response:
            info = json.load(response).get(SERVICE) or {}
    except Exception as error:
        raise FetchError(f"{SERVICE} {day}: {type(error).__name__}") from None
    return info.get("row") or []


def load(conn, days: dict[date, dict], mode: str = "snapshot", area_id: str = HWAYANG_DONG) -> int:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO public_data.seoul_living_pop (source_id, area_id, observed_at, row_key, "
            "mode, payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
            "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
            "payload = EXCLUDED.payload, collected_at = now()",
            [(SOURCE_ID, area_id, f"{day.isoformat()}T00:00:00+09:00", area_id, mode,
              Jsonb({"night": p["night"], "hours": {str(h): v for h, v in sorted(p["hours"].items())}}))
             for day, p in sorted(days.items())])
    last = max(days)
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
        (SOURCE_ID, area_id, f"{last.isoformat()}T00:00:00+09:00", mode, last, len(days)))
    return len(days)


def main(first: str, last: str, database_url: str) -> None:
    import psycopg
    key = os.environ["SEOUL_OPENDATA_KEY"]
    rows, day = [], date.fromisoformat(first)
    while day <= date.fromisoformat(last):
        rows += fetch_day(key, day)
        day += timedelta(days=1)
        time.sleep(PAUSE_SECONDS)
    days = parse(rows)
    with psycopg.connect(database_url) as conn:
        print(SOURCE_ID, "화양동", load(conn, days), "일", min(days), "~", max(days))


if __name__ == "__main__":
    main(*sys.argv[1:4])
