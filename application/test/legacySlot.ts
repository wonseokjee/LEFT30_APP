import { enqueue } from '@/db/records';
import { CATEGORY_ITEM, type Db, type SlotRow } from '@/db/types';
import { saveEntry, type Answer } from '@/record/entries';

// 테스트 전용: 옛 30분 칸(slot)과 그 동기화 큐를 직접 쓴다. 앱은 R17 뒤로 slot에 쓰지 않는다(옛 버전 DB 준비용).
export async function saveSlot(db: Db, slot: SlotRow): Promise<void> {
  await saveSlots(db, [slot]);
}

export async function saveSlots(db: Db, slots: SlotRow[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (const slot of slots) {
      await tx.run(
        `INSERT INTO slot (slot_start, tz, category, note, source, answered_at, client_updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (slot_start) DO UPDATE SET
           tz = excluded.tz, category = excluded.category, note = excluded.note,
           source = excluded.source, answered_at = excluded.answered_at,
           client_updated_at = excluded.client_updated_at`,
        [slot.slot_start, slot.tz, slot.category, slot.note, slot.source, slot.answered_at, slot.client_updated_at],
      );
      await enqueue(tx, 'slot', slot);
    }
  });
}

// 테스트 전용: 옛 칸 모양(카테고리) 그대로 적은 답을 새 기록(entry)으로 쓴다. 카테고리는 F2로 항목이 된다.
export function toAnswer(slot: SlotRow): Answer {
  return {
    slot_start: slot.slot_start,
    tz: slot.tz,
    item_id: CATEGORY_ITEM[slot.category],
    source: slot.source,
    note: slot.note,
    updated_at: Date.parse(slot.client_updated_at),
  };
}

export async function saveAnswer(db: Db, slot: SlotRow): Promise<void> {
  await saveEntry(db, [toAnswer(slot)], Date.parse(slot.client_updated_at));
}

// 테스트 전용: 칸마다 지금 답(시작 순). 타이머 기록은 빠진다.
export async function answerRows(db: Db): Promise<{ slot_start: string; item: string; source: string }[]> {
  const rows = await db.all<{ start_at: number; item_id: string; how: string }>(
    "SELECT start_at, item_id, how FROM entry WHERE deleted = 0 AND how NOT IN ('stopwatch', 'pomodoro', 'timer') ORDER BY start_at",
  );
  return rows.map((r) => ({ slot_start: new Date(r.start_at - (r.start_at % 1_800_000)).toISOString(), item: r.item_id, source: r.how }));
}
