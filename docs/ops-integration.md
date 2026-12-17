# B 운영 API 연결 안내와 합의할 것

> 작성: B · 태순, 2026-12-18 · 브랜치 `feat/ops` · 기준: [PRD.md](PRD.md) 3.3, 5, 7절

B가 만든 것을 A(나경)와 C(정민)가 이어 붙일 때 필요한 내용입니다. 결정이 나면 이 문서와 PRD를 함께 고칩니다.

## 1. A가 할 일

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
| 1 | T4 "H 선택"을 어디에 남기나 | **`POST /link step=select`로 남겨야 B-02가 동작**. `agent_sessions.selected_shop`만 바꾸면 미충족이 기록되지 않음 | A·C |
| 2 | 골목 합계 매출 공개 기준 | 매출을 적은 가게가 3곳 미만이면 `alley_sales_total`을 null로 숨김. 1~2곳이면 합계로 한 가게 매출을 알 수 있어서. 웹 `record.js`의 `SHOW_AT = 3`과 같음 | 전원 |
| 3 | 보고서의 매출 보고 가게 수 | 웹 `SALES.shops`가 있지만 API에는 없음. 필요하면 `Report`에 필드 추가(PRD·스키마·mock 함께) | C |
| 4 | 상인회 "영업 중 재생"의 시간순 기록 | 웹 `record.js`는 `pick/unmet/route/arrive` 시간순 목록을 쓰지만 API는 합계만 줌. 필요하면 `GET /night-summary`에 `log` 추가 | C |
| 5 | `POST /search`에 `any`나 태그를 넣고 0건일 때 | `unmet` 키가 업종이 아니라 `any`·태그가 됨. 업종 칩만 미충족으로 셀지 | A·C |
| 6 | 가게별 `confirmed_at` | 가게가 `open`이 된 시연 시각(`HH:MM`). 같은 밤에 다시 열면 그 시각으로 바뀜 | C |
| 7 | `POST /link`의 `map_url` | 가상 점포라 null. 화면은 지금처럼 약도·카카오 링크를 직접 만듦 | C |
| 8 | `docker-compose.yml`(A 파일)에 `003_lost_shop.sql` 마운트를 더함 | 이미 반영 | A |
| 9 | 골목 중심 좌표 | 서버는 공식 상권 중심(37.5463, 127.068213)으로 200m 가게를 셈(=106곳). 웹 지도 중심은 동쪽으로 약 280m. 지도를 옮길지는 [data-sources 8장](data-sources.md#8-발표-전에-채울-것) | C·전원 |
| 10 | 실제 가게 목록을 화면에 보일지 | 지금은 API 경로 없음. 보이려면 `GET /night-summary`(office)나 새 경로에 넣고 PRD·스키마를 함께 바꿈 | C |
| 11 | 도시데이터 주기 수집(PRD: 15분) | 수집 함수만 있고 스케줄러는 없음. 서버 시작 때 백그라운드로 돌릴지, 시연 직전 한 번 받을지 | A |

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

나머지 8종의 수집 명령과 적재 결과는 [data-sources 9장](data-sources.md#9-서버-적재-기록-2026-12-18-b)에 있습니다.

시험용 DB(`night_test`)는 실제 자료를 넣는 DB와 따로 둡니다. 시험은 롤백하지만 이미 들어 있는 실제 승차·매출 자료를 읽어 기대값이 달라지기 때문입니다. 빈 DB를 만들고 001 → 002 → 003 마이그레이션만 적용합니다.

원본 CSV는 `demo/data/raw/`(올리지 않음)에 둡니다. 받는 법은 [data-analysis/collect.py](data-analysis/collect.py)와 같습니다.
