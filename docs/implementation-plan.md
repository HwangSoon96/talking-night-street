# 구현 계획 (본선 MVP)

> 작성: 2026-12-15 · 관련: [MVP 범위](./mvp-scope.md) · [기획 파악](./analysis.md) · [데모](../demo/README.md)
> 원칙: 기획안 스택(Next.js · FastAPI · PostgreSQL · Gemini) 유지. **실시간 수집 대신 미리 받은 데이터, 계산은 규칙 엔진, 데모에서 결과가 확실히 갈리게.**

## 1. 전체 구조

```
[미리 받은 열린데이터] ── 전처리 스크립트(Python) ──▶ seed 데이터(JSON/CSV)
                                                         │
                                                         ▼
 Next.js (모바일 웹)  ◀──REST──▶  FastAPI  ──▶  PostgreSQL
  ├ /owner/[token]  사장 화면       ├ engine/  규칙 엔진 (순수 함수)
  ├ /tonight/[alley] 손님 화면      ├ briefing/ 템플릿 + Gemini(선택)
  └ /demo           데모 조작판     └ api/     약속·판정·공개 API
```

```
talking-night-street/
├── apps/web/            # Next.js
├── services/api/
│   ├── engine/          # 손익 · 성사 판정 · 달력 · 넘기기 상태 (+ 테스트)
│   ├── briefing/        # 문장 템플릿, LLM 다듬기, 검증
│   └── app/             # FastAPI 라우터, DB 모델
├── data/
│   ├── raw/             # 팀이 받아 둔 원본 (레포 제외 권장)
│   └── seed/            # 전처리 결과
├── scripts/prepare_seed.py
└── docker-compose.yml   # web + api + postgres
```

## 2. 데이터 준비 (정적 스냅샷)

| seed 파일 | 원본 | 내용 |
|---|---|---|
| `stores.csv` | 광진구 일반·휴게음식점 인허가 | 골목 중심 반경 200m 영업 중 106곳. 이름, 업종, 좌표(EPSG:5174 → WGS84 변환 후 지도에서 몇 곳 대조) |
| `alley_stats.json` | 추정매출·점포-상권 | 업종별 밤 9시~자정 결제 1건 금액(한식 약 6.7만 원 등) |
| `calendar.json` | 지하철 승차 | 요일별 배수(금 1.25, 토 1.24)와 함께 여는 날짜 |
| `route.geojson` | OSM 경로(OSRM/Valhalla) | 야장 → 골목 경로(약 580m, 7~8분) 미리 계산 |
| congestion | 실시간 도시데이터 | MVP는 데모 토글(여유/보통/약간 붐빔/붐빔) |

## 3. DB 모델 (최소)

```
alley        (id, name, center_lat, center_lng, yajang_lat, yajang_lng)
store        (id, alley_id, name, category, lat, lng, usual_close, staff_size_5plus,
              dalbit_voucher, is_virtual, owner_token)
night        (id, alley_id, date, end_time='24:00', status: open|decided|cancelled)
pledge       (id, night_id, store_id, min_count, benefit, standing: bool, created_at)
decision     (night_id, confirmed_store_ids[], decided_at)
demo_state   (alley_id, congestion_level)
```

- 약속은 **가게 × 밤** 단위 → 금·토 따로 판정
- `standing` = "다음 주에도 같은 조건 유지"

## 4. 규칙 엔진 (가장 먼저)

```python
def break_even(wage, staff, hours, food_cost=0.407, night_premium=False):
    # 5인 이상 가게면 밤 10시 이후 시간에 1.5배
    rate = wage * (1.5 if night_premium else 1.0)
    return rate * staff * hours / (1 - food_cost)

def decide(pledges):  # [(store_id, min_count)], 평소 자정 전 마감 가게만
    s = sorted(pledges, key=lambda p: p[1])
    best = 0
    for k in range(1, len(s) + 1):
        if s[k - 1][1] <= k - 1:   # 1곳 여유
            best = k
    return [p[0] for p in s[:best]]
```

| 테스트 | 기대값 |
|---|---|
| `break_even(10700, 1, 2)` | 약 36,088원 (그림 3의 3.6만 원) |
| `break_even(10700, 1, 2, night_premium=True)` | 약 54,132원 (기획안의 5만 4천 원) |
| `decide` 조건 [2,3,3,3,4,8] | 5곳 확정, 8곳 조건 가게 제외 |
| `decide` 조건 [3,3,3] | 미성사 (4곳 필요) |

같은 방식으로 `calendar()`(배수 1.10 이상 요일)와 `handoff_message(decided, congestion, now)`(손님 화면 문구 상태).

## 5. API

| 메서드 | 경로 | 용도 |
|---|---|---|
| GET | `/owner/{token}` | 내 가게, 다음 함께 여는 밤, 이 골목 결제 금액 |
| POST | `/owner/{token}/calc` | 손익 계산 |
| PUT | `/owner/{token}/nights/{night_id}/pledge` | 조건 걸기·수정 |
| GET | `/owner/{token}/briefing` | 1인칭 브리핑 문장 |
| POST | `/nights/{id}/decide` | 판정 실행 (실제는 수 21시 배치, 데모는 버튼) |
| GET | `/nights/{id}` | 판정 결과 |
| GET | `/public/alleys/{id}/tonight` | 손님 화면: 확정 가게, 혜택, 상품권, 경로, 혼잡 문구 |
| POST | `/demo/congestion` · `/demo/reset` | 데모 조작 |

로그인 없이 **가게마다 고유 토큰 링크**로 진입 (기획안의 "설치 없이 링크로 연다").

## 6. 브리핑: 템플릿이 먼저, LLM은 말투만

```
1) 엔진 값:      {night:"금", hours:2, break_even:36088, ticket:67000}
2) 템플릿:       "이번 금요일은 손님이 올 밤이에요. 자정까지 {hours}시간 더 열면
                 {break_even|만원} 넘게 팔아야 남아요."
3) (선택) Gemini: 자리표시자는 그대로 두고 말투만 다듬기 (구조화 출력)
4) 검증:         자리표시자가 모두 그대로인지 확인 → 아니면 템플릿 사용
5) 치환:         마지막에 엔진 값으로 채움
```

LLM이 숫자를 직접 쓰지 않으므로 한국어 금액을 다시 파싱해 대조할 필요가 없고, LLM이 실패해도 데모는 템플릿으로 돌아갑니다.

## 7. 화면

- **사장 `/owner/[token]`**: 남는지 보기 → 조건 걸기 → 결과 (그림 1의 세 단계)
- **손님 `/tonight/[alley]`**: 성사된 밤에만. 혼잡도별 머리 문구, 지도와 경로, 가게 목록(자정까지, 혜택, 달빛상품권), 가는 길
- **데모 `/demo`**: 판정 실행, 혼잡도 토글, 초기화

## 8. 데모 시나리오

가상 사장 5곳의 조건을 **[2, 3, 3, 4, 8]**로 시드.

| 심사위원이 거는 조건 | 결과 |
|---|---|
| 참여하지 않음 | 미성사 |
| 1~4곳 | **5곳 확정** (3곳이면 그림 3과 동일) |
| 5곳 이상 | 미성사 |

메시지: "사장님이 참여해야 이 골목이 열립니다." 확정 → 손님 화면 → 혼잡도 토글로 문구 변화.

## 9. 역할 분담 (기획안 담당 기준)

| 담당 | 작업 |
|---|---|
| 백엔드·데이터 | seed 전처리, 규칙 엔진·테스트, API, DB |
| 프론트엔드·지도 | 사장 3단계 화면, 손님 화면, 지도·경로, 데모 조작판 |
| AI·디자인 | 브리핑 템플릿, Gemini 다듬기·검증, 화면 디자인 |
| 기획·PM | 데모 시나리오, 가상 사장 데이터, 발표, 미정 항목 결정 |

## 10. 진행 순서

1. 뼈대와 엔진: 레포 구조, docker-compose, 규칙 엔진과 테스트
2. 데이터와 API: seed 전처리, DB, API
3. 화면: 사장 → 손님 → 데모 조작판
4. 브리핑: 템플릿 → Gemini
5. 리허설: 시나리오 반복, 모바일 실기기, 배포 (Vercel + Render/Fly.io, 또는 VM 한 대에 docker-compose)

## 11. 코딩 전에 정할 것

1. 조건 N에 자기 가게 포함 여부 (엔진은 그림 3에 맞춰 "포함 + 여유 1곳")
2. 지도 API: 카카오맵 vs 네이버 지도 (카카오맵이 기획안 PoC와 연결)
3. 가게 목록 범위: 반경 200m 106곳 vs 외식 130곳
4. 본선 일정
