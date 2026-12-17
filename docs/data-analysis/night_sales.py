"""화양사거리 골목의 밤 매출이 왜 줄었는지 나눠 보는 계산.

원본: 서울 열린데이터광장, 인증키 없이 받을 수 있음
  추정매출-상권 https://data.seoul.go.kr/dataList/OA-15572/S/1/datasetView.do
  점포-상권     https://data.seoul.go.kr/dataList/OA-15577/S/1/datasetView.do
준비: 연도별 zip은 sales21.zip ~ sales24.zip, store21.zip ~ store24.zip 으로,
      Sheet의 "내려받기(CSV)"는 sales26.csv, store26.csv 로 저장 (2025~2026년이 들어 있음)
실행: python3 night_sales.py <원본 폴더>
"""
import csv
import io
import math
import os
import statistics
import sys
import zipfile
from collections import defaultdict

RAW = sys.argv[1]
MINE, HUB = "3110142", "3120053"  # 화양사거리(골목상권), 건대입구역(건대)(발달상권)
BANDS = {
    "점심 11~14시": ("시간대_11~14_매출_금액", "시간대_건수~14_매출_건수"),
    "저녁 17~21시": ("시간대_17~21_매출_금액", "시간대_건수~21_매출_건수"),
    "밤 21~24시": ("시간대_21~24_매출_금액", "시간대_건수~24_매출_건수"),
    "새벽 0~6시": ("시간대_00~06_매출_금액", "시간대_건수~06_매출_건수"),
}
EVE, NIGHT = "저녁 17~21시", "밤 21~24시"


def read(kind, year):
    if year >= 25:
        data = open(os.path.join(RAW, f"{kind}26.csv"), "rb").read()
    else:
        with zipfile.ZipFile(os.path.join(RAW, f"{kind}{year}.zip")) as z:
            data = z.read(z.namelist()[0])
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp949")
    for row in csv.DictReader(io.StringIO(text)):
        quarter = row["기준_년분기_코드"]
        if quarter[2:4] == str(year) and row["서비스_업종_코드"].startswith("CS1000"):  # 외식 10개 업종
            yield quarter, row["상권_코드"], row["서비스_업종_코드_명"], row


sales = defaultdict(lambda: defaultdict(float))  # (분기, 상권, 업종) -> {(시간대, 0 금액 | 1 건수)}
stores = defaultdict(float)
kinds = {}
for y in range(21, 27):
    for q, area, cat, row in read("sales", y):
        kinds[area] = row["상권_구분_코드_명"]
        for band, cols in BANDS.items():
            for i, col in enumerate(cols):
                sales[q, area, cat][band, i] += float(row[col] or 0)
    for q, area, cat, row in read("store", y):
        # 2024년까지의 파일은 프랜차이즈를 더한 점포 수의 열 이름이 다릅니다.
        stores[q, area, cat] += float(row.get("전체_점포_수") or row.get("유사_업종_점포_수") or 0)

by_area = defaultdict(lambda: defaultdict(float))
area_stores = defaultdict(float)
for (q, area, cat), v in sales.items():
    for k, x in v.items():
        by_area[q, area][k] += x
        if kinds[area] == "골목상권":
            by_area[q, "서울 골목상권"][k] += x
for (q, area, cat), n in stores.items():
    area_stores[q, area] += n
    if kinds.get(area) == "골목상권":
        area_stores[q, "서울 골목상권"] += n

A, B = "20222", "20262"
change = lambda new, old: new / old - 1


def split(a0, n0, s0, a1, n1, s1):
    """매출 = 점포 수 × 점포당 결제 건수 × 1건 금액. 로그로 나눠 순서에 상관없이 기여를 구합니다."""
    total = math.log(a1 / a0)
    parts = {"점포 수": s1 / s0, "점포당 결제 건수": (n1 / s1) / (n0 / s0), "결제 1건 금액": (a1 / n1) / (a0 / n0)}
    return {k: (r - 1, (a1 - a0) * math.log(r) / total / 1e8) for k, r in parts.items()}


for name, area in (("화양사거리", MINE), ("건대입구역 발달상권", HUB), ("서울 골목상권 전체", "서울 골목상권")):
    v0, v1 = by_area[A, area], by_area[B, area]
    print(f"\n## {name}: 2022년 2분기 → 2026년 2분기")
    for band in BANDS:
        print(f"{band}: {v0[band, 0] / 1e8:.2f}억 → {v1[band, 0] / 1e8:.2f}억 ({change(v1[band, 0], v0[band, 0]):+.1%}), 건수 {v0[band, 1]:.0f} → {v1[band, 1]:.0f} ({change(v1[band, 1], v0[band, 1]):+.1%})")
    print("점포", area_stores[A, area], "→", area_stores[B, area], "| 점포당 밤 매출(만 원)", round(v1[NIGHT, 0] / area_stores[B, area] / 1e4))
    for k, (r, won) in split(v0[NIGHT, 0], v0[NIGHT, 1], area_stores[A, area], v1[NIGHT, 0], v1[NIGHT, 1], area_stores[B, area]).items():
        print(f"  {k} {r:+.1%}, 밤 매출에 {won:+.2f}억")

print("\n## 화양사거리 업종별 밤 매출 변화(억)")
for cat in sorted({c for (q, a, c) in sales if a == MINE}):
    x, y = sales[A, MINE, cat], sales[B, MINE, cat]
    print(f"{cat}: {x[NIGHT, 0] / 1e8:.2f} → {y[NIGHT, 0] / 1e8:.2f}, 건수 {x[NIGHT, 1]:.0f} → {y[NIGHT, 1]:.0f}, 점포 {stores[A, MINE, cat]:.0f} → {stores[B, MINE, cat]:.0f}, 저녁 {x[EVE, 0] / 1e8:.2f} → {y[EVE, 0] / 1e8:.2f}")

print("\n## 분기별 밤 매출(억): 화양사거리 | 건대입구역 | 화양 밤÷저녁 | 건대 밤÷저녁 | 서울 골목 밤÷저녁")
for q in sorted({q for q, _ in by_area}):
    m, h, s = by_area[q, MINE], by_area[q, HUB], by_area[q, "서울 골목상권"]
    print(q, f"{m[NIGHT, 0] / 1e8:.2f} | {h[NIGHT, 0] / 1e8:.1f} | {m[NIGHT, 0] / m[EVE, 0]:.2f} | {h[NIGHT, 0] / h[EVE, 0]:.2f} | {s[NIGHT, 0] / s[EVE, 0]:.2f}")

rows = []
for area, kind in kinds.items():
    x, y = by_area[A, area], by_area[B, area]
    if kind == "골목상권" and area_stores[B, area] >= 30 and min(x[EVE, 0], x[NIGHT, 0], y[EVE, 0], y[NIGHT, 0]) > 0:
        rows.append((change(y[NIGHT, 0], x[NIGHT, 0]), change(y[NIGHT, 0] / y[EVE, 0], x[NIGHT, 0] / x[EVE, 0]), area))
me = next(r for r in rows if r[2] == MINE)
print(f"\n## 외식 30곳 이상 골목상권 {len(rows)}곳 가운데")
for i, label in enumerate(("밤 매출 변화", "저녁에 견준 밤 매출 변화")):
    print(f"{label}: 중앙값 {statistics.median(r[i] for r in rows):+.1%}, 화양사거리 {me[i]:+.1%}, 더 많이 줄어든 곳 {sum(r[i] < me[i] for r in rows) / len(rows):.0%}")
