from __future__ import annotations

import os
import sys
import time
from functools import lru_cache

from psycopg.types.json import Jsonb
from pyproj import Transformer

from api.collect import seoul_api
from api.collect.events import distance_km

FEEDS = {
    "OA-18656": ("LOCALDATA_072404_GJ", "광진구 일반음식점 인허가 정보"),
    "OA-18681": ("LOCALDATA_072405_GJ", "광진구 휴게음식점 인허가 정보"),
}
HWAYANG_CROSSING = (37.5463, 127.068213)
ALLEY_RADIUS_KM = 0.2
OPERATING = "01"
PAGE = 1000
PAUSE_SECONDS = 1.5
MAX_PASSES = 8
STABLE_PASSES = 2
MIN_COVERAGE = 0.99
AREA_ID = "hwayang-200m"


FetchError = seoul_api.FetchError


@lru_cache(maxsize=1)
def to_wgs84() -> Transformer:
    return Transformer.from_crs("EPSG:5174", "EPSG:4326", always_xy=True)


def lat_lon(row: dict) -> tuple[float, float] | None:
    x, y = seoul_api.number(row.get("X")), seoul_api.number(row.get("Y"))
    if x is None or y is None:
        return None
    lon, lat = to_wgs84().transform(x, y)
    if seoul_api.number(lat) is None or seoul_api.number(lon) is None:
        return None
    return lat, lon


def alley_store(row: dict, source_id: str) -> dict | None:
    if row.get("TRDSTATEGBN") != OPERATING:
        return None
    point = lat_lon(row)
    if point is None or distance_km(point, HWAYANG_CROSSING) > ALLEY_RADIUS_KM:
        return None
    if not row.get("MGTNO") or not (row.get("BPLCNM") or "").strip():
        return None
    return {"id": row["MGTNO"], "name": row["BPLCNM"].strip(), "kind": (row.get("UPTAENM") or "").strip(),
            "address": (row.get("RDNWHLADDR") or row.get("SITEWHLADDR") or "").strip(),
            "lat": round(point[0], 6), "lon": round(point[1], 6), "source_id": source_id}


def alley_stores(rows: list[dict], source_id: str) -> list[dict]:
    found = {}
    for row in rows:
        if (store := alley_store(row, source_id)):
            found[store["id"]] = store
    return list(found.values())


def fetch_pass(key: str, service: str) -> tuple[list[dict], int]:
    return seoul_api.paged(key, service, PAGE, pause=lambda: time.sleep(PAUSE_SECONDS))


def fetch_all(key: str, service: str, fetch=fetch_pass, id_field: str = "MGTNO") -> list[dict]:
    found, unchanged, total = {}, 0, 0
    for _ in range(MAX_PASSES):
        rows, seen = fetch(key, service)
        total = max(total, seen)
        before = len(found)
        found.update((row[id_field], row) for row in rows if row.get(id_field))
        unchanged = unchanged + 1 if before and len(found) == before else 0
        if total and len(found) >= total:
            return list(found.values())
        if unchanged == STABLE_PASSES and len(found) >= total * MIN_COVERAGE:
            return list(found.values())
        time.sleep(PAUSE_SECONDS)
    raise FetchError(f"{service}: {len(found)}/{total} rows after {MAX_PASSES} passes")


def load(conn, stores: list[dict], source_id: str, as_of: str, mode: str = "snapshot") -> int:
    with conn.transaction():
        return replace(conn, stores, source_id, as_of, mode)


def replace(conn, stores: list[dict], source_id: str, as_of: str, mode: str) -> int:
    observed = f"{as_of}T00:00:00+09:00"
    conn.execute("DELETE FROM public_data.seoul_licenses WHERE source_id = %s AND area_id = %s "
                 "AND observed_at = %s AND mode = %s", (source_id, AREA_ID, observed, mode))
    unique = list({s["id"]: s for s in stores}.values())
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO public_data.seoul_licenses (source_id, area_id, observed_at, row_key, "
            "mode, payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
            "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
            "payload = EXCLUDED.payload, collected_at = now()",
            [(source_id, AREA_ID, observed, s["id"], mode, Jsonb(s)) for s in unique])
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
        (source_id, AREA_ID, observed, mode, as_of, len(unique)))
    return len(unique)


def main(as_of: str, database_url: str) -> None:
    import psycopg
    key = os.environ["SEOUL_OPENDATA_KEY"]
    with psycopg.connect(database_url) as conn:
        for source_id, (service, _) in FEEDS.items():
            stores = alley_stores(fetch_all(key, service), source_id)
            print(source_id, load(conn, stores, source_id, as_of), "곳")
            conn.commit()
            time.sleep(PAUSE_SECONDS)


if __name__ == "__main__":
    main(*sys.argv[1:3])
