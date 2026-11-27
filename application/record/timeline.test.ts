import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import type { BlockRow } from '@/db/types';
import { saveEntry } from './entries';
import {
  activeMinutesIn,
  blockAt,
  buildColumn,
  dayBounds,
  loadTimelineEntries,
  msIn,
  restSpans,
  studySpans,
  type StudyInput,
  type TimelineEntry,
} from './timeline';
import { pauseTimer, resumeTimer, startTimer, stopTimer } from './timerLogic';

const SEOUL = 'Asia/Seoul';
const NY = 'America/New_York';
const DATE = '2026-11-20';
const DAY = dayBounds(DATE, SEOUL);
const MIN = 60_000;
// 서울 그날 hh:mm(UTC 밀리초)
const k = (hhmm: string, date = DATE) => {
  const [h, m] = hhmm.split(':').map(Number);
  const [y, mo, d] = date.split('-').map(Number);
  return Date.UTC(y, mo - 1, d, h - 9, m);
};
const NOW = k('20:00');

let n = 0;
function entry(extra: Partial<TimelineEntry> & Pick<TimelineEntry, 'start_at' | 'end_at'>): TimelineEntry {
  n += 1;
  return { id: `e${n}`, name: '집중', item_id: 'focus', root_id: 'focus', how: 'answered', planned_end_at: null, pauses: [], pomodoro: null, ...extra };
}
const col = (entries: TimelineEntry[], plans?: { start: number; end: number; label: string }[]) =>
  buildColumn({ day: DAY, tz: SEOUL, now: NOW, entries, plans });

describe('시간표 타임라인(4.3a)', () => {
  it('알림 답이 같은 항목으로 맞닿으면 한 덩어리, 타이머는 같은 항목이어도 따로', () => {
    const c = col([
      entry({ start_at: k('09:00'), end_at: k('09:30') }),
      entry({ start_at: k('09:30'), end_at: k('10:00') }),
      entry({ start_at: k('10:00'), end_at: k('10:42'), how: 'timer' }),
      entry({ start_at: k('10:42'), end_at: k('11:00') }),
    ]);
    expect(c.blocks.map((b) => [b.from / 60, b.to / 60, b.timer, b.entryIds.length])).toEqual([
      [9, 10, false, 2],
      [10, 10.7, true, 1],
      [10.7, 11, false, 1],
    ]);
  });

  it('다른 항목은 맞닿아도 따로, 15분 미만은 이름 없이', () => {
    const c = col([
      entry({ start_at: k('09:00'), end_at: k('09:30') }),
      entry({ start_at: k('09:30'), end_at: k('09:40'), item_id: 'exercise', root_id: 'exercise', name: '운동' }),
    ]);
    expect(c.blocks.map((b) => [b.name, b.showName])).toEqual([
      ['집중', true],
      ['운동', false],
    ]);
  });

  it('멈춤: 1분 미만은 없음, 1~5분은 옅게, 5분 이상은 끊고 뒤 조각은 이름 없이 점선으로 잇는다', () => {
    const c = col([
      entry({
        how: 'stopwatch',
        start_at: k('15:43'),
        end_at: k('17:30'),
        pauses: [
          { start_at: k('16:00'), end_at: k('16:00') + 30_000 },
          { start_at: k('16:10'), end_at: k('16:13') },
          { start_at: k('16:40'), end_at: k('16:52') },
        ],
      }),
    ]);
    const [a, b] = c.blocks;
    expect([a.from, a.to, b.from, b.to].map((m) => m - 15 * 60)).toEqual([43, 100, 112, 150]);
    expect(a.soft.map(([s, t]) => [s - 16 * 60, t - 16 * 60])).toEqual([[10, 13]]);
    expect([a.showName, a.linked, b.showName, b.linked]).toEqual([true, false, false, true]);
  });

  it('(BREAK A) 뽀모도로는 휴식 포함 한 덩어리, 휴식은 옅게. 멈춘 만큼 휴식 자리가 밀린다', () => {
    const c = col([
      entry({
        how: 'pomodoro',
        start_at: k('13:00'),
        end_at: k('14:10'),
        pomodoro: { focus_min: 25, break_min: 5, rounds: 2 },
        pauses: [{ start_at: k('13:10'), end_at: k('13:20') }],
      }),
    ]);
    expect(c.blocks).toHaveLength(2); // 10분 멈춤에서 끊김
    const soft = c.blocks.flatMap((b) => b.soft).map(([s, t]) => [s - 13 * 60, t - 13 * 60]);
    expect(soft).toEqual([
      [35, 40],
      [65, 70],
    ]);
  });

  it('진행 중은 지금까지, 지금 멈춤 중이면 멈춘 시각까지', () => {
    const running = col([entry({ how: 'stopwatch', start_at: k('19:00'), end_at: null })]);
    expect(running.blocks[0]).toMatchObject({ to: 20 * 60, running: true });
    const paused = col([
      entry({ how: 'stopwatch', start_at: k('19:00'), end_at: null, pauses: [{ start_at: k('19:30'), end_at: null }] }),
    ]);
    expect(paused.blocks.map((b) => b.to)).toEqual([19.5 * 60]);
  });

  it('자정을 넘는 기록은 그날 몫만 그린다', () => {
    const c = col([entry({ how: 'stopwatch', start_at: k('23:30', '2026-11-19'), end_at: k('00:40') })]);
    expect(c.blocks.map((b) => [b.from, b.to])).toEqual([[0, 40]]);
  });

  it('(D27) 계획 상자는 기록이 없는 곳에만, 15분 미만 남는 조각은 그리지 않는다', () => {
    const c = col(
      [entry({ start_at: k('14:00'), end_at: k('14:50'), how: 'timer' })],
      [{ start: k('14:00'), end: k('16:00'), label: '계획 업무' }, { start: k('17:00'), end: k('17:10'), label: '계획 운동' }],
    );
    expect(c.plans).toEqual([{ from: 14 * 60 + 50, to: 16 * 60, label: '계획 업무' }]);
  });

  it('누른 자리의 블록, 빈 곳이면 null', () => {
    const c = col([entry({ start_at: k('09:00'), end_at: k('09:30') })]);
    expect(blockAt(c, 9 * 60 + 10)?.name).toBe('집중');
    expect(blockAt(c, 9 * 60 + 30)).toBeNull();
  });

  it('서머타임 날에도 기록은 현지 시각 자리에 놓인다', () => {
    const day = dayBounds('2026-03-08', NY); // 02:00~03:00이 없다
    const at = (h: number) => Date.UTC(2026, 2, 8, h); // 뉴욕 09:00 = 13:00Z(EDT)
    const c = buildColumn({ day, tz: NY, now: at(20), entries: [entry({ start_at: at(13), end_at: at(14) })] });
    expect(c.blocks.map((b) => [b.from, b.to])).toEqual([[9 * 60, 10 * 60]]);
  });
});

describe('(T4) 계획 대비 실제 분 단위', () => {
  it('멈춘 시간은 빼고, 진행 중은 지금까지, 어제 몫은 빼고 센다', () => {
    const entries = [
      entry({ how: 'stopwatch', start_at: k('23:00', '2026-11-19'), end_at: k('00:30') }),
      entry({ how: 'timer', start_at: k('10:00'), end_at: k('10:50'), pauses: [{ start_at: k('10:20'), end_at: k('10:23') }] }),
      entry({ how: 'stopwatch', start_at: k('19:40'), end_at: null }),
    ];
    expect(entries.map((e) => activeMinutesIn(e, DAY, NOW))).toEqual([30, 47, 20]);
  });

});

describe('DB에서 읽기', () => {
  it('알림 답과 타이머 세션을 항목 이름·멈춤과 함께 읽는다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    const iso = (t: number) => new Date(t).toISOString();
    await saveEntry(db, [
      { slot_start: iso(k('09:00')), tz: SEOUL, item_id: 'exercise', note: null, source: 'answered', updated_at: k('09:31') },
    ]);
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: k('10:00'), tz: SEOUL });
    await pauseTimer(db, k('10:10'));
    await resumeTimer(db, k('10:20'));
    await stopTimer(db, k('10:40'));
    const rows = await loadTimelineEntries(db, DAY[0], DAY[1]);
    expect(rows.map((r) => [r.name, r.how, r.pauses.length])).toEqual([
      ['운동', 'answered', 0],
      ['공부', 'stopwatch', 1],
    ]);
    const c = buildColumn({ day: DAY, tz: SEOUL, now: NOW, entries: rows });
    expect(c.blocks.map((b) => [b.from - 9 * 60, b.to - 9 * 60])).toEqual([
      [0, 30],
      [60, 70],
      [80, 100],
    ]);
  });
});

describe('DB에서 많이 읽기(eng 7 R45)', () => {
  it('한 번에 기록 2,000개를 읽어도 멈춤·뽀모도로가 제 기록에 붙는다(id 목록 대신 하위 질의)', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    const start = k('00:00', '2026-10-01');
    await db.transaction(async (tx) => {
      for (let i = 0; i < 2000; i++) {
        const s0 = start + i * 30 * MIN;
        const kind = i % 2 === 0 ? 'stopwatch' : 'pomodoro';
        await tx.run(
          `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
           VALUES (?, 'focus', ?, ?, ?, NULL, ?, NULL, 0, ?)`,
          [`e${i}`, kind, s0, s0 + 25 * MIN, SEOUL, s0],
        );
        if (kind === 'stopwatch') await tx.run('INSERT INTO pause (entry_id, start_at, end_at) VALUES (?, ?, ?)', [`e${i}`, s0 + MIN, s0 + 2 * MIN]);
        else await tx.run('INSERT INTO pomodoro (entry_id, focus_min, break_min, rounds) VALUES (?, 20, 5, 1)', [`e${i}`]);
      }
    });
    const rows = await loadTimelineEntries(db, start, start + 2000 * 30 * MIN);
    expect(rows).toHaveLength(2000);
    expect(rows.every((r) => (r.how === 'stopwatch' ? r.pauses.length === 1 && r.pauses[0].start_at === r.start_at + MIN && !r.pomodoro : r.pauses.length === 0 && r.pomodoro?.focus_min === 20))).toBe(true);
  });
});

describe('studySpans: 집중·휴식 구간(eng 6 R30)', () => {
  const M = 60_000;
  const t = (hhmm: string) => k(hhmm);
  const min = (ms: number) => ms / M;
  const base: Omit<StudyInput, 'start_at'> = { end_at: null, planned_end_at: null, pauses: [], pomodoro: null };
  const pomo = { focus_min: 25, break_min: 5, rounds: 2 };

  it('스톱워치: 집중 = 멈춤 뺀 시간, 휴식 = 멈춤. 정한 끝이 없어도 0이 되지 않는다(정정 7)', () => {
    const sp = studySpans({ ...base, start_at: t('09:00'), end_at: t('10:00'), pauses: [{ start_at: t('09:20'), end_at: t('09:30') }] }, NOW);
    expect(min(msIn(sp.focus))).toBe(50);
    expect(min(msIn(restSpans(sp, true)))).toBe(10);
  });

  it('뽀모도로 2바퀴 완주: 집중 50분, 휴식 합은 마지막 휴식을 뺀 5분(S10), 휴식 구간은 둘 다 남는다(시간표)', () => {
    const sp = studySpans({ ...base, start_at: t('09:00'), end_at: t('10:00'), planned_end_at: t('10:00'), pomodoro: pomo }, NOW);
    expect(min(msIn(sp.focus))).toBe(50);
    expect(sp.breaks.map(([a, b]) => min(b - a))).toEqual([5, 5]);
    expect(min(msIn(restSpans(sp, true)))).toBe(5);
    expect(min(msIn(restSpans(sp, false)))).toBe(10);
  });

  it('뽀모도로 휴식 중 멈춤은 두 번 세지 않는다', () => {
    // 09:25 휴식 시작, 09:27~09:37 멈춤 → 휴식 단계는 09:40에 끝나고 09:40부터 집중
    const sp = studySpans(
      { ...base, start_at: t('09:00'), planned_end_at: t('10:10'), pomodoro: pomo, pauses: [{ start_at: t('09:27'), end_at: t('09:37') }] },
      t('09:45'),
    );
    expect(min(msIn(sp.focus))).toBe(30);
    expect(min(msIn(restSpans(sp, false)))).toBe(15);
  });

  it('정한 끝 전에 멈추고 정한 끝을 넘겨도 휴식은 지금까지 자란다(정정 1)', () => {
    const sp = studySpans(
      { ...base, start_at: t('10:00'), planned_end_at: t('11:00'), pauses: [{ start_at: t('10:50'), end_at: null }] },
      t('11:10'),
    );
    expect(sp.end).toBe(t('11:10'));
    expect(min(msIn(sp.focus))).toBe(50);
    expect(min(msIn(restSpans(sp, false)))).toBe(20);
  });

  it('끝 시트를 기다리는 타이머는 정한 끝에서 멈춘다', () => {
    const sp = studySpans({ ...base, start_at: t('10:00'), planned_end_at: t('11:00') }, t('11:12'));
    expect(sp.end).toBe(t('11:00'));
    expect(min(msIn(sp.focus))).toBe(60);
  });

  it('자정을 넘긴 뽀모도로는 하루로 잘라 센다(R12·S9)', () => {
    const start = Date.UTC(2026, 9, 21, 23 - 9, 40);
    const sp = studySpans({ ...base, start_at: start, planned_end_at: start + 60 * M, pomodoro: pomo }, start + 30 * M);
    const midnight = Date.UTC(2026, 9, 22, 0 - 9, 0);
    expect(min(msIn(sp.focus, [midnight, midnight + 24 * 60 * M]))).toBe(5); // 00:00~00:05 집중
    expect(min(msIn(sp.focus))).toBe(25);
  });
});
