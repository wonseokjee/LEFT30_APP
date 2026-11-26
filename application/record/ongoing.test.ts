import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { ongoingContent, ongoingWithSteps } from './ongoing';
import { pauseTimer, readRunning, startTimer } from './timerLogic';

const MIN = 60_000;
const T0 = Date.UTC(2026, 10, 21, 1, 0); // 10:00 KST
const TZ = 'Asia/Seoul';
const POMO = { focus_min: 25, break_min: 5, rounds: 4 };

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  return db;
}

describe('(T8·CEO 4) 진행 중 고정 알림 내용: 홈과 같은 숫자, 늘 위로', () => {
  it('스톱워치: 이번 집중을 위로, 줄 없음', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: T0, tz: TZ });
    expect(ongoingContent((await readRunning(db))!, 'TOEIC', T0 + 10 * MIN)).toEqual({
      title: 'TOEIC · 스톱워치',
      text: '',
      chronoBase: T0,
      countDown: false,
      paused: false,
      actionLabel: '일시정지',
    });
  });

  it('타이머: 이번 집중을 위로, 줄은 24시간제 끝 시각(S8·J10). 일시정지면 휴식을 멈춘 시각부터 위로(S6)', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0 + 5 * 60 * MIN, tz: TZ, minutes: 45 }); // 15:00 → 15:45
    expect(ongoingContent((await readRunning(db))!, 'TOEIC', T0 + 5 * 60 * MIN + 10 * MIN)).toMatchObject({
      title: 'TOEIC · 타이머',
      text: '15:45에 끝',
      chronoBase: T0 + 5 * 60 * MIN,
      countDown: false,
    });
    await pauseTimer(db, T0 + 5 * 60 * MIN + 42 * MIN);
    expect(ongoingContent((await readRunning(db))!, 'TOEIC', T0 + 5 * 60 * MIN + 45 * MIN)).toEqual({
      title: '휴식 중 · TOEIC',
      text: '42분에서 멈춤',
      chronoBase: T0 + 5 * 60 * MIN + 42 * MIN,
      countDown: false,
      paused: true,
      actionLabel: '다시 집중할게요',
    });
  });

  it('뽀모도로: 집중은 이번 집중, 휴식은 휴식 단계 시작부터. 휴식 중 멈춤도 단계 시작부터(정정 8)', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'pomodoro', itemId: 'focus', now: T0, tz: TZ, pomodoro: POMO });
    const r = (await readRunning(db))!;
    expect(ongoingContent(r, 'TOEIC', T0 + 40 * MIN)).toMatchObject({
      title: 'TOEIC · 뽀모도로',
      text: '2/4바퀴 · 10:55까지',
      chronoBase: T0 + 5 * MIN, // 40분 - 집중 35분
    });
    expect(ongoingContent(r, 'TOEIC', T0 + 57 * MIN)).toMatchObject({
      title: '휴식 중 · TOEIC',
      text: '2/4바퀴 · 11:00까지',
      chronoBase: T0 + 55 * MIN,
    });
    await pauseTimer(db, T0 + 57 * MIN);
    expect(ongoingContent((await readRunning(db))!, 'TOEIC', T0 + 61 * MIN)).toMatchObject({
      title: '휴식 중 · TOEIC',
      chronoBase: T0 + 55 * MIN,
      paused: true,
    });
  });

  it('정한 끝이 지난 뒤 다시 만들어도 숫자 없이 "끝"(정정 2)', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0, tz: TZ, minutes: 60 });
    const r = (await readRunning(db))!;
    for (const now of [T0 + 60 * MIN, T0 + 62 * MIN]) {
      expect(ongoingWithSteps(r, 'TOEIC', now)).toEqual({
        title: 'TOEIC · 타이머',
        text: '끝',
        chronoBase: null,
        countDown: false,
        paused: false,
        ended: true,
        actionLabel: '일시정지',
        steps: [],
      });
    }
  });
});

describe('(T8) 단계 전환을 미리 넘김', () => {
  it('뽀모도로: 집중 끝·휴식 끝마다 그때의 내용, 마지막 휴식 끝에는 알림을 내림', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'pomodoro', itemId: 'focus', now: T0, tz: TZ, pomodoro: { ...POMO, rounds: 2 } });
    const o = ongoingWithSteps((await readRunning(db))!, 'TOEIC', T0 + 10 * MIN);
    expect(o.steps.map((s) => [(s.at - T0) / MIN, s.content?.title ?? null, s.content?.text ?? null, s.content ? (s.content.chronoBase! - T0) / MIN : null])).toEqual([
      [25, '휴식 중 · TOEIC', '1/2바퀴 · 10:30까지', 25],
      [30, 'TOEIC · 뽀모도로', '2/2바퀴 · 10:55까지', 5],
      [55, '휴식 중 · TOEIC', '2/2바퀴 · 11:00까지', 55],
      [60, null, null, null],
    ]);
  });

  it('타이머: 정한 끝에 숫자 없이 "끝", 일시정지는 전환 없음', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0, tz: TZ, minutes: 60 });
    const o = ongoingWithSteps((await readRunning(db))!, 'TOEIC', T0 + MIN);
    expect(o.steps).toEqual([
      {
        at: T0 + 60 * MIN,
        content: { title: 'TOEIC · 타이머', text: '끝', chronoBase: null, countDown: false, paused: false, ended: true, actionLabel: '일시정지' },
      },
    ]);
    await pauseTimer(db, T0 + 2 * MIN);
    expect(ongoingWithSteps((await readRunning(db))!, 'TOEIC', T0 + 3 * MIN).steps).toEqual([]);
  });
});
