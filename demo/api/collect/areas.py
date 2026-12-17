from __future__ import annotations

import os
import sys
from functools import lru_cache

from psycopg.types.json import Jsonb
from pyproj import Transformer

from api.collect import licenses

SOURCE_ID = "OA-15560"
SERVICE = "TbgisTrdarRelm"
AREA_ID = "seoul"
HWAYANG_ALLEY = "3110142"
KONKUK_STATION = "3120053"


@lru_cache(maxsize=1)
def to_wgs84() -> Transformer:
    return Transformer.from_crs("EPSG:5181", "EPSG:4326", always_xy=True)


def area(row: dict) -> dict | None:
    try:
        lon, lat = to_wgs84().transform(float(row["XCNTS_VALUE"]), float(row["YDNTS_VALUE"]))
    except (KeyError, ValueError):
        return None
    return {"code": row["TRDAR_CD"], "name": row["TRDAR_CD_NM"], "kind": row["TRDAR_SE_CD_NM"],
            "gu": row["SIGNGU_CD_NM"], "dong": row["ADSTRD_CD_NM"], "dong_code": row["ADSTRD_CD"],
            "lat": round(lat, 6), "lon": round(lon, 6), "area_m2": float(row["RELM_AR"] or 0)}


def load(conn, areas: list[dict], as_of: str, mode: str = "snapshot") -> int:
    with conn.cursor() as cur:
        cur.executemany(
            "INSERT INTO public_data.seoul_area (source_id, area_id, observed_at, row_key, mode, "
            "payload) VALUES (%s, %s, %s, %s, %s, %s) ON CONFLICT "
            "(source_id, area_id, observed_at, row_key, mode) DO UPDATE SET "
            "payload = EXCLUDED.payload, collected_at = now()",
            [(SOURCE_ID, AREA_ID, f"{as_of}T00:00:00+09:00", a["code"], mode, Jsonb(a))
             for a in areas])
    conn.execute(
        "INSERT INTO public_data.ingest_manifest (source_id, area_id, observed_at, mode, as_of, "
        "row_count) VALUES (%s, %s, %s, %s, %s, %s)",
        (SOURCE_ID, AREA_ID, f"{as_of}T00:00:00+09:00", mode, as_of, len(areas)))
    return len(areas)


def main(as_of: str, database_url: str) -> None:
    import psycopg
    rows = licenses.fetch_all(os.environ["SEOUL_OPENDATA_KEY"], SERVICE, id_field="TRDAR_CD")
    areas = [a for row in rows if (a := area(row))]
    with psycopg.connect(database_url) as conn:
        print(SOURCE_ID, load(conn, areas, as_of), "개 상권")


if __name__ == "__main__":
    main(*sys.argv[1:3])
