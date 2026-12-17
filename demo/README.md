# demo 폴더

| 위치 | 내용 | 담당 |
|---|---|---|
| [`web/`](web/README.md) | 지금 쓰는 화면. 시연도 여기서 한다 | C |
| `api/`, `core/`, `agent/`, `tests/`, `fixtures/`, `data/` | 서버와 자료 | A, B |
| `service.html`, `office.html`, `server.mjs`, `vendor/` | `web/`으로 옮기기 전 원본. 비교용이고 고치지 않는다 | |
| `archive/` | 이전 기획의 데모와 앞 단계 시안 | |

화면 설명과 시연 순서는 [docs/screens.md](../docs/screens.md), 서버 실행은 [README.md](../README.md)에 있다.

Node 패키지를 설치하지 못하는 컴퓨터에서는 원본을 열 수 있다. 저장소 루트에서 `node demo/server.mjs`를 실행하고 http://localhost:3000 을 연다.

QR 생성은 qrcode-generator(Kazuhiko Arase, MIT), 아이콘은 Phosphor Icons(MIT)다.
