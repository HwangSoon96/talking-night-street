# 개발과 통합 안내

팀원이 나눠 개발하고 합칠 때 보는 문서다. 처음 실행하는 방법은 [README](../README.md#실행)에 있다.

## 다른 기기로 시연하기

휴대폰 같은 다른 기기로 시연하려면 서버를 `--host 0.0.0.0`으로 띄우고, 루트 `.env`의 `CORS_ORIGINS`에 웹 주소(예: `http://192.168.0.10:3000`)를 더하고, `apps/web/.env.local`의 `NEXT_PUBLIC_API_BASE`를 `http://192.168.0.10:8000/api`로 바꿔 다시 빌드합니다. 조작판도 `http://192.168.0.10:3000`으로 열어야 QR에 휴대폰이 닿는 주소가 들어갑니다. 카카오맵 키를 쓰면 Kakao Developers의 Web 도메인에 이 주소도 등록합니다. http 주소에서는 브라우저가 클립보드를 막아 주소 복사가 안 될 수 있으니 QR을 찍습니다.

## 독립 개발과 검증

FastAPI의 `/docs`와 `/openapi.json`에서 PRD 7.1 계약을 확인한다. `demo/core/schemas.py`가 요청·응답 모델이며 `demo/fixtures/api.json`은 20개 경로별 요청 본문과 성공 응답 예시다. 웹 mock 모드의 토큰은 실제 API에서 사용할 수 없다.

### A API 시연 순서

1. 루트 .env에 DATABASE_URL을 설정한다. 로컬에서 외부 호출 없이 시연하려면 AGENT_MODE=template을 사용한다.
2. `POST /api/demo/spaces`에 빈 JSON 객체를 보낸다. 호스트만 host_token과 초대 코드 전체를 보관한다.
3. `POST /api/demo/join`에 invite와 role을 보낸다. 사장은 owner_invites에서 본인 점포 코드를 골라 shop_id도 함께 보낸다. 참여 시점부터 기기별로 고유한 X-Device-Id를 유지한다.
4. 이후 X-Space-Id에는 응답의 space를, Authorization에는 Bearer와 host_token 또는 role_token을 넣는다. 쓰기에는 매번 새 request_id와 현재 epoch를 보낸다.
5. H 사장이 GET /api/owner로 읽은 version을 expected_version에 넣고 need를 3으로 변경해 /api/pledge/preview와 /api/pledge를 호출한다. 호스트가 /api/demo/step에서 settle, open, crowd 순서로 진행한다. reset 후에는 새 초대 코드로 다시 참여한다.

### A·B·C 통합

- B의 `api/ops/deps.py`가 있으면 FastAPI가 운영 라우터에 인증된 세션을 주입한다. 기존 DB는 B의 `003_lost_shop.sql`까지 적용한다. B 코드가 없으면 운영 API는 고정 응답을 사용하고 통합 시험은 건너뛴다.
- C는 공간 생성·초기화 응답에서 손님용 `guest_invite`, 사장용 `owner_invites[shop_id]`, 상인회용 `office_invite`를 구분한다. 호스트가 아닌 기기에는 해당 역할의 코드만 전달한다. 상인회 링크는 `WEB_BASE_URL` 아래 `/guest?space=…&from=Y01&invite=…`로 연결된다. 외부 기기 시연 시 접근 가능한 웹 주소로 설정한다.
- 손님은 `POST /link`로 선택을 기록한다. 가게 상태가 바뀌면 서버가 `shop_state.lost`의 기기와 현재 주문 가능 여부를 확인한다. 길 찾기가 409로 차단되면 기존 버튼을 비활성화하고 안내를 다시 조회한다.
- 테스트 DB를 설정한 뒤 demo에서 `python -m pytest -q tests/test_agent_flow.py -k ABC_01`을 실행하면 초기화 전후 두 회차를 확인한다.

- A는 `demo/agent/router.py`와 `demo/core/`에서 작업한다. `owner_graph.build`와 `guest_graph.build`에 `FakeStoreReader()`와 처리 함수를 주입한다. demo에서 `python -m pytest -q tests/test_agent_graph.py`로 확인한다.
- B는 demo에서 `python -m uvicorn api.ops.router:router --port 8001`로 접두어 없이 실행하거나 `tests/test_ops_scaffold.py`처럼 별도 앱에 등록한다. `FakeNight()`를 NightPort로 사용한다. 운영 함수는 호출자가 넘긴 트랜잭션을 커밋하지 않는다.
- C는 apps/web에서 `npm ci` 후 `npm run dev`로 시작한다. 기본 mock 모드는 DB와 서버 없이 동작한다. `NEXT_PUBLIC_API_MODE=http` 변경 후 다시 빌드하면(`npm run dev`는 재시작) FastAPI로 연결된다. `npx next typegen` 후 `npx tsc --noEmit`으로 검사한다.

### PostgreSQL

기본 주소는 `127.0.0.1:55432`다. 변경 시 루트 .env의 POSTGRES_PORT와 DATABASE_URL을 함께 맞춘다. 빈 볼륨에서는 001_app.sql → 002_ops.sql → 003_lost_shop.sql 순으로 실행된다. 기존 볼륨은 루트에서 아래 명령으로 누락된 테이블을 생성한다. 기존 테이블 열 변경은 별도 마이그레이션으로 관리한다.

```sh
docker compose exec -T postgres psql -U night -d night -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/001_app.sql -f /docker-entrypoint-initdb.d/002_ops.sql -f /docker-entrypoint-initdb.d/003_lost_shop.sql
```

### 선택 테스트 (PowerShell, demo 폴더)

```powershell
$env:TEST_DATABASE_URL="postgresql://night:night@127.0.0.1:55432/night"
python -m pytest -q
# 루트 .env에 AGENT_MODE=claude, ANTHROPIC_API_KEY, ANTHROPIC_MODEL 설정 후 유료 요청 1회
$env:RUN_CLAUDE_TEST="1"
python -m pytest -q tests/test_agent_claude.py -k live
Remove-Item Env:RUN_CLAUDE_TEST
```

기본 테스트는 외부 API를 호출하지 않는다. DB 테스트는 TEST_DATABASE_URL 설정 시 실행하고 변경을 롤백한다. Claude 키와 모델이 없으면 서버 어댑터가 고정 문구와 fallback=true를 반환한다. 키는 웹 환경변수에 넣지 않는다.
