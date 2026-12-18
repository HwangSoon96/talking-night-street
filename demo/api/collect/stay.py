from __future__ import annotations

import os
import sys
import time
from functools import lru_cache

from psycopg.types.json import Jsonb
from pyproj import Transformer

from api.collect import licenses, living, seoul_api
from api.collect.events import distance_km

SOURCE_ID = "OA-22892"
SERVICE = "seoulStayOpenNative"
EVENING_HOURS = range(18, 24)
ALLEY_CELL_KM = 0.3
PAGE = 1000
PAUSE_SECONDS = 1.5
MAX_PASSES = 6
STABLE_PASSES = 2
MIN_COVERAGE = 0.99


FetchError = seoul_api.FetchError


@lru_cache(maxsize=1)
def to_wgs84() -> Transformer:
    return Transformer.from_crs("EPSG:5179", "EPSG:4326", always_xy=True)


def request(key: str, start: int, end: int) -> tuple[list[dict], int]:
    return seoul_api.page(key, SERVICE, start, end)


def first_index(total: int, read, past) -> int:
    low, high = 1, total + 1
    while low < high:
        middle = (low + high) // 2
        if past(read(middle)["ADMDONG_CD"]):
            high = middle
        else:
            low = middle + 1
    return low


def dong_range(dong: str, total: int, read) -> tuple[int, int]:
    first = first_index(total, read, lambda code: code >= dong)
    last = first_index(total, read, lambda code: code > dong) - 1
    if last < first:
        raise FetchError(f"{SERVICE} {dong}: not found")
    return first, last


def row_key(row: dict) -> str:
    return (f'{row["ETL_YMD"]}:{row["CELL_ID"]}:{int(row["ST_TIMEZN_CD"]):02d}:'
            f'{int(row["STAY_MNUT_CD"]):03d}')


def cell(row: dict, dong: str = living.HWAYANG_DONG) -> dict | None:
    if row.get("ADMDONG_CD") != dong or int(row["ST_TIMEZN_CD"]) not in EVENING_HOURS:
        return None
    x, y = seoul_api.number(row.get("UTM250_X")), seoul_api.number(row.get("UTM250_Y"))
    if x is None or y is None:
        return None
    lon, lat = to_wgs84().transform(x, y)
    return {"cell": row["CELL_ID"], "day": row["ETL_YMD"], "start_hour": int(row["ST_TIMEZN_CD"]),
            "stay_min": int(row["STAY_MNUT_CD"]), "total": seoul_api.number(row.get("TOTAL")),
            "lat": round(lat, 6), "lon": round(lon, 6),
            "in_alley": distance_km((lat, lon), licenses.HWAYANG_CROSSING) <= ALLEY_CELL_KM}


def collect(key: str, dong: str = living.HWAYANG_DONG) -> list[dict]:
    def read(index: int) -> dict:
        time.sleep(PAUSE_SECONDS)
        return request(key, index, index)[0][0]

    _, total = request(key, 1, 1)
    first, last = dong_range(dong, total, read)
    width, stop = last - first + 1, min(last + PAGE, total)
    found, unchanged = {}, 0
    for _ in range(MAX_PASSES):
        before = len(found)
        for start in range(max(1, first - PAGE), stop + 1, PAGE):
            time.sleep(PAUSE_SECONDS)
            rows, seen = request(key, start, min(start + PAGE - 1, stop))
            if seen != total:
                raise FetchError(f"{SERVICE}: total changed {total} -> {seen}")
            found.update((row_key(r), r) for r in rows if r["ADMDONG_CD"] == dong)
        if len(found) > width:
            raise FetchError(f"{SERVICE} {dong}: {len(found)} rows > range {width}")
        unchanged = unchanged + 1 if before and len(found) == before else 0
        if len(found) == width or (unchanged == STABLE_PASSES and len(found) >= width * MIN_COVERAGE):
            return list(found.values())
    raise FetchError(f"{SERVICE}: {len(found)}/{width} rows")


def load(conn, cells: list[dict], dong: str = living.HWAYANG_DONG, mode: str = "snapshot") -> int:
    days = {c["day"] for c in cells}
    if len(days) != 1:
        raise FetchError(f"{SERVICE}: {len(days)} days in one load")
    day = days.pop()
    observed = f"{day[:4]}-{day[4:6]}-{day[6:]}T00:00:00+09:00"
    with conn.transaction():
        conn.execute("DELETE FROM public_data.seoul_stay_pop WHERE source_id = %s AND area_id = %s "
                     "AND observed_at = %s AND mode = %s", (SOURCE_ID, dong, observed, mode))
        with conn.cursor() as cur:
            cur.executemany(
                "INSERT INTO public_data.seoul_stay_pop (source_id, area_id, observed_at, row_key, "
                "mode, payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
                "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
                "payload = EXCLUDED.payload, collected_at = now()",
                [(SOURCE_ID, dong, observed,
                  f'{c["cell"]}:{c["start_hour"]:02d}:{c["stay_min"]:03d}', mode, Jsonb(c))
                 for c in cells])
        conn.execute(
            "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
            "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
            (SOURCE_ID, dong, observed, mode, observed[:10], len(cells)))
    return len(cells)


def main(database_url: str) -> None:
    import psycopg
    cells = [c for r in collect(os.environ["SEOUL_OPENDATA_KEY"]) if (c := cell(r))]
    with psycopg.connect(database_url) as conn:
        print(SOURCE_ID, "화양동", load(conn, cells), "행", cells[0]["day"])


if __name__ == "__main__":
    main(sys.argv[1])
