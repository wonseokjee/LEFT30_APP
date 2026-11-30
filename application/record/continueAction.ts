import { CATEGORIES, CATEGORY_ITEM, LEGACY_ITEM, type Category, type Db } from '@/db/types';
import { tzAt } from '@/db/records';
import { answerAt, saveEntry } from './entries';
import { logPingAnswered } from '@/scheduler/pingEvents';
import { sourceFor } from './recordLogic';

/*
 * 알림 버튼 [그대로 계속 · 항목](EXP-2 통과, eng 4 R19). 앱을 열지 않고 백그라운드 작업에서 그 칸을 기록한다.
 * 그사이 다른 길로 답한 칸은 덮지 않는다. 칸 종료 후 60분 안이면 continued, 지나면 late(기록 시트와 같은 규칙).
 * 타이머가 칸 전체를 덮어 쓸 곳이 없으면 저장이 아니다(R24, ping_answered 없음).
 */
export async function saveContinue(
  db: Db,
  params: { slotStart: string; itemId: string; now: Date; fallbackTz: string },
): Promise<'saved' | 'exists' | 'covered'> {
  const { slotStart, itemId, now } = params;
  if (await answerAt(db, slotStart)) return 'exists';
  const source = sourceFor(slotStart, now, null, true);
  const saved = await saveEntry(
    db,
    [
      {
        slot_start: slotStart,
        tz: await tzAt(db, new Date(slotStart), params.fallbackTz),
        item_id: itemId,
        note: null,
        source,
        updated_at: now.getTime(),
      },
    ],
    now.getTime(),
  );
  if (saved.length === 0) return 'covered';
  await logPingAnswered(db, slotStart, source, now, itemId);
  return 'saved';
}

/*
 * 알림 데이터 → 저장할 항목 id. 새 알림은 item(항목 id), 업데이트 전에 예약된 알림은 continue(옛 카테고리, F2).
 * v5에서 지운 옛 항목(수면·관계)은 합친 곳으로. 그 밖에 DB에 없는 id는 null(저장하지 않고 알림을 남김).
 */
export async function pingItem(db: Db, ping: Record<string, unknown>): Promise<string | null> {
  let id: string | null = null;
  if (typeof ping.item === 'string') id = LEGACY_ITEM[ping.item] ?? ping.item;
  else if (typeof ping.continue === 'string' && (CATEGORIES as readonly string[]).includes(ping.continue)) {
    id = CATEGORY_ITEM[ping.continue as Category];
  }
  if (!id) return null;
  return (await db.first('SELECT 1 FROM item WHERE id = ?', [id])) ? id : null;
}

// 백그라운드 작업이 받은 알림 데이터. Android는 data를 content.dataString(JSON 문자열)으로 준다(EXP-2 실측).
export function readPingData(content: { data?: unknown; dataString?: unknown } | undefined): Record<string, unknown> {
  if (content?.data && typeof content.data === 'object') return content.data as Record<string, unknown>;
  if (typeof content?.dataString === 'string') {
    try {
      const parsed: unknown = JSON.parse(content.dataString);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}
