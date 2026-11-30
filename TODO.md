# TODO — LEFT30 재출시

> 정본: 결정은 `docs/designs/left30-timer-modes.md`(타이머 개편, 리뷰 기록)와 `docs/designs/left30-visual.md`(화면), 재출시 전체는 `docs/designs/left30-relaunch.md`.
> 서버는 Vercel(Hobby) + Neon(Free), `https://api.left30.app`. 배포 체크리스트 정본은 `docs/deploy.md`.
> 옛 Oracle 계획과 옛 서버·앱 리팩터 목록(todo·timetable API, firebase 푸시 크론 등)은 코드를 새로 짜면서 없어져 지웠다(2026-11-26). 기록은 git 이력에 있다.

## 1. 지금 순서

### 리뷰
- [x] **디자인 리뷰 5(CEO 4 뒤처리)** — 끝(2026-11-26). `left30-visual.md` 4.3f J1~J14. 남은 확인(정지 줄 세 줄 높이, 고정 알림 버튼 글자 잘림)은 실기기에서
- [x] **eng 리뷰 6(CEO 4)** — 끝(2026-11-26). R30 구간 함수 `studySpans`, R31 늦은 [30분 더] = 휴식, R32 종료 겹침 확인, 외부 검토 정정 8. 구현 세부는 `left30-timer-modes.md` eng 6 Implementation Tasks 1~6

### 구현 (W1, 이 순서. 세부는 `left30-timer-modes.md` Implementation Tasks와 eng 4·5)
- [x] **T7'** (59f9b90) — 답 7칸 목록과 기본 항목을 `db/types.ts` 한 곳에, 탈퇴 지우기는 기본 id 제외 (CC ~20분)
- [x] **T16** — v5 이전: 옛 slot 기록을 entry로, v3 목록 얼리기 (CC ~30분)
- [x] **T15·T20** — 알림 답을 entry로만 쓰기, 기록 시트·놓친 시간 7칸, [그대로 계속 · 항목](R19·R25·R26), 정한 끝이 지난 타이머 정지(R24), 홈 줄 순서 (CC ~1.5시간)
- [x] **CEO 4 화면·계산** (eng 6 Tasks 1~6, 알림 버튼 글자는 Kotlin이라 개발 빌드 다시 만듦) — 큰 숫자 = 이번 집중/이번 휴식(시:분:초, `00:42:10`), 바닥 오늘 공부·휴식, 정지 줄 오늘 합계, 고정 알림(끝 시각 줄), 휴식 규칙(S3·S7·S10), 자정 "(0시부터)" (CC ~1시간)
- [x] **T21** — 시작 시트: 방식 → 공부 칩 → [시작] (디자인 리뷰 4)
- [x] **T18** — `ping_answered`에 칸·항목 (CC ~10분)
- [x] **T9** — 할 일 목표(공부·과목만, H3). 목표 줄 실제는 타이머 공부만 셈(2026-11-26 사용자 결정)
  - [x] 목표 줄·추가 시트·항목 관리·아침 제안·홈 막대(c2ebc4e)
  - [x] **할 일 블록 7칸(R18·R23)**: R7 모양으로 block 표를 새로 만든다(2026-11-26 사용자 "표 새로 만듦"). id·item_id·start_at·end_at(정수 ms)·tz·state·ended_how·deleted·updated_at, 옛 title은 같은 이름 항목으로, 고르는 목록은 알림 답 7칸. 블록을 쓰는 18개 파일(blockLogic·todoLogic·batchLogic·scheduler·timeline 계획 상자·BlockEditSheet·TodoScreen·records·sync) 고침. 서버가 모르는 새 모양은 serverKnown으로 큐에 남김(W2에서 서버 block 변경)
- [ ] 단계마다 실기기(갤럭시) 확인

### W2 (테스터 빌드 전)
- [ ] **지난 기록 화면(CEO 5, 2026-11-27)** — 디자인 6·eng 7 끝. 구현 순서 E7-1 → E7-4(`left30-timer-modes.md` Eng Review 7 Implementation Tasks) `left30-timer-modes.md` CEO 리뷰 5
  - ① 공부 계산을 하루·기간 함수로(홈·목표 줄과 같은 숫자) ② Timetable 한 열 부품 떼기 ③ 기록 탭 오른쪽 위 [지난 기록] → [날짜별|주간|월간](K1~K4·K8~K12), 그날 자세히(두 줄 머리 K5), 달력(주간 한 줄·월간 한 달, 날마다 막대 없음 K2) ④ 그저께 전 칸 시트는 그 칸만(D12) ⑤ `loadTimelineEntries` 멈춤·뽀모도로 Map ⑥ 밤 `sub`·`border` 값 고치기(T-D1) ⑦ 고양이 띠 여백(K7)
  - [ ] **K13(2026-11-30, 디자인)**: 오른쪽 위 [지난 기록] 버튼 → 시간표 탭 위쪽 두 탭 [오늘 | 지난 기록](H9, 48dp). 지난 기록 새 화면의 뒤로 줄을 없애고 본문을 탭 안으로, 그날 자세히 '‹ 지난 기록'은 시간표 탭의 지난 기록으로(`left30-visual.md` 4.3g K13)
- [ ] 과목 화면
- [ ] 서버 entry 표 마이그레이션 + 동기화(서버가 모르는 값은 큐에 남겨 W2 뒤 올림, SYNC B)
- [ ] 설계서 개정, release(EAS preview) 빌드
- [ ] **2주 테스트 지표를 '알림 답'과 '타이머'로 나눠 보기** — 테스터 모집 전 (2026-11-18 디자인 리뷰 3 G24)
  - S1을 "타이머 밖 알림 답"과 "타이머 세션"으로 나누고, 알림 끄기·자동 재개 횟수도 따로 센다. 타이머 때문에 알림 기회가 적었던 날을 응답 실패로 치지 않는다. 모집 문구에 "30분마다 묻는다"를 넣는다. `left30-relaunch.md` S1~S3, `left30-timer-modes.md` VAL
- [ ] 공부하는 테스터 5명 모집, 2주 검증

## 2. 배포 남은 것 (`docs/deploy.md`)
- [ ] Neon Free 되돌리기(restore) 보관 기간 확인
- [ ] 테스터 전까지 PC에서 `pg_dump` 사본을 남기는 방법 정하기
- [ ] 실사용 확인: 기록이 Neon에 들어오는지, 다음 날 알림이 제때 오는지, PC가 꺼져 있어도 앱이 도는지

## 3. 저장소 정리
- [ ] `refactor/architecture` 푸시 → `main` PR
- [ ] 병합 뒤 옛 브랜치 정리: `feature/fe`, `develop/fe`, `develop/be`, `feature/be`, `master`, `release`
- [ ] `application/android_backup/` 삭제(네이티브 폴더는 prebuild로 생성)
- [ ] 루트 `package-lock.json` 남은 파일 삭제
- [ ] 앱 `api/userApi.tsx`(옛 서버용 user API, 탈퇴 모달이 아직 씀) 정리
- [ ] 루트 README: 모노레포 구조, 로컬 실행 방법

---

# 보류 — 결정 대기

- [ ] **타이머 세션 손으로 고치기·넣기(올클 '시간 수정')** — 나중에 (2026-11-27 CEO 5 E4)
  - 테스터 뒤 따로 CEO 리뷰. 손으로 넣은 시간을 S4(타이머로 잰 공부만)·목표 줄(타이머만 셈)에 넣을지, 멈춤·뽀모도로 구간이 있는 세션을 고치는 규칙부터. 지금은 FORGOT 끝 시각 고치기뿐
- [ ] **하루 기록 이미지 내보내기(올클 '사진 내보내기')** — 나중에 (2026-11-27 CEO 5 E5)
  - 테스터가 공유를 원하는지 본 뒤 디자인 리뷰와 함께. 이미지는 react-native-view-shot(새 의존성, 네이티브 재빌드), 의존성 없는 대안은 글자 요약 Share

- [ ] **공부 중 고양이가 시 자리를 가리는 정도** — 지금대로, 크다 싶으면 조정 (2026-11-30 사용자)
  - 큰 숫자 오른쪽 맞춤 뒤 엎드린 고양이(키 64)가 시 두 자리를 거의 가린다. 후보: B 엎드린 고양이 키 52(권장), C 책상 끝에 걸쳐 앉기. 시안 `~/.gstack/projects/wonseokjee-LEFT30_APP/designs/big-number-20261130/cat-cover.html`
- [ ] **트랜잭션 안 바깥 DB 호출 감지** (2026-10-24 /plan-eng-review D13)
  - 트랜잭션 안에서 `tx` 대신 `db`를 부르면 서로 기다려 앱 DB가 오류 없이 멈춘다. 후보: 트랜잭션 5초 초과 시 `console.error` 경고
- [ ] **화면 켜 두기** — 나중에 (2026-11-16 사용자 요청)
  - `expo-keep-awake`(expo가 이미 의존)를 직접 의존성으로 올리고 `useKeepAwake`. 홈을 볼 때만 / 스위치 / 타이머 진행 중에만 중 정한다
- [ ] **목표 추가 시트 칩 범위 다시 정하기** — 조사 (2026-11-18 eng 3 R15)
  - 테스터 2주 뒤 이름을 다시 친 불편을 묻고, 칩을 "숨기지 않은 모든 항목, 최근 사용순"으로 넓힐지 정한다. Depends on: T9
- [ ] **응답 연속 기록(스트릭) 표시** — 연기 (2026-10-13 CEO E4). S1~S3 판정 뒤
- [ ] **Android 홈 위젯(오늘 계획 대비 실제 막대)** — 연기 (2026-10-13 CEO E6). S2 충족 뒤
- [ ] **저녁 한 줄 회고 알림(E2)** — 보류 (2026-10-27). 방해금지가 여러 개(D19)라 보낼 시각 규칙을 다시 정해야 한다
- [ ] **서버 요청 횟수 제한(rate limit)** — 공개 출시 전 필수 (2026-10-15 CEO R2, D22). `@nestjs/throttler`, P2
- [ ] **기기 시계 변경 대응** — 범위 밖 (2026-11-25 CEO 4 남는 위험). 저장된 시각만으로 실제 경과를 되살릴 수 없다. 지금은 음수만 막는다
- 안 하기로 함(CEO 4): 긴 휴식 알림(E2), 어제와 비교(E3)
