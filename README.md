# 말하는 밤골목 (Talking Night Street)

> 야장에서 주문하지 못한 손님을, 영업을 확인한 화양사거리 이웃 가게로 연결합니다.
> 사장 에이전트는 골목의 공동 영업(공급)을 조율하고, 손님 에이전트는 자연어 요청을 주문 가능한 가게(수요)로 이어 줍니다.

2026 서울 야간경제 활성화 해커톤 (Dopamine Seoul 24) · 주제 01 골목 연결 · 팀 킴초이죽순

| 제출물 | 링크 |
|-|-|
| 시연 URL (로그인 없음) | TODO |
| 데모 영상 | TODO |
| 발표자료 | `docs/` (TODO) |

## 구조

```
.
├─ docker-compose.yml   # PostgreSQL 16
├─ .env.example
├─ AGENTS.md           # 공통 작업 지침 (Codex, Claude Code)
├─ CLAUDE.md           # @AGENTS.md 참조
├─ docs/PRD.md         # 최신 요구사항 (작업 기준)
├─ docs/3_prd_v2_2.md  # 최초 원본 (수정하지 않음)
└─ demo/
   ├─ api/main.py       # FastAPI 진입점 (A)
   ├─ api/ops/          # 가게 상태·안내·경로·보고서 (B)
   ├─ api/collect/      # 서울 열린데이터 수집 (B)
   ├─ core/             # 공간·판정 엔진·공통 포트 (A)
   ├─ agent/            # 사장/손님 LangGraph (A)
   ├─ fixtures/night.json  # 세 명 공통 고정 시연 데이터 (PRD 3.1)
   ├─ data/             # manifest (B)
   ├─ tests/
   └─ web/              # Next.js App Router (C)
```

## 화면

![사장님, QR, 손님을 나란히 본 화면](docs/images/screens/both.jpg)

| 사장님 | 손님 | 가는 길에 만석 |
|-|-|-|
| <img src="docs/images/screens/owner-hello.jpg" width="220" alt="골목이 사장님에게 먼저 말을 거는 화면"> | <img src="docs/images/screens/guest-search.jpg" width="220" alt="손님이 말로 가게를 찾은 화면"> | <img src="docs/images/screens/guest-full.jpg" width="220" alt="한식집이 만석이라 국수집을 권하는 화면"> |

화면만 보려면 서버와 데이터베이스가 필요 없습니다.

```bash
cd demo/web
cp .env.example .env.local
npm ci && npm run dev
# http://localhost:3000
```

지금 화면은 가상 자료와 정해 둔 규칙으로 움직이며 API에 아직 이어지지 않았습니다.

| 읽을 문서 | 내용 |
|-|-|
| [docs/screens.md](docs/screens.md) | 화면 설명, 시연 순서, 실제로 되는 것과 가상인 것 |
| [demo/web/README.md](demo/web/README.md) | 화면 코드 구조, 서버에 잇는 곳 |
| [docs/design-system.md](docs/design-system.md) | 색, 글자, 부품, 움직임 규칙 |
| [docs/data-sources.md](docs/data-sources.md) | 발표 숫자의 출처 |
| [docs/worklog.md](docs/worklog.md) | 작업 기록과 주요 결정 |

`demo/*.html`은 옮기기 전 원본이고, `demo/archive/`와 `apps/web/`은 이전 작업입니다.

## 실행

```bash
cp .env.example .env              # 키 입력 (.env는 커밋 금지)
docker compose up -d postgres

cd demo
python -m venv .venv && source .venv/bin/activate
python -m pip install -r requirements.txt
python -m pytest -q
python -m uvicorn api.main:app --port 8000 --env-file ../.env

# 다른 터미널
cd demo/web
cp .env.example .env.local
npm ci && npm run dev
```

기준 환경: Python 3.11, Node 22, PostgreSQL 16

## 독립 개발과 검증

FastAPI의 `/docs`와 `/openapi.json`에서 PRD 7.1 계약을 확인한다. `demo/core/schemas.py`가 요청·응답 모델이며 `demo/fixtures/api.json`은 18개 경로별 요청 본문과 성공 응답 예시다. `GET /night-summary?night=2026-12-25`처럼 쿼리는 별도로 전달한다. 생성과 참여 외에는 `X-Space-Id: demo01`, `X-Device-Id: test`, `Authorization: Bearer mock`을 사용한다.

현재 라우터는 헤더 형식과 요청 스키마를 검사하고 경로별 고정 응답을 반환한다. 토큰 인증, 역할별 조회, 상태 전이, 버전 충돌, 집계, Claude 답변 생성은 담당자가 구현한다. 각 예시는 서로 다른 시점의 독립된 스냅샷이다. 실제 데이터로 공개 배포하지 않는다.

- A는 `demo/agent/router.py`와 `demo/core/`에서 작업한다. `owner_graph.build`와 `guest_graph.build`에 `FakeStoreReader()`와 처리 함수를 주입한다. demo에서 `python -m pytest -q tests/test_agent_graph.py`로 확인한다.
- B는 demo에서 `python -m uvicorn api.ops.router:router --port 8001`로 접두어 없이 실행하거나 `tests/test_ops_scaffold.py`처럼 별도 앱에 등록한다. `FakeNight()`를 NightPort로 사용한다. 운영 함수는 호출자가 넘긴 트랜잭션을 커밋하지 않는다.
- C는 demo/web에서 `npm ci` 후 `npm run dev`로 시작한다. 기본 mock 모드는 DB와 서버 없이 동작한다. `NEXT_PUBLIC_API_MODE=http` 변경 후 재시작하면 FastAPI로 연결된다. `npx next typegen` 후 `npx tsc --noEmit`으로 검사한다.

### PostgreSQL

기본 주소는 `127.0.0.1:55432`다. 변경 시 루트 .env의 POSTGRES_PORT와 DATABASE_URL을 함께 맞춘다. 빈 볼륨에서는 001_app.sql → 002_ops.sql → 003_lost_shop.sql 순으로 실행된다. 기존 볼륨은 루트에서 아래 명령으로 누락된 테이블을 생성한다. 기존 테이블 열 변경은 별도 마이그레이션으로 관리한다.

```sh
docker compose exec -T postgres psql -U night -d night -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/001_app.sql -f /docker-entrypoint-initdb.d/002_ops.sql -f /docker-entrypoint-initdb.d/003_lost_shop.sql
```

### 선택 테스트 (PowerShell, demo 폴더)

```powershell
$env:TEST_DATABASE_URL="postgresql://night:night@127.0.0.1:55432/night"
python -m pytest -q
# 루트 .env에 AGENT_MODE=claude, ANTHROPIC_API_KEY, ANTHROPIC_MODEL 설정 후 유료 요청 1회
$env:RUN_CLAUDE_TEST="1"
python -m pytest -q tests/test_agent_claude.py -k live
Remove-Item Env:RUN_CLAUDE_TEST
```

기본 테스트는 외부 API를 호출하지 않는다. DB 테스트는 TEST_DATABASE_URL 설정 시 실행하고 변경을 롤백한다. Claude 키와 모델이 없으면 서버 어댑터가 고정 문구와 fallback=true를 반환한다. 키는 웹 환경변수에 넣지 않는다.

## 역할과 브랜치

| 담당 | 브랜치 | 수정 범위 |
|-|-|-|
| A · 나경 | `feat/agent` | `demo/agent/`, `demo/core/`, `demo/api/main.py` |
| B · 태순 | `feat/ops` | `demo/api/ops/`, `demo/api/collect/`, `demo/data/` |
| C · 정민 | `feat/web` | `demo/web/` |

담당 범위, 브랜치, 공통 계약, 테스트, 커밋, PR 규칙은 [AGENTS.md](AGENTS.md)에 있다.

## 사용 데이터

| 데이터 | 출처 | 수집 기간 | 사용처 |
|-|-|-|-|
| 행정동별 지하철 총 승차 승객수 (OA-21224) | 서울 열린데이터광장 | 2026-03-01~12-12 화양동 283일 | 함께 여는 밤 후보(금·토 밤 배수) |
| 상권분석서비스 추정매출·점포 (OA-15572, OA-15577) | 서울 열린데이터광장 | 2025년 1분기~2026년 2분기 화양사거리 | 한식 밤 결제 1건 금액(약 6.7만 원), 가게당 매출 |
| 상권분석서비스 영역 (OA-15560) | 서울 열린데이터광장 | 2026-12-18 기준 1,650곳 | 골목 중심 좌표(인허가 200m 기준). 서울 상권 지도 연결은 아직 |
| 광진구 일반·휴게음식점 인허가 (OA-18656, OA-18681) | 서울 열린데이터광장 | 2026-12-18 기준, 골목 중심 200m 영업 중 106곳·23곳 | 모집 대상 가게 목록 (시연 점포와 분리). 적재·조회 함수까지, 화면 경로는 합의 대기 |
| 실시간 도시데이터 (OA-21285) | 서울특별시·KT | POI015 건대입구역, 받을 때마다 저장 | 야장 쪽 혼잡도 |
| 문화행사 정보 (OA-15486) | 서울 열린데이터광장 | 2026-12-18~12-31, 건대입구역 1km | 근처 하루짜리 행사 확인 |
| [내국인] 행정동별 생활인구 (OA-23016) | 서울특별시·KT | 2026-06-01~07-31 화양동 61일 (API는 최근 2개월만 제공) | 그 밤의 기록, 요일 비교 (적재만, 화면 연결 전) |
| [내국인] 체류인구 250m (OA-22892) | 서울특별시·KT | 2026-12-12 화양동 18~23시 | 골목 단위 기준선 (적재만, 화면 연결 전) |

수집 명령과 실제 적재 기록은 [`demo/data/manifest.json`](demo/data/manifest.json)과 [데이터 출처](docs/data-sources.md) 9장에 있습니다.

지도: © OpenStreetMap contributors · 실시간 도시데이터: 서울특별시·KT
시연 점포(국수집·분식집·카페·한식집)는 가상 점포이며 실제 점포와 무관합니다.

## 개발 기록

- `pre-hackathon` 태그: 본선 시작(12/18 15:00) 전 준비분
- 본선 개발: 2026-12-18 15:00 ~ 12-19 07:00 (07:00 이후 커밋·배포 없음)
