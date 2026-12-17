# 시연 목업

지금 기준이 되는 화면은 `service.html`(첫 화면, 사장님, 손님)과 `office.html`(상인회)이다.

저장소 루트에서 실행한다. 설치할 것은 없다.

```bash
node demo/server.mjs
```

| 주소 | 화면 |
|---|---|
| http://localhost:3000 | 첫 화면. 대답을 고르면 사장님, QR, 손님을 한 번에 본다 |
| http://localhost:3000/office.html | 상인회 |

화면 설명, 시연 순서, 실제로 되는 것과 가상인 것은 [docs/mockups.md](../docs/mockups.md)에 있다.

`archive/`에는 이전 기획의 데모와 앞 단계 시안을 모아 두었다. 시연에는 쓰지 않는다.

`api/`, `core/`, `agent/`, `web/`은 실제 서비스 코드다. 실행 방법은 [README.md](../README.md)에 있다.

QR 생성은 [vendor/qrcode.js](vendor/qrcode.js)(Kazuhiko Arase, MIT), 아이콘은 Phosphor Icons(MIT)다.
