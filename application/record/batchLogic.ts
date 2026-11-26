import { CATEGORY_ITEM, type BlockRow, type Db } from '@/db/types';
import { blocksBetween, getSetting, logEvent, setSetting } from '@/db/records';
import { coveredSlots, saveEntry, type Answer, type Candidate } from './entries';
import { localParts, SLOT_MS } from '@/lib/localTime';
import { uuidv4 } from '@/lib/uuid';
import { inQuiet, isPaused, type Pause, type Quiet } from '@/scheduler/plan';
import { blockSlots } from './blockLogic';
import { lastEndedSlot } from './recordLogic';

/*
 * 놓친 칸 묶어서 채우기(CEO UX-3, Eng E4, CP-1). 설계: docs/designs/left30-focus-block.md
 *   13:00–18:00 비어 있어요 (10칸)
 *   [계획대로 · 일] 또는 [그대로 계속 · TOEIC]     ← 10칸 모두 같은 값
 *   [알림 답 7칸]
 *   중간에 바뀌었어요 · 따로 채울게요               ← 닫고, 같은 칸은 다시 묻지 않음
 * 최근 10칸(5시간) 안에서 가장 최근의 연속 빈칸 묶음. 방해금지·일시 중지·집중 블록·진행 중 계획 블록·
 * 기록된 칸(타이머 세션이 조금이라도 겹친 칸 포함, 타이머 개편 GAP)·따로 채울게요 칸에서 끊긴다. 답 없이 끝난 계획 블록 칸은 넣고 맨 위 버튼을 [계획대로]로 한다.
 */

export const BATCH_MAX = 10;
// 묶음 시트를 띄우는 최소 칸 수. 한 칸은 평소 기록 시트의 "비어 있어요" 줄이 맡는다.
export const BATCH_MIN = 2;
const DEFERRED_KEY = 'batch_deferred';

export type MissedRun = {
  slots: string[]; // 오래된 순
  tz: string;
  plan: Candidate | null; // CP-1: 묶음 안에 답 없이 끝난 계획 블록이 있으면 그 항목(F2)
  previous: Candidate | null; // 묶음 바로 앞 칸 안의 마지막 기록(출처 상관없이, 타이머 포함)
};

export function findMissedRun(params: {
  now: Date;
  tz: string;
  quiet: Quiet;
  pause: Pause | null;
  covered: Set<string>; // 기록(entry)이 조금이라도 겹치는 칸. 타이머 구간은 빈 시간이 아니다(GAP)
  skip: Set<string>;
  planSlots: Map<string, Candidate>;
  previousOf?: (slotStart: string) => Candidate | null; // 묶음 바로 앞 칸의 마지막 기록
}): MissedRun | null {
  const { now, tz } = params;
  const newest = Date.parse(lastEndedSlot(now, tz));
  const usable = (t: number) => {
    const iso = new Date(t).toISOString();
    if (params.covered.has(iso) || params.skip.has(iso)) return false;
    if (inQuiet(localParts(new Date(t), tz), params.quiet)) return false;
    return !isPaused(params.pause, new Date(t + SLOT_MS));
  };
  let i = 0;
  while (i < BATCH_MAX && !usable(newest - i * SLOT_MS)) i++;
  if (i >= BATCH_MAX) return null;
  const run: string[] = [];
  for (; i < BATCH_MAX && usable(newest - i * SLOT_MS); i++) run.unshift(new Date(newest - i * SLOT_MS).toISOString());
  if (run.length < BATCH_MIN) return null;
  const plan = [...run].reverse().map((s) => params.planSlots.get(s)).find((c) => c) ?? null;
  const before = new Date(Date.parse(run[0]) - SLOT_MS).toISOString();
  return { slots: run, tz, plan, previous: params.previousOf?.(before) ?? null };
}

// 앱을 열 때: DB에서 재료를 모아 묶음을 찾는다.
export async function loadMissedRun(
  db: Db,
  now: Date,
  tz: string,
  quiet: Quiet,
  pause: Pause | null,
): Promise<MissedRun | null> {
  const newest = Date.parse(lastEndedSlot(now, tz));
  const from = new Date(newest - BATCH_MAX * SLOT_MS).toISOString();
  const to = new Date(newest + SLOT_MS).toISOString();
  const window: string[] = [];
  for (let t = Date.parse(from); t < Date.parse(to); t += SLOT_MS) window.push(new Date(t).toISOString());
  const covered = await coveredSlots(db, window);
  const lasts = await lastRecords(db, Date.parse(from), Date.parse(to));
  const skip = new Set(await deferredSlots(db));
  const planSlots = new Map<string, Candidate>();
  for (const b of await blocksBetween(db, from, to)) {
    if (b.state === 'cancelled') continue;
    const target = isMissedPlan(b) ? 'plan' : 'skip';
    for (const s of blockSlots(b, b.tz)) {
      if (target === 'plan') planSlots.set(s, await planItem(db, b));
      else skip.add(s);
    }
  }
  return findMissedRun({ now, tz, quiet, pause, covered, skip, planSlots, previousOf: (s) => lasts.get(s) ?? null });
}

// 칸마다 그 30분 안에서 가장 늦게 끝난 기록(출처 상관없이, 진행 중 기록은 뺌).
async function lastRecords(db: Db, from: number, to: number): Promise<Map<string, Candidate>> {
  const rows = await db.all<{ item_id: string; name: string; start_at: number; end_at: number }>(
    `SELECT e.item_id, i.name, e.start_at, e.end_at FROM entry e JOIN item i ON i.id = e.item_id
     WHERE e.deleted = 0 AND e.end_at IS NOT NULL AND e.start_at < ? AND e.end_at > ? ORDER BY e.end_at, e.start_at`,
    [to, from],
  );
  const out = new Map<string, Candidate>();
  for (let t = from; t < to; t += SLOT_MS) {
    const inSlot = rows.filter((r) => r.start_at < t + SLOT_MS && r.end_at > t);
    const last = inSlot[inSlot.length - 1];
    if (last) out.set(new Date(t).toISOString(), { item_id: last.item_id, name: last.name });
  }
  return out;
}

// 계획 블록의 옛 카테고리 → 새 칸 항목(F2, R23).
async function planItem(db: Db, b: BlockRow): Promise<Candidate> {
  const id = CATEGORY_ITEM[b.category];
  const row = await db.first<{ name: string }>('SELECT name FROM item WHERE id = ?', [id]);
  return { item_id: id, name: row?.name ?? id };
}

// 답 없이 끝난 계획 블록만 묶음에 넣는다. 집중 블록과 진행 중·답한 계획 블록 칸은 블록이 맡는다.
function isMissedPlan(b: BlockRow): boolean {
  return b.kind === 'plan' && b.state === 'ended' && b.ended_how === 'no_answer';
}

// 묶음 전체를 한 항목으로, 한 트랜잭션으로 채운다. 시트가 떠 있는 동안 다른 길로 기록된 칸은 덮지 않는다.
// 저장한 칸과 저장 전 답(없음)을 돌려준다(H6 되돌리기).
export async function fillRun(db: Db, run: MissedRun, itemId: string, now: Date): Promise<Answer[]> {
  const at = now.getTime();
  const taken = await coveredSlots(db, run.slots);
  const saved = await saveEntry(
    db,
    run.slots.filter((s) => !taken.has(s)).map((slot_start) => ({
      slot_start,
      tz: run.tz,
      item_id: itemId,
      note: null,
      source: 'batch' as const,
      updated_at: at,
    })),
    at,
  );
  await logEvent(db, {
    id: uuidv4(),
    type: 'batch_filled',
    ts: now.toISOString(),
    props: {
      count: run.slots.length,
      deferred: false,
      top: itemId === run.plan?.item_id ? 'plan' : itemId === run.previous?.item_id ? 'continue' : 'grid',
    },
  });
  return saved;
}

// "따로 채울게요": 기기에만 기억하고 같은 칸은 다시 묻지 않는다. 묶음 범위(5시간)를 넘은 값은 버린다.
export async function deferRun(db: Db, run: MissedRun, now: Date): Promise<void> {
  const keepFrom = now.getTime() - (BATCH_MAX + 2) * SLOT_MS;
  const kept = (await deferredSlots(db)).filter((s) => Date.parse(s) >= keepFrom);
  await setSetting(db, DEFERRED_KEY, [...new Set([...kept, ...run.slots])]);
  await logEvent(db, {
    id: uuidv4(),
    type: 'batch_filled',
    ts: now.toISOString(),
    props: { count: run.slots.length, deferred: true },
  });
}

async function deferredSlots(db: Db): Promise<string[]> {
  const v = await getSetting<unknown>(db, DEFERRED_KEY);
  return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : [];
}
