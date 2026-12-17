"""화양동의 요일별 밤 9시~자정 지하철 승차가 평균의 몇 배인지 계산합니다.

원본: 서울 열린데이터광장, 인증키 없이 받을 수 있음 (Sheet의 "내려받기(CSV)")
  행정동별 지하철 총 승차 승객수 https://data.seoul.go.kr/dataList/OA-21224/S/1/datasetView.do -> sub.csv
  행정동 번호 확인             https://data.seoul.go.kr/dataList/OA-21234/S/1/datasetView.do (화양동 11050530)
실행: python3 subway_nights.py <원본 폴더>
"""
import csv
import io
import os
import statistics
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta

HWAYANG = "11050530"
DAYS = "월화수목금토일"

data = open(os.path.join(sys.argv[1], "sub.csv"), "rb").read()
try:
    text = data.decode("utf-8-sig")
except UnicodeDecodeError:
    text = data.decode("cp949")

nights = defaultdict(dict)  # 행정동 -> 날짜 -> 밤 9시~자정 승차
for r in csv.DictReader(io.StringIO(text)):
    if r["지하철_승객_수"]:
        day = datetime.strptime(r["기준_날짜"], "%Y%m%d").date()
        nights[r["행정동_ID"]][day] = sum(float(r[f"지하철_승객_수_{h}시"] or 0) for h in (21, 22, 23))


def ratios(series, end, weeks=8):
    window = {d: v for d, v in series.items() if end - timedelta(days=weeks * 7 - 1) <= d <= end}
    # 원본에 빠진 날이 있어 하루 이틀은 비어도 계산합니다.
    if len(window) < weeks * 7 - 2 or not sum(window.values()):
        return None
    mean = statistics.mean(window.values())
    return [statistics.mean(v for d, v in window.items() if d.weekday() == k) / mean for k in range(7)]


all_days = sorted(nights[HWAYANG])
print("자료 기간", all_days[0], "~", all_days[-1], "화양동", len(all_days), "일")
for end in (date(2026, 11, 29), all_days[-1]):
    print(f"\n## {end}까지 8주, 화양동 (전체 요일 평균 = 1)")
    print(" ".join(f"{d} {x:.3f}" for d, x in zip(DAYS, ratios(nights[HWAYANG], end))))
    # 승차가 아주 적은 동은 비율이 크게 흔들려 하루 밤 평균 1,000명 이상만 견줍니다.
    peers = {}
    for dong, series in nights.items():
        x = ratios(series, end)
        recent = [v for d, v in series.items() if end - timedelta(days=55) <= d <= end]
        if x and statistics.mean(recent) >= 1000:
            peers[dong] = x
    for k in (4, 5):
        rank = sum(p[k] > peers[HWAYANG][k] for p in peers.values()) + 1
        print(f"{DAYS[k]}: 행정동 {len(peers)}곳 중앙값 {statistics.median(p[k] for p in peers.values()):.3f}, 화양동 {rank}번째로 높음")

print("\n## 요일 배수가 기준 시점마다 얼마나 흔들리나 (8주 창, 화양동)")
for end in (date(2026, 5, 31), date(2026, 7, 31), date(2026, 9, 20), date(2026, 10, 25), date(2026, 11, 29)):
    x = ratios(nights[HWAYANG], end)
    print(end, f"금 {x[4]:.2f} 토 {x[5]:.2f}" if x else "자료 부족")

print("\n## 야장 시범 기간(10-29~11-06) 밤 승차: 직전 4주(10-01~10-28)의 같은 요일 평균과 비교, 공휴일 제외")
start = date(2026, 10, 29)
span = [start + timedelta(days=i) for i in range(9)]
holidays = {date(2026, 10, 3), date(2026, 10, 5), date(2026, 10, 9)}  # 개천절, 대체공휴일, 한글날


def growth(series, days):
    base = defaultdict(list)
    for i in range(1, 29):
        d = start - timedelta(days=i)
        if d in series and d not in holidays:
            base[d.weekday()].append(series[d])
    if any(d not in series or not base[d.weekday()] for d in days):
        return None
    expected = sum(statistics.mean(base[d.weekday()]) for d in days)
    return sum(series[d] for d in days) / expected - 1 if expected else None


halloween = {date(2026, 10, 30), date(2026, 10, 31)}  # 제출본이 뺀 이틀이 이 날짜인지는 확인하지 못했습니다.
for label, days in (("전체", span), ("10-30, 10-31 제외", [d for d in span if d not in halloween])):
    mine = growth(nights[HWAYANG], days)
    other = [g for k, s in nights.items() if k != HWAYANG and statistics.mean(s.values()) >= 1000 and (g := growth(s, days)) is not None]
    print(f"{label}: 화양동 {mine:+.1%}, 다른 행정동 {len(other)}곳 중앙값 {statistics.median(other):+.1%}, 더 많이 늘어난 곳 {sum(g > mine for g in other)}곳")
