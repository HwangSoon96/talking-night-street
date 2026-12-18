# 웹 (담당 C)

사장님, 손님, 상인회, 시연 조작판 화면이다. 요구사항은 [PRD](../../docs/PRD.md), 만드는 규칙은 [프론트엔드 설계](../../docs/frontend-architecture.md), 모양은 [디자인 시스템](../../docs/design-system.md)을 따른다. `demo/web`은 옮기기 전 목업이다.

## 실행

```bash
npm ci
npm run dev
```

서버 없이도 돈다. 환경 변수는 `.env.local`에 적는다.

| 환경 변수 | 뜻 | 없을 때 |
|-|-|-|
| `NEXT_PUBLIC_API_MODE` | `http`면 FastAPI를 부르고 그 밖에는 가상 서버를 쓴다 | 가상 서버 |
| `NEXT_PUBLIC_API_BASE` | FastAPI 주소 | `http://localhost:8000/api` |
| `NEXT_PUBLIC_KAKAO_JS_KEY` | 카카오맵 JavaScript 키 | 약도로 보인다 |

Claude 키는 여기에 적지 않는다. FastAPI 서버에만 둔다.

## 주소

| 경로 | 화면 | 폴더 |
|-|-|-|
| `/` | 시작 화면과 시연 조작판 | `app/_console/` |
| `/owner` | 사장님 | `app/owner/` |
| `/guest?from=Y01` | 손님. `from`은 안내를 본 곳 | `app/guest/` |
| `/v/[code]` | 도착 확인. 가게 코드 또는 도착 QR 코드(`N`, `qr-N`) | `app/v/` |
| `/office` | 상인회 보고서 | `app/office/` |

`/`에서 "시연 시작하기"를 눌러 공간을 만들어야 다른 화면이 열린다. 다른 휴대폰은 조작판의 참여 QR로 들어온다.

## 상태를 둔 곳

| 값 | 둔 곳 |
|-|-|
| 밤의 단계, 가게 상태, 조건, 메시지 | TanStack Query (`app/_shared/api/`) |
| 공간, 역할 토큰, 기기 번호, 화면 밝기 | Zustand (`app/_shared/session/store.ts`) |
| 출발지, 고른 가게, 상인회 탭, 고른 지난 보고서 | URL (nuqs) |
| 저장 전 조건 | React Hook Form |

공간과 토큰은 새로고침과 여러 탭, 조작판 안의 두 휴대폰이 함께 쓰도록 브라우저 `localStorage`(`night-street.session`)에 남긴다. 컴퓨터에서 "오늘 밤 골목을 보여 주세요"로 들어가면 남아 있던 밤을 초기화하고 첫마디부터 시작한다(`app/_console/useStartOver.ts`). 조작판 주소를 새 탭에서 바로 열 때도 같다. 새로고침은 탭마다 남는 `sessionStorage`의 `night-street.show`로 구분해 보던 밤을 이어 간다.

서버 값은 Zustand에 복사하지 않는다. 성사, 금액, 주문 가능 여부는 화면에서 계산하지 않고 응답을 보여 준다.

## 가상 서버

`mocks/`는 PRD 7절 API를 MSW로 흉내 낸다. 브라우저, Vitest, Playwright가 같은 처리기를 쓴다.

- 밤의 상태는 브라우저 `localStorage`의 `night-street.mock`에 있다. 같은 브라우저의 탭끼리는 이어지고, 다른 휴대폰과는 이어지지 않는다. 두 기기 시연은 `http` 모드로 한다.
- 화면 코드는 `mocks/`를 불러오지 않는다. `app/_shared/mocking`과 시험만 예외다.
- 응답 형식이 바뀌면 `app/_shared/api/openapi.json`을 바꾸고 `npm run api:types`로 타입을 다시 만든다.

서버 담당자는 `NEXT_PUBLIC_API_MODE=http`로 켜서 같은 화면을 실제 API에 이어 볼 수 있다.

## 확인

고칠 때마다 테스트를 돌린다.

```bash
npm test
```

push 전과 PR을 올리기 전에는 lint와 build도 돌린다.

```bash
npm run lint && npm run build
```

```bash
npx playwright install chromium
```

```bash
npm run e2e
```

`e2e/night.spec.ts`는 T0부터 T7까지를 초기화하고 두 번 반복한다(ABC-01).
