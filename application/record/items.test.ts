import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { findOrCreateItem, itemsUnder, renameItem, setItemHidden } from './items';

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  const toeic = await findOrCreateItem(db, 'focus', 'TOEIC', 0);
  const math = await findOrCreateItem(db, 'focus', '수학', 0);
  return { db, toeic, math };
}

describe('(R10·D12) 이름 바꾸기·숨기기', () => {
  it('같은 이름은 막고(숨긴 항목이면 다른 이유), 자기 이름은 그대로, 10자로 자르고(끝 빈칸 없이), 기본 항목은 못 바꾼다', async () => {
    const { db, toeic, math } = await setup();
    expect(await renameItem(db, toeic.id, ' 수학 ', 1)).toEqual({ ok: false, reason: 'taken' });
    await setItemHidden(db, math.id, true, 1);
    expect(await renameItem(db, toeic.id, '수학', 1)).toEqual({ ok: false, reason: 'taken_hidden' });
    expect(await renameItem(db, toeic.id, 'TOEIC', 1)).toEqual({ ok: true });
    expect(await renameItem(db, toeic.id, '영어 리스닝 파트 1 2', 1)).toEqual({ ok: true });
    expect(await renameItem(db, 'focus', '국어', 1)).toEqual({ ok: false, reason: 'builtin' });
    expect(await renameItem(db, toeic.id, '   ', 1)).toEqual({ ok: false, reason: 'empty' });
    expect(await setItemHidden(db, 'focus', true, 1)).toBe(false);
    expect(await itemsUnder(db, 'focus')).toEqual([
      { id: math.id, name: '수학', hidden: 1 },
      { id: toeic.id, name: '영어 리스닝 파트', hidden: 0 }, // 10자로 자른 뒤 끝 빈칸 지움
    ]);
  });
});
