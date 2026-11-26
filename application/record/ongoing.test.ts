import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { ongoingContent, ongoingWithSteps } from './ongoing';
import { pauseTimer, readRunning, startTimer } from './timerLogic';

const MIN = 60_000;
const T0 = Date.UTC(2026, 10, 21, 1, 0);

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  return db;
}

describe('(T8) 진행 중 고정 알림 내용', () => {
  it('스톱워치는 멈춘 시간을 뺀 시작 시각을 기준으로 위로 센다', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: T0, tz: 'Asia/Seoul' });
    expect(ongoingContent((await readRunning(db))!, '집중', T0 + 10 * MIN)).toEqual({
      title: '집중 · 스톱워치',
      text: '',
      chronoBase: T0,
      countDown: false,
      paused: false,
    });
  });

  it('타이머는 정한 끝을 기준으로 아래로, 일시정지면 크로노미터 없이 멈춘 숫자', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0, tz: 'Asia/Seoul', minutes: 60 });
    expect(ongoingContent((await readRunning(db))!, '집중', T0 + MIN)).toMatchObject({ chronoBase: T0 + 60 * MIN, countDown: true });
    await pauseTimer(db, T0 + 15 * MIN);
    expect(ongoingContent((await readRunning(db))!, '집중', T0 + 30 * MIN)).toMatchObject({
      text: '일시정지 중 · 45:00',
      chronoBase: null,
      paused: true,
    });
  });

  it('뽀모도로는 단계와 그 단계 남은 시간', async () => {
    const db = await setup();
    await startTimer(db, {
      kind: 'pomodoro',
      itemId: 'focus',
      now: T0,
      tz: 'Asia/Seoul',
      pomodoro: { focus_min: 25, break_min: 5, rounds: 4 },
    });
    const now = T0 + 57 * MIN;
    expect(ongoingContent((await readRunning(db))!, 'TOEIC', now)).toEqual({
      title: 'TOEIC · 뽀모도로',
      text: '휴식 2/4바퀴',
      chronoBase: now + 3 * MIN,
      countDown: true,
      paused: false,
    });
  });
});

describe('(T8) 단계 전환을 미리 넘김', () => {
  it('뽀모도로: 집중 끝·휴식 끝마다 그때의 내용, 마지막 휴식 끝에는 알림을 내림', async () => {
    const db = await setup();
    await startTimer(db, {
      kind: 'pomodoro',
      itemId: 'focus',
      now: T0,
      tz: 'Asia/Seoul',
      pomodoro: { focus_min: 25, break_min: 5, rounds: 2 },
    });
    const o = ongoingWithSteps((await readRunning(db))!, 'TOEIC', T0 + 10 * MIN);
    expect(o.steps.map((s) => [(s.at - T0) / MIN, s.content?.text ?? null, s.content ? (s.content.chronoBase! - T0) / MIN : null])).toEqual([
      [25, '휴식 1/2바퀴', 30],
      [30, '집중 2/2바퀴', 55],
      [55, '휴식 2/2바퀴', 60],
      [60, null, null],
    ]);
  });

  it('타이머: 정한 끝에 숫자 없이 "끝", 스톱워치와 일시정지는 전환 없음', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: T0, tz: 'Asia/Seoul', minutes: 60 });
    const o = ongoingWithSteps((await readRunning(db))!, '집중', T0 + MIN);
    expect(o.steps).toEqual([
      { at: T0 + 60 * MIN, content: { title: '집중 · 타이머', text: '끝', chronoBase: null, countDown: false, paused: false, ended: true } },
    ]);
    await pauseTimer(db, T0 + 2 * MIN);
    expect(ongoingWithSteps((await readRunning(db))!, '집중', T0 + 3 * MIN).steps).toEqual([]);
  });
});
