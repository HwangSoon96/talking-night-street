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
| 2 | 서울/화양동 Spike Map, 지도 위 골목 대화, Alley Light Corridor & 2차 릴레이 아크가 실시간 연동되는 Map-First 인터랙티브 데모 제작 | [../demo/archive/index.html](../demo/archive/index.html) · [../demo/README.md](../demo/README.md) |
| 3 | 데모 목적·의사결정 기록·포함 범위·구현 아키텍처·3분 시연 각본을 정리한 마크다운 및 UX형 HTML 명세서 작성 | [demo-spec.md](./demo-spec.md) · [demo-spec.html](./demo-spec.html) |
| 4 | 실제 카카오맵 SDK(`CustomOverlay` Spike Map · 능동로13길 `Polyline` · 가로등 마커 · 2차 릴레이 · Places API) + 규칙 엔진 대화 API 기반 Next.js 웹앱 구현 | [../apps/web/](../apps/web/) |
| 5 | `apps/web` UI/UX 개편: 손님(`/`)과 사장님(`/owner`) 화면 분리, 지도와 번호가 맞는 목록, 3단계 조건 걸기, 시연 조작 분리. 서울 Spike Map·근거 없는 상권 매출·수익 게이지는 화면에서 제외 (`demo-spec.md`에는 아직 반영하지 않음) | [../apps/web/](../apps/web/) |
| 6 | 열린데이터 실제 응답 구조를 확인해 같은 형식의 목 데이터를 만들고 `apps/web`에 연결 | [mock-data.md](./mock-data.md) |
| 7 | 5번에서 뺐던 지도 시각화를 되살림: 사장님용 스파이크 지도(서울, 골목), 손님용 혼잡도, 걷는 길 흐름, 점등, 2차 릴레이 연결선. 지도마다 읽는 법을 붙이고 첫 화면에 서비스 설명 추가 | [../apps/web/](../apps/web/) |
| 8 | 공공데이터의 한계를 보충할 예약, 노쇼, 영업시간 사례 조사 | [demand-evidence.md](./demand-evidence.md) |
| 9 | 사업성 조사 3건(구매자, 기업 PoC, 수익 모델)과 블라인드 채점 3회로 사업 계획 개선안 작성. 제출한 기획의 "건당 연동료"를 정액 캠페인비로 바꾸는 안은 팀 결정 전 | [business-model.md](./business-model.md) · [business-research/](./business-research/) |
| 10 | 사업 방향을 앱에 반영: 사장님의 다음 날 손익 확인, 재단·구청·행사 운영사용 결과 보고서(`/report`). 실시간 관리자 대시보드는 기존 결정대로 만들지 않음. 기업 캠페인은 협력사가 없어 화면에 넣지 않음 | [../apps/web/](../apps/web/) |
| 11 | 화면마다 결론 하나, 지도 한 장면, 다음 행동 하나로 정리. 첫 화면에서 "혼자일 때"와 "함께일 때"를 눌러 비교. 주변 상호는 지도에서 어둡게 낮춤 | [../apps/web/](../apps/web/) |
| 12 | 첫 지도를 밤 매출에 비례하는 원과 손님이 왔으면 하는 길로 바꿈. 모든 지도 표시를 누르면 숫자와 뜻을 담은 설명 상자가 열리고, 다시 누르면 닫힘 | [../apps/web/](../apps/web/) |
| 13 | 손님 유입 비판을 받아 수정. 주문 마감 전에 갈 수 있는 가게, 야장 QR부터 직원 확인까지의 기록, 손님 쪽 중단 기준을 추가 | [visitor-flow.md](visitor-flow.md), [../apps/web/](../apps/web/) |
| 14 | 발표에 쓰는 수치의 출처 링크를 확인해 한 문서로 정리. 재료비 출처의 깨진 링크를 바로잡음 | [data-sources.md](data-sources.md) |
| 15 | 공식 원본으로 밤 매출 감소를 점포 수, 결제 건수, 금액으로 나눔. 기획안 숫자가 재현됨을 확인 | [night-decline.md](night-decline.md) |
| 16 | 앱의 건대 41억 원과 다른 서울 상권의 가상 매출을 실제 값으로 바꾸고 가게당 매출로 비교 | [mock-data.md](mock-data.md) |
| 17 | 지하철 승차 원본으로 금·토 배수를 다시 계산해 일치 확인. 다른 동과 비교하고 데이터 문서를 갱신 | [data-sources.md](data-sources.md) |
| 18 | 원본을 다시 받는 스크립트를 만들고, 원본·계산 파일·목 데이터를 팀 공유용 압축 파일로 묶음(저장소에는 넣지 않음) | [collect.py](data-analysis/collect.py) |

### 주요 결정

- **시각화 전략 분리**: 상인은 거시·미시 야간 기회의 격차를 3초 만에 보여 주는 **Spike Map**, 손님은 골목 스케일에서 원이 겹치고 혼잡·활성이 혼동되는 Bubble Map 대신 **도보 흐름선 + 가로등 가게 노드 + 2차 릴레이 아크(`Alley Light Corridor & Relay Map`)**를 채택한다.
- **수익·홍보 5대 엔진 결합**: ① 골목 안 저녁 1차 손님(테이블 QR)의 10시 이후 2차 체류 연장(0원 자체 유입) ② 최소 객단가 보장 '야간 드롭(22~24시)' + 옆집 2차 릴레이 ③ 손님 '오늘 밤 찜하기' 신호의 상인 Spike Map 실시간 환류 ④ 불 켜기 즉시 3중 자동 홍보 발동 ⑤ 야장 혼잡 분산·달빛상품권 연계.

## 2026-12-17

| 순서 | 한 일 | 결과물 |
|---|---|---|
| 1 | 본선 기획서 최종본 정리. 계산값을 원본에서 다시 구하는 스크립트 추가 | [final-proposal.md](final-proposal.md), [verify_plan.py](data-analysis/verify_plan.py) |

### 주요 결정

- 시작 화면 시안은 골목이 먼저 말을 거는 형태로 만든다. 시연 주소, 사장님의 첫 화면, QR을 찍은 손님의 첫 화면이 모두 골목의 첫마디로 시작한다. 손님에게는 가게 목록을 함께 보인다([design-system.md](design-system.md)).
- 시안은 PRD v2.2(현 `docs/PRD.md`)를 기준으로 맞춘다. 손님 의향(F1, F2)은 최종본에서 보류라 화면에서 숨긴다.
- 예약 팀 수는 성사 조건이 아니라 사장 본인에게만 보이는 참고 정보로 둔다. 확정은 수요일 21시 그대로다.
- 저장소를 팀 공용 `HwangSoon96/talking-night-street`로 옮기고 프로젝트 이름을 talking-night-street로 맞춘다. 이전 이력은 합쳐서 남기고, `main`에는 PR로만 합친다.

## 2026-12-18

| 순서 | 한 일 | 결과물 |
|---|---|---|
| 1 | 최신 목업을 팀의 Next.js 앱으로 옮김. 43개 장면과 상인회 네 탭의 글과 배치를 원본과 비교 | [../demo/web/](../demo/web/README.md) |
| 2 | 팀원용 화면 안내를 새 주소의 사진으로 다시 정리 | [screens.md](screens.md) |

### 주요 결정

- 화면은 `demo/web` 한 곳에서 고친다. `demo/service.html`과 `demo/office.html`은 비교용 원본으로만 둔다.
- React 컴포넌트로 다시 쓰지 않고 원본 코드를 기능별 파일로 나눴다. 제출 전에 시연 흐름이 달라지는 위험을 줄이기 위해서다.
