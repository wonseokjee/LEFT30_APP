import type { Db, ItemRow } from '@/db/types';
import { MINUTE_MS } from '@/lib/localTime';
import { uuidv7 } from '@/lib/uuid';

/*
 * 세부 항목(eng 리뷰 3 D1 B: 항목 쓰기는 todoLogic과 따로). 시작 시트·기록 시트·목표 추가 시트가 쓴다.
 * 최근 칩(R7) = 30일 안에 기록한 숨기지 않은 세부 항목, 마지막 기록 순, 6개까지.
 */

export const ITEM_NAME_MAX = 10;
export const RECENT_DAYS = 30;
export const RECENT_LIMIT = 6;

export type ItemChip = Pick<ItemRow, 'id' | 'name'>;

export async function recentItems(db: Db, parentId: string, now: number): Promise<ItemChip[]> {
  return db.all<ItemChip>(
    `SELECT i.id, i.name FROM item i JOIN entry e ON e.item_id = i.id
     WHERE i.parent_id = ? AND i.hidden = 0 AND e.deleted = 0 AND e.start_at >= ?
     GROUP BY i.id ORDER BY MAX(e.start_at) DESC LIMIT ?`,
    [parentId, now - RECENT_DAYS * 24 * 60 * MINUTE_MS, RECENT_LIMIT],
  );
}

export async function getItem(db: Db, id: string): Promise<ItemChip | null> {
  return db.first<ItemChip>('SELECT id, name FROM item WHERE id = ?', [id]);
}

// 항목 이름 다듬기: 앞뒤 공백을 지우고 10자까지. 비면 null.
export function cleanItemName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) return null;
  return [...name].slice(0, ITEM_NAME_MAX).join('').trimEnd(); // 자른 끝에 빈칸이 남지 않게
}

// [+ 새 항목]. 같은 이름이 있으면 그 항목을 고른다(디자인 리뷰 2 D13). 숨긴 항목이면 꺼낸다.
export async function findOrCreateItem(db: Db, parentId: string, raw: string, now: number): Promise<ItemChip> {
  const name = cleanItemName(raw);
  if (!name) throw new Error('empty item name');
  return db.transaction(async (tx) => {
    const found = await tx.first<ItemRow>('SELECT * FROM item WHERE parent_id = ? AND name = ?', [parentId, name]);
    if (found) {
      if (found.hidden) await tx.run('UPDATE item SET hidden = 0, updated_at = ? WHERE id = ?', [now, found.id]);
      return { id: found.id, name: found.name };
    }
    const id = uuidv7(now);
    await tx.run('INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES (?, ?, ?, 0, ?)', [
      id,
      parentId,
      name,
      now,
    ]);
    return { id, name };
  });
}

export type RenameResult = { ok: true } | { ok: false; reason: 'empty' | 'taken' | 'taken_hidden' | 'builtin' };

/*
 * 이름 바꾸기(R10·D12). 같은 부모의 다른 항목(숨긴 것 포함)과 같은 이름이면 저장하지 않고 이유를 돌려준다
 * ("이미 있는 이름이에요" / "숨긴 항목에 있어요"). 자기 이름 그대로면 아무 일도 하지 않는다. 합치기는 하지 않는다.
 * 기본 항목(맨 위 7칸)은 이름을 바꾸거나 숨길 수 없다(OV4).
 */
export async function renameItem(db: Db, id: string, raw: string, now: number): Promise<RenameResult> {
  const name = cleanItemName(raw);
  if (!name) return { ok: false, reason: 'empty' };
  return db.transaction(async (tx) => {
    const it = await tx.first<ItemRow>('SELECT * FROM item WHERE id = ?', [id]);
    if (!it || it.parent_id === null) return { ok: false, reason: 'builtin' };
    if (it.name === name) return { ok: true };
    const same = await tx.first<ItemRow>('SELECT * FROM item WHERE parent_id = ? AND name = ? AND id != ?', [it.parent_id, name, id]);
    if (same) return { ok: false, reason: same.hidden ? 'taken_hidden' : 'taken' };
    await tx.run('UPDATE item SET name = ?, updated_at = ? WHERE id = ?', [name, now, id]);
    return { ok: true };
  });
}

// 숨기기·꺼내기(D12). 숨기면 최근 칩에서만 빠진다(오늘 목표·옛 기록·블록은 그대로). 기본 항목은 바꾸지 않는다.
export async function setItemHidden(db: Db, id: string, hidden: boolean, now: number): Promise<boolean> {
  const r = await db.run('UPDATE item SET hidden = ?, updated_at = ? WHERE id = ? AND parent_id IS NOT NULL', [
    hidden ? 1 : 0,
    now,
    id,
  ]);
  return r.changes > 0;
}

// [항목 관리] 목록: 공부 아래 내 항목 전부(숨긴 것 포함), 이름 순.
export async function itemsUnder(db: Db, parentId: string): Promise<(ItemChip & { hidden: number })[]> {
  return db.all('SELECT id, name, hidden FROM item WHERE parent_id = ? ORDER BY name', [parentId]);
}
