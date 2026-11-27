import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import type { Db } from '@/db/types';
import { findOrCreateItem } from './items';
import {
  daySummary,
  emptyRunLabel,
  firstRecordDay,
  hmText,
  loadPage,
  longDateLabel,
  monthRange,
  offersContinue,
  periodStats,
  previousRecordDay,
  shortDateLabel,
  spokenDate,
  weekStart,
} from './history';
import { dayBounds, loadTimelineEntries } from './timeline';
import { todayStudy } from './timerHome';

const SEOUL = 'Asia/Seoul';
const NY = 'America/New_York';
const MIN = 60_000;
// 서울 그날 hh:mm(UTC 밀리초)
const k = (date: string, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const [y, mo, d] = date.split('-').map(Number);
  return Date.UTC(y, mo - 1, d, h - 9, m);
};

async function setup(): Promise<Db> {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  return db;
}

let n = 0;
async function put(db: Db, item: string, how: string, start: number, end: number | null, extra: { deleted?: boolean; pauses?: [number, number][] } = {}) {
  const id = `e${n++}`;
  await db.run(
    `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, ?, ?)`,
    [id, item, how, start, end, SEOUL, extra.deleted ? 1 : 0, start],
  );
  for (const [a, b] of extra.pauses ?? []) await db.run('INSERT INTO pause (entry_id, start_at, end_at) VALUES (?, ?, ?)', [id, a, b]);
  return id;
}

async function summary(db: Db, date: string, now: number, tz = SEOUL) {
  const [a, b] = dayBounds(date, tz);
  return daySummary(await loadTimelineEntries(db, a, b), date, tz, now);
}

describe('날짜 한 줄(CEO 5 C2, 디자인 6 K8)', () => {
  const D = '2026-11-25';
  const NOW = k('2026-11-27', '12:00');

  it('숫자 = 그날 타이머 공부(홈과 같은 값), 진함 = 집중, 휴식·알림 답은 옅음, 겹치면 진함만', async () => {
    const db = await setup();
    await put(db, 'focus', 'stopwatch', k(D, '09:00'), k(D, '10:00'), { pauses: [[k(D, '09:20'), k(D, '09:30')]] });
    await put(db, 'focus', 'answered', k(D, '09:30'), k(D, '10:30')); // 알림 답 공부는 숫자에 넣지 않는다(S4)
    await put(db, 'work', 'answered', k(D, '10:30'), k(D, '11:00'));
    const [a, b] = dayBounds(D, SEOUL);
    const entries = await loadTimelineEntries(db, a, b);
    const r = daySummary(entries, D, SEOUL, NOW);
    expect(r.studyMs).toBe(todayStudy(entries, NOW, [a, b]).focusMs);
    expect(r.studyMs / MIN).toBe(50);
    expect(r.bar.map((p) => [p.kind, (p.from - k(D, '09:00')) / MIN, (p.to - k(D, '09:00')) / MIN])).toEqual([
      ['study', 0, 20],
      ['other', 20, 30],
      ['study', 30, 60],
      ['other', 60, 120],
    ]);
    expect(r.otherMs / MIN).toBe(70);
    expect(r.recorded).toBe(true);
    expect(r.dayMs).toBe(24 * 60 * MIN);
  });

  it('자정을 넘긴 세션은 날짜별 몫, 진행 중은 지금까지, 지운 기록은 세지 않는다', async () => {
    const db = await setup();
    await put(db, 'focus', 'stopwatch', k('2026-11-24', '23:30'), k(D, '00:30'));
    await put(db, 'focus', 'stopwatch', k(D, '20:00'), null);
    await put(db, 'focus', 'stopwatch', k(D, '12:00'), k(D, '13:00'), { deleted: true });
    const now = k(D, '20:20');
    expect((await summary(db, '2026-11-24', now)).studyMs / MIN).toBe(30);
    expect((await summary(db, D, now)).studyMs / MIN).toBe(30 + 20);
  });

  it('기록 없는 날은 recorded false, 서머타임 날 길이는 23시간', async () => {
    const db = await setup();
    const empty = await summary(db, D, NOW);
    expect([empty.recorded, empty.bar.length, empty.studyMs]).toEqual([false, 0, 0]);
    expect((await summary(db, '2026-03-08', NOW, NY)).dayMs).toBe(23 * 60 * MIN);
  });
});

describe('날짜별 쪽(eng 7 R41)', () => {
  it('빈 기간은 한 줄로 건너뛰고, 다음 쪽은 바로 앞 기록 날부터, 첫 기록 날에서 끝', async () => {
    const db = await setup();
    await put(db, 'work', 'answered', k('2026-07-31', '09:00'), k('2026-07-31', '09:30'));
    await put(db, 'work', 'answered', k('2026-11-25', '09:00'), k('2026-11-25', '09:30'));
    await put(db, 'work', 'answered', k('2026-11-27', '09:00'), k('2026-11-27', '09:30'));
    const now = k('2026-11-27', '12:00');
    const first = await firstRecordDay(db, SEOUL);
    expect(first).toBe('2026-07-31');
    const p1 = await loadPage(db, '2026-11-27', SEOUL, now, first);
    expect(p1.items.map((i) => (i.kind === 'day' ? i.row.date : `${i.from}~${i.to}`))).toEqual([
      '2026-11-27',
      '2026-11-26~2026-11-26',
      '2026-11-25',
      '2026-11-24~2026-08-01',
    ]);
    expect(p1.next).toBe('2026-07-31');
    const p2 = await loadPage(db, p1.next!, SEOUL, now, first);
    expect(p2.items.map((i) => (i.kind === 'day' ? i.row.date : 'empty'))).toEqual(['2026-07-31']);
    expect(p2.next).toBeNull();
  });

  it('자정을 넘긴 기록은 끝 시각으로 찾는다(시작 날로만 찾으면 11/20~21을 빈 날로 묶음)', async () => {
    const db = await setup();
    await put(db, 'focus', 'stopwatch', k('2026-11-19', '23:00'), k('2026-11-21', '01:00'));
    await put(db, 'work', 'answered', k('2026-12-27', '09:00'), k('2026-12-27', '09:30'));
    const now = k('2026-12-27', '12:00');
    const first = await firstRecordDay(db, SEOUL);
    expect(await previousRecordDay(db, dayBounds('2026-12-27', SEOUL)[0], SEOUL, now)).toBe('2026-11-21');
    const p1 = await loadPage(db, '2026-12-27', SEOUL, now, first);
    expect(p1.items.map((i) => (i.kind === 'day' ? i.row.date : `${i.from}~${i.to}`))).toEqual(['2026-12-27', '2026-12-26~2026-11-22']);
    const p2 = await loadPage(db, p1.next!, SEOUL, now, first);
    expect(p2.items.map((i) => (i.kind === 'day' ? i.row.date : 'empty'))).toEqual(['2026-11-21', '2026-11-20', '2026-11-19']);
    expect(p2.next).toBeNull();
  });

  it('기록이 하나도 없으면 오늘 줄 하나(기록 없음)', async () => {
    const db = await setup();
    const now = k('2026-11-27', '12:00');
    const p = await loadPage(db, '2026-11-27', SEOUL, now, await firstRecordDay(db, SEOUL));
    expect(p.items.map((i) => (i.kind === 'day' ? [i.row.date, i.row.recorded] : 'empty'))).toEqual([['2026-11-27', false]]);
    expect(p.next).toBeNull();
  });
});

describe('주간·월간(CEO 5 E2·E3, eng 7 R44)', () => {
  it('분모는 첫 기록 날부터 오늘까지, 칸은 그 밖이면 꺼짐, 항목별 합 = 합계', async () => {
    const db = await setup();
    const toeic = await findOrCreateItem(db, 'focus', 'TOEIC', k('2026-11-20', '00:00'));
    await put(db, 'focus', 'stopwatch', k('2026-11-20', '09:00'), k('2026-11-20', '10:00'));
    await put(db, toeic.id, 'stopwatch', k('2026-11-22', '09:00'), k('2026-11-22', '09:30'));
    await put(db, 'focus', 'answered', k('2026-11-24', '09:00'), k('2026-11-24', '09:30')); // 알림 답: 공부한 날 아님
    const now = k('2026-11-27', '12:00');
    const first = await firstRecordDay(db, SEOUL);
    const m = monthRange('2026-11-27');
    const month = await periodStats(db, m.from, m.to, SEOUL, now, first);
    expect([month.countedDays, month.studiedDays, month.totalMs / MIN, month.avgMs / MIN]).toEqual([8, 2, 90, 90 / 8]);
    expect(month.byItem.map((x) => [x.name, x.ms / MIN])).toEqual([
      ['공부', 60],
      ['TOEIC', 30],
    ]);
    expect(month.byItem.reduce((s, x) => s + x.ms, 0)).toBe(month.totalMs);
    expect(month.cells.filter((c) => c.enabled).map((c) => c.date)).toEqual(
      ['20', '21', '22', '23', '24', '25', '26', '27'].map((d) => `2026-11-${d}`),
    );
    expect(month.cells.find((c) => c.date === '2026-11-30')).toEqual({ date: '2026-11-30', studyMs: null, enabled: false });

    const w = weekStart('2026-11-22');
    expect(w).toBe('2026-11-16');
    const week = await periodStats(db, w, '2026-11-22', SEOUL, now, first);
    expect([week.countedDays, week.studiedDays]).toEqual([3, 2]);
  });

  it('주 = 월~일', () => {
    expect(weekStart('2026-11-27')).toBe('2026-11-23');
    expect(weekStart('2026-11-29')).toBe('2026-11-23');
    expect(weekStart('2026-11-23')).toBe('2026-11-23');
  });

  it('기록이 없으면 칸은 모두 꺼지고 평균 0', async () => {
    const db = await setup();
    const s = await periodStats(db, '2026-11-23', '2026-11-29', SEOUL, k('2026-11-27', '12:00'), null);
    expect([s.countedDays, s.avgMs, s.cells.every((c) => !c.enabled)]).toEqual([0, 0, true]);
  });
});

describe('옛 칸 시트(eng 7 R40, CEO 5 D12)', () => {
  it('이어하기 제안은 어제·오늘 칸만', () => {
    const now = new Date(k('2026-11-27', '12:00'));
    expect(offersContinue(new Date(k('2026-11-27', '09:00')).toISOString(), now, SEOUL)).toBe(true);
    expect(offersContinue(new Date(k('2026-11-26', '09:00')).toISOString(), now, SEOUL)).toBe(true);
    expect(offersContinue(new Date(k('2026-11-25', '23:30')).toISOString(), now, SEOUL)).toBe(false);
  });
});

describe('화면 글자(디자인 6 K9·K12)', () => {
  it('오늘·어제는 말로, 나머지는 요일, 빈 기간은 옛 날 ~ 최근 날, 숫자는 h:mm', () => {
    const T = '2026-11-27';
    expect([shortDateLabel(T, T), shortDateLabel('2026-11-26', T), shortDateLabel('2026-11-25', T)]).toEqual(['11/27 (오늘)', '11/26 (어제)', '11/25 (수)']);
    expect(longDateLabel('2026-11-26', T)).toBe('11월 26일 (어제)');
    expect(spokenDate('2026-11-25')).toBe('11월 25일 수요일');
    expect([emptyRunLabel('2026-11-20', '2026-11-01'), emptyRunLabel('2026-11-20', '2026-11-20')]).toEqual(['11/1~11/20 기록 없음', '11/20 기록 없음']);
    expect([hmText(0), hmText(250 * MIN), hmText(123 * 60 * MIN + 45 * MIN)]).toEqual(['0:00', '4:10', '123:45']);
  });
});
