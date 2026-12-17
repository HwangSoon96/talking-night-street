"""앱의 서울 지도에 쓰는 상권별 밤 9시~자정 외식 매출을 원본에서 뽑습니다.

구마다 외식 점포 30곳 이상인 발달상권과 골목상권 가운데 밤 매출이 가장 많은 곳을 하나씩 고르고,
건대입구역과 화양사거리는 항상 넣습니다.
원본 준비는 night_sales.py와 같고, 상권영역(https://data.seoul.go.kr/dataList/OA-15560/S/1/datasetView.do)을
area.csv로 저장합니다.
실행: python3 seoul_areas.py <원본 폴더> ../../apps/web/scripts/seoul-areas.json
"""
import csv
import io
import json
import os
import sys
import zipfile
from collections import Counter

RAW, OUT = sys.argv[1:3]
MINE, HUB = "3110142", "3120053"


def rows(name):
    path = os.path.join(RAW, name)
    if name.endswith(".zip"):
        with zipfile.ZipFile(path) as z:
            data = z.read(z.namelist()[0])
    else:
        data = open(path, "rb").read()
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp949")
    return csv.DictReader(io.StringIO(text))


def total(name, quarter, *columns):
    out = Counter()
    for r in rows(name):
        if r["기준_년분기_코드"] == quarter and r["서비스_업종_코드"].startswith("CS1000"):
            out[r["상권_코드"]] += float(next((r[c] for c in columns if r.get(c)), 0))
    return out


AMOUNT, STORES = ["시간대_21~24_매출_금액"], ["전체_점포_수", "유사_업종_점포_수"]
now, before = total("sales26.csv", "20262", *AMOUNT), total("sales22.zip", "20222", *AMOUNT)
stores, stores_before = total("store26.csv", "20262", *STORES), total("store22.zip", "20222", *STORES)

best, areas = {}, {}
for r in rows("area.csv"):
    code, se = r["상권_코드"], r["상권_구분_코드"]
    areas[code] = r
    if code != MINE and se in ("A", "D") and stores[code] >= 30 and stores_before[code] >= 30 and now[code] > 0 and before[code] > 0:
        key = (r["자치구_코드"], se)
        if key not in best or now[code] > now[best[key]]:
            best[key] = code
codes = [MINE, HUB] + sorted(set(best.values()) - {HUB})
result = [
    {
        "code": c, "name": areas[c]["상권_코드_명"].split("(")[0].strip(), "se": areas[c]["상권_구분_코드"],
        "x": areas[c]["엑스좌표_값"], "y": areas[c]["와이좌표_값"],
        "gu": [areas[c]["자치구_코드"], areas[c]["자치구_코드_명"]], "dong": [areas[c]["행정동_코드"], areas[c]["행정동_코드_명"]],
        "now": round(now[c]), "before": round(before[c]), "stores": round(stores[c]), "storesBefore": round(stores_before[c]),
    }
    for c in codes
]
with open(OUT, "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in result) + "\n]\n")
for r in result:
    print(r["code"], r["name"], r["se"], r["gu"][1], f"{r['now'] / 1e8:.1f}억", r["stores"], f"{r['now'] / r['stores'] / 1e4:.0f}만")
