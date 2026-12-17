# web (담당 C)

```bash
cp .env.example .env.local   # 기본값 mock 모드
npm ci
npm run dev                  # http://localhost:3000
```

| 경로 | 화면 |
|-|-|
| `/` | 시연 시작, 공간 QR, 단계 이동, 초기화 |
| `/owner` | 사장님 |
| `/guest?from=Y01` | 손님 |
| `/v/[code]` | QR 도착·혜택 확인 |
| `/office` | 상인회 보고서 |

- `lib/client.ts`: 모든 API 호출. `NEXT_PUBLIC_API_MODE=mock`이면 `lib/mocks/`(PRD 7.2)를 반환
- 통합할 때 `NEXT_PUBLIC_API_MODE=http`로 전환
