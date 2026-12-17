from __future__ import annotations

import json
import os
import sys
import time
import urllib.request
from functools import lru_cache

from psycopg.types.json import Jsonb
from pyproj import Transformer

from api.collect import licenses, living
from api.collect.events import distance_km

SOURCE_ID = "OA-22892"
SERVICE = "seoulStayOpenNative"
EVENING_HOURS = range(18, 24)
ALLEY_CELL_KM = 0.3
PAGE = 1000
PAUSE_SECONDS = 1.5
MAX_PASSES = 6
STABLE_PASSES = 2


class FetchError(Exception):
    pass


@lru_cache(maxsize=1)
def to_wgs84() -> Transformer:
    return Transformer.from_crs("EPSG:5179", "EPSG:4326", always_xy=True)


def request(key: str, start: int, end: int) -> tuple[list[dict], int]:
    url = f"http://openapi.seoul.go.kr:8088/{key}/json/{SERVICE}/{start}/{end}/"
    try:
        with urllib.request.urlopen(url, timeout=60) as response:
            info = json.load(response).get(SERVICE) or {}
    except Exception as error:
        raise FetchError(f"{SERVICE} {start}: {type(error).__name__}") from None
    return info.get("row") or [], int(info.get("list_total_count") or 0)


def first_index(dong: str, total: int, read) -> int:
    low, high = 1, total + 1
    while low < high:
        middle = (low + high) // 2
        if read(middle)["ADMDONG_CD"] < dong:
            low = middle + 1
        else:
            high = middle
    return low


def dong_range(dong: str, total: int, read) -> tuple[int, int]:
    following = str(int(dong) + 1)
    return first_index(dong, total, read), first_index(following, total, read) - 1


def row_key(row: dict) -> str:
    return f'{row["CELL_ID"]}:{int(row["ST_TIMEZN_CD"]):02d}:{row["STAY_MNUT_CD"]}'


def cell(row: dict) -> dict | None:
    if row["ADMDONG_CD"] != living.HWAYANG_DONG or int(row["ST_TIMEZN_CD"]) not in EVENING_HOURS:
        return None
    try:
        total = float(row["TOTAL"])
    except ValueError:
        total = None
    lon, lat = to_wgs84().transform(float(row["UTM250_X"]), float(row["UTM250_Y"]))
    return {"cell": row["CELL_ID"], "day": row["ETL_YMD"], "start_hour": int(row["ST_TIMEZN_CD"]),
            "stay_min": int(row["STAY_MNUT_CD"]), "total": total,
            "lat": round(lat, 6), "lon": round(lon, 6),
            "in_alley": distance_km((lat, lon), licenses.HWAYANG_CROSSING) <= ALLEY_CELL_KM}


def collect(key: str, dong: str = living.HWAYANG_DONG) -> list[dict]:
    def read(index: int) -> dict:
        time.sleep(PAUSE_SECONDS)
        return request(key, index, index)[0][0]

    _, total = request(key, 1, 1)
    first, last = dong_range(dong, total, read)
    found, unchanged = {}, 0
    for _ in range(MAX_PASSES):
        before = len(found)
        for start in range(max(1, first - PAGE), last + PAGE, PAGE):
            time.sleep(PAUSE_SECONDS)
            rows, _ = request(key, start, min(start + PAGE - 1, total))
            found.update((row_key(r), r) for r in rows if r["ADMDONG_CD"] == dong)
        unchanged = unchanged + 1 if before and len(found) == before else 0
        if len(found) >= last - first + 1 or unchanged == STABLE_PASSES:
            return list(found.values())
    raise FetchError(f"{SERVICE}: {len(found)}/{last - first + 1} rows")


def load(conn, cells: list[dict], mode: str = "snapshot") -> int:
    day = cells[0]["day"]
    observed = f"{day[:4]}-{day[4:6]}-{day[6:]}T00:00:00+09:00"
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO public_data.seoul_stay_pop (source_id, area_id, observed_at, row_key, "
            "mode, payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
            "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
            "payload = EXCLUDED.payload, collected_at = now()",
            [(SOURCE_ID, living.HWAYANG_DONG, observed,
              f'{c["cell"]}:{c["start_hour"]:02d}:{c["stay_min"]:03d}', mode, Jsonb(c))
             for c in cells])
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
        (SOURCE_ID, living.HWAYANG_DONG, observed, mode, observed[:10], len(cells)))
    return len(cells)


def main(database_url: str) -> None:
    import psycopg
    cells = [c for r in collect(os.environ["SEOUL_OPENDATA_KEY"]) if (c := cell(r))]
    with psycopg.connect(database_url) as conn:
        print(SOURCE_ID, "화양동", load(conn, cells), "행", cells[0]["day"])


if __name__ == "__main__":
    main(sys.argv[1])
