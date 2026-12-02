import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { findOrCreateItem, recentItems } from './items';
import {
  clockSpeech,
  clockText,
  DEFAULT_PREFS,
  durationText,
  homeDate,
  idleState,
  nextPingSeconds,
  forgotHours,
  readTimerPrefs,
  saveTimerPrefs,
  hmsText,
  phaseKey,
  stopLine,
  studyByItem,
  sessionLine,
  studyLine,
  timerView,
  todayStudy,
} from './timerHome';
import { extendTimer, pauseTimer, readRunning, resumeTimer, startTimer, stopTimer } from './timerLogic';
import { saveEntry } from './entries';
import { loadTimelineEntries } from './timeline';

const MIN = 60_000;
const T0 = Date.UTC(2026, 10, 21, 1, 0);
const TZ = 'Asia/Seoul';

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  return db;
}

describe('(T5) 큰 숫자 형식', () => {
  it('1시간 미만은 분:초, 1시간부터는 시:분, 앞자리도 늘 두 자리', () => {
    expect([5, 360, 599, 3599, 3600, 4980, 43500].map(clockText)).toEqual(['00:05', '06:00', '09:59', '59:59', '01:00', '01:23', '12:05']);
  });
  it('화면 읽기는 단위를 붙인다', () => {
    expect([5, 60, 761, 3600, 4980].map(clockSpeech)).toEqual(['5초', '1분', '12분 41초', '1시간', '1시간 23분']);
  });
  it('기록한 길이와 정지 줄(J6), 타이머 큰 숫자는 늘 시:분:초(S11)', () => {
    expect([30_000, 45 * MIN, 83 * MIN, 120 * MIN].map(durationText)).toEqual(['1분 미만', '45분', '1시간 23분', '2시간']);
    expect(stopLine('TOEIC', 42 * MIN + 10_000)).toBe('TOEIC 00:42:10 기록');
    expect(stopLine('TOEIC', 40_000)).toBe('TOEIC 00:00:40 기록');
    expect([0, 2530, 3730, 43500].map(hmsText)).toEqual(['00:00:00', '00:42:10', '01:02:10', '12:05:00']);
  });
});

describe('(T5) 진행 중 숫자와 라벨', () => {
  it('스톱워치: 큰 숫자는 이번 집중, 일시정지하면 멈춘 집중 그대로와 "휴식 중 · TOEIC" 라벨(S1, J15)', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: T0, tz: TZ });
    let v = timerView((await readRunning(db))!, 'TOEIC', T0 + 83 * MIN);
    expect([v.seconds, v.label, v.speech, v.resting]).toEqual([83 * 60, 'TOEIC · 스톱워치', '집중 1시간 23분', false]);
    await pauseTimer(db, T0 + 42 * MIN + 10_000);
    v = timerView((await readRunning(db))!, 'TOEIC', T0 + 45 * MIN + 35_000);
    expect([v.seconds, v.label, v.speech, v.resting]).toEqual([
      42 * 60 + 10,
      '휴식 중 · TOEIC',
      '휴식 중, 집중 42분에서 멈춤',
      true,
    ]);
    expect(v.restStart).toBe(T0 + 42 * MIN + 10_000);
  });

  it('타이머: 이번 집중과 "18분 남음", 끝에 닿으면 집중이 멈추고 ended', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0, tz: TZ, minutes: 60 });
    const r = (await readRunning(db))!;
    expect(timerView(r, 'TOEIC', T0 + 42 * MIN)).toMatchObject({
      seconds: 42 * 60,
      label: 'TOEIC · 타이머 · 18분 남음',
      speech: '집중 42분, 18분 남음',
      phaseEnd: T0 + 60 * MIN,
    });
    expect(timerView(r, 'TOEIC', T0 + 61 * MIN)).toMatchObject({ seconds: 60 * 60, ended: true, phase: 'done' });
  });

  it('뽀모도로: 큰 숫자는 늘 이번 집중, 휴식 단계·휴식 중 멈춤에는 멈춘 집중(J15)', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'pomodoro', itemId: 'focus', now: T0, tz: TZ, pomodoro: { focus_min: 25, break_min: 5, rounds: 4 } });
    let r = (await readRunning(db))!;
    expect(timerView(r, 'TOEIC', T0 + 40 * MIN)).toMatchObject({
      seconds: 35 * 60, // 25 + 10
      label: 'TOEIC · 뽀모도로 2/4바퀴 · 15분 남음',
      phase: 'focus',
      round: 2,
    });
    const brk = timerView(r, 'TOEIC', T0 + 57 * MIN);
    expect(brk).toMatchObject({ seconds: 50 * 60, label: '휴식 중 · TOEIC · 2/4바퀴 · 3분 남음', speech: '휴식 중, 3분 남음, 집중 50분에서 멈춤', resting: true, phase: 'break', restStart: T0 + 55 * MIN });
    expect(phaseKey(brk)).toBe('break:2');
    // 라벨의 남은 분이 바뀌어도 단계 열쇠는 같다(고정 알림을 1분마다 다시 걸지 않음)
    expect(phaseKey(timerView(r, 'TOEIC', T0 + 58 * MIN))).toBe('break:2');
    await pauseTimer(db, T0 + 57 * MIN);
    r = (await readRunning(db))!;
    expect(timerView(r, 'TOEIC', T0 + 61 * MIN)).toMatchObject({
      seconds: 50 * 60, // 두 바퀴 집중 25 + 25에서 멈춤
      label: '휴식 중 · TOEIC · 2/4바퀴 · 멈춤',
      restStart: T0 + 55 * MIN,
      phase: 'paused',
    });
    await resumeTimer(db, T0 + 61 * MIN);
    expect(timerView((await readRunning(db))!, 'TOEIC', T0 + 240 * MIN).ended).toBe(true);
  });

  it('(FORGOT) 스톱워치 3시간부터 묻고, 일시정지 중이거나 다른 방식이면 묻지 않는다', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: T0, tz: TZ });
    const r = (await readRunning(db))!;
    expect(forgotHours(r, T0 + 179 * MIN)).toBeNull();
    expect(forgotHours(r, T0 + 6 * 60 * MIN + 5 * MIN)).toBe(6);
    await pauseTimer(db, T0 + 200 * MIN);
    expect(forgotHours((await readRunning(db))!, T0 + 400 * MIN)).toBeNull();
    await stopTimer(db, T0 + 400 * MIN);
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0, tz: TZ, minutes: 600 });
    expect(forgotHours((await readRunning(db))!, T0 + 300 * MIN)).toBeNull();
  });
});

describe('(T5) 시작 시트 값', () => {
  it('지난번 값을 기억하고, 처음은 스톱워치·25/5·4바퀴', async () => {
    const db = await setup();
    expect(await readTimerPrefs(db)).toEqual(DEFAULT_PREFS);
    await saveTimerPrefs(db, { ...DEFAULT_PREFS, kind: 'pomodoro', itemId: 'x' });
    expect(await readTimerPrefs(db)).toMatchObject({ kind: 'pomodoro', itemId: 'x', minutes: 60 });
  });

  it('새 항목: 같은 이름이면 그 항목, 10자까지, 숨긴 항목은 꺼낸다', async () => {
    const db = await setup();
    const a = await findOrCreateItem(db, 'focus', '  TOEIC   RC ', T0);
    expect(a.name).toBe('TOEIC RC');
    expect((await findOrCreateItem(db, 'focus', 'TOEIC RC', T0)).id).toBe(a.id);
    expect((await findOrCreateItem(db, 'focus', '가나다라마바사아자차카', T0)).name).toBe('가나다라마바사아자차');
    await db.run('UPDATE item SET hidden = 1 WHERE id = ?', [a.id]);
    await findOrCreateItem(db, 'focus', 'TOEIC RC', T0);
    expect((await db.first<{ hidden: number }>('SELECT hidden FROM item WHERE id = ?', [a.id]))!.hidden).toBe(0);
    await expect(findOrCreateItem(db, 'focus', '   ', T0)).rejects.toThrow();
  });

  it('최근 칩은 30일 안에 기록한 집중 세부 항목, 마지막 기록 순', async () => {
    const db = await setup();
    const a = await findOrCreateItem(db, 'focus', '영어', T0);
    const b = await findOrCreateItem(db, 'focus', '수학', T0);
    await findOrCreateItem(db, 'focus', '기록 없음', T0);
    const old = await findOrCreateItem(db, 'focus', '옛날', T0);
    await startTimer(db, { kind: 'stopwatch', itemId: old.id, now: T0 - 31 * 24 * 60 * MIN, tz: TZ });
    await stopTimer(db, T0 - 31 * 24 * 60 * MIN + MIN);
    await startTimer(db, { kind: 'stopwatch', itemId: b.id, now: T0, tz: TZ });
    await stopTimer(db, T0 + MIN);
    await startTimer(db, { kind: 'stopwatch', itemId: a.id, now: T0 + 2 * MIN, tz: TZ });
    await stopTimer(db, T0 + 3 * MIN);
    expect((await recentItems(db, 'focus', T0 + 10 * MIN)).map((x) => x.name)).toEqual(['영어', '수학']);
  });
});

describe('(T11) 평소 숫자 자리', () => {
  const at = (hhmm: string, sec = 0) => {
    const [h, m] = hhmm.split(':').map(Number);
    return Date.UTC(2026, 10, 21, h - 9, m, sec); // 서울
  };
  it('다음 :00/:30까지 남은 초', () => {
    expect(nextPingSeconds(at('19:47', 35), TZ)).toBe(12 * 60 + 25);
    expect(nextPingSeconds(at('19:30', 0), TZ)).toBe(30 * 60);
    expect(nextPingSeconds(at('19:59', 59), TZ)).toBe(1);
  });
  it('라벨: 방해금지 > 알림 꺼짐 > 평소, 방해금지는 끝나는 시각과 잠', () => {
    const quiet = [{ startMin: 23 * 60, endMin: 7 * 60, days: [0, 1, 2, 3, 4, 5, 6] }];
    expect(idleState({ now: at('20:00'), tz: TZ, quiet, pause: null })).toEqual({ label: '다음 30분 기록 알림까지', sleeping: false });
    expect(idleState({ now: at('20:00'), tz: TZ, quiet, pause: { until: null } }).label).toBe('30분 기록 알림 꺼짐');
    expect(idleState({ now: at('23:30'), tz: TZ, quiet, pause: { until: null } })).toEqual({
      label: '방해금지 · 7:00부터 30분 기록 알림',
      sleeping: true,
    });
  });
  it('날짜', () => {
    expect(homeDate(at('19:47'), TZ)).toBe('11월 21일 (토)');
  });
});

describe('(CEO 4) 오늘 타이머 공부·휴식', () => {
  const DAY: [number, number] = [Date.UTC(2026, 10, 20, 15, 0), Date.UTC(2026, 10, 21, 15, 0)]; // 11/21 KST 하루

  it('타이머 공부만 세고(알림 답 공부 제외, S4), 일시정지 중 정지한 마지막 멈춤은 휴식에서 빠진다(S7)', async () => {
    const db = await setup();
    await saveEntry(db, [{ slot_start: new Date(T0 - 60 * MIN).toISOString(), tz: TZ, item_id: 'focus', note: null, source: 'answered', updated_at: T0 }]);
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: T0, tz: TZ });
    await pauseTimer(db, T0 + 20 * MIN);
    await resumeTimer(db, T0 + 25 * MIN);
    await pauseTimer(db, T0 + 40 * MIN);
    const live = todayStudy(await loadTimelineEntries(db, DAY[0], DAY[1]), T0 + 50 * MIN, DAY);
    expect([live.focusMs / MIN, live.restMs / MIN]).toEqual([35, 15]);
    await stopTimer(db, T0 + 50 * MIN);
    const done = todayStudy(await loadTimelineEntries(db, DAY[0], DAY[1]), T0 + 50 * MIN, DAY);
    expect([done.focusMs / MIN, done.restMs / MIN]).toEqual([35, 5]);
  });

  it('늦은 [30분 더]의 빈 구간은 휴식, 지금 세션은 빼고 셀 수 있다(S7 캐시)', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0, tz: TZ, minutes: 30 });
    await extendTimer(db, T0 + 40 * MIN);
    const id = (await readRunning(db))!.entry.id;
    const rows = await loadTimelineEntries(db, DAY[0], DAY[1]);
    const t = todayStudy(rows, T0 + 50 * MIN, DAY);
    expect([t.focusMs / MIN, t.restMs / MIN]).toEqual([40, 10]);
    expect(todayStudy(rows, T0 + 50 * MIN, DAY, id)).toEqual({ focusMs: 0, restMs: 0 });
  });

  it('(eng 7 R42) 항목별 타이머 공부: 항목마다 집중만, 알림 답 공부는 빼고, 기간 몫만', async () => {
    const db = await setup();
    const toeic = await findOrCreateItem(db, 'focus', 'TOEIC', T0);
    await saveEntry(db, [{ slot_start: new Date(T0 - 60 * MIN).toISOString(), tz: TZ, item_id: 'focus', note: null, source: 'answered', updated_at: T0 }]);
    await startTimer(db, { kind: 'stopwatch', itemId: toeic.id, now: T0, tz: TZ });
    await pauseTimer(db, T0 + 20 * MIN);
    await resumeTimer(db, T0 + 30 * MIN);
    await stopTimer(db, T0 + 40 * MIN);
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: T0 + 60 * MIN, tz: TZ });
    await stopTimer(db, T0 + 75 * MIN);
    const rows = await loadTimelineEntries(db, DAY[0], DAY[1]);
    const by = studyByItem(rows, T0 + 80 * MIN, DAY);
    expect(Object.fromEntries([...by].map(([k, v]) => [k, v / MIN]))).toEqual({ [toeic.id]: 30, focus: 15 });
    // 합 = todayStudy
    expect([...by.values()].reduce((a, b) => a + b, 0)).toBe(todayStudy(rows, T0 + 80 * MIN, DAY).focusMs);
    // 기간을 T0+10분부터로 자르면 TOEIC은 20분
    expect(studyByItem(rows, T0 + 80 * MIN, [T0 + 10 * MIN, DAY[1]]).get(toeic.id)).toBe(20 * MIN);
  });

  it('바닥 줄 양쪽 정렬과 화면 읽기, 자정을 넘긴 세션은 "(0시부터)"(J16·J9·S9)', () => {
    const t = { focusMs: (2 * 3600 + 35 * 60 + 20) * 1000, restMs: (12 * 60 + 5) * 1000 };
    // 정지 줄 2줄(J6·J16): 왼쪽 타이머 공부, 오른쪽 휴식
    expect(studyLine(t, false)).toEqual({ before: '타이머 공부 02:35:20', name: '', after: '', right: '휴식 00:12:05', speech: '타이머 공부 2시간 35분, 휴식 12분' });
    expect(studyLine({ focusMs: 5 * MIN, restMs: 0 }, true).before).toBe('타이머 공부(0시부터) 00:05:00');
    // 진행 중(J16): 왼쪽 이번 세션, 오른쪽은 공부 중 타이머 공부, 휴식 중 휴식
    expect(sessionLine('TOEIC', 42 * MIN + 10_000, t, false, false)).toEqual({
      before: '이번 ',
      name: 'TOEIC',
      after: ' 00:42:10',
      right: '타이머 공부 02:35:20',
      speech: '이번 TOEIC 42분, 타이머 공부 2시간 35분',
    });
    expect(sessionLine('TOEIC', 42 * MIN + 10_000, { focusMs: t.focusMs, restMs: 15 * MIN + 30_000 }, true, false)).toMatchObject({
      right: '휴식 00:15:30',
      speech: '이번 TOEIC 42분, 휴식 15분',
    });
    expect(sessionLine('TOEIC', 5 * MIN, t, false, true).right).toBe('타이머 공부(0시부터) 02:35:20');
  });
});
