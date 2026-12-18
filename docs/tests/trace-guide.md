# AI가 어떤 자료를 보고 답했는지 확인하기

시연 서버를 `DEMO_MODE=1`로 실행하면 기본적으로 `POST /api/agent/chat`과 `POST /api/agent/respond` 요청마다 `demo/.agent-traces/`에 Markdown 파일이 하나 생긴다. 서버를 재시작해야 새 코드가 적용된다. 브라우저 개발자 도구의 네트워크 탭에서 응답 헤더 `X-Agent-Trace-Id` 값을 찾아 같은 이름의 `.md` 파일을 연다. 파일명 시각은 UTC이고, 각 단계의 ms는 처리 시작부터 누적한 시간이다.

## 어느 단계에서 틀렸는지 찾기

| 단계 | 확인할 내용 |
|---|---|
| input · context | 질문과 시연 날짜, 역할, 점포, 회차, 버전, 운영 단계, 확정 목록 |
| intent · search | 이번에 인식한 업종과 기존 기억, 실제 조회에 사용한 태그나 업종, 출발 코드와 제외 조건 |
| search_result | 가게 조회 함수 또는 시연 데이터가 돌려준 가게, 도보 시간, 마감과 혜택 |
| simulation · calculation | 사장 질문에서 뽑은 가상 조건과 인원, 기존 참여 조건, 손익·성사 계산 결과 |
| candidate · demand · history | 후보일과 근거 출처, 미충족 집계의 대상 밤, 점포별 과거 기록. null은 정보 없음이고 0은 확인된 0건이다. |
| topics · topic_choice | 사장 질문에서 규칙으로 고른 주제. 규칙으로 못 고르면 모델이 고른 주제와 채택 여부가 `topic_choice`에 남는다. |
| prepared | 서버가 확보한 전체 조회 자료, 검증 기준 문구, 호출 경로, 모델과 제한 시간 |
| tool_result · model_request | 손님의 단순 질문은 서버 문구만 전달한다. 조회가 하나인 사장 질문은 모델을 부르지 않는다. 사장 복합 질문은 질문에 맞춰 서버가 고른 도구의 결과와 서버 요약을 전달한다. `prepared`의 전체 자료가 모델 입력에 그대로 들어가지는 않는다. |
| model_response · validation | 모델이 작성한 답변과 검증 결과. `missing`은 빠진 값이고 `unexpected`는 새로 생긴 값이다. |
| skip · model_error | 모델을 생략한 이유(`unsafe_request`, `other_shop_private`, `off_topic`, `condition_out_of_range`, `unverified_menu`, `answered_from_records`, `resident_stop`) 또는 오류 종류와 HTTP 상태. 모델이 응답하지 않았으면 모델 원문 단계가 없다. |
| recheck · final | 생성 중 상태 변경이나 주민 중단 여부를 확인한 뒤 서버가 반환한 결과 |

실제 검색은 DB와 시연 자료를 대상으로 한다. 외부 검색엔진 키워드나 모델 내부 사고 과정은 기록하지 않는다. 사실 검증은 숫자·일부 가게명·보장 표현·문장 수에 한정되므로 통과해도 관계를 잘못 설명했는지 직접 대조한다.

## 같은 자료로 다시 확인하기

PowerShell에서 저장소 루트를 기준으로 실행한다. 기본 명령은 DB를 조회하거나 Claude를 호출하지 않고, 파일에 기록된 모델 원문과 검증 기준 문구를 현재 검증기로 다시 비교한다.

```powershell
Set-Location demo
$log = Get-ChildItem .agent-traces/*.md | Sort-Object LastWriteTime -Descending | Select-Object -First 1
.venv/Scripts/python.exe -m agent.replay $log.FullName
```

모델을 실제로 호출했던 기록에서만 아래 유료 옵션을 쓸 수 있다. 같은 모델과 저장된 자료를 사용하되 현재 코드의 프롬프트와 도구 선택을 다시 실행한다. 일반 질문은 원문을 재입력해 지문이 일치해야 한다. DB나 세션은 바뀌지 않는다. 모델 선택과 답변은 실행마다 달라질 수 있다.

```powershell
.venv/Scripts/python.exe -m agent.replay $log.FullName --live
```

## 보관 범위

시연용 가상 데이터로만 사용한다. 일반 질문은 SHA-256 지문만 보관하며 원문 기록 대상은 `demo/agent/trace.py`의 EXAMPLES다. 모델 답변과 점포별 자료가 포함되므로 원본 파일을 공유하거나 공개 저장소에 올리지 않는다. 자동 삭제 기능은 없다. 필요가 끝난 기록은 직접 정리한다. 시연이 아닌 환경에서는 `DEMO_MODE=0` 또는 `AGENT_TRACE=0`을 사용한다.
