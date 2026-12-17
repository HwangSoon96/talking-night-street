# Talking Night Street — 말하는 밤골목

야장 옆 골목이 사장님에게 말을 걸어, 손님 오는 밤에만 가게들이 함께 엽니다.

2026 서울 야간경제 활성화 해커톤(주제 01 골목 연결) 출품 프로젝트입니다.

## 데모 & 실행

- **실제 카카오맵 웹앱 (`apps/web`)**: Next.js + Kakao Maps JS SDK. 손님 지도는 `/`, 사장님 화면은 `/owner`입니다. 키가 없거나 지도를 불러오지 못하면 약도로 동작합니다.
  ```bash
  cd apps/web
  cp .env.example .env.local   # NEXT_PUBLIC_KAKAO_JS_KEY 입력
  npm install && npm run dev
  ```
- [단독 실행 프로토타입 (`demo/index.html`)](demo/index.html) · [데모 안내](demo/README.md) · [이전 2대 휴대폰 캔버스](https://claude.ai/artifact/1yZyJp1BX9rRsiXxjvoMMk)

## 문서

- [작업 기록](docs/worklog.md)
- [예선 기획안 원문](docs/proposal/preliminary-proposal.md) · [PDF](docs/proposal/preliminary-proposal.pdf)
- [기획 파악 (개발 관점 정리)](docs/analysis.md)
- [실현 가능성 검토 (정책·법·경제 효과)](docs/feasibility.md)
- [개선 방향 (기획 안에서 디테일 채우기)](docs/improvement-plan.md)
- [Map-First 서비스 기획안 (Spike Map · Alley Light Corridor · 5대 수익·홍보 엔진)](docs/service-plan.md)
- [데모 구현·포함 내용 및 의사결정 명세서 (`Markdown`)](docs/demo-spec.md) · [인터랙티브 문서 (`HTML`)](docs/demo-spec.html)
- [유사 사례 조사 (국내·해외)](docs/similar-services.md)
- [MVP 범위 (Map-First 사장·손님 화면)](docs/mvp-scope.md)
- [구현 계획 (본선 MVP)](docs/implementation-plan.md)
- [목 데이터 구조와 출처](docs/mock-data.md)

## 상태

Map-First 기획 확정 및 실제 카카오맵 SDK 기반 프로토타입 웹앱(`apps/web`) 구현 단계입니다.
