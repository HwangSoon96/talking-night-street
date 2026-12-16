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

## 2026-12-16

| 순서 | 한 일 | 결과물 |
|---|---|---|
| 1 | 기존 텍스트 폼 틀을 벗어나 **Map-First(상인 Spike Map + 골목 대화 / 손님 Alley Light Corridor & Relay Map) + 5대 수익·홍보 엔진**으로 기획 전면 개편 | [service-plan.md](./service-plan.md) · [mvp-scope.md](./mvp-scope.md) |
| 2 | 서울/화양동 Spike Map, 지도 위 골목 대화, Alley Light Corridor & 2차 릴레이 아크가 실시간 연동되는 Map-First 인터랙티브 데모 제작 | [../demo/index.html](../demo/index.html) · [../demo/README.md](../demo/README.md) |
| 3 | 데모 목적·의사결정 기록·포함 범위·구현 아키텍처·3분 시연 각본을 정리한 마크다운 및 UX형 HTML 명세서 작성 | [demo-spec.md](./demo-spec.md) · [demo-spec.html](./demo-spec.html) |
| 4 | 실제 카카오맵 SDK(`CustomOverlay` Spike Map · 능동로13길 `Polyline` · 가로등 마커 · 2차 릴레이 · Places API) + 규칙 엔진 대화 API 기반 Next.js 웹앱 구현 | [../apps/web/](../apps/web/) |

### 주요 결정

- **시각화 전략 분리**: 상인은 거시·미시 야간 기회의 격차를 3초 만에 보여 주는 **Spike Map**, 손님은 골목 스케일에서 원이 겹치고 혼잡·활성이 혼동되는 Bubble Map 대신 **도보 흐름선 + 가로등 가게 노드 + 2차 릴레이 아크(`Alley Light Corridor & Relay Map`)**를 채택한다.
- **수익·홍보 5대 엔진 결합**: ① 골목 안 저녁 1차 손님(테이블 QR)의 10시 이후 2차 체류 연장(0원 자체 유입) ② 최소 객단가 보장 '야간 드롭(22~24시)' + 옆집 2차 릴레이 ③ 손님 '오늘 밤 찜하기' 신호의 상인 Spike Map 실시간 환류 ④ 불 켜기 즉시 3중 자동 홍보 발동 ⑤ 야장 혼잡 분산·달빛상품권 연계.




