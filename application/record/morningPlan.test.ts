import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { goalsOn, putGoal } from './goals';
import { acceptSame, takeMorningOffer } from './morningPlan';
import { saveEntry } from './entries';
import { startTimer, stopTimer } from './timerLogic';

const SEOUL = 'Asia/Seoul';
const z = (hhmm: string, day = 21) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2026, 9, day, h - 9, m)).toISOString();
};
const ms = (hhmm: string, day = 21) => Date.parse(z(hhmm, day));
const MORNING = new Date(z('08:10'));

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('toeic', 'focus', 'TOEIC', 0, 0)");
  // 어제(20일) 타이머 공부 기록
  const study = async (item: string, from: string, to: string) => {
    await startTimer(db, { kind: 'stopwatch', itemId: item, now: ms(from, 20), tz: SEOUL });
    await stopTimer(db, ms(to, 20));
  };
  return { db, study };
}

describe('(E1·R11) 아침 계획 제안', () => {
  it('첫날(어제 목표·기록 없음)은 바로 새로 짜기, 그날은 다시 묻지 않는다', async () => {
    const { db } = await setup();
    expect(await takeMorningOffer(db, MORNING, SEOUL)).toEqual({ kind: 'new', date: '2026-10-21' });
    expect(await takeMorningOffer(db, new Date(z('09:00')), SEOUL)).toBeNull();
  });

  it('15시 이후 첫 진입이나 오늘 목표가 이미 있으면 띄우지 않는다', async () => {
    const { db } = await setup();
    expect(await takeMorningOffer(db, new Date(z('15:10')), SEOUL)).toBeNull();
    const { db: db2 } = await setup();
    await putGoal(db2, '2026-10-21', 'focus', 60, 0);
    expect(await takeMorningOffer(db2, MORNING, SEOUL)).toBeNull();
  });

  it('어제 목표가 있으면 같은 순서로 제안하고, [어제와 동일]은 그대로 복사한다', async () => {
    const { db } = await setup();
    await putGoal(db, '2026-10-20', 'focus', 120, 0);
    await putGoal(db, '2026-10-20', 'toeic', 60, 0);
    const offer = await takeMorningOffer(db, MORNING, SEOUL);
    expect(offer).toEqual({
      kind: 'suggest',
      date: '2026-10-21',
      goals: [
        { item_id: 'toeic', name: 'TOEIC', target_minutes: 60 },
        { item_id: 'focus', name: '공부', target_minutes: 120 },
      ],
      source: 'yesterday_plan',
    });
    if (offer?.kind !== 'suggest') throw new Error('no offer');
    await acceptSame(db, offer, MORNING);
    expect((await goalsOn(db, '2026-10-21')).map((g) => [g.item_id, g.target_minutes])).toEqual([
      ['toeic', 60],
      ['focus', 120],
    ]);
  });

  it('어제 목표가 없으면 어제 타이머 공부를 항목별로(5분 반올림, 많이 한 순), 합 240분 이상일 때만. 알림 답은 안 셈', async () => {
    const { db, study } = await setup();
    await study('toeic', '09:00', '11:28'); // 148분
    await study('toeic', '15:00', '15:02'); // +2 → TOEIC 150
    await study('focus', '13:00', '14:32'); // 92 → 90
    await saveEntry(db, [{ slot_start: z('16:00', 20), tz: SEOUL, item_id: 'focus', note: null, source: 'answered', updated_at: 0 }]);
    expect(await takeMorningOffer(db, MORNING, SEOUL)).toEqual({
      kind: 'suggest',
      date: '2026-10-21',
      goals: [
        { item_id: 'toeic', name: 'TOEIC', target_minutes: 150 },
        { item_id: 'focus', name: '공부', target_minutes: 90 },
      ],
      source: 'yesterday_actual',
    });

    const { db: db2, study: study2 } = await setup();
    await study2('toeic', '09:00', '12:58'); // 238 → 반올림 240(경계)
    expect((await takeMorningOffer(db2, MORNING, SEOUL))?.kind).toBe('suggest');

    const { db: db3, study: study3 } = await setup();
    await study3('toeic', '09:00', '12:50'); // 230 < 240
    expect(await takeMorningOffer(db3, MORNING, SEOUL)).toEqual({ kind: 'new', date: '2026-10-21' });
  });
});
