from __future__ import annotations

import os
import sys
import time
from datetime import date, timedelta

from psycopg.types.json import Jsonb

from api.collect import seoul_api

SOURCE_ID = "OA-23016"
SERVICE = "SPOP_LOCAL_RESD_DONG"
HWAYANG_DONG = "11215710"
NIGHT_HOURS = (21, 22, 23)
HOURS = 24
PAUSE_SECONDS = 1.5
CREDIT = "서울특별시·KT, 서울시 통신데이터"


FetchError = seoul_api.FetchError


def parse(rows: list[dict], area_id: str = HWAYANG_DONG) -> dict[date, dict]:
    days: dict[date, dict] = {}
    for row in rows:
        if row.get("ADSTRD_CODE_SE") != area_id:
            continue
        value = seoul_api.number(row.get("TOT_LVPOP_CO"))
        if value is None:
            continue
        day = date(int(row["STDR_DE_ID"][:4]), int(row["STDR_DE_ID"][4:6]), int(row["STDR_DE_ID"][6:]))
        days.setdefault(day, {})[int(row["TMZON_PD_SE"])] = value
    return {day: {"hours": hours, "night": round(sum(hours[h] for h in NIGHT_HOURS), 1)}
            for day, hours in days.items() if len(hours) == HOURS}


def fetch_day(key: str, day: date, area_id: str = HWAYANG_DONG) -> list[dict]:
    rows, total = seoul_api.page(key, SERVICE, 1, HOURS, f"{day.strftime('%Y%m%d')}/%20/{area_id}",
                                 label=day.isoformat())
    if total not in (0, HOURS):
        raise FetchError(f"{SERVICE} {day}: {total} rows")
    return rows


def load(conn, days: dict[date, dict], mode: str = "snapshot", area_id: str = HWAYANG_DONG,
         missing: list[date] = ()) -> int:
    if not days:
        raise FetchError(f"{SERVICE}: no complete day")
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
        "row_count, error) VALUES (%s, %s, %s, %s, %s, %s, %s)",
        (SOURCE_ID, area_id, f"{last.isoformat()}T00:00:00+09:00", mode, last, len(days),
         "missing " + ",".join(d.isoformat() for d in missing) if missing else None))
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
    wanted = [date.fromisoformat(first) + timedelta(days=i)
              for i in range((date.fromisoformat(last) - date.fromisoformat(first)).days + 1)]
    missing = [d for d in wanted if d not in days]
    with psycopg.connect(database_url) as conn:
        print(SOURCE_ID, "화양동", load(conn, days, missing=missing), "일, 빠진 날", len(missing))


if __name__ == "__main__":
    main(*sys.argv[1:4])
