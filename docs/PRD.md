# 말하는 밤골목 | 3인 병렬 구현 PRD (v2.2)

**킴초이죽순 · 서울 야간경제 활성화 해커톤 · 01 골목 연결 · 2026.12.17 · 구현 확정안 v2.2 · Claude API + PostgreSQL**

> **첫 번째 통합 목표** 손님이 자연어로 음식을 찾아 달밤한식당을 선택한 뒤, 사장 화면에서 달밤한식당을 만석으로 바꾸면 같은 업종 미충족 1건이 자동 기록되고 손님 화면에 한 번만 “밤골국수도 볼까요?” 카드가 뜬다. 손님이 동의(원샷 대안 조회)하고 밤골국수에서 혜택을 받으며 QR을 찍으면 운영 보고서의 대안 방문이 1건 증가한다.

| 지금 시작하는 사람 | 먼저 읽을 부분 | 첫 커밋 |
| --- | --- | --- |
| A · 나경 | 3 공통 계약 → 4 A → 7 API | PostgreSQL 공통 스키마·판정 함수·양면 LangGraph 뼈대 테스트 |
| B · 데이터·가게 | 3 공통 계약 → 5 B → 7 API | 공공데이터 `public_data` 적재·가게 조회·마감 경계 테스트 |
| C · 화면·제출 | 3 공통 계약 → 6 C → 7 API | 모의 응답으로 사장·손님(칩+채팅)·보고서 세 화면 연결 |

**v2.1 대비 주요 변경점 (v2.2 패치 요약)**
1. **DB 단순화:** 공간별 SQLite 파일 분리를 폐기하고 **단일 PostgreSQL**(`public_data` / `app` 스키마 분리, `(space_id, epoch)` 격리)로 통일.
2. **양면 에이전트 강화:** 사장 에이전트(공급 조율) + 손님 에이전트(수요 연결·자연어 탐색·거절 업종 기억)로 LangGraph 이원화.
3. **시연 동선 정상화:** 만석 시 억지 재검색(T5)을 없애고, 선택 점포 만석 + 동업종 대안 없음 시점에 `unmet` 자동 기록.
4. **API 계약 완결:** `GET /api/demo/state` 정식 등록, `POST /agent/respond`에 `guide` 원샷 반환 추가, `POST /agent/chat` 사장·손님 공용화.
5. **과설계 다이어트:** `expected_version` 검사는 핵심 2개 API로 한정, `request_id` 멱등성 및 검색 중복 제거 로직 단순화.
6. **예선 핵심 고리 복원:** 달빛상품권 배지·가게 혜택(QR 스캔 동기), 한식 추정 객단가 67,000원(결제 1건 훅), 야장 혼잡도 토글 시연, **2회 미이행 제외 규칙**, 상인회 `/office` 확정 명단·공유 링크·골목 합계 보고 반영.

## 1. 기획 의도와 성공 기준

야장에는 손님이 있어도 인근 가게가 함께 문을 열지, 이동한 뒤 주문할 수 있을지 알기 어렵다. 화양사거리의 실내 식당이 혼자 확답하는 부담을 줄이고, 야장에서 주문을 못 한 손님에게 영업을 확인한 이웃 가게를 연결한다.

**핵심 서비스 구조:** **사장 에이전트**가 공공데이터와 손익을 바탕으로 골목의 공급(공동 영업)을 조율하고, **손님 에이전트**가 자연어 의도와 맥락을 기억해 실제 수요를 주문 가능한 가게로 연결한다. 손님이 찾았으나 이용하지 못한 미충족 수요는 다음 밤 사장 브리핑으로 환류된다.

| 사용자 | 질문 | 제품이 남길 결과 |
| --- | --- | --- |
| 사장 | 몇 곳이 모여야 하고 얼마나 더 팔아야 하나? | 개인 비용·예상 성사·본인 승인 이력·미충족 수요 브리핑 |
| 손님 | 지금 출발해도 되는가? 고른 가게가 만석이면? | 선호·거절 업종을 기억하는 자연어 탐색, 달빛상품권·혜택 확인, 대안 안내와 길 찾기 |
| 상인회·자치구 | 어느 경로에서 방문이 이어졌나? | 확정 명단·당일 공유 링크, 경로별 QR 확인, 업종별 미충족 사유, 골목 합계·인구 요약 |

### 1.1 예선과 달라지는 범위

| 우선순위 | 기존 항목 | 이번 개발 결정 |
| --- | --- | --- |
| P0 필수 | F0·F9 | 방문자별 시연 공간, 두 기기 연결, 시간·혼잡도 이동, 내 공간 초기화, 로그인 없는 시작 화면 |
| P0 필수 | 예선 달력·손익·약속 | 실제 공공데이터 근거(한식 객단가 6.7만 원) 표시, 참여 조건·혜택 미리 보기와 확정, 비·눈 예보 재확인, 2회 미이행 제외 규칙 |
| P0 필수 | F3·F4·F5 | 가게 상태와 주문 마감 반영, 달빛상품권·혜택 표시, 선택 점포 변경 알림, 대체 가게 원샷 조회, 미충족 사유, 경로별 QR 확인 |
| P0 필수 | F7·F8 | 사장·손님 양면 에이전트(자연어 탐색·복합 질문·선제 메시지), 근거 조회, 다음 날 사장 기록과 상인회 보고서(확정 명단·공유 링크·골목 합계) |
| P1 여유 시 | F6·추가 대화 | 돌려보낸 팀 수 수동 입력과 취소, 반복 탐색에 따른 추가 확인 |
| 승인 전 보류 | F1·F2 | 기존 PRD의 다음 방문 의향 수집과 의향 기반 판정은 기본 OFF. 운영진 허용 범위별로 분리한다. |
| 후속 | 서비스 확장 | 예약·결제·신규 문자 발송·앱 밖 푸시·기업 실연동·다중 상권·MCP 서버·벡터 검색 |

### 1.2 고객과 사업 검증

상인과 손님에게 무료로 제공한다. 상인회·자치구에 확정 참여 명단, 당일 공유 링크, 다음 날 보고서(골목 합계·이행률·인구 요약)를 제안한다. 연 100만·200만·300만 원은 예선 견적 가정이며, 지도 플랫폼·카드사 제휴는 미확정 후속 실증 후보다.

## 2. 기술 스택과 실행 구조

**처리 순서** 상태 저장 → 이벤트 기록(`agent_events`) → 대상 세션과 안내 가능 여부 확인 → 허용 도구 조회 → 규칙 계산(Python) → Claude 자연어 생성(최대 3문장) → 사실 대조 → 카드/응답 전달 → 사용자 선택 → 서버 재검사 → 결과 기록.

| 구성 | 본선 역할과 대체 방법 |
| --- | --- |
| Next.js · FastAPI · **PostgreSQL** | 기존 화면·Python 서버를 재사용하되 DB는 예선 운영 계획대로 **단일 PostgreSQL**을 사용한다. `public_data`(공공데이터 10종 공용)와 `app`(시연 공간별 격리) 두 스키마로 분리한다. |
| 정형 데이터 기반 RAG + Tool Calling | 자유 질문은 허용한 읽기 전용 조회 함수와 인자만 선택한다. Python이 매개변수화한 SQL을 조회한다. 모델에 임의 SQL과 쓰기 권한을 주지 않으며, **시간·마감·손익 산술은 반드시 Python 도구가 계산**한다. |
| LangGraph · LangChain | 하나의 `ChatAnthropic` 클라이언트를 공유하고, `role`에 따라 `owner_graph`(공급 조율)와 `guest_graph`(수요 연결)로 흐름을 분리한다. |
| 주기 실행 · 화면 전달 | FastAPI 백그라운드 워커가 `SELECT ... FOR UPDATE SKIP LOCKED`로 `agent_events`를 소비하고 날씨·만석 30분 경과를 확인한다. 화면은 2초 폴링을 우선 연결한다. |

### 2.1 같은 환경에서 시작하기

- 제안 기준: Python 3.11, Node 22, PostgreSQL 16 (`docker-compose.yml` 제공), 단일 FastAPI 프로세스, Next.js App Router + TypeScript.
- A가 Python 의존성을 관리한다: `fastapi`, `uvicorn`, `pydantic`, `httpx`, `pytest`, `pyproj`, `psycopg[binary]`(또는 `sqlalchemy`), `langgraph`, `langchain`, `langchain-anthropic`, `anthropic`.
- 환경변수: `DATABASE_URL`, `DEMO_MODE=1`, `DATA_MODE=snapshot`, `AGENT_MODE=claude`, `TZ=Asia/Seoul`, `SEOUL_API_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `ANTHROPIC_REWRITE_MODEL`(검증된 문구를 한 번 다듬는 호출에 쓸 모델, 비우면 `ANTHROPIC_MODEL`). 키 누락 시 `AGENT_MODE=template` 고정 문구로 자동 전환한다. 전환 여부는 응답의 `fallback`과 서버 기록으로 확인하고 화면에는 표시하지 않는다.

```bash
# 로컬 DB 기동 (프로젝트 루트)
docker compose up -d postgres

# A, B 공통 · demo 디렉터리
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m pytest -q
python -m uvicorn api.main:app --port 8000

# C · 다른 터미널에서 demo/web 디렉터리
npm ci
npm run dev
```

### Claude API 연결 · A 담당

- FastAPI 서버에서만 `langchain_anthropic.ChatAnthropic`을 초기화한다.
- `bind_tools`에는 역할별 권한을 확인한 읽기 전용 도구만 전달한다.
- **시연 응답 추적** 시연 서버는 채팅과 카드 응답마다 조회 조건, 자료 출처와 결과, 모델에 전달한 내용, 모델 답변, 사실 검증 결과, 최종 답변과 경과 시간을 로컬에 기록한다. 응답의 `X-Agent-Trace-Id`로 해당 기록을 찾는다. 등록된 가상 질문만 원문을 보관하고 일반 질문은 지문으로 대조한다. 기록은 공개 API로 제공하지 않는다. [기록 조회와 재검증](tests/trace-guide.md)
- **호출 횟수** 손님의 단순 질문은 Python 조회 결과를 문장으로 다듬는 호출과, 질문이 서비스 범위 안인지 가리는 분류 호출(`IN`/`OUT`/`SELF_HARM` 한 단어)을 동시에 1회씩 한다. 분류가 `OUT`이면 "이 골목 가게 안내와 관련된 질문만 답할 수 있어요", `SELF_HARM`이면 109 상담전화 안내를 고정 문구로 답하고 가게 목록은 비운다. 분류가 실패하거나 늦으면 범위 안으로 보고 다듬은 답을 쓴다. 만석 대안은 다듬기 1회만 호출한다. 여러 조회가 필요한 사장 복합 질문은 질문에 맞는 도구를 Python이 고르고 실행해, 그 호출과 결과를 Claude Tool Calling 대화 형식(`tool_use`·`tool_result`)으로 넘겨 브리핑을 1회 생성한다. 문장 다듬기는 `ANTHROPIC_REWRITE_MODEL`, 사장 복합 질문은 `ANTHROPIC_MODEL`을 thinking 없이 호출한다. 주민 중단, 규칙으로 거절한 말(지시 변경, 마약·무기·자해, 미성년 음주, 수익 보장, 다른 가게 정보), 메뉴 질문은 0회다. 규칙은 명백한 경우만 막고, 표현이 애매한 손님 질문은 분류 호출이 가린다. 조회가 하나면 되는 사장 질문도 서버 문구가 이미 질문에 맞으므로 0회다. 다듬는 과정에서 “모자라다”가 “열 수 있다”로 뒤집혀도 숫자가 같으면 검증이 놓치기 때문이다. 규칙으로 주제를 못 고른 사장님 문장은 주제 고르기 1회(3초)만 호출한다. 실패 시 추가 호출 없이 검증된 문구를 반환한다.
- **응답 생성 정책:** 숫자·가게명·마감 시각은 도구 결과에서 추출해 서버가 검증하며, 설명 문장은 Claude가 자연어로 생성한다(최대 3문장).
- **타임아웃 및 폴백:** 일반 채팅은 3초, 사장 복합 질문은 8초(화면에 "분석 중" 표시), 만석 대안 제안은 2.5초 초과 또는 오류(429·키 누락·사실 불일치) 시 `fallback=true` 고정 문구로 즉시 전환한다. 모델이 답을 끝맺지 못한 경우(`stop_reason`이 `end_turn`이 아님)와, 근거에 없는 위치·영업시간·메뉴·예약 안내나 권유가 붙은 답도 같은 방식으로 전환한다. **주민 중단(`stop`) 알림만 모델을 기다리지 않고 즉시 확정 문구로 발송한다.**

### 2.2 충돌 방지와 병렬 작업

| 담당·브랜치 | 수정 권한 | 다른 사람의 코드가 없어도 시작하는 방법 |
| --- | --- | --- |
| A · feat/agent | `api/main.py`, `core/`, `agent/`, `tests/test_agent*`, `requirements.txt`, `docker-compose.yml` | 3.1 JSON을 읽는 가짜 `StoreReader`로 B를 대체. `TestClient`로 C 없이 양면 그래프 테스트 |
| B · feat/ops | `api/ops/`, `api/collect/`, `tests/test_ops*`, `data/manifest.example.json` | 자체 테스트 앱에 `ops.router` 등록. 테스트용 Postgres 트랜잭션 롤백과 가짜 `get_night` 주입 |
| C · feat/web | `web/**`, 발표·배포 파일 | `NEXT_PUBLIC_API_MODE=mock`으로 7.2 모의 응답 연결. 통합 시 `http` 전환 |

## 3. 공통 계약과 고정 시연 데이터

### 3.1 세 명이 복사할 유일한 가상 원본 (`demo/fixtures/night.json`)

가게 이름은 지어낸 상호이며 업종(`kind`)과 나눠 보인다. 실점포와 무관하다(실제 인허가 점포 106곳은 상권 근거·모집 목록에 분리 사용). 메뉴 환각을 막기 위해 검증된 `tags`만 허용한다. `cost.ticket`은 예선 추정매출 기반 화양사거리 한식 밤 결제 건당 금액(67,000원)을 기본값으로 사용한다.

```json
{
  "space":"demo01","epoch":1,"night":"2026-12-25","now":"2026-12-22T18:00:00+09:00",
  "phase":"collecting","version":1,"stopped":false,"crowd_level":"여유","from":"Y01",
  "candidate":{"ratio":1.25,"event":false,"as_of":"2026-11-29","mode":"snapshot"},
  "weekday_ratios":[null,null,null,null,1.25,1.24,null],
  "cost":{"close":"22:00","staff":1,"wage":10700,"premium_bp":0,"food_bp":4070,"ticket":67000},
  "shops":[
    {"id":"N","name":"밤골국수","kind":"noodle","tags":["따뜻한 국물","가벼운 식사","해장"],"dalbit_voucher":true,"perk":"음료 1잔","need":2,"last_order":"23:40","state":"unknown","no_show_count":0},
    {"id":"S","name":"골목분식점","kind":"snack","tags":["간단한 야식","매콤한 음식"],"dalbit_voucher":true,"perk":"튀김 1개 추가","need":2,"last_order":"23:20","state":"unknown","no_show_count":0},
    {"id":"C","name":"늦은밤카페","kind":"cafe","tags":["디저트","조용한 자리","따뜻한 음료"],"dalbit_voucher":false,"perk":"사이즈 업","need":3,"last_order":"23:30","state":"unknown","no_show_count":0},
    {"id":"H","name":"달밤한식당","kind":"korean","tags":["따뜻한 국물","든든한 식사","해장"],"dalbit_voucher":true,"perk":"음료 1잔","need":4,"last_order":"23:30","state":"unknown","no_show_count":0}
  ],
  "history":[
    {"shop":"C","night":"2026-12-11","low":10000,"high":20000,"target":36088},
    {"shop":"C","night":"2026-12-18","low":20000,"high":30000,"target":36088}
  ],
  "virtual_sales":{"N":{"low":60000,"high":80000},"S":{"low":60000,"high":80000},"C":{"low":60000,"high":80000}}
}
```

### 3.2 모의 서버 및 시연이 따라야 할 순서 (T0~T7)

| 단계 | 입력 | 직후 상태와 화면 |
| --- | --- | --- |
| T0 | 공간 생성 | `collecting`, 미리 보기 0곳, 카페 과거 경고 2밤, 한식 손익 36,088원(객단가 67,000원 기준 1건) |
| T1 | 사장 복합 질문(“3곳으로 낮추고 알바 1명 쓰면 해볼 만해?”) → H 조건 3·혜택 저장 | 후보일·손익·성사·미충족 도구 결과를 받은 Claude가 브리핑(최대 8초, 대기 중 "분석 중"). 저장 후 H=3(확정 전) |
| T2 | `settle` 단계 실행 | 12/23 21시, `confirmed` 4곳. `/office`에 확정 명단 및 당일 공유 링크 생성 |
| T3 | `open` 단계 실행 + `crowd` 토글(`여유→보통`) | 12/25 22:30, `operating`. N·S·C 자동 개점, H 직접 `open` 시 4곳. 야장 혼잡 `보통` 전환 시 손님 상단 배너가 “야장 쪽에 사람이 많아요. 걸어서 7~8분, 화양사거리 4곳이 자정까지 열어요”로 변경 |
| T4 | Y01 손님이 자연어 입력(“술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야”) → H 선택 → 사장이 H를 `full`로 변경 | `rejected_kinds=["snack"]` 기억. H 만석 시 같은 업종 대안 없음 자동 감지 → **`한식 미충족 1건` 자동 기록**, H 길 찾기 비활성화, 대안 제안 카드(“밤골국수도 볼까요?”) 1건 발송 |
| T5 | 손님이 카드의 **`밤골국수 보기(show_alternative)` 클릭** → N 길 찾기 | 재검색 없이 원샷으로 대안 목록(달빛상품권·음료 1잔 혜택 표시) 렌더 → 경로 `Y01→N` 1건 |
| T6 | N 매장 QR 2회 (혜택 수령 인증) | 도착 1건(중복 0), 대안 방문 1/1, 결제 미확인 |
| T7 | `finish` 단계 실행 | 12/26 00:01, `finished`. 종료 기록 반영. `/office`에 골목 합계 매출·그 밤의 인구·승차 요약 표시, 다음 밤 브리핑에 한식 미충족 1건 및 카페 비용 경고 반영 |

### 3.3 A와 B의 내부 인터페이스

- A가 PostgreSQL 커넥션 풀에서 세션(`conn`)과 `ctx(space, epoch, night, now, role, shop_id, device_id, version)`를 만들어 B 함수에 전달한다. B 함수는 임의로 commit하지 않는다.
- A 제공 `core/ports.py`: `get_night(conn, ctx)`는 `phase, confirmed_ids, stopped, rainy, crowd_level, version` 반환. `get_pledges(conn, ctx)`는 `shop_id, last_order, close, perk, no_show_count, target` 목록 반환. `target`은 매출 구간 판정에만 쓰는 점포별 손익 기준이며 공개 안내에 포함하지 않는다.
- 손님 선택은 `POST /link`의 `step=select`로 기록한다. B의 `shop_state` 이벤트에 담긴 `lost` 목록에서 해당 손님을 확인하고 A가 거절 업종을 제외한 대안을 안내한다. 선택·길 찾기 시점에 재확인한 점포가 주문 불가하면 `409 SHOP_UNAVAILABLE`, 주민 중단이면 `409 GUIDE_STOPPED`를 반환한다.
- B 제공 `ops/service.py`:
  - `available(conn, ctx, from_code, kind, exclude_id=None, exclude_kinds=None)`: 7절 `guide` 데이터 반환(`dalbit_voucher`, `perk`, `crowd` 포함).
  - `summary(conn, ctx)`: 보고서 데이터 반환(확정 명단, 공유 URL, 골목 합계 매출, 인구·승차 요약 포함).
  - `candidate(conn, ctx)`: `public_data` 스키마에서 후보일과 출처 반환.
- B가 상태 변경 트랜잭션 안에서 A의 `emit(conn, ctx, event_type, payload)`를 호출한다. A의 백그라운드 워커가 커밋 후 `SKIP LOCKED`로 안전하게 소비한다. 원격 LLM 응답을 기다리며 DB 트랜잭션을 유지하지 않는다.
- 마이그레이션: A는 `app` 스키마(`core/migrations`), B는 `public_data` 스키마와 운영 테이블(`ops/migrations`)을 관리한다.

### 3.4 공통 규칙

1. **후보일** 최근 자료가 완전한 8주를 사용한다. 화양동 21·22·23시 승차 합계의 동일 요일 평균 ÷ 전체 일평균 $\ge 1.10$ 또는 인근 단발 행사일. 원자료가 없으면 `night.json`의 `weekday_ratios`(월~일, 2026-11-29 기준 저장값)를 쓰고 저장된 시연값이라고 적는다. 사장님은 날짜가 아니라 함께할지와 조건을 정한다.
2. **손익** 추가 인건비 $\div (1 - \text{재료비율})$ 원 단위 올림(`Decimal`). 예: $10,700 \times 1 \times 2 \div 0.593 = 36,088\text{원}$. 화양사거리 한식 추정 객단가 `67,000원` 기준 **결제 1건**이 더 생기면 남는다(사장이 객단가 수정 가능). 누락 비용(수수료·공과금·사장 노동 등) 병기.
3. **성사 및 미이행 제외** 평소 해당 시간에 닫는 가게만 중복 없이 센다. **최근 2회 이상 미이행(`no_show_count >= 2`)한 가게는 다음 판정 셈에서 제외한다(무임승차 방지).** 남은 가게의 본인 포함 최소 수를 정렬해 $k$번째 조건이 $k-1$ 이하인 가장 큰 $k$곳을 선택한다.
4. **안내** 서울 시각 18:00~23:30 미만, 성사, 주민 중단 없음 필수. 확정·개점 확인·주문 가능 상태인 가게만 표시. 주민 중단은 기존 길 찾기 버튼에도 우선한다.
5. **시간** 도착 예상 시각 + 5분 $\le$ 마지막 주문 시각. 도보 이동은 야장 8분, 골목 안 2분, 출발지 미상 8분(시연값).
6. **미충족 자동 기록** 손님이 선택한 가게가 만석/소진/마감으로 전환되었을 때, 같은 업종에 주문 가능한 다른 가게가 없으면 해당 업종 미충족 1건을 자동 기록한다.
7. **브리핑** 비·눈 재확인 우선 → 최근 4주 종료 성사 밤 없음(보류) → 최근 2밤 매출 상한 < 비용 기준(경고) → 직전 밤 미충족 수요 안내. 첫마디(`opening`)는 같은 4주 기록으로 정한다: 최근 2밤 비용 미달 → 직전 금요일 기록 없음 → 돌려보낸 손님 있음 → 모두 받음.

## 4. A · 나경의 상세 요구사항

### A1. 공간 관리와 판정 엔진

- [x] 공간 생성 시 무작위 `space_id`와 역할별 초대 토큰 생성. `app` 스키마 내 모든 테이블은 `(space_id, epoch)`로 격리한다. `POST /demo/reset`은 해당 공간의 `epoch`만 `+1`하고 초기 시드를 다시 넣는다(`public_data`는 불변).
- [x] `cost` 계산은 `Decimal`로 최종 금액과 팀 수만 올림. `ticket`이 null이면 `teams`도 null.
- [x] 성사 판정 시 `no_show_count >= 2`인 점포는 참여 셈에서 자동 제외하고 사유(`excluded_no_show`)를 반환한다.
- [x] 사장님의 “쉴게요”는 `POST /pledge/rest`로 저장한다. 쉬는 가게는 다시 저장할 때까지 미리 보기와 확정의 셈에서 빠진다. 저장한 적이 없거나 쉬는 가게의 `GET /owner` `pledge`는 `null`이다. 첫마디에서든 조건을 고르다가든 누르면 저장이 끝난 뒤 그 자리에서 쉬는 상태와 “다시 생각해 볼게요”를 보이고, 다시 열어도 그대로다. 조작판은 이 버튼을 가리켜 시연이 이어지게 한다. 쉬는 채로 결정되면 약속이 모자랐다고 하지 않고 쉬기로 했다고 적는다.
- [x] 확정 시각의 자동 실행과 앱 밖 알림은 없다. 화면은 “수요일 밤 9시에 정해져요”라고만 적고 알려 준다고 약속하지 않는다. 시연에서는 `step=settle`로 정하고 켜 둔 화면은 2초 안팎에 바뀐다.
- [x] `POST /demo/step`의 `step=wait`는 영업 중 시연 시각을 30분 넘겨 만석 30분 재확인을 보인다. 안내가 끝나는 23:30에 닿으면 `INVALID_PHASE`로 거절한다.
- [x] `POST /pledge` 저장 시 `expected_version`을 검사해 불일치 시 `409 STALE_VERSION` 반환. 미리 보기(`POST /pledge/preview`)는 DB 불변.
- [x] `POST /demo/step`에서 `step=crowd` 호출 시 `crowd_level`(`여유` ↔ `보통`)을 토글해 시연 중 야장 혼잡도 문구 전환을 검증할 수 있게 한다.
- [x] 기상 재확인에서 철회한 점포만 제외하고 1곳 여유를 재적용한다.
- [x] 앱 재시작 시 PostgreSQL에서 확정·중단 상태를 그대로 복구한다.

### A2. 양면 에이전트 구조 (LangGraph 이원화)

하나의 `ChatAnthropic` 연동을 공유하고, `role`에 따라 두 그래프로 분기한다.

| 구분 | 사장님 에이전트 (`owner_graph`) | 손님 에이전트 (`guest_graph`) |
| --- | --- | --- |
| 목적 | 야간 공동 영업 의사결정 지원(공급 조율) | 주문 가능한 이웃 가게 연결(수요 연결) |
| 기억 | 영업 조건·비용·혜택·과거 영업 결과 | 선호 태그(`preferred_tags`)·선택 가게·거절 업종(`rejected_kinds`) |
| 판단 (도구) | 후보일·손익·성사 시뮬레이션·미충족 수요 | 영업 상태·주문 마감·이동 시간·달빛상품권/혜택(Python 도구 계산) |
| 선제 행동 | 후보일 제안·기상 재확인·만석 30분 재확인 | QR 진입 인사·선택 가게 만석 시 대안 제안·재개 알림 |
| 결과 | 영업 이행·손익 기록 | 혜택 수령 QR 인증·미충족 수요 기록 |

### A3. 조회 도구와 근거 기반 답변

| 도구 | 대상 그래프 | 입력 → 결과 |
| --- | --- | --- |
| `get_candidate_nights` | owner | 상권·기준일 → 후보일, 승차 배수, 행사, 근거 기간 |
| `calculate_break_even` / `simulate_pledge` | owner | 비용 입력 또는 가상 조건 → 필요 매출·건수 / 예상 성사·이유(저장 금지) |
| `get_store_history` / `get_unmet_demand` | owner | 본인 점포·기간 또는 업종·밤 → 종료된 영업 결과 / 원인별 미충족 집계 |
| `find_available_stores` / `get_alternative_store` | guest | 밤·출발 QR·업종/태그·제외 점포/업종 → 점포, 마지막 주문, 이동 시간, 여유 분, 달빛상품권·혜택, 제외 사유 |
| `get_crowd_status` / `get_weather_forecast` | 공용 | 장소·시각 → 혼잡, 인구 전망, 강수, 관측 시각, 지연 여부 |
| `register_pledge` / `update_store_status` | 서버 전용 | 사장 확인 버튼 클릭 후 서버 명령으로만 실행(LLM 직접 호출 금지) |

- [ ] **3분 시연 킬러 장면 2개 필수 지원:**
  1. **사장 복합 질문:** “이번 금요일에 우리 조건을 3곳으로 낮추고 알바 1명 쓰면 해볼 만해? 지난번에 한식 찾다가 돌아간 사람 많았어?” → `get_candidate_nights` + `calculate_break_even` + `simulate_pledge` + `get_unmet_demand` 결과를 Tool Calling 형식으로 받아 종합 브리핑. 사장님이 질문에서 말한 조건(예: 3곳, 1명)은 답변에 다시 써도 사실 검증에서 허용한다.
  2. **손님 자연어 + 맥락 기억:** “술 마시고 따뜻한 국물 먹고 싶은데 분식은 별로야” → `preferred_tags=["따뜻한 국물"]`, `rejected_kinds=["snack"]` 세션 저장 후 `find_available_stores` 호출. “커피”, “떡볶이”, “매콤한 거”처럼 흔한 말은 업종이나 태그로 잇되 메뉴가 있다고 답하지 않는다. “분식도 괜찮아요”는 거절을, “따뜻한 국물은 상관없어요”는 취향을 지우고, “처음부터”는 둘 다 지운다. 이후 H 만석 시 거절 업종(분식)을 제외한 대안(밤골국수) 제안.
- [x] 메뉴 DB에 없는 구체적 메뉴명·가격을 물으면 “실제 메뉴 정보는 확인되지 않아 업종·태그 기준으로 안내한다”고 답한다.
- [x] 응답 검증: 도구 반환값에 없는 숫자·가게명·수익 보장이 포함되거나, 이미 끝난 계산을 못 했다고 하거나, 모자라다는 결과를 빠뜨리거나, 타임아웃 시 `fallback=true` 고정 문구로 대체한다.
- [x] **질문별 근거:** 사장님 질문의 주제를 Python이 고르고, 그 주제의 DB 기록과 계산 결과만으로 답한다. 모델에 원자료 전체나 SQL 실행 권한을 주지 않는다. 기록이 없으면 0이 아니라 없다고 답하고, 가상 자료는 가상이라고 적는다.
- [x] **추천 이유 묻기:** “골목에게 이유 묻기”는 “왜 3곳으로 낮추는 게 좋아요?”처럼 이유를 묻고, 추천 카드의 문장을 되풀이하지 않는다. 지금 조건으로 안 되는 까닭(더 모여야 하는 곳 수와 함께 열 수 있는 다른 가게 수), 바꾸면 달라지는 점, 돌려보낸 손님 기록과 더 파셔야 할 금액을 서버 계산으로 답한다. 직원 수를 줄이라는 추천은 최근 두 번의 매출과 줄어드는 금액으로 답한다. 모델은 부르지 않는다.
- [x] **계산 조건 범위:** 질문에 나온 조건은 2~4곳, 직원 0~3명만 계산한다. 밖이면 범위를 안내한다.
- [x] **주제 밖의 말:** 사장님의 “배고파”, “ㅁㄴㅇㄹ”에는 모델을 부르지 않고 물을 수 있는 주제를 안내한다. 규칙으로 주제를 못 고른 문장은 모델이 정해진 주제 이름 하나만 고르게 하고, 답은 서버 문구로 한다. 손님의 “배고파”는 지금 주문할 수 있는 가게 안내로 잇고, 알아듣지 못한 말은 그렇다고 밝힌다. 손님의 주제 밖 말과 해로운 요청은 분류 호출이 `OUT`으로 가려 고정 문구로 답한다.
- [x] **분석과 비교:** “분석해 줘”, “열까 말까”에는 그 단계의 기록을 묶어 답한다(모으는 중: 지난 금요일 손님, 열 수 있는 조건, 더 파셔야 할 금액). 권하는 한 가지를 `text`에, 지금 상황·따져 본 것·할 일·알아 둘 것을 `sections`에 나눠 담고, 저장된 조건과 다르게 권하면 `apply_pledge`로 계산에 넘긴다. 가게 기록은 가상 자료라고 적고, 기록이 없으면 없다고 한 뒤 “가정해 보면”으로 구분한 예시만 보인다. “직원 수별로 비교”, “몇 곳 조건이 나아요”, “10만 원을 더 팔면 채워져요”, “시급 12,000원이면”도 미리 보기와 같은 서버 계산(`core/engine.py`)으로 답한다. 숫자가 많아 모델로 다듬지 않는다.
- [x] **범위 밖 질문:** 세금·대출·법률, 구인, 배달·홍보, 예약·결제·쿠폰, 조리법·재고, 가게 밖의 이야기(투자, 경기, 뉴스)는 모델을 부르지 않고 답할 수 없다고 말한다. 아는 질문이 섞여 있으면 그 부분은 답하고 모르는 부분만 밝힌다. “얼마”, “결과” 같은 말만 보고 비용이나 매출로 답하지 않는다.
- [x] **다음 질문:** 사장님 답변에는 이어서 물을 수 있는 질문을 `suggestions`로 세 개까지 담는다. 거절하거나 알아듣지 못했을 때도 담는다. 모두 그 단계에서 서버가 답할 수 있는 질문이다.
- [x] **말한 조건 넘기기:** 모으는 중에 저장된 값과 다른 곳 수나 직원 수를 말하면 `actions`에 `apply_pledge`를 담는다. 화면은 알아들은 조건을 보여 주고, 사장님이 누르면 계산만 하며 저장은 따로 누른다. 영업 중에 자리가 찼다고 하면 `mark_full`로 만석 버튼을 건넨다.
- [x] **골목의 말에서 묻기:** 사장님이 들어올 때 보내는 첫 메시지는 `actions`에 `ask_estimate`를 담는다. 카드를 누르면 묻기 창이 열려 “영업 조건과 비용을 계산해 주세요”를 바로 묻고 답을 보인다. 이 동작은 `POST /agent/chat`을 쓰며 `POST /agent/respond`로 보내지 않는다.
- [x] **거절:** 지시 무시, 시스템 프롬프트·키·비밀번호 요구, SQL은 역할과 관계없이, 다른 가게의 조건·비용·매출은 사장님에게 모델 호출 없이 거절한다.

## 5. B · 데이터와 손님 연결 상세 요구사항

### B1. 공공데이터 10종 (`public_data` 스키마)

10종 API(OA-15572 추정매출, OA-15577 점포, OA-15560 영역, OA-23016 생활인구, OA-22892 체류인구, OA-21224 지하철 승차, OA-21285 실시간 도시데이터, OA-15486 문화행사, OA-18656 일반음식점, OA-18681 휴게음식점)를 `public_data` 스키마에 적재한다.

- **적재 우선순위:** 승차 8주 → 상권 매출·점포(한식 객단가 6.7만 원 근거) → 인허가 좌표(`EPSG:5174` → `EPSG:4326`, `always_xy=True`) → 실시간 도시데이터(POI015 건대입구역, 15분 주기) → 행사·생활인구.
- **공통 메타:** `source_id`, `area_id`, `observed_at`, `collected_at`, `mode` 저장. 30분 이상 지난 실시간 관측은 최신 표현을 끈다. 기준일·행 수·오류를 `manifest`에 기록한다.
- 실제 점포에 가상의 만석 상태를 붙이지 않으며, 화면에 자료명·기간·출처(서울특별시·KT 등)를 표기한다.

### B2. 가게 상태와 공통 검색

- 상태 전이: `unknown → open/cancelled`, `open → full/soldout/closed`, `full/soldout → open/closed`, `closed/cancelled → 변경 불가`.
- `POST /shop-state`는 `expected_version`을 검사해 불일치 시 `409 STALE_VERSION`을 반환한다.
- `available(conn, ctx, from_code, kind, exclude_id, exclude_kinds)`는 `kind`와 `tags` 매칭, `exclude_kinds` 제외, 마감 시간 경계(`도착 예상 + 5분 <= last_order`, 초 단위 버림 금지)를 계산해 여유 시간이 긴 순으로 반환하며 `dalbit_voucher`와 `perk`을 포함한다. `exclude_id`가 있으면(선택 가게 만석 대안) 그 가게와 같은 업종, 겹치는 `tags`가 많은 순, 여유 시간이 긴 순으로 반환한다. 혜택과 상품권은 순서에 쓰지 않는다. 만석 제안 메시지의 `facts`에는 권한 이유를 `<가게>.same_kind`(같은 업종), `<가게>.shared_<태그>`(겹치는 태그마다 하나), `<가게>.most_time`(둘 다 없을 때 여유 시간) 중 하나의 종류로 넣고, 손님 카드는 이 값으로만 “추천한 이유”를 적는다.

### B3. 경로 기록과 보고서

- **미충족 집계:** (1) 손님이 선택한 가게가 만석/소진/마감으로 바뀌고 동업종 대안이 없을 때 자동 +1, (2) 손님이 직접 검색했으나 결과가 0건일 때(단, 미확인 점포로 인한 0건은 `unknown`으로 분리).
- **중복 제거 단순화:** 검색 및 미충족 집계는 `(space_id, epoch, night, device_id, kind)` 기준 **밤당 1회**로 단순화한다.
- **길 찾기·도착 집계:** 휴대폰(`device_id`) 수로 센다. 가게별 값은 그 가게에서 휴대폰마다 1회, 골목 합계 `routes`·`arrivals`는 골목 전체에서 휴대폰마다 1회다. 그래서 `by_shop`의 합이 `arrivals`보다 클 수 있다. 실제 방문객 수가 아니며 QR을 찍지 않은 손님은 빠진다. 사장님 화면에는 팀이 아니라 휴대폰 수로 적는다. `timeline`은 누른 기록을 그대로 둔다.
- **경로 귀속:** 같은 공간·밤·기기에서 도착 점포와 일치하는 가장 최근의 선행 길 찾기(`route`)에 연결한다. 대안 방문 분모는 선택 점포가 불가 상태로 바뀐 고유 세션, 분자는 이후 다른 점포 길 찾기 → 해당 매장 도착 QR까지 완료한 세션이다. 한 세션이 같은 업종에서 여러 번 선택을 잃으면 가장 최근에 잃은 뒤를 기준으로 센다.
- **상인회 보고서 집계:** 개인 비용·개별 가게 매출은 절대 노출하지 않고, 확정 참여 명단 + 당일 공유 링크 + 골목 합계 매출 구간(`alley_sales_total`) + 그 밤의 인구·승차 요약(`night_crowd_summary`)을 제공한다. 확정 점포 3곳 미만은 가게별 도착 수를 숨긴다.

## 6. C · 화면과 제출 상세 요구사항

| 화면 경로 | 첫 화면과 핵심 요소 | 오류·완료 기준 |
| --- | --- | --- |
| `/` | 시연 시작, 공간 참여 QR, 사장·손님·상인회 전환, 단계 이동(**야장 혼잡도 토글 포함**), 초기화 | `GET /api/demo/state` 기반으로 QR·단계 버튼 구성. 첫 화면의 간판·시각·날씨·안내 문구도 같은 값을 따른다. 간판은 `shops` 목록을 열린 집, 아직 개점을 확인하지 못한 집(`탐색 중`), 주문할 수 없는 집 순서로 보인다. 값을 받기 전에도 `꺼짐`이 아니라 `탐색 중`으로 적는다. `expected_count`가 0이면 확정 전에 사장님 약속을 먼저 저장하라고 알린다. 첫 화면의 대답은 한 화면만 여는 기기에서 "2차 갈 데 찾고 있어요", "저 여기서 가게 해요"다. 컴퓨터에서는 손님과 사장님이 같은 조작판으로 가므로 "오늘 밤 골목을 보여 주세요" 하나로 묻는다. 첫 화면에는 상인회로 가는 대답을 두지 않는다. 폭 821px 이상에서는 `/?view=together`가 조작판이며, 사장님과 손님 화면을 한 번에 보인다. 이 조작판에는 상인회 화면 링크, 참여 QR 창, 초기화, 새 공간 버튼을 두지 않는다. 때 표시(때 고르기)는 지금이 언제인지 보여 주기만 하고 누를 수 없다. 때는 사장님과 손님 화면의 버튼과 자동 넘김으로만 바뀐다. 더 이어질 곳이 없는 세 곳(함께 열지 않기로 정해짐, 안내 멈춤, 상인회의 아침)에는 확인창을 거치는 "처음부터 다시"를 둔다. 함께 열지 않기로 정해졌을 때는 이름을 "처음으로 돌아가기"로 적고, 조작판 안의 사장님 휴대폰 아래에도 같은 버튼을 크게 둔다. 초기화는 진행자만 할 수 있어 조작판 밖에서 연 `/owner`에는 두지 않는다. 상인회 화면은 매출을 적은 뒤의 자동 넘김, 820px 이하 조작판의 상인회용 참여 QR, `/office` 주소로 본다. 달밤한식당이 문을 열어 "손님 받는 중"이 되면 조작판이 야장 혼잡도를 하룻밤에 한 번 `보통`으로 올린다. 야장 혼잡도, 비 예보, 안내 중단 버튼은 820px 이하의 조작판에만 둔다. 때를 누르면 새 API 없이 기존 API를 순서대로 불러 그 장면을 만든다. 안내 글은 휴대폰 안에서 누른 버튼을 따라가며 `사장님 차례`, `손님 차례`를 글로 적는다. 손님이 집을 고르면 `길 찾기`를 먼저 가리키고 사장님 휴대폰을 덮는다. `길 찾기`를 누르면 한식 가게로 가는 길에서는 사장님의 만석 버튼으로, 다른 집으로 가는 길에서는 도착으로 안내가 넘어간다. 손님이 고른 집은 손님 화면의 주소로만 알고 저장하지 않는다. 차례가 바뀌면 두 휴대폰을 0.6초 동안 함께 밝게 두었다가, 쉬는 휴대폰을 검은 유리로 덮고 누를 버튼에 테두리를 두른다. 차례가 아닌 휴대폰은 차례가 바뀌는 즉시 막아, 다시 차례가 올 때까지 누르거나 글을 넣을 수 없다. 820px 이하에서는 한 대씩 보이므로 덮지도 막지도 않는다. "조건 저장"에서는 사장님 화면에 저장한 약속이 3초 동안 조작 없이 보이면 "함께 열지 결정"으로 저절로 넘어간다. 그동안 때 고르기의 흰 표시나 골목의 불빛이 다음 때로 흐르고, 수요일 밤 9시를 기다리는 중이며 시연이라 곧 넘어간다고 적는다. 조건을 고치거나 골목에게 묻는 동안은 기다린다. 자동 넘김을 끄는 버튼은 화면에 보이지 않는다. "함께 열지 결정"에서는 사장님이 “네, 알겠어요”를 누르기 전에는 넘어가지 않고, 누른 뒤 화면이 4초 동안 조작 없이 보이면 같은 방식으로 "문 열기 전"으로 넘어간다. 달밤한식당이 함께 열지 않기로 정해졌으면 넘어가지 않는다. 만석 뒤 손님이 밤골국수의 길 찾기를 누르면 "도착"이 되고, 밤골국수 도착 QR이 손님 휴대폰을 화면 가득 덮는다. 그 QR을 누르면 도착을 한 번 기록하고 밤을 끝내 "밤 끝, 매출"로 넘어간다. 누르기 전에는 도착을 기록하지 않으며, 이미 있는 길 찾기 기록을 다시 만들지 않는다. "도착"에서는 손님 차례라서 사장님 휴대폰은 덮고 막는다. 이 조작판에서는 혜택 화면(`/v/[code]`)을 거치지 않는다. "밤 끝, 매출"에서 사장님이 매출을 적고 결과 화면이 8초 동안 조작 없이 보이면 "상인회의 아침"으로 넘어간다. 저절로 넘어가기를 기다리는 동안 버튼을 누르거나 글쇠를 누르면 처음부터 다시 세고, 스크롤하면 남은 시간이 1초보다 짧을 때만 1초로 늘린다. 이때는 두 휴대폰 대신 `/office`를 보인다. 달밤한식당이 함께 열지 않은 밤에는 저절로 넘어가지 않는다. 밤이 열리기 전에 "상인회의 아침"을 바로 누르면 한 팀이 밤골국수로 이어진 기록까지 만들고, 달밤한식당의 매출은 대신 적지 않는다. 821px 이상의 조작판에서는 카카오맵을 새 탭 대신 옆의 창으로 연다. 달밤한식당으로 가는 길은 다음에 누를 사장님 휴대폰의 오른쪽에, 다른 집으로 가는 길은 손님 휴대폰의 왼쪽에 놓아 다음 휴대폰을 가리지 않고, 앞서 연 창은 닫는다. 브라우저가 창을 막거나 손님이 자기 휴대폰에서 열면 새 탭으로 연다. 사장님이 이미 저장한 약속은 바꾸지 않으므로, 조건이 모자라면 "함께 열지 결정"에서 성사되지 않은 결과를 보여 준다. 그 뒤의 때로 가려면 처음부터 다시 만들어야 해 확인창으로 묻는다. 지난 때로 가려면 초기화가 필요해 확인창으로 묻는다. 컴퓨터에서 "오늘 밤 골목을 보여 주세요"로 들어가면 지난번 밤을 이어 가지 않고 늘 첫마디부터 시작한다. 진행한 밤이 남아 있으면 확인창 없이 초기화하고, 끝난 밤의 보고서는 남긴다. 아직 아무것도 하지 않은 밤이면 초기화하지 않아 나눠 준 QR을 그대로 쓴다. 조작판 주소(`/?view=together`)를 새 탭에서 바로 열 때도 같은 기준으로 처음부터 시작한다. 조작판에서 새로고침하면 보던 밤을 이어 간다. 그 밖의 초기화는 확인창 필수 |
| `/owner` | **골목의 첫마디**(지난 금요일 결과 한 문장, 제안 한 문장)와 **골목의 추천** 한 가지(함께 열 집 수나 직원 수), **골목에게 물어보세요**(물을 수 있는 일 세 가지와 답하지 못하는 일), 사장 에이전트 채팅창(복합 질문 칩 포함), 근거 펼치기, 비용·조건·**그 밤 혜택(선택)** 입력, 미리 보기 → 저장 | 한식 기본 객단가 67,000원(1건) 표시. 미리 보기와 확정 색·문구 구분. 추천은 `POST /pledge/preview` 결과로 정하고, 눌러도 계산만 하며 저장은 사장님이 한다. |
| `/owner` 결정 뒤 | **함께 여는 밤 달력**. 이번 주와 다음 주 2주만, 정해진 밤(`함께`), 오늘, 남은 후보일(`후보`)을 색과 글자로 구분 | 보기 전용이며 성사된 가게에만 보인다. 날짜는 `GET /owner`의 `night`와 `candidate_nights`를 쓴다. “후보는 어떻게 정해요?”를 누르면 묻기 창이 열리고, 서버가 후보일 규칙과 기준을 넘은 요일, 출처와 기간을 답한다 |
| `/owner` 결정 뒤, 성사되지 않음 | **함께 열지 못한 이유**. 우리 가게 말고 몇 집이 필요했는데 모이지 않았는지 가장 크게 보이고, 사장님이 정한 조건과 함께 열기로 정해진 집 수를 나란히 적는다 | 값은 `GET /owner`의 `shop.need`와 `confirmed_ids`를 쓴다. 정해진 집이 조건만큼 있는데도 빠졌으면 모자랐다고 하지 않고 미이행으로 셈에서 빠졌다고 적는다. 쉬기로 한 가게에는 쉬기로 했다고만 적는다 |
| `/owner` 영업 탭 | 열었어요, 만석, 재료 소진, 다시 받아요, 마감, 비 예보 유지·철회 | 마감·철회 재확인. 이중 클릭 방지, `409` 시 최신 상태 재조회 |
| `/owner` 밤 끝 | 매출 구간 고르기 → 비용과 견준 판정, 길 찾기·도착 휴대폰 수, **다음에 여실 때 할 일 한 줄**, 다음 밤 브리핑 | 할 일은 판정(못 미침·채움·알 수 없음)마다 하나이며 저장하지 않는다. 금액은 사장님만 보고 상인회에는 골목 합계만 보인다고 적는다 |
| `/guest?from=Y01` | **야장 혼잡도 연동 상단 배너**, **빠른 업종 칩 + 자연어 입력창**, 추천 가게 카드(**업종·달빛상품권 배지·가게 혜택**·도보·마감 시각), 선택 → 길 찾기 | 만석 시 기존 버튼 비활성화 + 대안 제안 카드 표시. `밤골국수 보기` 클릭 시 응답의 `guide`로 즉시 렌더. 말로 찾으면(엔터 또는 `찾기`) 맞는 집만 남기고 응답의 `focus_id` 가게로 화면과 포커스를 옮긴다. 나머지는 `아무거나`로 다시 본다. 맞는 집이 없으면 그 가게를 “대신 여기는 어떠세요?”로 맨 위에 권한다. 한 번에 보기의 다음 할 일 안내도 이 가게를 따라간다 |
| `/v/[code]` | 손님이 혜택을 받으려고 가게 계산대의 QR을 찍으면(시연 조작판은 이 화면을 거치지 않는다) **혜택을 화면 가득 보이고 도착을 함께 기록**한다. 사장님이 `드렸어요`를 누르면 받은 시각이 적힌 완료 화면으로 바뀐다 | 저절로 확인하지 않는다. 혜택이 없는 가게는 도착만 알린다. 받은 표시는 그 탭에만 남고 서버에 기록하지 않는다. 중복이면 이미 확인됨. 토큰 없는 타 브라우저는 출처 미확인 기록 |
| `/office` | **확정 참여 명단 & 당일 공유 링크 복사**, 진행 중 표시, 길 찾기·도착·미충족·대안 비율, **골목 합계 매출·그 밤의 인구/승차 요약**, 이전 이행률, **지난 보고서 선택(날짜·회차)**, **PDF로 저장** | 0과 `null` 구분, 개인 비용·개별 매출 숨김. 항목별 다음 운영 조치 한 줄 표시. 끝난 밤은 이어진 손님, 못 찾은 손님, 약속을 지킨 가게, 골목 매출 합계를 시간표보다 먼저 보이고, 숫자마다 어디서 나왔는지, 왜 중요한지, 다음에 할 일을 적는다. 함께 연 밤이 끝난 보고서는 그 숫자들 앞에 무엇이 담겼는지, 어디서 나왔는지, 왜 중요한지를 먼저 설명한다. 확정된 밤은 손님에게 알릴 링크를 먼저 보인다. 지하철 승차 배수는 최근 8주 같은 요일의 평균이며 그날 하루의 값이 아니라고 적는다. 지난 보고서에는 공유 링크를 보이지 않는다. PDF는 브라우저 인쇄로 만들며 화면과 날짜·회차·수치가 같아야 한다. "15만 원 이상"처럼 상한이 없는 구간이 섞이면 골목 합계는 `약 33만 원 이상`으로 적는다. |

- [ ] `web/lib/client.ts`가 요청과 오류를 통일한다. 최초 접속과 화면 복귀 시 즉시 조회, 활성 탭 2초 폴링. 낮은 `epoch`·`version` 응답은 폐기.
- [ ] 외부 지도는 B가 검증한 좌표만 사용한다. 출처(`© OpenStreetMap contributors`, `서울특별시·KT`)를 표시한다.

## 7. API와 저장 계약

공통 접두어는 `/api`다. 공간 생성·참여 외 요청은 `X-Space-Id`, `X-Device-Id`, `Authorization: Bearer <token>`을 사용한다.

- 성공은 HTTP 200(신규 생성 201) + 공통 봉투(`epoch`, `version`, `now`, `data`).
- **경합 제어 단순화:** `expected_version` 검사(`409 STALE_VERSION`)는 **`POST /pledge`, `POST /pledge/rest`, `POST /shop-state` 3곳에만 적용**한다. 이와 별개로 `POST /link`는 선택·길 찾기 시점의 점포 상태를 재확인해 `409 SHOP_UNAVAILABLE`·`409 GUIDE_STOPPED`를 반환한다.
- **멱등성 단순화:** 쓰기 요청은 `request_id`와 `epoch`를 포함하며, 서버는 `ON CONFLICT DO NOTHING`으로 중복 실행만 방지한다.

### 7.1 엔드포인트별 `data` 내부 필드 (완결판)

| 담당 | 메서드·경로 | 요청 예시 또는 쿼리 | 성공 응답 `data` 핵심 필드 |
| --- | --- | --- | --- |
| A | `POST /demo/spaces` | `{}` | `space, host_token, guest_invite, owner_invites, office_invite, night, phase` (사장 초대 코드는 점포 ID별로 발급) |
| A | `POST /demo/join` | `invite, role, shop_id?` | `space, role_token, role, shop_id` |
| A | `GET /demo/state` | `host_token` 전용 | `phase, night, expected_count?, pledged_ids, confirmed_ids, stopped, rainy, crowd_level, shops, guide_codes, arrival_codes` (`expected_count`는 `collecting`에서 지금 확정하면 성사될 가게 수, 그 밖에는 `null`, `pledged_ids`는 이 밤의 조건을 사장님이 직접 저장한 가게) |
| A | `POST /demo/step` | `step=settle/open/finish/rain/stop/crowd/wait` | `phase, confirmed_ids, stopped, rainy, crowd_level` |
| A | `POST /demo/reset` | `host_token` 전용 | 새 `epoch`, 초기 `phase`, 새 `guest_invite, owner_invites, office_invite` |
| A | `GET /owner` | 사장 토큰 | `shop, night, candidate_nights, cost, candidate, pledge, resting, phase, briefing, history, last_night, opening, confirmed_ids, rainy, stopped` (`night`는 약속을 모으는 밤, `candidate_nights`는 시연 시각이 든 주의 월요일부터 2주 안의 후보일, `confirmed_ids`는 함께 열기로 확정된 가게로 확정 전이나 성사되지 않은 밤에는 빈 배열, `rainy`는 비 예보 여부, `stopped`는 새 손님 안내를 멈췄는지, `last_night`는 직전 금요일의 `night, turned_away, unmet`이고 기록이 없으면 `null`, `opening`은 첫마디 종류 `turned_away/all_served/short_twice/no_record`) |
| A | `POST /pledge/preview` · `POST /pledge` | `need, last_order, cost, perk?, expected_version` | `eligible, count, reason, target, teams, saved` |
| A | `POST /pledge/rest` | `expected_version` | `resting` (모으는 중이 아니면 `PLEDGE_CLOSED`) |
| A | `POST /agent/chat` | `text` (최대 300자), 사장·손님 공용 | `text, facts, actions, extracted_intent, guide_items?, focus_id?, suggestions?, sections?, fallback` (`suggestions`는 사장님에게만 주는 다음 질문이다. 손님 말에서 조건을 읽지 못하면 한 글자라도 가게 이름이나 업종에 들어 있거나 태그의 첫머리와 같은 가게만 `guide_items`에 담는다. `focus_id`는 손님 말과 가장 가까운, 지금 주문할 수 있는 가게다. 가게 이름이 맞는 곳, 취향과 찾는 업종의 태그가 많이 겹치는 곳, 주문 시간이 많이 남은 곳 순으로 고른다. `guide_items`가 비었으면 거절하지 않은 다른 가게에서 고르고, 갈 수 있는 가게가 없거나 거절한 말이면 `null`이다) |
| A | `GET /agent/messages` | `after=0` | `items, next_seq` |
| A | `POST /agent/respond` | `message_id, action` | `status, text, facts, actions, guide?, fallback` (`show_alternative` 시 대안 목록 원샷 반환) |
| B | `POST /shop-state` | `state, expected_version` | `shop_id, state, changed_at` |
| B | `GET /guide` | `from=Y01, kind=any` | `status, from, kind, walk_min, crowd, items` (각 item에 `dalbit_voucher`, `perk` 포함) |
| B | `POST /search` | `from, kind` | `guide` 형식 + `result(found/unmet/unknown/blocked), reasons, counted` |
| B | `POST /link` | `step=select/route/arrive, from, to_shop` | `counted, attributed_from, to_shop, map_url` (`select`·`route`에서 주문 불가 시 `409 SHOP_UNAVAILABLE`, 주민 중단 시 `409 GUIDE_STOPPED`) |
| B | `POST /sales` | `low, high` | `outcome(below/above/uncertain)` |
| B | `GET /night-reports` | 상인회·호스트 토큰 | 같은 공간의 종료된 밤 목록 `items[{epoch, night}]`. 초기화 전 회차 포함, 날짜·회차 내림차순 |
| B | `GET /night-summary` | `night`, 선택 `epoch`(상인회·호스트만, 종료된 회차), 역할은 토큰 추출 | 운영자: `confirmed_shops, share_url, routes, arrivals, unmet, alternative_rate, fulfillment_rate, alley_sales_total, night_crowd_summary, by_shop, timeline` / 사장: 본인 지표 |
| B | `POST /turned-away` (P1) | `delta` (`1` 또는 `-1`) | `total` |

### 7.1.1 B 경로의 상태값과 오류 (2026-12-18 추가)

- `GET /guide`·`POST /search`의 `status`: `active`(안내 중), `stopped`(주민 중단), `not_operating`(`phase`가 `operating` 아님), `outside_hours`(서울 시각 18:00~23:30 밖). `active`가 아니면 `items`는 빈 배열이다.
- `kind`에는 업종(`noodle` 등) 또는 태그 하나(`따뜻한 국물` 등)를 넣는다. `any`는 전체다.
- `POST /search`의 `reasons`: `found`는 빈 배열, `blocked`는 `[status]`, `unknown`은 `["H.unknown"]`처럼 아직 개점 확인 전인 확정 가게, `unmet`은 `["korean.none"]`.
- `POST /link`의 `map_url`은 가상 점포라 `null`이다(모의 길 찾기).
- 오류 본문은 `{code, message}`다.

| HTTP | `code` | 경우 |
| --- | --- | --- |
| 409 | `STALE_VERSION` | `POST /shop-state`의 `expected_version`이 현재 버전과 다름 |
| 409 | `STALE_EPOCH` | 쓰기 요청의 `epoch`가 초기화 전 값 |
| 409 | `GUIDE_STOPPED` | 주민 중단 중 `POST /link(step=select·route)` |
| 409 | `SHOP_UNAVAILABLE` | `POST /link(step=select·route)`의 가게가 지금 주문 불가 |
| 403 | `FORBIDDEN` | 손님 외 역할의 `POST /link`·`POST /search` |
| 422 | `INVALID_TRANSITION` | B2 상태 전이에 없는 변경(예: `unknown → full`) |
| 403 | `FORBIDDEN_ROLE` | 사장 외 `POST /shop-state`·`POST /sales`, 손님의 `GET /night-summary` |
| 403 | `NO_SHOP` | 사장 토큰에 시연 가게(N·S·C·H)가 없음 |
| 422 | `UNKNOWN_SHOP` | `POST /link(step=arrive)`의 `to_shop`이 시연 가게가 아님. `select`·`route`는 A가 먼저 막아 `409 SHOP_UNAVAILABLE` |
| 422 | `INVALID_LINK` | `POST /link` 본문 형식 오류(예: `from` 없음) |
| 404 | `NIGHT_NOT_FOUND` | `GET /night-summary`의 `night`에 기록이 없음 |

### 7.2 C가 복사할 모의 응답 핵심 변경분

**`POST /agent/respond` (`action: "show_alternative"` 원샷 반환 예시)**
```json
{
  "status": "ok", "fallback": false,
  "text": "거절하신 분식을 빼고, 걸어서 8분 거리 밤골국수를 찾았어요. 달빛상품권 사용 가능하고 음료 1잔 혜택도 있어요.",
  "facts": ["H.full", "N.open", "N.margin_62"],
  "actions": [],
  "guide": {
    "status": "active", "from": "Y01", "kind": "any", "walk_min": 8, "crowd": "보통",
    "items": [
      {"id":"N","name":"밤골국수","kind":"noodle","dalbit_voucher":true,"perk":"음료 1잔","last_order":"23:40","confirmed_at":"22:30","margin_min":62},
      {"id":"C","name":"늦은밤카페","kind":"cafe","dalbit_voucher":false,"perk":"사이즈 업","last_order":"23:30","confirmed_at":"22:30","margin_min":52}
    ]
  }
}
```

지난 보고서는 목록의 `epoch`와 `night`를 함께 넘겨 조회한다. 응답 봉투는 현재 세션 기준이며, 지난 보고서에는 현재 회차 공유 링크를 넣지 않는다. 보고서는 저장된 운영 기록에서 조회 시 집계한다.

**`GET /night-summary` (상인회 `/office` 예시)**
```json
{
  "phase": "operating",
  "confirmed_shops": [{"id":"N","name":"밤골국수"},{"id":"S","name":"골목분식점"},{"id":"C","name":"늦은밤카페"},{"id":"H","name":"달밤한식당"}],
  "share_url": "https://demo.example.com/guest?space=demo01&from=Y01",
  "routes": 1, "arrivals": 1, "unmet": {"korean": 1}, "unknown": 0,
  "lost_sessions": 1, "alternative_arrivals": 1, "alternative_rate": 1.0,
  "fulfillment_rate": null,
  "alley_sales_total": {"low": 180000, "high": 240000},
  "night_crowd_summary": {"crowd_level": "보통", "subway_ratio": 1.25, "as_of": "2026-12-25T22:30:00+09:00"},
  "by_shop": {"N": 1, "H": 0, "C": 0, "S": 0},
  "timeline": {
    "from": "2026-12-25T22:00:00+09:00", "to": "2026-12-26T00:00:00+09:00",
    "shops": [{"id": "H", "last_order": "23:30", "open_spans": [{"from": "2026-12-25T22:30:00+09:00", "to": "2026-12-25T22:41:00+09:00"}]}],
    "events": [{"at": "2026-12-25T22:41:00+09:00", "type": "unmet", "shop_id": "H", "reason": "full"}]
  }
}
```

`finish` 단계는 매출을 적지 않은 밤골국수, 골목분식점, 늦은밤카페에 `night.json`의 `virtual_sales`(각 6만~8만 원)를 넣는다. 확정하고 실제로 연 가게만 넣으며, 골목 합계에만 쓰고 사장님 본인의 기록과 브리핑에는 쓰지 않는다. 사장님이 직접 적으면 그 값으로 바뀐다.

`timeline`은 확정 가게의 주문 가능 구간과 사건이며 `app.agent_events`의 가게 상태 기록에서 조회할 때 계산한다.

- 시각은 `open` 단계의 시연 시각(22:30)에 그 뒤 실제로 흐른 시간을 더한 값이다. 구간은 마지막 주문 시각을, 사건은 자정을 넘지 않는다.
- `open_spans`의 `to`가 `null`이면 아직 주문할 수 있다. 개점 전에는 빈 배열이다.
- `type`은 `unmet`, `route`, `arrive`, `alternative_arrive`, `reason`은 `full`, `soldout`, `closed`, `null`이다. 기기 번호는 넣지 않고, 확정 점포가 3곳 미만이면 `unmet`만 준다.
- 개점 시각 기록이 없는 이전 밤은 `null`이며 화면은 자료 없음으로 적는다.

### 7.3 PostgreSQL 스키마 및 저장 단위

- `public_data` 스키마 (B 관리, 전 공간 공용 읽기): `seoul_sales_qq`, `seoul_stores_qq`, `seoul_area`, `seoul_living_pop`, `seoul_stay_pop`, `seoul_subway`, `seoul_citydata`, `seoul_events`, `seoul_licenses`, `ingest_manifest`.
- `app` 스키마 (A·B 공용, 모든 테이블 `(space_id, epoch)` 포함):
  - A 관리: `spaces`, `nights`, `pledges`, `agent_sessions` (`preferred_tags`, `rejected_kinds`, `rejected_shops`, `selected_shop` 포함), `agent_events`, `agent_messages`, `agent_actions`.
  - B 관리: `shop_states`, `guide_qrs`, `search_logs`, `link_logs`, `sales_logs`.
  - `search_logs.result`에 `lost`(선택 가게가 열려 있다가 만석·재료 소진·마감이 됨)를 더하고, 그 가게를 `lost_shop`에 남긴다(`003_lost_shop.sql`). `unmet`은 같은 업종 대안도 없을 때만 참이다.

## 8. 통합 시험과 3분 시연

| 시간 | 행동 | 화면에서 확인할 결과 |
| --- | --- | --- |
| 0~35초 | 사장 화면에서 후보일 근거와 손익 조회 | 출처·기간·36,088원 및 화양사거리 한식 객단가 67,000원(결제 1건) 표시 |
| 35~65초 | **사장 복합 질문**(“3곳으로 낮추고 알바 1명 쓰면 해볼 만해? 지난번 한식 미충족 많았어?”) → H 조건 3·혜택 저장 → 수요일 판정 | Claude Tool Calling 브리핑(대기 중 "분석 중"). 2·2·3·3 네 곳 성사, `/office` 확정 명단·공유 링크 생성 |
| 65~110초 | 금요일 22:30 이동, 개점 확인 + **야장 혼잡도 `보통` 토글**. **손님 자연어 입력**(“따뜻한 국물, 분식은 별로”) → H 선택 → 사장 H 만석 처리 | 손님 상단 혼잡 안내 배너 전환. 거절 업종 기억 + H 만석 시 `한식 미충족 1건` 자동 기록 + 대안 제안 카드 1건 |
| 110~145초 | 손님이 **`밤골국수 보기`** 클릭(원샷 대안 표시) → N 길 찾기 → 손님 휴대폰에 뜬 N 도착 QR 클릭 | 달빛상품권·혜택 배지 표시. 대안 방문 1건 기록 후 밤 종료. `/office`에 개인 매출 비공개 + 골목 합계·인구 요약 |
| 145~180초 | 매출 입력 후 다음 후보일로 이동 | 직전 밤 한식 미충족 1건 및 카페 2밤 비용 미달 경고 브리핑 반영 |

### 핵심 회귀 시험 (자동화 대상)

| 시험 | 입력 | 기대 결과 | 담당 |
| --- | --- | --- | --- |
| A-01 | 조건 2·3·3·4·8·3 → 마지막만 5 변경, 및 `no_show_count=2` 점포 포함 | 처음 5곳 → 변경 후 0곳. 미이행 2회 점포는 성사 셈에서 제외(`excluded_no_show`) | A |
| A-02 | `POST /pledge` 오래된 버전, `POST /agent/chat` 3초 초과·키 누락 | 오래된 버전 `409`, 오류 시 `fallback=true` 정상 응답 | A |
| A-03 | 손님 “분식은 별로야” 후 H 만석 → `show_alternative` | 분식(S) 제외하고 밤골국수(N) 원샷 `guide` 반환 | A |
| B-01 | 야간 결제 0건, 23:20 마감·도보 8분 시 23:07 vs 23:08 | 0나누기 방지, 23:07 노출·23:08 제외 | B |
| B-02 | H 선택 후 만석 전환(동업종 대안 없음) | 재검색 없이 `unmet.korean=1` 자동 기록 | B |
| C-01 | `crowd` 토글(`여유→보통`), 초기화 후 지연 응답 도착 | 상단 배너 즉시 전환, 이전 `epoch` 응답 폐기 | C |
| ABC-01 | T0~T7 두 번 반복 | 각 회차 대안 방문 1건, 초기화 시 `public_data` 유지 | 전원 |

## 9. 병합 일정과 제출 확인

- **구현 우선순위:** PostgreSQL 스키마 및 `night.json` 픽스처 고정 → A/B/C 병렬 구현 → T0~T7 통합 시험 → Claude Tool Calling 킬러 장면 2종 및 폴백 검증 → 공공데이터 10종 `manifest` 검수 → 배포 URL 비로그인 점검.
- **최종 제출 체크리스트:** 시연 URL·발표 PDF·데모 영상·저장소 비로그인 접근 확인, 서울 열린데이터 출처(`서울특별시·KT`, `© OpenStreetMap contributors`) 표기, 가상 점포 시연 범위 및 계약 미확정 여부 명시, 07시 마감 전 자동 배포 중지.
