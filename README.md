# 말하는 밤골목 (Talking Night Street)

> **한 가게가 놓친 손님을 골목이 이어받습니다.**
> 화양사거리 사장님들이 조건을 걸어 함께 문을 열고, 건대 야장에서 자리를 못 찾은 손님을 지금 주문할 수 있는 가게로 잇는 모바일 웹입니다.

2026 서울 야간경제 활성화 해커톤 (Dopamine Seoul 24) · 주제 01 골목 연결 · 팀 킴초이죽순

| 제출물 | 링크 |
|-|-|
| 시연 URL (로그인 없음) | TODO |
| 데모 영상 | TODO |
| 발표자료 | [docs/pitch/slides.pdf](docs/pitch/slides.pdf) |

![달밤한식당이 만석이 되자 손님 화면에 밤골국수를 권하는 모습. 왼쪽은 사장님, 오른쪽은 손님](docs/images/screens/both.jpg)

<p align="center"><sub>사장님이 "만석이에요"를 누르면, 그 가게로 가던 손님에게 골목이 다음 집을 권합니다. 화면의 가게와 숫자는 시연용 가상 자료입니다.</sub></p>

## 왜 만들었나

화양사거리의 밤 9시~자정 외식 매출은 2022년 2분기 7.80억 원에서 2026년 2분기 4.95억 원으로 **37% 줄었습니다.** 같은 기간 점포 수는 5.7% 늘었지만 점포당 밤 결제 건수는 41.8% 줄었습니다.

| 누구 | 겪는 문제 | 말하는 밤골목의 방법 |
|-|-|-|
| 사장님 | 혼자 늦게까지 열기 부담스럽다 | "3집 이상이면 열게요"처럼 조건을 걸고, 조건이 맞을 때만 함께 연다 |
| 손님 | 걸어갔는데 만석이거나 주문이 끝났을까 걱정된다 | 걸어가는 시간까지 더해 지금 주문할 수 있는 집만 안내한다 |
| 상인회 | 놓친 손님이 어디로 갔는지 모른다 | 이어진 손님과 못 찾은 음식을 다음 날 보고서로 본다 |

<sub>자료: 서울 열린데이터광장 상권분석서비스(OA-15572, OA-15577), 외식 10개 업종, 각 연도 2분기 비교, 팀 계산. 카드 자료로 추정한 값이며 같은 기간 건대는 30%, 서울 골목상권은 15% 줄었습니다.</sub>

## 화면으로 보는 하룻밤

### 1. 사장님이 조건을 걸고 함께 엽니다

| 골목이 먼저 말을 건다 | 비용을 보고 조건을 정한다 | 만석이면 버튼 하나로 알린다 |
|:-:|:-:|:-:|
| <img src="docs/images/screens/owner-hello.jpg" width="240" alt="지난 금요일 밤에 4팀을 돌려보냈다고 알리고 여는 조건을 추천하는 사장님 화면"> | <img src="docs/images/screens/owner-cost.jpg" width="240" alt="2시간 더 열면 약 3만 6천 원을 더 팔아야 한다고 알려 주는 사장님 화면"> | <img src="docs/images/screens/owner-full-qr.jpg" width="240" alt="달밤한식당이 만석이 되어 간판을 끈 사장님 화면"> |

### 2. 손님은 말로 찾고, 만석이면 다음 집으로 이어집니다

| 말하듯 찾는다 | 가는 길에 만석이면 다른 집을 권한다 | 가게 QR로 도착을 알린다 |
|:-:|:-:|:-:|
| <img src="docs/images/screens/guest-search.jpg" width="240" alt="따뜻한 국물을 찾고 분식을 뺀 손님에게 두 집을 보여 주는 화면"> | <img src="docs/images/screens/guest-full.jpg" width="240" alt="달밤한식당이 만석이라 8분 거리의 밤골국수를 권하는 손님 화면"> | <img src="docs/images/screens/guest-arrive.jpg" width="240" alt="밤골국수에 도착해 음료 1잔 혜택을 받는 손님 화면"> |

### 3. 상인회는 보고서로 다음 밤을 준비합니다

![달밤한식당이 놓친 손님을 밤골국수가 이어받았다고 알려 주는 상인회 보고서](docs/images/screens/office.jpg)

이어진 손님, 못 찾은 음식, 약속을 지킨 가게, 골목 매출 합계를 봅니다. 가게별 매출은 보여 주지 않습니다. 누를 곳을 따라가는 시연 순서는 [화면 안내](docs/screens.md#시연-순서)에 있습니다.

## AI가 하는 일과 하지 않는 일

**사실은 코드와 사장님이 정하고, AI는 설명을 돕습니다.** 틀린 금액은 사장님의 손해가 되고, 틀린 영업 정보는 손님을 헛걸음하게 하기 때문입니다.

| 정하는 쪽 | 맡은 일 |
|-|-|
| 사장님 | 여는 조건, 영업 시작, 만석. 버튼을 눌러 확인해야 기록된다 |
| Python 규칙 | 함께 열지 판정, 금액 계산, 주문 마감, 안내할 수 있는 가게 |
| Claude | 조회한 사실을 쉬운 말로 설명하고, 서비스와 관련된 질문인지 가린다 |

- 사장님 에이전트는 함께 열 조건과 비용을, 손님 에이전트는 원하는 음식과 갈 수 있는 가게를 다룹니다. 둘은 LangGraph에서 나뉩니다.
- Claude의 문장은 조회한 사실과 맞는지 검사한 뒤에 보여 줍니다.
- 응답이 늦거나 키가 없거나 사실과 다르면 검증된 고정 문구로 바꿔 시연이 이어집니다.

## 실행

### 화면만 보기 (서버 필요 없음)

```bash
cd apps/web
cp .env.example .env.local
npm ci && npm run dev
# http://localhost:3000
```

기본은 브라우저 안의 가상 서버(mock)로 움직입니다. 이때 골목의 답은 정해 둔 문장이며 Claude를 부르지 않습니다. 카카오맵 키가 없으면 지도 대신 약도가 나옵니다.

### 서버와 데이터베이스까지 함께 실행하기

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

기준 환경: Python 3.11, Node 22, PostgreSQL 16

휴대폰으로 시연하는 방법, API 시연 순서, 테스트는 [개발과 통합 안내](docs/development.md)에 있습니다.

## 구조

```mermaid
flowchart LR
  Web["웹 · Next.js<br/>사장님, 손님, 상인회"] -->|HTTP| API["FastAPI"]
  API --> Core["판정과 계산<br/>Python"]
  API --> Agent["사장님·손님 에이전트<br/>LangGraph"]
  Agent --> Claude["Claude API"]
  Core --> DB[("PostgreSQL")]
  Seoul["서울 열린데이터"] -->|수집| DB
```

```
.
├─ apps/web/            # 실제 화면, Next.js App Router (C)
├─ demo/
│  ├─ api/main.py       # FastAPI 진입점 (A)
│  ├─ api/ops/          # 가게 상태, 안내, 경로, 보고서 (B)
│  ├─ api/collect/      # 서울 열린데이터 수집 (B)
│  ├─ core/             # 판정과 계산, 공통 계약 (A)
│  ├─ agent/            # 사장님·손님 에이전트 (A)
│  ├─ fixtures/         # 시연용 가상 자료와 API 예시
│  ├─ data/             # 공공데이터 수집 기록 (B)
│  ├─ tests/            # 서버 테스트
│  └─ web/, *.html      # 옮기기 전 목업
├─ docs/                # 요구사항, 화면, 디자인, 발표자료
└─ docker-compose.yml   # PostgreSQL 16
```

| 문서 | 내용 |
|-|-|
| [화면 안내](docs/screens.md) | 화면 설명, 시연 순서, 실제로 되는 것과 가상인 것 |
| [PRD](docs/PRD.md) | 최신 요구사항과 API 계약 |
| [디자인 시스템](docs/design-system.md) | 색, 글자, 부품, 움직임 규칙 |
| [웹 안내](apps/web/README.md) | 화면 코드 구조와 환경 변수 |
| [개발과 통합 안내](docs/development.md) | 담당별 실행, 서버 연결, 테스트 |

## 사용 데이터

| 데이터 | 출처 | 수집 기간 | 사용처 |
|-|-|-|-|
| 행정동별 지하철 총 승차 승객수 (OA-21224) | 서울 열린데이터광장 | 2026-03-01~12-12 화양동 283일 | 함께 여는 밤 후보(금·토 밤 배수) |
| 상권분석서비스 추정매출·점포 (OA-15572, OA-15577) | 서울 열린데이터광장 | 2025년 1분기~2026년 2분기 화양사거리. 밤 매출 비교는 2022~2026년 각 2분기 | 한식 밤 결제 1건 금액(약 6.7만 원), 가게당 매출, 밤 매출 변화 |
| 상권분석서비스 영역 (OA-15560) | 서울 열린데이터광장 | 2026-12-18 기준 1,650곳 | 골목 중심 좌표(인허가 200m 기준). 서울 상권 지도 연결은 아직 |
| 광진구 일반·휴게음식점 인허가 (OA-18656, OA-18681) | 서울 열린데이터광장 | 2026-12-18 기준, 골목 중심 200m 영업 중 106곳·23곳 | 모집 대상 가게 목록 (시연 점포와 분리). 적재·조회 함수까지, 화면 경로는 합의 대기 |
| 실시간 도시데이터 (OA-21285) | 서울특별시·KT | POI015 건대입구역, 받을 때마다 저장 | 야장 쪽 혼잡도 |
| 문화행사 정보 (OA-15486) | 서울 열린데이터광장 | 2026-12-18~12-31, 건대입구역 1km | 근처 하루짜리 행사 확인 |
| [내국인] 행정동별 생활인구 (OA-23016) | 서울특별시·KT | 2026-06-01~07-31 화양동 61일 (API는 최근 2개월만 제공) | 그 밤의 기록, 요일 비교 (적재만, 화면 연결 전) |
| [내국인] 체류인구 250m (OA-22892) | 서울특별시·KT | 2026-12-12 화양동 18~23시 | 골목 단위 기준선 (적재만, 화면 연결 전) |

수집 명령과 실제 적재 기록은 [`demo/data/manifest.json`](demo/data/manifest.json)과 [B 연결 안내](docs/ops-integration.md#5-서버-적재-기록-2026-12-18-b) 5장에 있습니다.

지도: © OpenStreetMap contributors · 실시간 도시데이터: 서울특별시·KT
시연 점포(밤골국수·골목분식점·늦은밤카페·달밤한식당)는 가상 점포이며 실제 점포와 무관합니다.

## 팀

| 담당 | 브랜치 | 수정 범위 |
|-|-|-|
| A · 나경 | `feat/agent` | `demo/agent/`, `demo/core/`, `demo/api/main.py` |
| B · 태순 | `feat/ops` | `demo/api/ops/`, `demo/api/collect/`, `demo/data/` |
| C · 정민 | `feat/web` | `apps/web/` |

담당 범위, 브랜치, 공통 계약, 테스트, 커밋, PR 규칙은 [AGENTS.md](AGENTS.md)에 있다.

## 개발 기록

- `pre-hackathon` 태그: 본선 시작(12/18 15:00) 전 준비분
- 본선 개발: 2026-12-18 15:00 ~ 12-19 07:00 (07:00 이후 커밋·배포 없음)
