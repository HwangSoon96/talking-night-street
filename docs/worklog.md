# 작업 기록

## 2026-12-15

| 순서 | 한 일 | 결과물 |
|---|---|---|
| 1 | 프로젝트 시작, GitHub 비공개 레포 `sunub/alley_lights` 연결 | `README.md` |
| 2 | 예선 기획안(PDF)을 원본과 텍스트로 기록하고 개발 관점으로 정리 | [proposal/](./proposal/), [analysis.md](./analysis.md) |
| 3 | "N곳 이상 같이 열면 연다" 구조의 실현 가능성·정책·경제 효과 검토 | [feasibility.md](./feasibility.md) |
| 4 | 개선안 제시 → 제출된 기획에서 벗어나는 항목 철회, 디테일 채우기만 남김 | [improvement-plan.md](./improvement-plan.md) |
| 5 | MVP를 사장 화면·손님 화면 두 개로 집중 (필수 기능 5개를 두 화면에 재배치) | [mvp-scope.md](./mvp-scope.md) |
| 6 | 국내외 유사 사례 조사: 직접 사례 없음, 요소별 선례 12건 | [similar-services.md](./similar-services.md) |
| 7 | 본선 MVP 구현 계획 (구조, 데이터, 엔진, API, 브리핑, 데모 시나리오, 분담) | [implementation-plan.md](./implementation-plan.md) |
| 8 | 사용자 흐름 중심 클릭형 데모 제작 | [../demo/](../demo/README.md) |

### 주요 결정

- 제출·통과한 기획의 핵심 구조(가게끼리의 조건부 약속, 1곳 여유, 화양사거리, 짝수 주 비교, 수익 모델, 본선 필수 5개)는 바꾸지 않고 디테일만 채운다.
- MVP는 사장과 손님 두 입장만 구현하고, 관리자·운영·측정 기능은 부가로 둔다.
- 본선은 실시간 수집 대신 미리 받은 정적 데이터로 동작시킨다.
- 브리핑은 템플릿이 기본이고 LLM은 말투만 다듬는다.

### 남은 결정

- 조건 N의 자기 포함 여부, 금·토 별도 판정, 지도 API, 가게 목록 범위, 본선 일정 ([implementation-plan.md 11절](./implementation-plan.md#11-코딩-전에-정할-것))
