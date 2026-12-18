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
cd apps/web
cp .env.example .env.local
npm ci && npm run dev
# http://localhost:3000
```

기본은 가상 서버(mock)로 움직입니다. `.env.local`에서 `NEXT_PUBLIC_API_MODE=http`로 바꾸면 FastAPI에 이어집니다.

| 읽을 문서 | 내용 |
|-|-|
| [docs/screens.md](docs/screens.md) | 화면 설명, 시연 순서, 실제로 되는 것과 가상인 것 |
| [apps/web/README.md](apps/web/README.md) | 화면 코드 구조, 환경 변수, 서버에 잇는 법 |
| [docs/design-system.md](docs/design-system.md) | 색, 글자, 부품, 움직임 규칙 |
| [docs/worklog.md](docs/worklog.md) | 작업 기록과 주요 결정 |

`demo/*.html`과 `demo/web/`은 옮기기 전 목업이고, `demo/archive/`는 이전 작업입니다.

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
cd apps/web
cp .env.example .env.local
# .env.local에서 NEXT_PUBLIC_API_MODE=http 로 바꾼 뒤 빌드한다 (NEXT_PUBLIC_ 값은 빌드할 때 고정된다)
npm ci && npm run build && npm start
```

휴대폰 같은 다른 기기로 시연하려면 서버를 `--host 0.0.0.0`으로 띄우고, 루트 `.env`의 `CORS_ORIGINS`에 웹 주소(예: `http://192.168.0.10:3000`)를 더하고, `apps/web/.env.local`의 `NEXT_PUBLIC_API_BASE`를 `http://192.168.0.10:8000/api`로 바꿔 다시 빌드합니다. 조작판도 `http://192.168.0.10:3000`으로 열어야 QR에 휴대폰이 닿는 주소가 들어갑니다. 카카오맵 키를 쓰면 Kakao Developers의 Web 도메인에 이 주소도 등록합니다. http 주소에서는 브라우저가 클립보드를 막아 주소 복사가 안 될 수 있으니 QR을 찍습니다.

기준 환경: Python 3.11, Node 22, PostgreSQL 16

## 독립 개발과 검증

FastAPI의 `/docs`와 `/openapi.json`에서 PRD 7.1 계약을 확인한다. `demo/core/schemas.py`가 요청·응답 모델이며 `demo/fixtures/api.json`은 20개 경로별 요청 본문과 성공 응답 예시다. 웹 mock 모드의 토큰은 실제 API에서 사용할 수 없다.

### A API 시연 순서

1. 루트 .env에 DATABASE_URL을 설정한다. 로컬에서 외부 호출 없이 시연하려면 AGENT_MODE=template을 사용한다.
2. `POST /api/demo/spaces`에 빈 JSON 객체를 보낸다. 호스트만 host_token과 초대 코드 전체를 보관한다.
3. `POST /api/demo/join`에 invite와 role을 보낸다. 사장은 owner_invites에서 본인 점포 코드를 골라 shop_id도 함께 보낸다. 참여 시점부터 기기별로 고유한 X-Device-Id를 유지한다.
4. 이후 X-Space-Id에는 응답의 space를, Authorization에는 Bearer와 host_token 또는 role_token을 넣는다. 쓰기에는 매번 새 request_id와 현재 epoch를 보낸다.
5. H 사장이 GET /api/owner로 읽은 version을 expected_version에 넣고 need를 3으로 변경해 /api/pledge/preview와 /api/pledge를 호출한다. 호스트가 /api/demo/step에서 settle, open, crowd 순서로 진행한다. reset 후에는 새 초대 코드로 다시 참여한다.

### A·B·C 통합

- B의 `api/ops/deps.py`가 있으면 FastAPI가 운영 라우터에 인증된 세션을 주입한다. 기존 DB는 B의 `003_lost_shop.sql`까지 적용한다. B 코드가 없으면 운영 API는 고정 응답을 사용하고 통합 시험은 건너뛴다.
- C는 공간 생성·초기화 응답에서 손님용 `guest_invite`, 사장용 `owner_invites[shop_id]`, 상인회용 `office_invite`를 구분한다. 호스트가 아닌 기기에는 해당 역할의 코드만 전달한다. 상인회 링크는 `WEB_BASE_URL` 아래 `/guest?space=…&from=Y01&invite=…`로 연결된다. 외부 기기 시연 시 접근 가능한 웹 주소로 설정한다.
- 손님은 `POST /link`로 선택을 기록한다. 가게 상태가 바뀌면 서버가 `shop_state.lost`의 기기와 현재 주문 가능 여부를 확인한다. 길 찾기가 409로 차단되면 기존 버튼을 비활성화하고 안내를 다시 조회한다.
- 테스트 DB를 설정한 뒤 demo에서 `python -m pytest -q tests/test_agent_flow.py -k ABC_01`을 실행하면 초기화 전후 두 회차를 확인한다.

- A는 `demo/agent/router.py`와 `demo/core/`에서 작업한다. `owner_graph.build`와 `guest_graph.build`에 `FakeStoreReader()`와 처리 함수를 주입한다. demo에서 `python -m pytest -q tests/test_agent_graph.py`로 확인한다.
- B는 demo에서 `python -m uvicorn api.ops.router:router --port 8001`로 접두어 없이 실행하거나 `tests/test_ops_scaffold.py`처럼 별도 앱에 등록한다. `FakeNight()`를 NightPort로 사용한다. 운영 함수는 호출자가 넘긴 트랜잭션을 커밋하지 않는다.
- C는 apps/web에서 `npm ci` 후 `npm run dev`로 시작한다. 기본 mock 모드는 DB와 서버 없이 동작한다. `NEXT_PUBLIC_API_MODE=http` 변경 후 다시 빌드하면(`npm run dev`는 재시작) FastAPI로 연결된다. `npx next typegen` 후 `npx tsc --noEmit`으로 검사한다.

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
| C · 정민 | `feat/web` | `apps/web/` |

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

수집 명령과 실제 적재 기록은 [`demo/data/manifest.json`](demo/data/manifest.json)과 [B 연결 안내](docs/ops-integration.md#5-서버-적재-기록-2026-12-18-b) 5장에 있습니다.

지도: © OpenStreetMap contributors · 실시간 도시데이터: 서울특별시·KT
시연 점포(밤골국수·골목분식점·늦은밤카페·달밤한식당)는 가상 점포이며 실제 점포와 무관합니다.

## 개발 기록

- `pre-hackathon` 태그: 본선 시작(12/18 15:00) 전 준비분
- 본선 개발: 2026-12-18 15:00 ~ 12-19 07:00 (07:00 이후 커밋·배포 없음)
