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
├─ docs/PRD_v2.2.md     # 구현 기준 문서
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

## 역할과 브랜치

| 담당 | 브랜치 | 수정 범위 |
|-|-|-|
| A · 나경 | `feat/agent` | `demo/api/main.py`, `demo/core/`, `demo/agent/`, `demo/tests/test_agent*`, `demo/requirements.txt`, `docker-compose.yml` |
| B · 태순 | `feat/ops` | `demo/api/ops/`, `demo/api/collect/`, `demo/tests/test_ops*`, `demo/data/` |
| C · 정민 | `feat/web` | `demo/web/**`, `docs/` (발표·배포) |

- 자기 범위 밖 파일을 고쳐야 하면 담당자에게 먼저 알리기
- 푸시 전 `git pull --rebase`, `main`에는 PR로 합치기 (리뷰 승인 없이 셀프 머지 가능)
- `fixtures/night.json`과 PRD 7절 API 계약은 셋이 합의해서만 변경

## 사용 데이터

| 데이터 | 출처 | 수집 기간 | 사용처 |
|-|-|-|-|
| TODO (OA-21224 지하철 승차 등) | 서울 열린데이터광장 | TODO | |

지도: © OpenStreetMap contributors · 실시간 도시데이터: 서울특별시·KT
시연 점포(국수집·분식집·카페·한식집)는 가상 점포이며 실제 점포와 무관합니다.

## 개발 기록

- `pre-hackathon` 태그: 본선 시작(12/18 15:00) 전 준비분
- 본선 개발: 2026-12-18 15:00 ~ 12-19 07:00 (07:00 이후 커밋·배포 없음)
