import type { Db, SqlValue } from '@/db/types';
import { singleFlight } from '@/lib/singleFlight';
import type { Auth, BatchResult, SyncOutcome, Transport } from './engine';

/*
 * W2 기록 보내기(docs/designs/left30-sync-w2.md 3.1). 서버 계약은 server/src/sync2/sync2.dto.ts와 같다.
 *
 *  트리거 ─▶ sync_dirty(kind, key, rev)
 *                 │  kind 순서: item → entry → goal → block (서버·복원의 외래 키 순서)
 *                 ▼
 *  지금 행으로 문서를 만든다 (행이 없으면 {key, deleted:true})
 *                 ▼
 *  POST /sync2/<kind>  {items[qid = 배치 안 번호]}  (≤500건, ≤maxBytes)
 *    ├ 200 → accepted: 보낼 때 읽은 rev와 같을 때만 dirty를 지움(D3, 보내는 사이 고쳤으면 남음)
 *    │       rejected: sync_dirty_dead로 옮김
 *    ├ 401 → refresh 후 1회 재시도, 거절이면 needs_login
 *    ├ 413·400 → 반으로 나눠 다시. 1건이면 sync_dirty_dead
 *    ├ 5xx → 큰 배치(>50)는 반으로 나눠 한 번 더, 아니면 retry
 *    └ 네트워크 → retry (dirty 보존)
 */

export const DIRTY_KINDS = ['item', 'entry', 'goal', 'block'] as const;
export type DirtyKind = (typeof DIRTY_KINDS)[number];

export const DIRTY_ENDPOINT: Record<DirtyKind, string> = {
  item: '/sync2/items',
  entry: '/sync2/entries',
  goal: '/sync2/goals',
  block: '/sync2/blocks',
};

type DirtyRow = { kind: DirtyKind; key: string; rev: number };
type Doc = Record<string, unknown> & { deleted: boolean; updated_at: number };
type Pending = DirtyRow & { doc: Doc; size: number };

export type DirtyOptions = {
  db: Db;
  transport: Transport;
  auth: Auth;
  now?: () => number;
  maxItems?: number;
  maxBytes?: number;
};

const MAX_ITEMS = 500;
const MAX_BYTES = 900_000;
const RETRY_SPLIT_MIN = 50;

// 지금 행으로 서버 문서를 만든다. 행이 없으면 지우기 표시(키와 시각만).
export async function buildDoc(db: Db, kind: DirtyKind, key: string, now: number): Promise<Doc> {
  switch (kind) {
    case 'item': {
      const r = await db.first<{ id: string; parent_id: string | null; name: string; hidden: number; updated_at: number }>(
        'SELECT id, parent_id, name, hidden, updated_at FROM item WHERE id = ?',
        [key],
      );
      if (!r) return { id: key, deleted: true, updated_at: now };
      return { ...r, hidden: r.hidden === 1, deleted: false };
    }
    case 'entry': {
      const r = await db.first<{
        id: string;
        item_id: string;
        how: string;
        start_at: number;
        end_at: number | null;
        planned_end_at: number | null;
        tz: string;
        note: string | null;
        deleted: number;
        updated_at: number;
      }>(
        `SELECT id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at
           FROM entry WHERE id = ?`,
        [key],
      );
      if (!r) return { id: key, deleted: true, updated_at: now };
      if (r.deleted === 1) return { id: key, deleted: true, updated_at: r.updated_at };
      const pauses = await db.all<{ start_at: number; end_at: number | null }>(
        'SELECT start_at, end_at FROM pause WHERE entry_id = ? ORDER BY start_at',
        [key],
      );
      const pomodoro = await db.first<{ focus_min: number; break_min: number; rounds: number }>(
        'SELECT focus_min, break_min, rounds FROM pomodoro WHERE entry_id = ?',
        [key],
      );
      return { ...r, deleted: false, pauses, pomodoro };
    }
    case 'goal': {
      const [local_date, item_id] = splitGoalKey(key);
      const r = await db.first<{ target_minutes: number; position: number; updated_at: number }>(
        'SELECT target_minutes, position, updated_at FROM plan_v3 WHERE local_date = ? AND item_id = ?',
        [local_date, item_id],
      );
      if (!r) return { local_date, item_id, deleted: true, updated_at: now };
      return { local_date, item_id, ...r, deleted: false };
    }
    case 'block': {
      const r = await db.first<{
        id: string;
        item_id: string;
        title: string | null;
        start_at: number;
        end_at: number;
        tz: string;
        state: string;
        ended_how: string | null;
        deleted: number;
        updated_at: number;
      }>(
        `SELECT id, item_id, title, start_at, end_at, tz, state, ended_how, deleted, updated_at
           FROM block WHERE id = ?`,
        [key],
      );
      if (!r) return { id: key, deleted: true, updated_at: now };
      if (r.deleted === 1) return { id: key, deleted: true, updated_at: r.updated_at };
      return { ...r, deleted: false };
    }
  }
}

// 목표 키 'YYYY-MM-DD|item_id'(v8 트리거와 같은 모양).
export function goalKey(localDate: string, itemId: string): string {
  return `${localDate}|${itemId}`;
}

function splitGoalKey(key: string): [string, string] {
  const i = key.indexOf('|');
  return [key.slice(0, i), key.slice(i + 1)];
}

// 복원처럼 트리거를 쉬게 한 쓰기에서도 서버로 다시 올려야 하는 행을 직접 적는다(D4·외부 검토 8).
export async function markDirty(tx: Db, kind: DirtyKind, key: string): Promise<void> {
  await tx.run('INSERT OR IGNORE INTO sync_dirty (kind, key, rev) VALUES (?, ?, 0)', [kind, key]);
  await tx.run('UPDATE sync_dirty SET rev = rev + 1 WHERE kind = ? AND key = ?', [kind, key]);
}

export function createDirtySync(opts: DirtyOptions) {
  const { db } = opts;
  const now = opts.now ?? Date.now;
  const maxItems = opts.maxItems ?? MAX_ITEMS;
  const maxBytes = opts.maxBytes ?? MAX_BYTES;

  // 보낸 rev 그대로일 때만 지운다. 응답을 기다리는 사이 또 고친 행은 남아 다음에 다시 간다.
  async function clear(rows: Pending[]): Promise<void> {
    await db.transaction(async (tx) => {
      for (const r of rows) {
        await tx.run('DELETE FROM sync_dirty WHERE kind = ? AND key = ? AND rev = ?', [r.kind, r.key, r.rev]);
      }
    });
  }

  async function dead(rows: Pending[], reason: string): Promise<void> {
    const at = now();
    await db.transaction(async (tx) => {
      for (const r of rows) {
        await tx.run('INSERT OR REPLACE INTO sync_dirty_dead (kind, key, reason, at) VALUES (?, ?, ?, ?)', [
          r.kind,
          r.key,
          reason.slice(0, 300),
          at,
        ]);
        await tx.run('DELETE FROM sync_dirty WHERE kind = ? AND key = ? AND rev = ?', [r.kind, r.key, r.rev]);
      }
    });
  }

  async function split(
    kind: DirtyKind,
    rows: Pending[],
    refreshed: boolean,
  ): Promise<'ok' | 'retry' | 'needs_login'> {
    const half = Math.ceil(rows.length / 2);
    const first = await send(kind, rows.slice(0, half), refreshed);
    if (first !== 'ok') return first;
    return send(kind, rows.slice(half), refreshed);
  }

  async function send(kind: DirtyKind, rows: Pending[], refreshed: boolean): Promise<'ok' | 'retry' | 'needs_login'> {
    const body = { items: rows.map((r, qid) => ({ ...r.doc, qid })) };
    let res: { status: number; data?: unknown };
    try {
      res = await opts.transport.post(DIRTY_ENDPOINT[kind], body);
    } catch {
      return 'retry';
    }
    if (res.status === 200) {
      const result = res.data as BatchResult;
      const accepted = result.accepted.map((q) => rows[q]).filter(Boolean);
      await clear(accepted);
      for (const r of result.rejected) {
        const row = r.qid === null ? undefined : rows[r.qid];
        if (row) await dead([row], r.reason);
      }
      return 'ok';
    }
    if (res.status === 401) {
      if (refreshed) return 'needs_login';
      const refresh = await opts.auth.refresh();
      if (refresh === 'ok') return send(kind, rows, true);
      return refresh === 'denied' ? 'needs_login' : 'retry';
    }
    if (res.status === 413 || res.status === 400) {
      // 400은 형식 오류라 그 한 줄까지 좁혀 그것만 실패 보관함으로(외부 검토 12).
      if (rows.length === 1) {
        await dead(rows, res.status === 413 ? 'payload too large' : 'batch rejected (400)');
        return 'ok';
      }
      return split(kind, rows, refreshed);
    }
    if (res.status >= 500 && rows.length > RETRY_SPLIT_MIN) return split(kind, rows, refreshed);
    return 'retry';
  }

  function chunk(rows: Pending[]): Pending[][] {
    const chunks: Pending[][] = [];
    let current: Pending[] = [];
    let bytes = 0;
    for (const row of rows) {
      if (current.length > 0 && (current.length >= maxItems || bytes + row.size > maxBytes)) {
        chunks.push(current);
        current = [];
        bytes = 0;
      }
      current.push(row);
      bytes += row.size;
    }
    if (current.length > 0) chunks.push(current);
    return chunks;
  }

  async function runOnce(): Promise<SyncOutcome> {
    let sent = 0;
    for (const kind of DIRTY_KINDS) {
      // 이번 실행에서 읽은 키 뒤부터 읽는다. 응답에서 빠진 줄은 다음 실행으로 넘긴다.
      let after = '';
      for (;;) {
        const rows = await db.all<DirtyRow>(
          'SELECT kind, key, rev FROM sync_dirty WHERE kind = ? AND key > ? ORDER BY key LIMIT ?',
          [kind, after, maxItems] as SqlValue[],
        );
        if (rows.length === 0) break;
        after = rows[rows.length - 1].key;
        const pending: Pending[] = [];
        for (const r of rows) {
          const doc = await buildDoc(db, kind, r.key, now());
          pending.push({ ...r, doc, size: JSON.stringify(doc).length + 16 });
        }
        for (const c of chunk(pending)) {
          const r = await send(kind, c, false);
          if (r !== 'ok') return { status: r, sent };
          sent += c.length;
        }
      }
    }
    return { status: 'done', sent };
  }

  return { requestSync: singleFlight(runOnce) };
}
