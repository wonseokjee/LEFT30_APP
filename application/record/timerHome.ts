import { getSetting, setSetting } from '@/db/records';
import { STUDY_ITEM, TIMER_HOWS, type Db, type TimerKind } from '@/db/types';
import { localParts, MINUTE_MS } from '@/lib/localTime';
import { inQuiet, isPaused, type Pause, type Quiet } from '@/scheduler/plan';
import { msIn, restSpans, studySpans, type StudyInput, type TimelineEntry } from './timeline';
import { activeMs, openPause, pomodoroPhase, type PomodoroCfg, type Running } from './timerLogic';

/*
 * 홈 타이머 화면 계산(T5, left30-visual.md 4.1·4.3c, timer-modes HOME·CONTROL·FORGOT).
 *
 *  평소:     다음 30분 기록 알림까지            진행 중:   TOEIC · 타이머 · 18분 남음
 *            12:41                                      00:42:10                 ← 이번 집중(CEO 4), 휴식 중에는 멈춤(J15)
 *            [시작] [정지(꺼짐)]                         이번 TOEIC 00:42:10   타이머 공부 02:35:20  ← 양쪽(J16)
 *                                                       [일시정지] [정지]
 *
 * 숫자 형식: 타이머는 늘 시:분:초(hmsText, S11). 30분 알림 남은 시간은 분:초(clockText). 화면 읽기는 늘 단위를 붙인다.
 */

export const KIND_LABEL: Record<TimerKind, string> = { stopwatch: '스톱워치', pomodoro: '뽀모도로', timer: '타이머' };
export const KIND_HINT: Record<TimerKind, string> = {
  stopwatch: '멈출 때까지 셉니다',
  pomodoro: '', // 고른 구간 값으로 만든다(pomodoroHint)
  timer: '끝 시각을 정합니다',
};
export const POMODORO_PRESETS: Pick<PomodoroCfg, 'focus_min' | 'break_min'>[] = [
  { focus_min: 25, break_min: 5 },
  { focus_min: 40, break_min: 10 },
  { focus_min: 50, break_min: 10 },
];
export const ROUNDS_MIN = 1;
export const ROUNDS_MAX = 12;
export const TIMER_STEP_MIN = 15;
export const TIMER_MIN_MIN = 15;
export const TIMER_MAX_MIN = 12 * 60;
export const FORGOT_MS = 3 * 60 * MINUTE_MS; // 디자인 리뷰 D11
export const STOP_LINE_MS = 5_000; // CONTROL D8

export function pomodoroHint(c: Pick<PomodoroCfg, 'focus_min' | 'break_min'>): string {
  return `${c.focus_min}분 집중 + ${c.break_min}분 휴식`;
}

// 초 → 30분 알림까지 남은 시간 글자(분:초, 앞자리도 늘 두 자리). 1시간 이상이면 시:분.
export function clockText(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const p2 = (n: number) => String(n).padStart(2, '0');
  if (s < 3600) return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`;
  return `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}`;
}

// 초 → 화면 읽기("1시간 23분", "12분 41초", "5초").
export function clockSpeech(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m ? `${h}시간 ${m}분` : `${h}시간`;
  if (m > 0) return s % 60 ? `${m}분 ${s % 60}초` : `${m}분`;
  return `${s}초`;
}

// 기록한 길이 글자("1시간 23분", "45분", "1분 미만").
export function durationText(ms: number): string {
  const total = Math.floor(ms / MINUTE_MS);
  if (total < 1) return '1분 미만';
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}분`;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

// 초 → 타이머 큰 숫자 "00:42:10"(CEO 4 S11: 세 방식 모두 늘 시:분:초, 1시간 미만은 시 자리 00).
export function hmsText(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(s % 60)}`;
}

// 밀리초 → 화면 읽기용 분 단위("2시간 35분", "42분", "1분 미만"). 초마다 읽지 않는다(2.3).
function speakMs(ms: number): string {
  return durationText(ms);
}

// "N분 남음"(올림). 라벨은 1분마다 바뀐다(고정 알림은 끝 시각을 쓴다, S8).
function minutesLeft(ms: number): string {
  return `${Math.max(1, Math.ceil(ms / MINUTE_MS))}분 남음`;
}

export type TimerPhase = 'focus' | 'break' | 'paused' | 'done';

export type TimerView = {
  seconds: number; // 큰 숫자: 늘 이번 집중. 휴식 중에는 멈춰 있다(J15)
  focusMs: number; // 이번 세션 집중(정지 줄·바닥 줄과 같은 계산)
  label: string; // 숫자 위 줄(CEO 4 결과 표)
  name: string; // 라벨 안 항목 이름. 넘치면 이것만 줄인다(J3)
  speech: string; // 화면 읽기
  paused: boolean;
  resting: boolean; // 휴식 중(일시정지·뽀모도로 휴식). 큰 숫자 70%(J17), 바닥 오른쪽 = 휴식(J16)
  ended: boolean; // 정한 끝에 닿음(끝 시트·끝 정리)
  phase: TimerPhase;
  round: number; // 뽀모도로 바퀴(1부터), 그 밖에는 0
  restStart: number | null; // 이번 휴식이 시작된 벽시계 시각(고정 알림 크로노미터)
  phaseEnd: number | null; // 지금 단계가 끝나는 벽시계 시각(고정 알림 "15:45까지")
};

// 진행 중 세션 → 구간 함수 입력.
export function runningInput(r: Running): StudyInput {
  return { ...r.entry, pauses: r.pauses, pomodoro: r.pomodoro };
}

/*
 * 홈 큰 숫자·라벨(CEO 4 결과 표, eng 6). 모든 숫자는 studySpans 하나에서 낸다.
 *   스톱워치 진행    TOEIC · 스톱워치                    이번 집중
 *   타이머 진행      TOEIC · 타이머 · 18분 남음           이번 집중
 *   뽀모도로 집중    TOEIC · 뽀모도로 2/4바퀴 · 18분 남음  이번 집중
 *   뽀모도로 휴식    휴식 중 · TOEIC · 2/4바퀴 · 3분 남음  멈춘 이번 집중(J15)
 *   일시정지         휴식 중 · TOEIC                      멈춘 이번 집중(J15)
 *   휴식 중 멈춤     휴식 중 · TOEIC · 2/4바퀴 · 멈춤       멈춘 이번 집중(J15)
 *   끝에 닿음        멈춘 집중(끝 시트·끝 정리가 맡음)
 */
export function timerView(r: Running, itemName: string, now: number): TimerView {
  const { entry } = r;
  const sp = studySpans(runningInput(r), now);
  const focusMs = msIn(sp.focus);
  const open = openPause(r);
  const paused = open !== null;
  const ended = !paused && entry.planned_end_at !== null && now >= entry.planned_end_at;
  const focusSec = Math.floor(focusMs / 1000);
  const base = { focusMs, paused, ended, restStart: null, phaseEnd: null, name: itemName };
  const stoppedAt = `휴식 중, 집중 ${speakMs(focusMs)}에서 멈춤`;

  if (entry.how === 'pomodoro' && r.pomodoro) {
    const rounds = r.pomodoro.rounds;
    const ph = pomodoroPhase(r.pomodoro, activeMs(entry, r.pauses, now));
    const round = ph.round;
    const rr = `${round}/${rounds}바퀴`;
    // 지금 걸친 휴식 단계(멈춤 중이면 멈춘 시각을 포함하는 휴식)
    const at = open ? open.start_at : now;
    // 진행 중 휴식 구간의 끝은 지금으로 잘려 있으므로 끝도 포함해서 찾는다.
    const brk = [...sp.breaks].reverse().find(([a, b]) => a <= at && at <= b) ?? null;
    if (ended || ph.phase === 'done') {
      return { ...base, ended: true, seconds: focusSec, label: `${itemName} · ${KIND_LABEL.pomodoro} ${rr}`, speech: `집중 ${speakMs(focusMs)}, 끝`, resting: false, phase: 'done', round };
    }
    if (open && brk) {
      return { ...base, seconds: focusSec, label: `휴식 중 · ${itemName} · ${rr} · 멈춤`, speech: stoppedAt, resting: true, phase: 'paused', round, restStart: brk[0] };
    }
    if (open) {
      return { ...base, seconds: focusSec, label: `휴식 중 · ${itemName}`, speech: stoppedAt, resting: true, phase: 'paused', round, restStart: open.start_at };
    }
    if (ph.phase === 'break' && brk) {
      return { ...base, seconds: focusSec, label: `휴식 중 · ${itemName} · ${rr} · ${minutesLeft(ph.remainingMs)}`, speech: `휴식 중, ${minutesLeft(ph.remainingMs)}, 집중 ${speakMs(focusMs)}에서 멈춤`, resting: true, phase: 'break', round, restStart: brk[0], phaseEnd: now + ph.remainingMs };
    }
    return { ...base, seconds: focusSec, label: `${itemName} · ${KIND_LABEL.pomodoro} ${rr} · ${minutesLeft(ph.remainingMs)}`, speech: `집중 ${speakMs(focusMs)}, 이번 바퀴 ${minutesLeft(ph.remainingMs)}`, resting: false, phase: 'focus', round, phaseEnd: now + ph.remainingMs };
  }

  const kind = entry.how === 'timer' && entry.planned_end_at !== null ? 'timer' : 'stopwatch';
  if (open) {
    return { ...base, seconds: focusSec, label: `휴식 중 · ${itemName}`, speech: stoppedAt, resting: true, phase: 'paused', round: 0, restStart: open.start_at };
  }
  if (kind === 'timer') {
    const planned = entry.planned_end_at!;
    if (ended) {
      return { ...base, seconds: focusSec, label: `${itemName} · ${KIND_LABEL.timer}`, speech: `집중 ${speakMs(focusMs)}, 끝`, resting: false, phase: 'done', round: 0 };
    }
    return { ...base, seconds: focusSec, label: `${itemName} · ${KIND_LABEL.timer} · ${minutesLeft(planned - now)}`, speech: `집중 ${speakMs(focusMs)}, ${minutesLeft(planned - now)}`, resting: false, phase: 'focus', round: 0, phaseEnd: planned };
  }
  return { ...base, seconds: focusSec, label: `${itemName} · ${KIND_LABEL.stopwatch}`, speech: `집중 ${speakMs(focusMs)}`, resting: false, phase: 'focus', round: 0 };
}

// 단계가 바뀔 때만 바뀌는 열쇠(고정 알림을 다시 그릴 때, eng 6). 라벨의 "18분 남음"처럼 1분마다 바뀌는 글자는 넣지 않는다.
export function phaseKey(v: TimerView): string {
  return `${v.phase}:${v.round}`;
}

// 정지 뒤 5초 1줄(J6): "TOEIC 00:42:10 기록".
export function stopLine(itemName: string, focusMs: number): string {
  return `${itemName} ${hmsText(Math.floor(focusMs / 1000))} 기록`;
}

/*
 * 오늘 타이머 공부·휴식(CEO 4 S4·S7·S10, J2·J9). 오늘 [0시, 다음 0시) 몫만.
 * 타이머(스톱워치·뽀모도로·타이머)이고 맨 위가 공부인 기록만. 알림 답 '공부'는 넣지 않는다(S4).
 * except: 이 세션은 빼고 센다(진행 중 세션은 화면이 1초마다 메모리에서 더한다, S7 성능).
 */
export type TodayStudy = { focusMs: number; restMs: number };

export function isTimerStudy(e: Pick<TimelineEntry, 'how' | 'root_id'>): boolean {
  return (TIMER_HOWS as readonly string[]).includes(e.how) && e.root_id === STUDY_ITEM;
}

export function sessionStudy(e: StudyInput, now: number, day: [number, number]): TodayStudy {
  const sp = studySpans(e, now);
  return { focusMs: msIn(sp.focus, day), restMs: msIn(restSpans(sp, e.end_at !== null), day) };
}

export function todayStudy(entries: TimelineEntry[], now: number, day: [number, number], except?: string): TodayStudy {
  let focusMs = 0;
  let restMs = 0;
  for (const e of entries) {
    if (e.id === except || !isTimerStudy(e)) continue;
    const s = sessionStudy(e, now, day);
    focusMs += s.focusMs;
    restMs += s.restMs;
  }
  return { focusMs, restMs };
}

// 항목별 타이머 공부(ms). 목표 줄(goals.ts)과 지난 기록 통계가 같이 쓴다(eng 7 R42). span 몫만.
export function studyByItem(entries: TimelineEntry[], now: number, span: [number, number]): Map<string, number> {
  const ms = new Map<string, number>();
  for (const e of entries) {
    if (!isTimerStudy(e)) continue;
    const v = msIn(studySpans(e, now).focus, span);
    if (v > 0) ms.set(e.item_id, (ms.get(e.item_id) ?? 0) + v);
  }
  return ms;
}

/*
 * 바닥 줄(J16): 양쪽 정렬 한 줄. 왼쪽은 [앞][이름][뒤]로 나눠 넘치면 이름만 "…"으로 줄인다(J3).
 *   진행 중:  이번 TOEIC 00:42:10                 타이머 공부 02:35:20   (휴식 중에는 오른쪽 = 휴식 00:15:30)
 *   정지 줄:  타이머 공부 02:35:20                 휴식 00:15:30          (J6 2줄, 멈춘 값)
 * 자정을 넘긴 세션이면 오늘 합계 이름에 "(0시부터)"(S9). 오늘 합계는 하루 몫, 왼쪽 세션 값은 세션 전체(큰 숫자와 같음).
 */
export type BottomLine = { before: string; name: string; after: string; right: string; speech: string };

function todayName(base: string, sinceMidnight: boolean): string {
  return sinceMidnight ? `${base}(0시부터)` : base;
}

export function sessionLine(itemName: string, sessionMs: number, t: TodayStudy, resting: boolean, sinceMidnight: boolean): BottomLine {
  const study = todayName('타이머 공부', sinceMidnight);
  const rest = todayName('휴식', sinceMidnight);
  const [rName, rMs] = resting ? [rest, t.restMs] : [study, t.focusMs];
  return {
    before: '이번 ',
    name: itemName,
    after: ` ${hmsText(sessionMs / 1000)}`,
    right: `${rName} ${hmsText(rMs / 1000)}`,
    speech: `이번 ${itemName} ${speakMs(sessionMs)}, ${rName} ${speakMs(rMs)}`,
  };
}

export function studyLine(t: TodayStudy, sinceMidnight: boolean): BottomLine {
  const study = todayName('타이머 공부', sinceMidnight);
  return {
    before: `${study} ${hmsText(t.focusMs / 1000)}`,
    name: '',
    after: '',
    right: `휴식 ${hmsText(t.restMs / 1000)}`,
    speech: `${study} ${speakMs(t.focusMs)}, 휴식 ${speakMs(t.restMs)}`,
  };
}

// FORGOT B: 스톱워치가 3시간 넘게 돌고 있으면 앱을 열 때 묻는다(일시정지 중은 묻지 않음).
export function forgotHours(r: Running, now: number): number | null {
  if (r.entry.how !== 'stopwatch' || openPause(r)) return null;
  const active = activeMs(r.entry, r.pauses, now);
  return active >= FORGOT_MS ? Math.floor(active / (60 * MINUTE_MS)) : null;
}

// 지난번 시작 시트 값(D38 "지난번 방식이 미리 골라져 있다", D6 지난번 항목).
export const TIMER_PREFS_KEY = 'timer_last';
export type TimerPrefs = {
  kind: TimerKind;
  itemId: string | null; // null = 항목 없이 집중
  pomodoro: PomodoroCfg;
  minutes: number;
};
export const DEFAULT_PREFS: TimerPrefs = {
  kind: 'stopwatch',
  itemId: null,
  pomodoro: { focus_min: 25, break_min: 5, rounds: 4 },
  minutes: 60,
};

export async function readTimerPrefs(db: Db): Promise<TimerPrefs> {
  const saved = await getSetting<Partial<TimerPrefs>>(db, TIMER_PREFS_KEY);
  return { ...DEFAULT_PREFS, ...saved, pomodoro: { ...DEFAULT_PREFS.pomodoro, ...saved?.pomodoro } };
}

export async function saveTimerPrefs(db: Db, prefs: TimerPrefs): Promise<void> {
  await setSetting(db, TIMER_PREFS_KEY, prefs);
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

// ── 평소 숫자 자리(visual 4.1 "숫자 자리의 상태", G14·G17·G18) ─────────────────

// 다음 :00/:30까지 남은 초(30분 경계는 현지 시각과 상관없이 UTC 기준 30분 배수와 같다. 반 시간대(+5:30)도 :00/:30).
export function nextPingSeconds(now: number, tz: string): number {
  const { minuteOfDay } = localParts(new Date(now), tz);
  const sec = Math.floor(now / 1000) % 60;
  const intoSlot = (minuteOfDay % 30) * 60 + sec;
  return 30 * 60 - intoSlot;
}

export type IdleState = { label: string; sleeping: boolean };

// 방해금지 > 알림 꺼 둠 > 평소. 방해금지 라벨의 시각은 방해금지가 끝나는 시각.
export function idleState(p: { now: number; tz: string; quiet: Quiet; pause: Pause | null }): IdleState {
  const at = new Date(p.now);
  if (inQuiet(localParts(at, p.tz), p.quiet)) {
    for (let m = 1; m <= 7 * 24 * 60; m++) {
      const t = new Date(p.now + m * MINUTE_MS);
      const parts = localParts(t, p.tz);
      if (!inQuiet(parts, p.quiet)) {
        const h = Math.floor(parts.minuteOfDay / 60);
        const mm = String(parts.minuteOfDay % 60).padStart(2, '0');
        return { label: `방해금지 · ${h}:${mm}부터 30분 기록 알림`, sleeping: true };
      }
    }
  }
  if (isPaused(p.pause, at)) return { label: '30분 기록 알림 꺼짐', sleeping: false };
  return { label: '다음 30분 기록 알림까지', sleeping: false };
}

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
// 맨 위 날짜 "11월 21일 (금)".
export function homeDate(now: number, tz: string): string {
  const { date, weekday } = localParts(new Date(now), tz);
  const [, mo, d] = date.split('-').map(Number);
  return `${mo}월 ${d}일 (${WEEKDAY[weekday]})`;
}
