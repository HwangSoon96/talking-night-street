# 웹 (담당 C)

사장님, 손님, 상인회 화면이다. 화면 설명과 시연 순서는 [docs/screens.md](../../docs/screens.md)에 있다.

```bash
cp .env.example .env.local
npm ci
npm run dev
```

| 환경 변수 | 뜻 |
|-|-|
| `NEXT_PUBLIC_KAKAO_JS_KEY` | 카카오맵 JavaScript 키. 없으면 약도로 보인다. `.env.local`에만 적는다 |
| `NEXT_PUBLIC_API_MODE` | `mock` 또는 `http`. `lib/client.ts`가 읽는다 |
| `NEXT_PUBLIC_API_BASE` | FastAPI 주소 |

## 주소

| 경로 | 화면 | 파일 |
|-|-|-|
| `/` | 첫 화면, 사장님과 손님 함께 보기 | `screens/service/` |
| `/owner` | 사장님 | `screens/service/` |
| `/guest?from=Y01` | 손님. `from`은 안내를 본 곳(`Y01` 야장, `H` 한식집) | `screens/service/` |
| `/v/[code]` | 도착 확인(`N`, `S`, `C`, `H`) | `screens/service/` |
| `/office` | 상인회 | `screens/office/` |

화면 이름을 주소 뒤에 붙이면 그 장면이 바로 열린다. 예: `/owner#turn`, `/guest#gone`, `/#sat`. 이름은 `screens/service/scenes.js`의 `SET`에 있다.

## 코드 구조

`demo/service.html`과 `demo/office.html`을 기능별 파일로 나눠 옮겼다. React 컴포넌트로 다시 쓴 것은 아니다. `ServiceScreen.tsx`가 빈 틀을 그리면, `index.js`가 그 안을 채우고 누르기를 처리한다. 본선 전에 시연 흐름을 그대로 지키려고 이렇게 골랐다.

```
누르기 → actions.js가 S를 바꿈 → draw.js가 owner.js, guest.js로 화면을 다시 그림
```

`screens/service/`

| 파일 | 내용 |
|-|-|
| `state.js` | 시연 상태 `S`, 가상 가게 `SHOP`, 비용 계산 `cost`, 함께 열지 정하기 `settle` |
| `actions.js` | 버튼을 눌렀을 때 하는 일 |
| `owner.js`, `guest.js`, `door.js` | 사장님, 손님, 첫 화면의 글과 배치 |
| `talk.js` | "묻기" 대화. 말에서 조건을 찾는 규칙과 답 |
| `map.js` | 카카오맵, 길, 약도 |
| `qr.js` | QR과 주소 코드 |
| `night-log.js` | 상인회 화면이 읽는 기록(`localStorage`의 `alley.night`), 손님의 말로 찾기 |
| `scenes.js` | 장면 목록과 안내 문장 |
| `draw.js`, `layout.js`, `motion.js`, `color.js` | 다시 그리기, 크기와 태블릿 배치, 움직임, 시간과 날씨의 색 |
| `entry.js` | 주소를 읽어 첫 장면을 정함 |

`screens/office/`에서는 `record.js`가 기록이고, 모든 숫자를 여기서 센다. `report.js`는 하룻밤과 한 달, `player.js`는 영업 중 재생이다.

## 서버에 잇기

화면은 아직 `lib/client.ts`를 부르지 않는다. 지금은 `S`만 바꾼다. `actions.js`에서 `S`를 바꾸는 곳에 호출을 넣고, 응답으로 `S`를 채운 뒤 다시 그린다.

| 화면에서 하는 일 | 지금 코드 | API |
|-|-|-|
| 조건 미리 보기, 저장 | `pledge`, `save` | `POST /pledge/preview`, `POST /pledge` |
| 열었어요, 만석, 재료 떨어짐 | `opened`, `full`, `sold` | `POST /shop-state` |
| 주문할 수 있는 집 | `state.js`의 `open` | `GET /guide` |
| 말로 찾기 | `night-log.js`의 `find` | `POST /search` |
| 길 찾기, 도착 | `go`, `data-scan="arrive"` | `POST /link` |
| 묻기 | `talk.js`의 `send` | `POST /agent/chat`, `POST /agent/respond` |
| 어젯밤 매출 | `data-got` | `POST /sales` |
| 상인회 기록 | `record.js`의 `load` | `GET /night-summary` |

비용과 성사는 서버가 정한 값을 보여야 한다. 이은 뒤에는 `state.js`의 `cost`와 `settle`을 지운다.

## 고칠 때

- 화면 사이를 옮길 때는 `next/link` 대신 `<a>`나 `location.href`를 쓴다. `service.css`와 `office.css`가 전역이라 새로 불러오지 않으면 섞인다.
- Tailwind 설정은 남겨 두었지만 지금 화면은 쓰지 않는다. 기본 초기화가 화면을 바꾸므로 전역으로 불러오지 않는다.
- 색, 글자, 버튼 규칙은 [docs/design-system.md](../../docs/design-system.md)를 따른다.

push 전과 PR을 올리기 전에 돌린다.

```bash
npx next typegen && npx tsc --noEmit && npm run lint
```
