"""분석에 쓰는 원본을 서울 열린데이터광장에서 내려받습니다. 인증키와 추가 설치가 필요 없습니다.

실행: python3 collect.py <저장할 폴더>
이미 있는 파일은 건너뜁니다. 최신 자료로 다시 받으려면 그 파일을 지우거나 새 폴더를 쓰세요.
포털 화면의 내려받기 버튼과 같은 주소를 쓰므로, 포털이 바뀌면 동작하지 않을 수 있습니다.
그때는 아래 OA 번호의 페이지(https://data.seoul.go.kr/dataList/<OA 번호>/S/1/datasetView.do)에서 직접 받으세요.
"""
import csv
import io
import os
import sys
import time
import urllib.parse
import urllib.request
import zipfile

FILE_URL = "https://datafile.seoul.go.kr/bigfile/iot/inf/nio_download.do?&useCache=false"
SHEET_URL = "https://datafile.seoul.go.kr/bigfile/iot/sheet/csv/download.do"

# 저장 이름: (OA 번호, 포털의 파일 순번). 연도별 파일.
YEARLY = {
    "sales21.zip": ("OA-15572", 47), "sales22.zip": ("OA-15572", 48),
    "sales23.zip": ("OA-15572", 49), "sales24.zip": ("OA-15572", 50),
    "store21.zip": ("OA-15577", 16), "store22.zip": ("OA-15577", 17),
    "store23.zip": ("OA-15577", 18), "store24.zip": ("OA-15577", 19),
}
# 포털 Sheet의 기본 조건. 2026년에 받으면 2025~2026년이 들어 있고, 해가 바뀌면 범위도 바뀝니다.
RECENT = " AND STDR_YYQU_CD > TO_CHAR(ADD_MONTHS(now(), -12), 'YYYY')"
# 저장 이름: (OA 번호, 조건, 정렬, 있어야 하는 열)
SHEETS = {
    "sales26.csv": ("OA-15572", RECENT, "STDR_YYQU_CD DESC", "시간대_21~24_매출_금액"),
    "store26.csv": ("OA-15577", RECENT, "STDR_YYQU_CD DESC", "전체_점포_수"),
    "area.csv": ("OA-15560", "", "", "엑스좌표_값"),
    "sub.csv": ("OA-21224", "", "", "지하철_승객_수_21시"),
    "dong.csv": ("OA-21234", "", "", "행정동_명칭"),
}


def post(url, oa, form):
    request = urllib.request.Request(
        url, urllib.parse.urlencode(form).encode(),
        {"Referer": f"https://data.seoul.go.kr/dataList/{oa}/S/1/datasetView.do"},
    )
    with urllib.request.urlopen(request, timeout=300) as response:
        return response.read()


def check_zip(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if z.testzip():
            raise ValueError("압축 파일이 깨졌습니다")


def check_csv(data, column):
    header = next(csv.reader([data.split(b"\n", 1)[0].decode("cp949")]))
    if column not in header:
        raise ValueError(f"'{column}' 열이 없습니다")


def save(path, fetch, check):
    name = os.path.basename(path)
    if os.path.exists(path):
        print(f"{name}: 이미 있어 건너뜀")
        return True
    for attempt in range(25):  # 포털이 중간에 끊는 일이 잦아 다시 시도합니다.
        try:
            data = fetch()
            check(data)
        except Exception as error:
            print(f"{name}: {attempt + 1}번째 실패 ({error})")
            time.sleep(3)
            continue
        with open(path, "wb") as f:
            f.write(data)
        print(f"{name}: {len(data) / 1e6:.1f}MB")
        return True
    return False


if len(sys.argv) != 2:
    sys.exit(__doc__)
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
failed = []
for name, (oa, seq) in YEARLY.items():
    form = {"infId": oa, "seqNo": "", "seq": seq, "infSeq": 3}
    if not save(os.path.join(out, name), lambda: post(FILE_URL, oa, form), check_zip):
        failed.append(name)
for name, (oa, where, order, column) in SHEETS.items():
    form = {"srvType": "S", "infId": oa, "serviceKind": 1, "pageNo": 1, "gridTotalCnt": "",
            "ssUserId": "SAMPLE_VIEW", "strWhere": where, "strOrderby": order, "filterCol": "", "txtFilter": ""}
    if not save(os.path.join(out, name), lambda: post(SHEET_URL, oa, form), lambda d: check_csv(d, column)):
        failed.append(name)
if failed:
    sys.exit("받지 못한 파일: " + ", ".join(failed) + "\n같은 명령을 다시 실행하면 이 파일만 받습니다.")
