import { BadRequestException, Injectable } from '@nestjs/common';
import { ClassConstructor } from 'class-transformer';
import { DataSource, EntityManager } from 'typeorm';
import { checkItem, emptyResult } from '../sync/batch';
import { BatchResult } from '../sync/sync.dto';
import { writeItem } from '../sync/writeItem';
import {
  blockShapeError,
  EntryDoc,
  entryShapeError,
  GoalDoc,
  goalDateError,
  ItemDoc,
  PlanBlockDoc,
} from './sync2.dto';

export const RESTORE2_PAGE = 500;

/*
 * 복원은 표 순서(항목 → 기록 → 목표 → 블록)로, 표 안에서는 키 순서로 한 페이지씩 내려준다(W2 eng D12).
 * 커서 = (표 번호, 마지막 키). 한 번에 처음부터 끝까지 받는 다운로드라 시각 커서가 필요 없다.
 * 항목이 기록보다 먼저 와서 앱의 외래 키(entry.item_id → item)가 깨지지 않는다.
 *
 *   cursor ──▶ [0 item] ──▶ [1 entry] ──▶ [2 goal] ──▶ [3 plan_block] ──▶ done
 *              키 > 마지막 키, 500행        표가 끝나면 다음 표의 처음(k=null)
 */
export const RESTORE_TABLES = ['items', 'entries', 'goals', 'blocks'] as const;
export type RestoreTable = (typeof RESTORE_TABLES)[number];

type Cursor = { t: number; k: string[] | null };

export type Restore2Page = {
  table: RestoreTable;
  rows: Record<string, unknown>[];
  cursor: string | null; // null = 끝
};

type Doc = { qid: number; deleted: boolean; updated_at: number };

@Injectable()
export class Sync2Service {
  constructor(private dataSource: DataSource) {}

  upsertItems(userId: string, raw: unknown[]): Promise<BatchResult> {
    return this.upsert(userId, raw, ItemDoc, null, (m, d) =>
      m.query(
        `INSERT INTO item (user_id, id, parent_id, name, hidden, deleted, client_updated_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp())
         ON CONFLICT (user_id, id) DO UPDATE SET
           parent_id = EXCLUDED.parent_id, name = EXCLUDED.name, hidden = EXCLUDED.hidden,
           deleted = EXCLUDED.deleted, client_updated_at = EXCLUDED.client_updated_at,
           updated_at = clock_timestamp()
         WHERE item.client_updated_at < EXCLUDED.client_updated_at`,
        [
          userId,
          d.id,
          d.deleted ? null : (d.parent_id ?? null),
          d.deleted ? null : d.name,
          d.deleted ? null : d.hidden,
          d.deleted,
          d.updated_at,
        ],
      ),
    );
  }

  upsertEntries(userId: string, raw: unknown[]): Promise<BatchResult> {
    return this.upsert(userId, raw, EntryDoc, entryShapeError, (m, d) => {
      const live = !d.deleted;
      return m.query(
        `INSERT INTO entry (user_id, id, item_id, how, start_at, end_at, planned_end_at, tz, note,
                            pauses, pomodoro, deleted, client_updated_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, clock_timestamp())
         ON CONFLICT (user_id, id) DO UPDATE SET
           item_id = EXCLUDED.item_id, how = EXCLUDED.how, start_at = EXCLUDED.start_at,
           end_at = EXCLUDED.end_at, planned_end_at = EXCLUDED.planned_end_at, tz = EXCLUDED.tz,
           note = EXCLUDED.note, pauses = EXCLUDED.pauses, pomodoro = EXCLUDED.pomodoro,
           deleted = EXCLUDED.deleted, client_updated_at = EXCLUDED.client_updated_at,
           updated_at = clock_timestamp()
         WHERE entry.client_updated_at < EXCLUDED.client_updated_at`,
        [
          userId,
          d.id,
          live ? d.item_id : null,
          live ? d.how : null,
          live ? d.start_at : null,
          live ? d.end_at : null,
          live ? d.planned_end_at : null,
          live ? d.tz : null,
          live ? (d.note ?? null) : null,
          live
            ? JSON.stringify(
                (d.pauses ?? []).map(p => ({
                  start_at: p.start_at,
                  end_at: p.end_at,
                })),
              )
            : null,
          live && d.pomodoro
            ? JSON.stringify({
                focus_min: d.pomodoro.focus_min,
                break_min: d.pomodoro.break_min,
                rounds: d.pomodoro.rounds,
              })
            : null,
          d.deleted,
          d.updated_at,
        ],
      );
    });
  }

  upsertGoals(userId: string, raw: unknown[]): Promise<BatchResult> {
    return this.upsert(userId, raw, GoalDoc, goalDateError, (m, d) =>
      m.query(
        `INSERT INTO goal (user_id, local_date, item_id, target_minutes, position, deleted,
                           client_updated_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp())
         ON CONFLICT (user_id, local_date, item_id) DO UPDATE SET
           target_minutes = EXCLUDED.target_minutes, position = EXCLUDED.position,
           deleted = EXCLUDED.deleted, client_updated_at = EXCLUDED.client_updated_at,
           updated_at = clock_timestamp()
         WHERE goal.client_updated_at < EXCLUDED.client_updated_at`,
        [
          userId,
          d.local_date,
          d.item_id,
          d.deleted ? null : d.target_minutes,
          d.deleted ? null : d.position,
          d.deleted,
          d.updated_at,
        ],
      ),
    );
  }

  upsertBlocks(userId: string, raw: unknown[]): Promise<BatchResult> {
    return this.upsert(userId, raw, PlanBlockDoc, blockShapeError, (m, d) => {
      const live = !d.deleted;
      return m.query(
        `INSERT INTO plan_block (user_id, id, item_id, title, start_at, end_at, tz, state, ended_how,
                                 deleted, client_updated_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, clock_timestamp())
         ON CONFLICT (user_id, id) DO UPDATE SET
           item_id = EXCLUDED.item_id, title = EXCLUDED.title, start_at = EXCLUDED.start_at,
           end_at = EXCLUDED.end_at, tz = EXCLUDED.tz, state = EXCLUDED.state,
           ended_how = EXCLUDED.ended_how, deleted = EXCLUDED.deleted,
           client_updated_at = EXCLUDED.client_updated_at, updated_at = clock_timestamp()
         WHERE plan_block.client_updated_at < EXCLUDED.client_updated_at`,
        [
          userId,
          d.id,
          live ? d.item_id : null,
          live ? (d.title ?? null) : null,
          live ? d.start_at : null,
          live ? d.end_at : null,
          live ? d.tz : null,
          live ? d.state : null,
          live ? (d.ended_how ?? null) : null,
          d.deleted,
          d.updated_at,
        ],
      );
    });
  }

  // 항목마다 검증하고 SAVEPOINT 안에서 따로 쓴다(W2 eng D9). 오래된 값은 무시하지만 accepted로 답한다.
  private async upsert<T extends Doc>(
    userId: string,
    rawItems: unknown[],
    cls: ClassConstructor<T>,
    extra: ((d: T) => string | null) | null,
    write: (m: EntityManager, d: T) => Promise<unknown>,
  ): Promise<BatchResult> {
    const result = emptyResult();
    await this.dataSource.transaction(async manager => {
      for (const raw of rawItems) {
        const checked = await checkItem(cls, raw, extra ?? undefined);
        if (!checked.ok) {
          result.rejected.push({ qid: checked.qid, reason: checked.reason });
          continue;
        }
        const d = checked.item;
        const ok = await writeItem(manager, () => write(manager, d));
        if (ok) result.accepted.push(d.qid);
        else result.rejected.push({ qid: d.qid, reason: 'db_error' });
      }
    });
    return result;
  }

  async restore(userId: string, rawCursor?: string): Promise<Restore2Page> {
    const cur = parseCursor(rawCursor);
    const q = RESTORE_QUERIES[cur.t];
    const rows: Record<string, unknown>[] = cur.k
      ? await this.dataSource.query(q.after, [userId, ...cur.k, RESTORE2_PAGE])
      : await this.dataSource.query(q.first, [userId, RESTORE2_PAGE]);
    const out = rows.map(q.shape);
    let next: Cursor | null;
    if (rows.length === RESTORE2_PAGE)
      next = { t: cur.t, k: q.key(out.at(-1)!) };
    else if (cur.t + 1 < RESTORE_TABLES.length)
      next = { t: cur.t + 1, k: null };
    else next = null;
    return {
      table: RESTORE_TABLES[cur.t],
      rows: out,
      cursor: next ? encodeCursor(next) : null,
    };
  }
}

function encodeCursor(c: Cursor): string {
  return Buffer.from(JSON.stringify(c)).toString('base64url');
}

function parseCursor(raw?: string): Cursor {
  if (!raw) return { t: 0, k: null };
  try {
    const c = JSON.parse(Buffer.from(raw, 'base64url').toString()) as Cursor;
    const keyLen = RESTORE_QUERIES[c.t]?.keyLen;
    if (
      keyLen &&
      (c.k === null ||
        (Array.isArray(c.k) &&
          c.k.length === keyLen &&
          c.k.every(v => typeof v === 'string')))
    ) {
      return c;
    }
  } catch {
    // 아래에서 400
  }
  throw new BadRequestException('invalid cursor');
}

const num = (v: unknown): number | null =>
  v === null || v === undefined ? null : Number(v);

type RestoreQuery = {
  first: string;
  after: string;
  keyLen: number;
  key: (row: Record<string, unknown>) => string[];
  shape: (row: Record<string, unknown>) => Record<string, unknown>;
};

// 응답 행은 앱 SQLite 열 이름 그대로, 시각은 정수 ms. client_updated_at은 updated_at으로 돌려준다.
const RESTORE_QUERIES: RestoreQuery[] = [
  {
    first: `SELECT id, parent_id, name, hidden, deleted, client_updated_at FROM item
             WHERE user_id = $1 ORDER BY id LIMIT $2`,
    after: `SELECT id, parent_id, name, hidden, deleted, client_updated_at FROM item
             WHERE user_id = $1 AND id > $2 ORDER BY id LIMIT $3`,
    keyLen: 1,
    key: r => [r.id as string],
    shape: r => ({
      id: r.id,
      parent_id: r.parent_id,
      name: r.name,
      hidden: r.hidden,
      deleted: r.deleted,
      updated_at: num(r.client_updated_at),
    }),
  },
  {
    first: `SELECT id, item_id, how, start_at, end_at, planned_end_at, tz, note, pauses, pomodoro,
                   deleted, client_updated_at FROM entry
             WHERE user_id = $1 ORDER BY id LIMIT $2`,
    after: `SELECT id, item_id, how, start_at, end_at, planned_end_at, tz, note, pauses, pomodoro,
                   deleted, client_updated_at FROM entry
             WHERE user_id = $1 AND id > $2 ORDER BY id LIMIT $3`,
    keyLen: 1,
    key: r => [r.id as string],
    shape: r => ({
      id: r.id,
      item_id: r.item_id,
      how: r.how,
      start_at: num(r.start_at),
      end_at: num(r.end_at),
      planned_end_at: num(r.planned_end_at),
      tz: r.tz,
      note: r.note,
      pauses: r.pauses,
      pomodoro: r.pomodoro,
      deleted: r.deleted,
      updated_at: num(r.client_updated_at),
    }),
  },
  {
    first: `SELECT to_char(local_date, 'YYYY-MM-DD') AS local_date, item_id, target_minutes, position,
                   deleted, client_updated_at FROM goal
             WHERE user_id = $1 ORDER BY local_date, item_id LIMIT $2`,
    after: `SELECT to_char(local_date, 'YYYY-MM-DD') AS local_date, item_id, target_minutes, position,
                   deleted, client_updated_at FROM goal
             WHERE user_id = $1 AND (local_date, item_id) > ($2::date, $3) ORDER BY local_date, item_id LIMIT $4`,
    keyLen: 2,
    key: r => [r.local_date as string, r.item_id as string],
    shape: r => ({
      local_date: r.local_date,
      item_id: r.item_id,
      target_minutes: r.target_minutes,
      position: r.position,
      deleted: r.deleted,
      updated_at: num(r.client_updated_at),
    }),
  },
  {
    first: `SELECT id, item_id, title, start_at, end_at, tz, state, ended_how, deleted, client_updated_at
              FROM plan_block WHERE user_id = $1 ORDER BY id LIMIT $2`,
    after: `SELECT id, item_id, title, start_at, end_at, tz, state, ended_how, deleted, client_updated_at
              FROM plan_block WHERE user_id = $1 AND id > $2 ORDER BY id LIMIT $3`,
    keyLen: 1,
    key: r => [r.id as string],
    shape: r => ({
      id: r.id,
      item_id: r.item_id,
      title: r.title,
      start_at: num(r.start_at),
      end_at: num(r.end_at),
      tz: r.tz,
      state: r.state,
      ended_how: r.ended_how,
      deleted: r.deleted,
      updated_at: num(r.client_updated_at),
    }),
  },
];
