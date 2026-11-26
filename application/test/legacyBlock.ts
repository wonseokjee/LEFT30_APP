import { enqueue } from '@/db/records';
import { CATEGORY_ITEM, type BlockRow, type Category, type Db } from '@/db/types';

// 테스트 전용: v6 전 옛 블록 모양(kind·category·ISO 시각). 옛 테스트의 블록 값을 그대로 적을 수 있게 둔다.
export type OldBlock = {
  id: string;
  kind: 'focus' | 'plan';
  category: Category;
  title: string | null;
  start_at: string;
  end_at: string;
  tz: string;
  state: BlockRow['state'];
  ended_how: BlockRow['ended_how'];
  deleted: boolean;
  client_updated_at: string;
};

// 옛 모양 → v6 블록(카테고리는 F2로 항목).
export function newBlock(b: OldBlock): BlockRow {
  return {
    id: b.id,
    item_id: CATEGORY_ITEM[b.category],
    title: b.title,
    start_at: Date.parse(b.start_at),
    end_at: Date.parse(b.end_at),
    tz: b.tz,
    state: b.state,
    ended_how: b.ended_how,
    deleted: b.deleted,
    updated_at: Date.parse(b.client_updated_at),
  };
}

// v2~v5 DB에 옛 블록을 직접 쓴다(이전 테스트용).
export async function saveOldBlock(db: Db, b: OldBlock): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT OR REPLACE INTO block (id, kind, category, title, start_at, end_at, tz, state, ended_how, deleted, client_updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [b.id, b.kind, b.category, b.title, b.start_at, b.end_at, b.tz, b.state, b.ended_how, b.deleted ? 1 : 0, b.client_updated_at],
    );
    await enqueue(tx, 'block', b);
  });
}
