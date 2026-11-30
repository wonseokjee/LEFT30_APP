import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { answerRows } from '@/test/legacySlot';
import { pingItem, readPingData, saveContinue } from './continueAction';

const SLOT = '2026-11-12T03:00:00.000Z'; // 12:00 칸, 12:30 종료

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  const slots = async () => (await answerRows(db)).map((a) => ({ item: a.item, source: a.source }));
  return { db, slots };
}

describe('알림 버튼 그대로 계속', () => {
  it('60분 안이면 continued로 저장하고 ping_answered를 남긴다', async () => {
    const { db, slots } = await setup();
    const r = await saveContinue(db, {
      slotStart: SLOT,
      itemId: 'work',
      now: new Date('2026-11-12T03:31:00.000Z'),
      fallbackTz: 'Asia/Seoul',
    });
    expect(r).toBe('saved');
    expect(await slots()).toEqual([{ item: 'work', source: 'continued' }]);
    expect((await db.all<{ type: string }>('SELECT type FROM event')).map((e) => e.type)).toEqual(['ping_answered']);
  });

  it('60분이 지나면 late, 이미 기록된 칸은 덮지 않는다', async () => {
    const { db, slots } = await setup();
    const late = new Date('2026-11-12T05:00:00.000Z');
    await saveContinue(db, { slotStart: SLOT, itemId: 'rest', now: late, fallbackTz: 'Asia/Seoul' });
    expect(await saveContinue(db, { slotStart: SLOT, itemId: 'work', now: late, fallbackTz: 'Asia/Seoul' })).toBe(
      'exists',
    );
    expect(await slots()).toEqual([{ item: 'rest', source: 'late' }]);
  });

  it('타이머가 칸 전체를 덮으면 저장이 아니고 ping_answered도 없다(R24)', async () => {
    const { db } = await setup();
    await db.run(
      `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
       VALUES ('t1', 'focus', 'stopwatch', ?, NULL, NULL, 'Asia/Seoul', NULL, 0, 0)`,
      [Date.parse(SLOT) - 60_000],
    );
    const r = await saveContinue(db, { slotStart: SLOT, itemId: 'work', now: new Date('2026-11-12T03:31:00.000Z'), fallbackTz: 'Asia/Seoul' });
    expect(r).toBe('covered');
    expect(await db.all('SELECT type FROM event')).toEqual([]);
  });

  it('알림 데이터의 항목: 새 알림은 item, 업데이트 전 알림은 옛 카테고리(F2), 지운 옛 항목은 합친 곳, 모르는 id는 null', async () => {
    const { db } = await setup();
    expect(await pingItem(db, { item: 'meal' })).toBe('meal');
    expect(await pingItem(db, { continue: 'self_dev' })).toBe('focus');
    expect(await pingItem(db, { continue: 'sleep' })).toBe('rest');
    expect(await pingItem(db, { item: 'relationship' })).toBe('other');
    expect(await pingItem(db, { item: 'gone' })).toBeNull();
    expect(await pingItem(db, { continue: 'bogus' })).toBeNull();
  });

  it('Android의 dataString도 읽는다', () => {
    expect(readPingData({ dataString: '{"kind":"ping","slotStart":"x"}' })).toEqual({ kind: 'ping', slotStart: 'x' });
    expect(readPingData({ data: { kind: 'ping' } })).toEqual({ kind: 'ping' });
    expect(readPingData({ dataString: '깨진 값' })).toEqual({});
  });
});
