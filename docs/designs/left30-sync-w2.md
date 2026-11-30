# W2: 기록 서버 동기화와 새 폰 복원

> 상태: eng 리뷰 끝남(2026-11-30, 결정 D1~D12, 아래 Eng Review). 근거: `left30-timer-modes.md`의 SYNC D11·D5(S-A), R9(목표 지우기), Codex 3(복원 계약), `TODO.md` W2 "서버 entry 표 마이그레이션 + 동기화".

## 1. 왜

지금 기록(entry)·항목·목표·새 모양 계획 블록은 폰에만 있다. 서버로 가는 것은 측정용 이벤트와 옛 표(slot·plan·옛 block)뿐이다.
- 폰을 바꾸거나 앱을 지우면 기록이 사라진다(사용자 질문 "휴대폰 바꾸면 못보는거?", 2026-11-30).
- 테스터 기록을 서버에서 볼 수 없어 2주 검증 지표(S1~S3)를 서버에서 셀 수 없다.
- D5(S-A): 테스터 빌드 전에 W2. 그때까지 서버가 모르는 값은 큐에 남아 있다(`application/sync/serverKnown.ts`).

## 2. 범위

포함:
1. 서버에 새 표: 기록(멈춤·뽀모도로 포함), 항목, 목표(앱 `plan_v3`), 계획 블록(앱 새 모양 `block`).
2. 앱이 이 네 가지의 바뀐 행을 빠짐없이 서버로 보낸다. 지우기도 보낸다(R9 목표 지우기 포함).
3. 처음 W2 앱을 열면 지금까지의 기록 전체를 한 번 올린다(backfill).
4. 로그인할 때마다 서버의 기록을 내려받아 이 기기 기록과 합친다(복원, D6). 로그인 전에 기록한 새 폰도 옛 기록을 본다.
5. 큐에 남아 있던 새 모양 블록(옛 `/sync/blocks`가 받지 못함)은 큐에서 지우고 새 경로로 올린다. 앱 이벤트 종류는 이미 서버와 같다(외부 검토 2).
6. 옛 Play Store 앱이 쓰는 옛 경로(`/sync/slots`·`/sync/plans`·`/sync/blocks`·`/events`)는 그대로 받는다.

넣지 않음(NOT in scope):
- 두 기기를 동시에 쓰는 실시간 병합(로그인 때 한 번 합칠 뿐, 로그인 중에 다른 기기 변경을 계속 받지 않는다).
- 서버 지우기 표시 정리(테스터 규모에서는 작다, TODO).
- 웹 화면, 서버에서 보는 관리 화면.
- 타이머 세션 손으로 고치기(보류 E4).
- 옛 slot·plan 표 지우기(옛 앱이 남아 있는 동안 유지).

## 3. 설계

### 3.1 데이터 흐름

```
 앱 쓰기(entries·timerLogic·goals·items·records·todoLogic …)
        │  쓰는 쪽은 그 행의 updated_at을 지금으로 올린다(LWW 시각, 외부 검토 3)
        ▼
 SQLite 트리거 ── AFTER INSERT/UPDATE/DELETE ON entry·pause·pomodoro·item·plan_v3·block
        │        → sync_dirty(kind, key, rev) (PK(kind,key), 고칠 때마다 rev+1, D3)
        │        UPDATE로 키가 바뀌면 OLD 키·NEW 키 둘 다(D10)
        │        WHEN NOT EXISTS (SELECT 1 FROM sync_mute) (지우기·복원 중 쉼, D4)
        ▼
 dirty 보내기(새 앱 모듈, D2) ── 포그라운드 복귀 + 기록·타이머·목표를 바꾼 뒤(외부 검토 10)
   dirty 키를 읽어 지금 행으로 문서를 만든다
   · 행 있음 → 전체 문서(entry는 pauses[]·pomodoro 포함)
   · 행 없음 → {key, deleted:true, updated_at:지운 때}  (다른 열은 비움, 외부 검토 7)
   순서: 항목 → 기록 → 목표 → 블록
        │  POST /sync2/{items,entries,goals,blocks}  (≤500건·≤900KB, 413·5xx 나누기 그대로)
        ▼
 서버: 항목마다 검증 → SAVEPOINT → upsert(LWW: client_updated_at이 더 클 때만) (D7·D9)
        │  응답 {accepted, rejected}
        ▼
 앱: accepted 키의 dirty 줄을 보낼 때 읽은 rev와 같을 때만 지운다(D3)
     rejected 키는 sync_dirty_dead(kind, key, reason)로 옮긴다(외부 검토 12)

 이벤트(append-only)는 지금 sync_queue 그대로.
```

### 3.2 서버 표 (새 마이그레이션 하나)

| 표 | 키 | 열 | 비고 |
|---|---|---|---|
| 기록 | (user_id, id) | item_id, how, start_at·end_at·planned_end_at(bigint ms), tz, note, pauses jsonb, pomodoro jsonb, deleted, client_updated_at(bigint), updated_at(서버 시각) | 멈춤·뽀모도로는 기록과 함께만 읽고 쓰므로 jsonb |
| 항목 | (user_id, id) | parent_id, name, hidden, deleted, client_updated_at, updated_at | 기본 7칸 id는 모든 기기에서 같다 |
| 목표 | (user_id, local_date, item_id) | target_minutes, position, deleted, client_updated_at, updated_at | R9: 지우기는 deleted=true |
| 계획 블록 | (user_id, id) | item_id, title, start_at·end_at(ms), tz, state, ended_how, deleted, client_updated_at, updated_at | 옛 `block` 표와 따로 둔다(옛 앱 호환) |

- 표 이름은 구현 때 옛 표(`slot`·`plan`·`block`)와 겹치지 않게 정한다.
- 지우기 표시(deleted=true)는 키와 client_updated_at만 있어도 된다. 그래서 키가 아닌 열은 NULL을 허용하고, 필수 열 검증은 deleted=false일 때만 한다(외부 검토 7).
- 지우기 표시는 서버에 남는다. `putAnswer`(`application/record/entries.ts:87`)는 답을 고칠 때마다 지우고 새 id로 넣으므로 표시가 하나씩 는다. 테스터 규모에서는 그대로 두고 정리는 TODO로 한다.
- 외래 키 없음: 앱이 원본이고 보내는 순서로 맞춘다. 서버는 값 형식만 검증한다.
- 계정 삭제(`DELETE /me`)는 네 표도 지운다.

### 3.3 서버 API

- `POST /sync2/items|entries|goals|blocks`: 지금 `/sync/*`와 같은 계약이다. 항상 200 `{accepted, rejected}`, 항목별 검증, 500건·1MB 넘으면 413.
- 쓰기(D7·D9): 항목마다 따로 저장한다. 지금 `writeItem`(SAVEPOINT, DB 오류 → rejected 'db_error')과 크기 검사를 작은 공용 파일로 빼서 옛 `/sync`와 새 `/sync2`가 함께 쓴다. 다중 행 upsert 문장은 쓰지 않는다.
- `GET /sync2?cursor=<불투명>`(D12): 복원.
  - 한 페이지에 500행을 준다.
  - 표 순서(항목 → 기록 → 목표 → 블록)로 읽고, 표 안에서는 키 순서로 읽는다.
  - 커서는 (표, 마지막 키)다. 기본 키 인덱스로 충분하다.
  - 지우기 표시도 내려준다. 합칠 때 로컬 행을 지우는 데 쓴다.
- 옛 `/sync/*`·`GET /sync`는 그대로 둔다.

### 3.4 앱

- 마이그레이션 v8:
  - `sync_dirty(kind, key, rev)`, `sync_mute(one)`, `sync_dirty_dead(kind, key, reason, at)`를 만든다.
  - 트리거를 만든다. 트리거 안에서 `INSERT … ON CONFLICT DO UPDATE`가 expo-sqlite와 node:sqlite 둘 다에서 되는지는 구현 첫 단계에서 확인한다(외부 검토 11).
  - 지금 행 전체를 dirty로 넣는다(backfill).
  - `sync_queue`의 `kind='block'` 줄을 지운다. 새 경로가 이 블록을 다시 올린다(외부 검토 2).
- 블록 큐 정리: `saveBlock`(`application/db/records.ts:40`)의 `enqueue`를 없애고, 큐 종류와 serverKnown에서도 블록을 뺀다(외부 검토 2).
- 쓰는 쪽 규칙: 행을 바꾸는 모든 쓰기는 그 행의 `updated_at`을 지금으로 올린다.
  - 멈춤·뽀모도로를 바꿀 때는 entry의 updated_at을 올린다.
  - 지금 이 규칙을 지키지 않는 곳도 고친다. 예: `restoreGoal`의 position 밀기(`application/record/goals.ts:84`).
  - 테스트로 지킨다(외부 검토 3).
- 트리거 끄기 표시(D4):
  - `wipeLocalData`와 복원 쓰기는 같은 트랜잭션 안에서 표시를 넣고, 끝에 지운다.
  - `wipeLocalData`의 지우는 목록에 `sync_dirty`와 `sync_dirty_dead`를 더한다.
  - 복원 중에도 서버로 다시 올려야 하는 쓰기(D10 옮기기, D11 닫기)는 표시를 끄지 않고 dirty에 직접 넣는다(외부 검토 8).
- 보내기:
  - 지금 엔진의 나누기·재시도·401·needs_login·계정 전환 잠금(pauseSync)을 그대로 쓴다.
  - 부르는 때는 지금처럼 포그라운드로 돌아올 때다. 여기에 기록 시트 저장 뒤, `afterTimerChange`, 목표를 바꾼 뒤를 더한다(외부 검토 10).
- 복원(D6·D10·D12):
  - 언제: 로그인 직후(afterLogin, claimAccount 다음)에 시작한다. 복원 상태(커서, 끝남 여부)는 setting에 둔다. 앱을 시작할 때 끝나지 않은 복원이 있으면 이어 받는다.
  - 화면: 받는 동안 "기록을 불러오는 중" 한 줄을 띄운다.
  - 받은 행 쓰기:
    - 끄기 표시를 켠 채 쓴다.
    - 같은 키가 로컬에도 있으면 client updated_at이 큰 쪽이 이긴다. 로컬이 이기면 dirty가 남아 서버로 올라간다.
  - 같은 이름 항목이 다른 id로 양쪽에 있으면(D10):
    - 순서: 묶기를 먼저 하고 서버 항목을 넣는다(`item_name` UNIQUE 때문).
    - 서버 id로 묶는다. 로컬 기록·목표·블록의 item_id를 서버 id로 옮기고, updated_at을 지금으로 올린 뒤 로컬 항목을 지운다.
    - 옮긴 키와 지운 키는 dirty에 넣는다.
    - 같은 날 목표가 양쪽에 있으면 updated_at이 큰 쪽만 남긴다.
    - 서버에서 이름이 바뀌어 로컬의 다른 항목과 이름이 같아진 경우도 같은 방식으로 묶는다.
- 진행 중 타이머(D5·D11):
  - 로컬과 서버를 합쳐 진행 중 기록이 둘 이상이면, 가장 늦게 시작한 하나만 진행 중으로 둔다(`entry_running` 유일 인덱스).
  - 나머지의 끝 시각은 `min(다음 세션 시작, 열린 멈춤의 시작, 자동 정지 시각, 지금)`이다.
  - 닫은 행은 dirty에 넣는다.
- 트리거 확인 테스트: 트리거가 있어야 할 표마다 `sqlite_master`에 트리거가 있는지 본다. 이후 마이그레이션이 표를 다시 만들면 트리거도 사라지기 때문이다(외부 검토 11).

### 3.5 배포 순서

1. 서버: 마이그레이션 + `/sync2` 배포(옛 경로 유지). 운영 DB 마이그레이션 바로 뒤에 배포한다(2026-11-30 event 키 사고의 교훈).
2. 앱: v8 + 보내기 + 복원. 서버가 먼저 있으므로 앱이 올라가는 즉시 backfill이 받아들여진다.

## 4. 실패와 경계

| 경우 | 처리 |
|---|---|
| 네트워크 없음 | dirty가 남아 다음에 보냄(지금 백오프) |
| 같은 행을 보내는 중 또 고침 | rev가 달라 dirty가 남음(D3) |
| 계정 지우기·복원 쓰기 | 끄기 표시로 트리거가 쉼. wipe는 sync_dirty도 지움(D4) |
| 행 하나를 서버가 거절 | rejected → `sync_dirty_dead`. 나머지는 저장(D9, 외부 검토 12) |
| 서버가 400(형식 오류)으로 배치 전체를 거절 | 지금 엔진처럼 배치를 나눠 한 줄까지 좁힌 뒤, 그 줄만 `sync_dirty_dead` |
| 기록 1년치(약 1.7만 줄[estimated]) backfill | 500건씩 약 35번, 한 번에 1~2초[estimated] |
| 다른 카카오 계정으로 로그인 | 지금처럼 로컬을 지움(claimAccount). 서버에는 앞 사람 기록이 남음 |
| 복원 중 앱 종료·네트워크 끊김 | 받은 페이지까지 저장. 앱을 다시 시작할 때 커서부터 이어 받음(D12) |
| 같은 이름 항목이 두 기기에서 다른 id | 서버 id로 묶고 로컬 참조를 옮긴 뒤 updated_at을 올림(D10) |
| 진행 중 기록이 둘 이상 | 최근 하나만 진행 중. 나머지는 min(…)으로 닫음(D5·D11) |
| 이후 마이그레이션이 표를 다시 만듦 | 트리거 확인 테스트가 실패해 알려 줌 |

## 5. 테스트

- 서버 e2e(실제 Postgres):
  - 네 경로의 upsert·LWW·지우기 표시(필수 열 없음)·413을 확인한다.
  - DB가 거절한 한 항목만 rejected되고 나머지는 저장된다(D9).
  - 같은 배치에 같은 키가 두 번 와도 된다.
  - 복원 페이지가 표 경계와 커서 이어 받기에서 빠지거나 겹치지 않는다(D12).
  - 계정 삭제가 새 표까지 지운다.
  - 옛 `/sync`도 공용 쓰기 규칙으로 그대로 통과한다(D7).
- 앱(node:sqlite):
  - 트리거가 모든 쓰기 경로에서 dirty를 만든다:
    - 기록 시트 저장·지우기·되돌리기
    - 타이머 시작·일시정지·재개·정지·자동 정지
    - 목표 추가·지우기·되돌리기
    - 항목 만들기·이름 바꾸기
    - 블록 저장·지우기
  - 같은 경로들이 updated_at을 올린다.
  - 트리거와 dirty 처리:
    - 표마다 트리거가 있다.
    - 지운 행은 지우기 표시 문서가 된다.
    - 보내는 중에 고치면 rev가 달라 dirty에 남는다(D3).
    - wipe 뒤 dirty가 비어 있다(D4).
    - rejected 행은 sync_dirty_dead로 간다.
  - v8: backfill이 지금 행 전체를 dirty로 넣고, 큐의 block 줄이 지워진다.
  - 복원:
    - 빈 기기에 복원
    - 로컬 기록이 있는 기기에 합치기, 로컬 행이 더 새로운 경우(D6)
    - 같은 이름 항목 묶기, 목표 충돌, 이름 바꾸기 충돌(D10)
    - 진행 중 기록이 둘 이상일 때 닫는 시각(D11)
    - 앱 시작 때 이어 받기(D12)
    - 복원 뒤 dirty에는 옮긴 행과 닫은 행만 있다.
- 폰:
  - 로그인 → 기록이 서버로 → 앱 지우고 다시 설치 → 로그인 → 기록이 돌아온다.
  - 로그인 없이 기록한 뒤 로그인 → 옛 기록과 합쳐진다.

---

## Eng Review (W2, /plan-eng-review, 2026-11-30)

검토 대상: 이 문서 1~5절. 초안을 결정 D1~D12와 외부 검토로 고친 것이다.

Scope record:
- feature answers: D1 A "함께 한다"(목표·새 모양 계획 블록, R9 포함).
- structure: A Original arrangement. D2 답이며, 권장 B를 고르지 않았다. 서버 새 `/sync2` 모듈, 앱 새 보내기·복원 모듈, 약 22파일[estimated].
- accepted scope: 1~5절.
- pending remedies: 없음.

### Decision ledger

| ID | 질문 | 답 | 상태 |
|---|---|---|---|
| D1 | 목표·블록 함께 | A 함께 | approved |
| D2 | 파일 배치 | A Original(새 모듈) | approved |
| D3 | dirty 지우기 판단 | A rev 번호 | approved |
| D4 | 지우기·복원 중 트리거 | A 끄기 표시 + sync_dirty 지움 | approved |
| D5 | 진행 중 둘 이상 | A 최근 하나만 진행 중 | approved, 닫는 시각은 D11 |
| D6 | 복원 조건 | A 로그인 때 항상 합침 | approved |
| D7 | 서버 쓰기 규칙 공유 | A 공용 파일 | approved |
| D8 | 복원 커서 | A (시각, 키) | D12가 대체 |
| D9 | 서버 저장 방식(외부 1) | A 항목마다 | approved |
| D10 | 합치기 규칙(외부 3·8·9) | A 합침 + 규칙 셋 | approved |
| D11 | 닫는 시각(외부 4) | A min(…) | approved |
| D12 | 복원 이어 받기·커서(외부 5·6) | A 앱 시작 때 이어 받기 + 키 커서 | approved |
| 외부 2·7·10·11·12 | 사실 정정·빠진 처리 | 계획에 반영(새 선택 없음) | applied |

Approval readiness: PASS. D1~D7과 D9~D12에는 사용자 답이 있다(2026-11-30). D8은 D12로 대체됐다.

### What already exists

- `server/src/sync/sync.service.ts`의 `writeItem`(항목별 SAVEPOINT)과 크기 검사: 공용 파일로 빼서 다시 쓴다(D7).
- `application/sync/engine.ts`: 새 보내기 모듈이 나누기·재시도·401·pauseSync를 같은 방식으로 쓴다.
- `application/db/schema.ts`의 `mergeItem`(v5 항목 합치기): D10 묶기의 본보기다. 다른 점은 updated_at을 올리고 dirty를 남긴다는 것이다.
- `application/record/timerLogic.ts`의 `activeReachAt`·`AUTO_STOP_MS`: D11 식의 "자동 정지 시각"에 쓴다.

### Failure modes

조용히 깨질 수 있던 세 가지를 막았다.
- LWW 무시: 쓰는 쪽이 updated_at을 올리고 테스트로 확인한다.
- 큐 블록이 실패 보관함으로 감: 큐에서 지우고 enqueue를 없앤다.
- 복원 중 일부 기록 빠짐: 키 커서를 쓰고, 앱을 시작할 때 이어 받는다.

남은 위험은 트리거 안 UPSERT가 두 SQLite에서 지원되는지다. 구현 첫 단계에서 확인한다.

### Worktree parallelization

| 단계 | 모듈 | 의존 |
|---|---|---|
| 서버 표·/sync2·공용 쓰기 | server/src | — |
| 앱 v8·트리거·보내기 | application/db, application/sync | 서버 계약(이 문서로 고정) |
| 앱 복원·합치기 | application/sync, application/components/login | 앱 v8 |

Lane A는 서버, Lane B는 앱(v8 → 복원)이다. 계약이 문서로 고정돼 있어 두 레인을 나란히 진행할 수 있다.

## GSTACK REVIEW REPORT

| 검토 | 상태 | 비고 |
|---|---|---|
| Eng review | 끝남(issues_found → 모두 결정) | D1~D12, 외부 검토 12건 처리 |
| Outside voice | Claude 에이전트 완료 | Codex는 쓸 수 없음(Windows 도우미 실행 실패) |
| CEO / Design | 해당 없음 | 화면 변화는 "기록을 불러오는 중" 한 줄 |

VERDICT: 구현 준비됨(ENG CLEARED).
