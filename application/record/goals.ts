import { STUDY_ITEM, type Db } from '@/db/types';
import { MINUTE_MS } from '@/lib/localTime';
import { dayBounds, loadTimelineEntries, type TimelineEntry } from './timeline';
import { studyByItem } from './timerHome';
import { shiftDate } from './todoLogic';

/*
 * 할 일 목표 줄(T9, eng 리뷰 3 R8·R9·R12·R13, eng 4 R20, 디자인 리뷰 4 H3). 목표 쓰기는 이 파일 한 곳만 한다.
 *
 *   plan_v3(local_date, item_id, target_minutes, position)  ← 목표가 있는 줄만(0은 저장하지 않음, R9)
 *
 * - 목표를 둘 수 있는 것: 공부(focus)와 공부 아래 내 항목(H3). 일·운동·식사·이동·쉼·기타 목표는 없다.
 * - 순서: 추가한 순서(position), 공부 줄은 맨 아래(R8·D8).
 * - 실제: 타이머로 잰 공부만(2026-11-26 사용자 "타이머만 셈", 홈 "타이머 공부"와 같은 규칙). 그날 몫만(R12).
 *   기록은 자기 항목의 목표 줄이 있으면 그 줄에, 없으면 공부 줄에 센다(R20). 같은 시간을 두 번 세지 않는다.
 * - 하루 합은 24시간(1440분)까지(R13). 고치기·추가·되돌리기는 넘으면 저장하지 않고, 어제 복사는 마지막 줄부터 줄인다.
 */

export const DAY_LIMIT_MIN = 24 * 60;

export type Goal = { item_id: string; name: string; target_minutes: number; position: number };
export type GoalLine = Goal & { actual_minutes: number };

export async function goalsOn(db: Db, date: string): Promise<Goal[]> {
  return db.all<Goal>(
    `SELECT p.item_id, i.name, p.target_minutes, p.position FROM plan_v3 p JOIN item i ON i.id = p.item_id
     WHERE p.local_date = ? ORDER BY (p.item_id = ?), p.position`,
    [date, STUDY_ITEM],
  );
}

export type PutResult =
  | { ok: true; removed: Goal | null } // removed: 비워서 지운 줄(되돌리기용)
  | { ok: false; remaining: number }; // 24시간을 넘음: 남은 분

/*
 * 목표 하나를 쓴다(추가·고치기·비우기). minutes ≤ 0이면 지운다(R9).
 * 새 줄은 그날 MAX(position)+1, 고치면 position은 그대로(R8).
 */
export async function putGoal(db: Db, date: string, itemId: string, minutes: number, now: number): Promise<PutResult> {
  return db.transaction(async (tx) => {
    const cur = await tx.first<Goal>(
      `SELECT p.item_id, i.name, p.target_minutes, p.position FROM plan_v3 p JOIN item i ON i.id = p.item_id
       WHERE p.local_date = ? AND p.item_id = ?`,
      [date, itemId],
    );
    if (minutes <= 0) {
      if (cur) await tx.run('DELETE FROM plan_v3 WHERE local_date = ? AND item_id = ?', [date, itemId]);
      return { ok: true, removed: cur };
    }
    const others = await dayTotal(tx, date, itemId);
    if (others + minutes > DAY_LIMIT_MIN) return { ok: false, remaining: Math.max(0, DAY_LIMIT_MIN - others) };
    if (cur) {
      await tx.run('UPDATE plan_v3 SET target_minutes = ?, updated_at = ? WHERE local_date = ? AND item_id = ?', [
        minutes,
        now,
        date,
        itemId,
      ]);
    } else {
      const max = await tx.first<{ m: number | null }>('SELECT MAX(position) AS m FROM plan_v3 WHERE local_date = ?', [date]);
      await tx.run(
        'INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES (?, ?, ?, ?, ?)',
        [date, itemId, minutes, (max?.m ?? -1) + 1, now],
      );
    }
    return { ok: true, removed: null };
  });
}

// [되돌리기]: 지운 줄을 같은 분·같은 자리로. 자리가 차 있으면 그 이상 줄을 1씩 민다(R9). 24시간을 넘으면 거절(R13).
export async function restoreGoal(db: Db, date: string, g: Goal, now: number): Promise<PutResult> {
  return db.transaction(async (tx) => {
    const others = await dayTotal(tx, date, g.item_id);
    if (others + g.target_minutes > DAY_LIMIT_MIN) return { ok: false, remaining: Math.max(0, DAY_LIMIT_MIN - others) };
    await tx.run('DELETE FROM plan_v3 WHERE local_date = ? AND item_id = ?', [date, g.item_id]);
    if (await tx.first('SELECT 1 FROM plan_v3 WHERE local_date = ? AND position = ?', [date, g.position])) {
      // 기본 키가 아니라 한 줄씩 미는 데 겹칠 일이 없도록 큰 쪽부터 민다.
      const rows = await tx.all<{ item_id: string; position: number }>(
        'SELECT item_id, position FROM plan_v3 WHERE local_date = ? AND position >= ? ORDER BY position DESC',
        [date, g.position],
      );
      for (const r of rows) {
        // 민 줄도 updated_at을 올린다. 그래야 서버가 새 자리를 받는다(W2 LWW, 외부 검토 3).
        await tx.run('UPDATE plan_v3 SET position = ?, updated_at = ? WHERE local_date = ? AND item_id = ?', [
          r.position + 1,
          now,
          date,
          r.item_id,
        ]);
      }
    }
    await tx.run(
      'INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES (?, ?, ?, ?, ?)',
      [date, g.item_id, g.target_minutes, g.position, now],
    );
    return { ok: true, removed: null };
  });
}

// [어제와 동일](D11): 오늘 목표가 없을 때 어제 목표를 같은 순서로 복사. 24시간을 넘으면 마지막 줄부터 줄인다(R13).
export async function copyGoals(db: Db, from: string, to: string, now: number): Promise<number> {
  const src = await goalsOn(db, from);
  return writeAll(db, to, src.map((g) => ({ item_id: g.item_id, target_minutes: g.target_minutes, position: g.position })), now);
}

// 여러 줄을 한 번에(빈 날에만). 24시간을 넘으면 마지막 줄부터 줄인다. 쓴 줄 수.
export async function writeAll(
  db: Db,
  date: string,
  rows: { item_id: string; target_minutes: number; position: number }[],
  now: number,
): Promise<number> {
  return db.transaction(async (tx) => {
    if (await tx.first('SELECT 1 FROM plan_v3 WHERE local_date = ?', [date])) return 0;
    const sorted = [...rows].sort((a, b) => a.position - b.position);
    let over = sorted.reduce((s, r) => s + r.target_minutes, 0) - DAY_LIMIT_MIN;
    for (let i = sorted.length - 1; i >= 0 && over > 0; i--) {
      const cut = Math.min(over, sorted[i].target_minutes);
      sorted[i] = { ...sorted[i], target_minutes: sorted[i].target_minutes - cut };
      over -= cut;
    }
    let n = 0;
    for (const r of sorted) {
      if (r.target_minutes <= 0) continue;
      await tx.run(
        'INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES (?, ?, ?, ?, ?)',
        [date, r.item_id, r.target_minutes, r.position, now],
      );
      n++;
    }
    return n;
  });
}

async function dayTotal(tx: Db, date: string, except: string): Promise<number> {
  const r = await tx.first<{ s: number | null }>(
    'SELECT SUM(target_minutes) AS s FROM plan_v3 WHERE local_date = ? AND item_id != ?',
    [date, except],
  );
  return r?.s ?? 0;
}

/*
 * 목표 줄마다 그날 실제 분(R12·R20, 타이머 공부만). 진행 중 타이머는 지금까지.
 *   TOEIC 기록 → TOEIC 줄이 있으면 거기, 없으면 공부 줄(있으면)
 *   공부(항목 없이) 기록 → 공부 줄
 */
export function goalActuals(goals: Goal[], entries: TimelineEntry[], day: [number, number], now: number): GoalLine[] {
  const has = new Set(goals.map((g) => g.item_id));
  const ms = new Map<string, number>();
  for (const [item, v] of studyByItem(entries, now, day)) {
    const line = has.has(item) ? item : has.has(STUDY_ITEM) ? STUDY_ITEM : null;
    if (line) ms.set(line, (ms.get(line) ?? 0) + v);
  }
  return goals.map((g) => ({ ...g, actual_minutes: Math.floor((ms.get(g.item_id) ?? 0) / MINUTE_MS) }));
}

export async function loadGoalLines(db: Db, date: string, tz: string, now: number): Promise<GoalLine[]> {
  const goals = await goalsOn(db, date);
  if (goals.length === 0) return [];
  const day = dayBounds(date, tz);
  return goalActuals(goals, await loadTimelineEntries(db, day[0], Math.min(day[1], now)), day, now);
}

export async function hasGoals(db: Db, date: string): Promise<boolean> {
  return !!(await db.first('SELECT 1 FROM plan_v3 WHERE local_date = ?', [date]));
}

export function yesterdayOf(date: string): string {
  return shiftDate(date, -1);
}
