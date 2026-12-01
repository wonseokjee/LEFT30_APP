import { getSetting, setSetting } from '@/db/records';
import type { Db } from '@/db/types';
import { singleFlight } from '@/lib/singleFlight';
import { activeReachAt, AUTO_STOP_MS } from '@/record/timerLogic';
import { goalKey, markDirty } from './dirty';
import type { Auth } from './engine';

/*
 * W2 복원: 서버 기록을 내려받아 이 기기 기록과 합친다(docs/designs/left30-sync-w2.md 3.4, D6·D10·D11·D12).
 *
 *  로그인(afterLogin) ─▶ startRestore: 상태 {cursor:null, done:false}
 *  앱 시작·포그라운드 ─▶ 끝나지 않은 복원이 있으면 이어 받음
 *          │
 *          ▼  GET /sync2?cursor  →  {table, rows, cursor}
 *  한 페이지 = 한 트랜잭션: sync_mute를 켜고 받은 행을 쓴다(트리거가 쉼, D4)
 *    · 같은 키가 로컬에도 있으면 updated_at이 큰 쪽(같으면 로컬)
 *    · 같은 이름 항목이 다른 id면 서버 id로 묶음(D10): 로컬 참조를 옮기고 updated_at=지금, dirty 직접 표시
 *    · 진행 중 기록이 둘 이상이면 늦게 시작한 하나만 진행 중, 나머지는 min(…)으로 닫음(D11), dirty 직접 표시
 *    · 외래 키 대상(항목)이 없는 행은 건너뜀
 *  커서를 상태에 저장 → 다음 페이지. cursor가 null이면 done.
 */

export const RESTORE_KEY = 'restore2';
type RestoreState = { cursor: string | null; done: boolean };
type Row = Record<string, unknown>;
type Page = { table: 'items' | 'entries' | 'goals' | 'blocks'; rows: Row[]; cursor: string | null };

export interface Fetcher {
  get(path: string, params: Record<string, string>): Promise<{ status: number; data?: unknown }>;
}

export type RestoreOutcome = 'idle' | 'done' | 'retry' | 'needs_login';

export async function startRestore(db: Db): Promise<void> {
  await setSetting(db, RESTORE_KEY, { cursor: null, done: false } satisfies RestoreState);
}

export async function restorePending(db: Db): Promise<boolean> {
  const s = await getSetting<RestoreState>(db, RESTORE_KEY);
  return s !== null && !s.done;
}

export function createRestore(opts: { db: Db; fetcher: Fetcher; auth: Auth; now?: () => number }) {
  const { db } = opts;
  const now = opts.now ?? Date.now;

  async function fetchPage(cursor: string | null): Promise<Page | 'retry' | 'needs_login'> {
    const params: Record<string, string> = cursor ? { cursor } : {};
    for (let attempt = 0; attempt < 2; attempt++) {
      let res: { status: number; data?: unknown };
      try {
        res = await opts.fetcher.get('/sync2', params);
      } catch {
        return 'retry';
      }
      if (res.status === 200) return res.data as Page;
      if (res.status !== 401 || attempt > 0) return res.status === 401 ? 'needs_login' : 'retry';
      const r = await opts.auth.refresh();
      if (r !== 'ok') return r === 'denied' ? 'needs_login' : 'retry';
    }
    return 'retry';
  }

  async function runOnce(): Promise<RestoreOutcome> {
    let state = await getSetting<RestoreState>(db, RESTORE_KEY);
    if (!state || state.done) return 'idle';
    for (;;) {
      const page = await fetchPage(state.cursor);
      if (page === 'retry' || page === 'needs_login') return page;
      const next: RestoreState = { cursor: page.cursor, done: page.cursor === null };
      await db.transaction(async (tx) => {
        await tx.run('INSERT OR IGNORE INTO sync_mute (one) VALUES (1)');
        await applyPage(tx, page, now());
        await tx.run('DELETE FROM sync_mute');
        await setSetting(tx, RESTORE_KEY, next);
      });
      state = next;
      if (state.done) return 'done';
    }
  }

  return { requestRestore: singleFlight(runOnce) };
}

export async function applyPage(tx: Db, page: Page, now: number): Promise<void> {
  for (const r of page.rows) {
    if (page.table === 'items') await applyItem(tx, r, now);
    else if (page.table === 'entries') await applyEntry(tx, r, now);
    else if (page.table === 'goals') await applyGoal(tx, r, now);
    else await applyBlock(tx, r);
  }
}

const num = (v: unknown) => v as number;
const str = (v: unknown) => v as string;
const localTime = async (tx: Db, sql: string, params: (string | number)[]) =>
  (await tx.first<{ updated_at: number }>(sql, params))?.updated_at ?? null;

// ── 항목 ──────────────────────────────────────────────
async function applyItem(tx: Db, r: Row, now: number): Promise<void> {
  const id = str(r.id);
  const local = await tx.first<{ updated_at: number }>('SELECT updated_at FROM item WHERE id = ?', [id]);
  if (r.deleted) {
    // 항목은 기록이 가리키므로 앱이 지우지 않는다(합치기에서만 지움). 서버 지우기 표시는 쓰지 않는다.
    return;
  }
  if (local && local.updated_at >= num(r.updated_at)) return;
  const parent = (r.parent_id as string | null) ?? null;
  if (parent !== null && !(await tx.first('SELECT 1 FROM item WHERE id = ?', [parent]))) return;
  // 같은 자리에 같은 이름의 다른 로컬 항목이 있으면 서버 id로 묶는다(D10). 먼저 이름을 비켜 UNIQUE를 피한다.
  const twin = await tx.first<{ id: string }>(
    "SELECT id FROM item WHERE IFNULL(parent_id, '') = ? AND name = ? AND id <> ?",
    [parent ?? '', str(r.name), id],
  );
  // 맨 위 기본 항목은 모든 기기에서 id가 같아 묶을 일이 없다. 그런 겹침은 서버 줄을 건너뛴다.
  if (twin && parent === null) return;
  if (twin) await tx.run("UPDATE item SET name = name || ' ' || id WHERE id = ?", [twin.id]);
  await tx.run(
    `INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET parent_id = excluded.parent_id, name = excluded.name,
       hidden = excluded.hidden, updated_at = excluded.updated_at`,
    [id, parent, str(r.name), r.hidden ? 1 : 0, num(r.updated_at)],
  );
  if (twin) await mergeInto(tx, twin.id, id, now);
}

// 로컬 항목 from의 기록·블록·목표·자식 항목을 to로 옮기고 from을 지운다. 옮긴 것은 서버로 다시 올린다.
async function mergeInto(tx: Db, from: string, to: string, now: number): Promise<void> {
  for (const t of ['entry', 'block'] as const) {
    const ids = await tx.all<{ id: string }>(`SELECT id FROM ${t} WHERE item_id = ?`, [from]);
    await tx.run(`UPDATE ${t} SET item_id = ?, updated_at = ? WHERE item_id = ?`, [to, now, from]);
    for (const { id } of ids) await markDirty(tx, t, id);
  }
  const goals = await tx.all<{ local_date: string; target_minutes: number; position: number; updated_at: number }>(
    'SELECT local_date, target_minutes, position, updated_at FROM plan_v3 WHERE item_id = ?',
    [from],
  );
  for (const g of goals) {
    const other = await localTime(tx, 'SELECT updated_at FROM plan_v3 WHERE local_date = ? AND item_id = ?', [
      g.local_date,
      to,
    ]);
    await tx.run('DELETE FROM plan_v3 WHERE local_date = ? AND item_id = ?', [g.local_date, from]);
    await markDirty(tx, 'goal', goalKey(g.local_date, from));
    // 같은 날 목표가 양쪽에 있으면 updated_at이 큰 쪽만 남긴다. 키가 새로 생기는 것이라 시각은 원래 값을 둔다.
    // (지금으로 찍으면 뒤 페이지에서 받는 더 새 서버 목표가 늘 진다.)
    if (other !== null && other >= g.updated_at) continue;
    await tx.run(
      `INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (local_date, item_id) DO UPDATE SET target_minutes = excluded.target_minutes,
         position = excluded.position, updated_at = excluded.updated_at`,
      [g.local_date, to, g.target_minutes, g.position, g.updated_at],
    );
    await markDirty(tx, 'goal', goalKey(g.local_date, to));
  }
  const kids = await tx.all<{ id: string }>('SELECT id FROM item WHERE parent_id = ?', [from]);
  await tx.run('UPDATE item SET parent_id = ?, updated_at = ? WHERE parent_id = ?', [to, now, from]);
  for (const { id } of kids) await markDirty(tx, 'item', id);
  await tx.run('DELETE FROM item WHERE id = ?', [from]);
  await markDirty(tx, 'item', from);
}

// ── 기록 ──────────────────────────────────────────────
type Pause = { start_at: number; end_at: number | null };

async function applyEntry(tx: Db, r: Row, now: number): Promise<void> {
  const id = str(r.id);
  const localAt = await localTime(tx, 'SELECT updated_at FROM entry WHERE id = ?', [id]);
  if (localAt !== null && localAt >= num(r.updated_at)) return;
  if (r.deleted) {
    if (localAt !== null) await tx.run('DELETE FROM entry WHERE id = ?', [id]);
    return;
  }
  if (!(await tx.first('SELECT 1 FROM item WHERE id = ?', [str(r.item_id)]))) return;
  let endAt = (r.end_at as number | null) ?? null;
  let pauses = ((r.pauses as Pause[] | null) ?? []).map((p) => ({ start_at: p.start_at, end_at: p.end_at }));
  let closedHere = false;

  // 진행 중 기록은 하나만(entry_running, D5·D11).
  if (endAt === null) {
    const running = await tx.first<{ id: string; start_at: number; planned_end_at: number | null }>(
      'SELECT id, start_at, planned_end_at FROM entry WHERE end_at IS NULL AND deleted = 0 AND id <> ?',
      [id],
    );
    if (running) {
      const start = num(r.start_at);
      if (start > running.start_at) {
        const runPauses = await tx.all<Pause>('SELECT start_at, end_at FROM pause WHERE entry_id = ?', [running.id]);
        const end = closeAt(running.start_at, running.planned_end_at, runPauses, start, now);
        await closeLocal(tx, running.id, end, now);
      } else {
        endAt = closeAt(start, (r.planned_end_at as number | null) ?? null, pauses, running.start_at, now);
        pauses = clipPauses(pauses, endAt);
        closedHere = true;
      }
    }
  }

  await tx.run(
    `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
     ON CONFLICT (id) DO UPDATE SET item_id = excluded.item_id, how = excluded.how,
       start_at = excluded.start_at, end_at = excluded.end_at, planned_end_at = excluded.planned_end_at,
       tz = excluded.tz, note = excluded.note, deleted = 0, updated_at = excluded.updated_at`,
    [
      id,
      str(r.item_id),
      str(r.how),
      num(r.start_at),
      endAt,
      (r.planned_end_at as number | null) ?? null,
      str(r.tz),
      (r.note as string | null) ?? null,
      closedHere ? now : num(r.updated_at),
    ],
  );
  await tx.run('DELETE FROM pause WHERE entry_id = ?', [id]);
  for (const p of pauses) {
    await tx.run('INSERT INTO pause (entry_id, start_at, end_at) VALUES (?, ?, ?)', [id, p.start_at, p.end_at]);
  }
  await tx.run('DELETE FROM pomodoro WHERE entry_id = ?', [id]);
  const pomo = r.pomodoro as { focus_min: number; break_min: number; rounds: number } | null;
  if (pomo) {
    await tx.run('INSERT INTO pomodoro (entry_id, focus_min, break_min, rounds) VALUES (?, ?, ?, ?)', [
      id,
      pomo.focus_min,
      pomo.break_min,
      pomo.rounds,
    ]);
  }
  if (closedHere) await markDirty(tx, 'entry', id);
}

/*
 * 진행 중이 아니게 된 세션의 끝(D11): 다음 세션 시작, 열린 멈춤의 시작, 정한 끝, 24시간 자동 정지 시각, 지금 중 가장 이른 때.
 * 끝이 미래가 되거나 다른 세션과 겹쳐 공부 시간이 부풀지 않게 한다.
 */
export function closeAt(
  start: number,
  plannedEnd: number | null,
  pauses: Pause[],
  nextStart: number,
  now: number,
): number {
  const open = pauses.find((p) => p.end_at === null);
  const closed = pauses.filter((p) => p.end_at !== null) as { start_at: number; end_at: number }[];
  const candidates = [nextStart, now, activeReachAt({ start_at: start }, closed.map((p) => ({ entry_id: '', ...p })), AUTO_STOP_MS)];
  if (open) candidates.push(open.start_at);
  if (plannedEnd !== null) candidates.push(plannedEnd);
  return Math.max(start, Math.min(...candidates));
}

// 끝 뒤의 멈춤은 버리고, 끝을 넘는 멈춤은 끝에서 닫는다.
function clipPauses(pauses: Pause[], end: number): Pause[] {
  return pauses
    .filter((p) => p.start_at < end)
    .map((p) => ({ start_at: p.start_at, end_at: p.end_at === null || p.end_at > end ? end : p.end_at }));
}

async function closeLocal(tx: Db, id: string, end: number, now: number): Promise<void> {
  await tx.run('UPDATE entry SET end_at = ?, updated_at = ? WHERE id = ?', [end, now, id]);
  await tx.run('DELETE FROM pause WHERE entry_id = ? AND start_at >= ?', [id, end]);
  await tx.run('UPDATE pause SET end_at = ? WHERE entry_id = ? AND (end_at IS NULL OR end_at > ?)', [end, id, end]);
  await markDirty(tx, 'entry', id);
}

// ── 목표 ──────────────────────────────────────────────
async function applyGoal(tx: Db, r: Row, now: number): Promise<void> {
  void now;
  const date = str(r.local_date);
  const itemId = str(r.item_id);
  const localAt = await localTime(tx, 'SELECT updated_at FROM plan_v3 WHERE local_date = ? AND item_id = ?', [
    date,
    itemId,
  ]);
  if (localAt !== null && localAt >= num(r.updated_at)) return;
  if (r.deleted) {
    if (localAt !== null) await tx.run('DELETE FROM plan_v3 WHERE local_date = ? AND item_id = ?', [date, itemId]);
    return;
  }
  if (!(await tx.first('SELECT 1 FROM item WHERE id = ?', [itemId]))) return;
  await tx.run(
    `INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (local_date, item_id) DO UPDATE SET target_minutes = excluded.target_minutes,
       position = excluded.position, updated_at = excluded.updated_at`,
    [date, itemId, num(r.target_minutes), num(r.position), num(r.updated_at)],
  );
}

// ── 계획 블록 ─────────────────────────────────────────
async function applyBlock(tx: Db, r: Row): Promise<void> {
  const id = str(r.id);
  const localAt = await localTime(tx, 'SELECT updated_at FROM block WHERE id = ?', [id]);
  if (localAt !== null && localAt >= num(r.updated_at)) return;
  if (r.deleted) {
    // 앱은 블록을 deleted=1로 남긴다. 로컬에 있을 때만 표시를 옮긴다(없으면 다시 만들 내용이 없다).
    if (localAt !== null) {
      await tx.run('UPDATE block SET deleted = 1, updated_at = ? WHERE id = ?', [num(r.updated_at), id]);
    }
    return;
  }
  if (!(await tx.first('SELECT 1 FROM item WHERE id = ?', [str(r.item_id)]))) return;
  await tx.run(
    `INSERT INTO block (id, item_id, title, start_at, end_at, tz, state, ended_how, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
     ON CONFLICT (id) DO UPDATE SET item_id = excluded.item_id, title = excluded.title,
       start_at = excluded.start_at, end_at = excluded.end_at, tz = excluded.tz, state = excluded.state,
       ended_how = excluded.ended_how, deleted = 0, updated_at = excluded.updated_at`,
    [
      id,
      str(r.item_id),
      (r.title as string | null) ?? null,
      num(r.start_at),
      num(r.end_at),
      str(r.tz),
      str(r.state),
      (r.ended_how as string | null) ?? null,
      num(r.updated_at),
    ],
  );
}
