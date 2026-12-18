# B 운영 API 연결 안내와 합의할 것

> 작성: B · 태순, 2026-12-18 · 브랜치 `feat/ops` · 기준: [PRD.md](PRD.md) 3.3, 5, 7절

B가 만든 것을 A(나경)와 C(정민)가 이어 붙일 때 필요한 내용입니다. 결정이 나면 이 문서와 PRD를 함께 고칩니다.

## 1. A가 할 일

PR #12에서 A가 반영했습니다(인증 세션 주입, `/link` 409 두 종류, 공유 링크, `lost` 알림, `set_state` 호출).

### 1.1 라우터에 DB와 토큰 결과 넣기

`demo/api/ops/router.py`는 `ops_session` 의존성에서 `conn`, `ctx`, `NightPort`를 받습니다. 기본값이 `None`이면 지금처럼 `fixtures/api.json`의 예시 응답을 돌려줍니다. 그래서 C의 mock 화면과 `test_contract.py`가 깨지지 않습니다.

```python
from api.ops.deps import OpsSession, ops_session

def real_ops_session(...):           # 토큰 검사 뒤
    with pool.connection() as conn:   # 요청 하나 = 트랜잭션 하나
        yield OpsSession(conn, ctx, port, share_url=guest_share_url)

app.dependency_overrides[ops_session] = real_ops_session
```

- B는 commit하지 않습니다. 실패 응답(4xx)은 B가 저장점으로 되돌려 두므로, A는 요청이 끝나면 commit하면 됩니다.
- `ctx.now`는 시연 시각입니다. 시간대가 붙어 있으면 B가 서울 시각으로 바꿔 판정합니다.
- `share_url`은 손님 초대 코드가 들어간 주소로 A가 만들어 넣습니다. 상인회 보고서에 그대로 나갑니다.

### 1.2 `core/ports.py` 구현에 필요한 값

| 함수 | B가 읽는 키 | 비고 |
|-|-|-|
| `get_night` | `phase`, `confirmed_ids`, `stopped`, `crowd_level` | 안내 여부와 혼잡 문구 |
| `get_pledges` | `shop_id`, `last_order`, `perk`, `target` | `last_order`는 `"23:40"`, `"23:40:00"`, `time` 모두 됨. **`target`(본전, 원)이 있어야 `POST /sales`가 below/above를 냄.** 없으면 uncertain |
| `emit` | 이벤트 `shop_state` | 아래 1.4 |

### 1.3 B 함수를 불러야 하는 곳

| 때 | 부를 함수 | 이유 |
|-|-|-|
| `POST /demo/step` `open` | `service.set_state(conn, ctx, sid, "open")`를 N·S·C에 | T3 자동 개점. 안 하면 손님 목록이 비어 T5가 깨짐 |
| `POST /demo/step` `finish` | 필요하면 `set_state(..., "closed")` | 만석 뒤 마감해도 대안 방문 1/1은 유지됨(시험 있음) |
| 손님 에이전트 `find_available_stores` / `get_alternative_store` | `service.available(conn, ctx, from_code, kind, exclude_id, exclude_kinds)` | `kind`는 업종 또는 태그 하나 |
| `GET /owner`의 `candidate` | `service.candidate(conn, ctx)` | 자료가 없으면 저장된 시연값과 출처를 돌려줌 |
| 다음 밤 브리핑의 미충족 | `service.summary(conn, ctx)`의 `unmet` | 업종별 건수 |
| 사장님 본전 계산의 결제 1건 금액 | `store.ticket_evidence(conn)` | 화양사거리 한식 밤 최신 분기(2026년 2분기 66,980원)와 출처. 자료가 없으면 67,000원 "저장된 시연값" |
| 야장 쪽 혼잡 문구 | `store.crowd_status(conn, ctx)` | POI015 최신 관측. 30분이 지나면 `fresh=false`. `get_night`의 `crowd_level`을 여기서 채워도 됨 |
| 상인회 모집 대상 목록 | `store.alley_stores(conn)` | 인허가 기준 실제 가게 106+23곳(이름·업종·주소·좌표). **시연 점포 N·S·C·H와 섞지 않음** |
| `POST /turned-away` | 이미 라우터에 있음 | 사장님이 돌려보낸 손님 수(0 이상), 같은 요청 두 번이면 합계만 돌려줌 |

### 1.4 `shop_state` 이벤트

가게 상태가 바뀔 때마다 같은 트랜잭션 안에서 `emit(conn, ctx, "shop_state", payload)`를 부릅니다.

```json
{"shop_id": "H", "state": "full",
 "lost": [{"device_id": "g1", "from": "Y01", "unmet_kind": "korean"}]}
```

`lost`는 그 가게를 마지막으로 고른 손님 중 아직 도착하지 않은 기기입니다. 손님 에이전트는 이 기기들에게 대안 제안 카드("국수집도 볼까요?")를 한 번 보냅니다. `unmet_kind`가 null이면 같은 업종 대안이 있다는 뜻입니다.

## 2. 합의가 필요한 것

| 번호 | 내용 | B의 현재 선택 | 누구와 |
|-|-|-|-|
| 1 | T4 "H 선택"을 어디에 남기나 | **정함(PRD 7절, A).** `POST /link step=select`로 남김. 이래야 B-02가 동작. `agent_sessions.selected_shop`만 바꾸면 미충족이 기록되지 않음 | A·C |
| 2 | 골목 합계 매출 공개 기준 | 매출을 적은 가게가 3곳 미만이면 `alley_sales_total`을 null로 숨김. 1~2곳이면 합계로 한 가게 매출을 알 수 있어서. 웹 `record.js`의 `SHOW_AT = 3`과 같음 | 전원 |
| 3 | 보고서의 매출 보고 가게 수 | 웹 `SALES.shops`가 있지만 API에는 없음. 필요하면 `Report`에 필드 추가(PRD·스키마·mock 함께) | C |
| 4 | 상인회 "영업 중 재생"의 시간순 기록 | 웹 `record.js`는 `pick/unmet/route/arrive` 시간순 목록을 쓰지만 API는 합계만 줌. 필요하면 `GET /night-summary`에 `log` 추가 | C |
| 5 | `POST /search`에 `any`나 태그를 넣고 0건일 때 | `unmet` 키가 업종이 아니라 `any`·태그가 됨. 업종 칩만 미충족으로 셀지 | A·C |
| 6 | 가게별 `confirmed_at` | 가게가 `open`이 된 시연 시각(`HH:MM`). 같은 밤에 다시 열면 그 시각으로 바뀜 | C |
| 7 | `POST /link`의 `map_url` | 가상 점포라 null. 화면은 지금처럼 약도·카카오 링크를 직접 만듦 | C |
| 8 | `docker-compose.yml`(A 파일)에 `003_lost_shop.sql` 마운트를 더함 | 이미 반영 | A |
| 9 | 골목 중심 좌표 | **정함(B 방식).** 서버는 공식 상권 중심(37.5463, 127.068213)으로 200m 가게를 셈(=106곳). 웹 지도 중심은 화면을 보여 주는 위치라 따로 둠. 서로 영향 없음 | C·전원 |
| 10 | 실제 가게 목록을 화면에 보일지 | **정함(README).** "시연 점포는 가상 점포"에 따라 화면에 보이지 않음. API 경로 없음 | C |
| 11 | 도시데이터 주기 수집(PRD: 15분) | **정함(B 방식).** 시연 기본값은 `DATA_MODE=snapshot`. 실시간으로 보일 때만 서버 밖에서 아래 4장의 반복 명령으로 15분마다 받음. 서버 시작 코드(`api/main.py`)에는 넣지 않음 | A |

## 3. C가 잇는 곳

`demo/web/README.md`의 "서버에 잇기" 표 그대로입니다. B 경로의 상태값과 오류 코드는 [PRD 7.1.1](PRD.md#711-b-경로의-상태값과-오류-2026-12-18-추가)에 있습니다.

| 화면 | API | 응답에서 쓸 것 |
|-|-|-|
| 열었어요·만석·재료 떨어짐·마감 | `POST /shop-state` | 새 `version`을 다음 요청의 `expected_version`으로. 409면 다시 조회 |
| 주문할 수 있는 집 | `GET /guide?from=Y01&kind=any` | `status`가 `active`가 아니면 이유 문구 |
| 말로 찾기 | `POST /search` | `result`: found / unmet / unknown / blocked |
| 고르기(pick) | `POST /link step=select` | 합의 1 |
| 길 찾기, 도착 QR | `POST /link step=route/arrive` | 도착 두 번이면 `counted=false` → "이미 확인됨" |
| 어젯밤 매출 | `POST /sales` | `outcome` |
| 상인회 | `GET /night-summary?night=` | 0과 null 구분, `by_shop` null이면 가게별 숨김 |

## 4. 로컬에서 B 부분 확인하기

```bash
cd demo
TEST_DATABASE_URL=postgresql://night:night@127.0.0.1:55432/night_test python -m pytest -q
python -m api.collect.subway data/raw/sub.csv "$DATABASE_URL"
python -m api.collect.sales data/raw/sales26.csv data/raw/store26.csv "$DATABASE_URL"
python -m api.collect.manifest "$DATABASE_URL" data/manifest.json
```

10종 전체의 수집 명령과 적재 결과는 아래 5장에 있습니다.

실시간 도시데이터를 15분마다 받으려면 `demo/`에서 따로 돌립니다.

```bash
while true; do python -m api.collect.citydata "$DATABASE_URL"; sleep 900; done
```

시험용 DB(`night_test`)는 실제 자료를 넣는 DB와 따로 둡니다. 시험은 롤백하지만 이미 들어 있는 실제 승차·매출 자료를 읽어 기대값이 달라지기 때문입니다. 빈 DB를 만들고 001 → 002 → 003 마이그레이션만 적용합니다.

원본 CSV는 `demo/data/raw/`(올리지 않음)에 둡니다. 받는 법은 [data-analysis/collect.py](data-analysis/collect.py)와 같습니다.

## 5. 서버 적재 기록 (2026-12-18, B)

`demo/api/collect/`의 수집기로 10종을 `public_data` 스키마에 넣었습니다. 기간과 행 수는 [`demo/data/manifest.json`](../demo/data/manifest.json)이 DB에서 다시 뽑은 값입니다. 인증키는 `.env`의 `SEOUL_OPENDATA_KEY`만 쓰고, 오류 메시지에는 서비스 이름과 날짜만 남깁니다. 요청 사이에 1.5초를 쉽니다.

| 데이터 | 명령 (`demo/`에서) | 적재 결과 |
|---|---|---|
| 지하철 승차 OA-21224 | `python -m api.collect.subway data/raw/sub.csv "$DATABASE_URL"` | 화양동 283일. 금 1.247배, 토 1.236배 재현(2026-11-29 기준 8주) |
| 추정매출 OA-15572 · 점포 OA-15577 | `python -m api.collect.sales data/raw/sales26.csv data/raw/store26.csv "$DATABASE_URL"` | 41행·60행. 2026년 2분기 한식 밤 4.11억 원 ÷ 6,138건 = 66,980원 |
| 영역 OA-15560 | `python -m api.collect.areas 2026-12-18 "$DATABASE_URL"` | 1,650곳. 화양사거리(3110142) 중심 37.5463, 127.068213 (EPSG:5181 변환) |
| 인허가 OA-18656 · OA-18681 | `python -m api.collect.licenses 2026-12-18 "$DATABASE_URL"` | 화양사거리 중심 200m 안 영업 중 일반음식점 106곳, 휴게음식점 23곳 |
| 도시데이터 OA-21285 | `python -m api.collect.citydata "$DATABASE_URL"` | POI015, 받을 때마다 1행. 주기는 위 4장의 반복 명령 |
| 문화행사 OA-15486 | `python -m api.collect.events 2026-12-18 2026-12-31 "$DATABASE_URL"` | 193건 |
| 생활인구 OA-23016 | `python -m api.collect.living 2026-06-01 2026-07-31 "$DATABASE_URL"` | 화양동(11215710) 61일. 밤 21~23시 평균 금·토가 다른 요일의 약 1.05배 |
| 체류인구 OA-22892 | `python -m api.collect.stay "$DATABASE_URL"` | 2026-12-12 화양동 18~23시 709행, 27격자 중 6격자가 골목 중심 300m 안 |
| manifest | `python -m api.collect.manifest "$DATABASE_URL" data/manifest.json` | 위 10종의 기간·행 수 |

### 5.1 수집하며 확인한 것

- **인허가와 상권 영역의 페이지 응답은 순서가 고정되지 않습니다.** 일반음식점 18,354행을 한 번 훑으면 관리번호가 1,300개 안팎 빠지거나 겹쳤고, 골목 안 가게 수가 93~102곳으로 매번 달랐습니다. 여러 번 받아 관리번호로 합치면 18,354개 전부와 골목 106곳에 닿습니다. 기획안의 106곳과 같습니다.
- 휴게음식점(4,961행)은 8번을 합쳐도 고유 관리번호가 4,946개에서 더 늘지 않았습니다. 원본에 같은 번호가 실제로 있는지, 끝까지 안 나온 행이 있는지는 가리지 못했습니다. 두 번 연속 늘지 않으면 멈춥니다. 골목 23곳은 견줄 외부 수치가 없습니다.
- EPSG:5174 변환은 pyproj 기본 정의와 웹 코드의 towgs84 문자열이 5cm 안에서 같습니다.
- 생활인구 Open API는 최근 2개월만 줍니다. 12-18에 확인한 범위는 06-01~07-31이고, 05-31과 08-01은 자료가 없다(INFO-200)고 답했습니다. 다른 기간은 파일 내려받기로만 받을 수 있습니다.
- 결과 코드가 `INFO-000`이 아니면(예: HTTP 200에 `ERROR-500`) 수집을 멈추고 오류를 냅니다. 첫 페이지의 `INFO-200`(자료 없음)만 빈 결과로 받습니다. 페이지 행 수가 요청보다 적거나, 받는 도중 전체 건수가 바뀌어도 멈춥니다. 오류 응답이나 잘린 페이지를 자료 끝으로 읽어 일부만 적재하는 일을 막기 위함입니다.
- 여러 번 합치는 수집은 전체 건수에 닿거나, 두 번 연속 늘지 않으면서 99% 이상 모였을 때만 끝냅니다. 그 밖에는 오류로 멈춥니다. 생활인구는 24시간이 다 있는 날만 넣고, 빠진 날은 manifest의 `errors`에 남깁니다.
- 같은 날짜를 다시 적재하면 그 날짜분을 통째로 바꿉니다. 모집 대상 가게 목록은 수집 기록(`ingest_manifest`)의 최신 날짜만 읽어, 최신 적재가 0곳이어도 지난 날짜의 가게가 되살아나지 않습니다.
- 체류인구 Open API는 최신 하루치 전체(약 67만 행)만 주고 날짜·동 필터가 없습니다. 행정동 코드 순으로 정렬되어 있어 이분 탐색으로 화양동 구간만 읽습니다.
