import { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import request, { Response } from 'supertest';
import { createTestApp, login, resetDb } from './helpers';

// W2 기록 동기화(docs/designs/left30-sync-w2.md 5절 서버 e2e).
const TZ = 'Asia/Seoul';
const T0 = Date.UTC(2026, 10, 30, 0, 0); // 2026-11-30 00:00 UTC (ms)
const MIN = 60 * 1000;

function entry(qid: number, id: string, extra: Record<string, unknown> = {}) {
  return {
    qid,
    id,
    item_id: 'focus',
    how: 'stopwatch',
    start_at: T0,
    end_at: T0 + 50 * MIN,
    planned_end_at: null,
    tz: TZ,
    note: null,
    pauses: [{ start_at: T0 + 10 * MIN, end_at: T0 + 15 * MIN }],
    pomodoro: null,
    deleted: false,
    updated_at: T0 + 50 * MIN,
    ...extra,
  };
}

type SyncResult = {
  accepted: number[];
  rejected: { qid: number | null; reason: string }[];
};
type Row = Record<string, unknown>;
type RestoreTable = 'items' | 'entries' | 'goals' | 'blocks';
type Page = {
  table: RestoreTable;
  rows: Row[];
  cursor: string | null;
};
const result = (res: Response) => res.body as SyncResult;
const page = (res: Response) => res.body as Page;

describe('sync2 (e2e)', () => {
  let app: NestExpressApplication;
  let dataSource: DataSource;
  let access: string;
  let userId: string;

  const post = (path: string, body: unknown, token = access) =>
    request(app.getHttpServer())
      .post(path)
      .set('Authorization', `Bearer ${token}`)
      .send(body as object);
  const restore = (cursor?: string, token = access) =>
    request(app.getHttpServer())
      .get('/sync2')
      .query(cursor ? { cursor } : {})
      .set('Authorization', `Bearer ${token}`);

  // 처음부터 끝까지 받아 표마다 모은다.
  async function restoreAll(token = access) {
    const out: Record<RestoreTable, Row[]> = {
      items: [],
      entries: [],
      goals: [],
      blocks: [],
    };
    let cursor: string | undefined;
    let pages = 0;
    for (;;) {
      const p = page(await restore(cursor, token).expect(200));
      out[p.table].push(...p.rows);
      pages++;
      if (p.cursor === null) break;
      cursor = p.cursor;
    }
    return { ...out, pages };
  }

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
  });
  beforeEach(async () => {
    await resetDb(dataSource);
    ({ access, userId } = await login(app, 3001));
  });
  afterAll(() => app.close());

  describe('POST /sync2/entries', () => {
    it('기록을 멈춤·뽀모도로와 함께 저장하고 복원에서 그대로 돌려준다', async () => {
      const pomo = entry(2, 'e2', {
        how: 'pomodoro',
        pauses: [],
        pomodoro: { focus_min: 25, break_min: 5, rounds: 4 },
        end_at: null,
        planned_end_at: T0 + 120 * MIN,
      });
      const res = await post('/sync2/entries', {
        items: [entry(1, 'e1'), pomo],
      }).expect(200);
      expect(result(res)).toEqual({ accepted: [1, 2], rejected: [] });

      const all = await restoreAll();
      expect(all.entries).toEqual([
        {
          id: 'e1',
          item_id: 'focus',
          how: 'stopwatch',
          start_at: T0,
          end_at: T0 + 50 * MIN,
          planned_end_at: null,
          tz: TZ,
          note: null,
          pauses: [{ start_at: T0 + 10 * MIN, end_at: T0 + 15 * MIN }],
          pomodoro: null,
          deleted: false,
          updated_at: T0 + 50 * MIN,
        },
        expect.objectContaining({
          id: 'e2',
          end_at: null,
          planned_end_at: T0 + 120 * MIN,
          pomodoro: { focus_min: 25, break_min: 5, rounds: 4 },
        }),
      ]);
    });

    it('LWW: 더 오래된 updated_at은 무시하지만 accepted로 답한다', async () => {
      await post('/sync2/entries', { items: [entry(1, 'e1')] }).expect(200);
      const old = await post('/sync2/entries', {
        items: [entry(2, 'e1', { item_id: 'work', updated_at: T0 })],
      }).expect(200);
      expect(result(old).accepted).toEqual([2]);
      const newer = await post('/sync2/entries', {
        items: [entry(3, 'e1', { item_id: 'rest', updated_at: T0 + 60 * MIN })],
      }).expect(200);
      expect(result(newer).accepted).toEqual([3]);
      const all = await restoreAll();
      expect(all.entries[0].item_id).toBe('rest');
    });

    it('지우기 표시는 키와 updated_at만 있어도 받고, 다른 열을 비운다', async () => {
      await post('/sync2/entries', { items: [entry(1, 'e1')] }).expect(200);
      const res = await post('/sync2/entries', {
        items: [
          { qid: 2, id: 'e1', deleted: true, updated_at: T0 + 60 * MIN },
          { qid: 3, id: 'never-sent', deleted: true, updated_at: T0 },
        ],
      }).expect(200);
      expect(result(res)).toEqual({ accepted: [2, 3], rejected: [] });
      const all = await restoreAll();
      expect(all.entries).toEqual([
        expect.objectContaining({ id: 'e1', deleted: true, item_id: null }),
        expect.objectContaining({ id: 'never-sent', deleted: true }),
      ]);
    });

    it('틀린 항목만 거절하고 나머지는 저장한다(DB가 거절하는 \\u0000 포함)', async () => {
      const res = await post('/sync2/entries', {
        items: [
          entry(1, 'ok'),
          entry(2, 'bad-how', { how: 'focus' }),
          entry(3, 'bad-pause', { pauses: [{ start_at: 'x', end_at: null }] }),
          entry(4, 'bad-pomo', {
            pomodoro: { focus_min: 1, break_min: 5, rounds: 1 },
          }),
          entry(5, 'bad-range', { end_at: T0 - MIN }),
          entry(6, 'nul', { note: 'a\u0000b' }),
          entry(7, 'secs', { updated_at: T0 / 1000 }),
        ],
      }).expect(200);
      expect(result(res).accepted).toEqual([1]);
      expect(result(res).rejected.map(r => r.qid)).toEqual([2, 3, 4, 5, 6, 7]);
      expect(result(res).rejected[4].reason).toBe('db_error');
    });

    it('같은 배치에 같은 키가 두 번 와도 차례로 덮어쓴다', async () => {
      const res = await post('/sync2/entries', {
        items: [
          entry(1, 'e1'),
          entry(2, 'e1', { item_id: 'work', updated_at: T0 + 99 * MIN }),
        ],
      }).expect(200);
      expect(result(res).accepted).toEqual([1, 2]);
      const all = await restoreAll();
      expect(all.entries).toHaveLength(1);
      expect(all.entries[0].item_id).toBe('work');
    });

    it('500건을 넘으면 413', async () => {
      const items = Array.from({ length: 501 }, (_, i) => entry(i, `e${i}`));
      await post('/sync2/entries', { items }).expect(413);
    });

    it('토큰 없이는 401', async () => {
      await request(app.getHttpServer())
        .post('/sync2/entries')
        .send({ items: [] })
        .expect(401);
    });
  });

  describe('items·goals·blocks', () => {
    it('항목·목표·블록을 저장하고 지우기 표시도 받는다', async () => {
      const items = await post('/sync2/items', {
        items: [
          {
            qid: 1,
            id: 'i-math',
            parent_id: 'focus',
            name: '수학',
            hidden: false,
            deleted: false,
            updated_at: T0,
          },
          { qid: 2, id: 'i-old', deleted: true, updated_at: T0 },
          {
            qid: 3,
            id: 'i-bad',
            parent_id: null,
            name: 7,
            hidden: false,
            deleted: false,
            updated_at: T0,
          },
        ],
      }).expect(200);
      expect(result(items).accepted).toEqual([1, 2]);
      expect(result(items).rejected.map(r => r.qid)).toEqual([3]);

      const goals = await post('/sync2/goals', {
        items: [
          {
            qid: 1,
            local_date: '2026-11-30',
            item_id: 'i-math',
            target_minutes: 90,
            position: 0,
            deleted: false,
            updated_at: T0,
          },
          {
            qid: 2,
            local_date: '2026-11-29',
            item_id: 'focus',
            deleted: true,
            updated_at: T0,
          },
          {
            qid: 3,
            local_date: '2026-02-30',
            item_id: 'focus',
            target_minutes: 60,
            position: 0,
            deleted: false,
            updated_at: T0,
          },
        ],
      }).expect(200);
      expect(result(goals).accepted).toEqual([1, 2]);
      expect(result(goals).rejected.map(r => r.qid)).toEqual([3]);

      const blocks = await post('/sync2/blocks', {
        items: [
          {
            qid: 1,
            id: 'b1',
            item_id: 'i-math',
            title: null,
            start_at: T0,
            end_at: T0 + 60 * MIN,
            tz: TZ,
            state: 'ended',
            ended_how: 'checked',
            deleted: false,
            updated_at: T0,
          },
          {
            qid: 2,
            id: 'b2',
            item_id: 'work',
            start_at: T0,
            end_at: T0 + 60 * MIN,
            tz: TZ,
            state: 'ended',
            ended_how: null,
            deleted: false,
            updated_at: T0,
          },
        ],
      }).expect(200);
      expect(result(blocks).accepted).toEqual([1]);
      expect(result(blocks).rejected[0].reason).toBe(
        'ended block needs ended_how',
      );

      const all = await restoreAll();
      expect(all.items.map(i => i.id)).toEqual(['i-math', 'i-old']);
      expect(all.goals).toEqual([
        {
          local_date: '2026-11-29',
          item_id: 'focus',
          target_minutes: null,
          position: null,
          deleted: true,
          updated_at: T0,
        },
        {
          local_date: '2026-11-30',
          item_id: 'i-math',
          target_minutes: 90,
          position: 0,
          deleted: false,
          updated_at: T0,
        },
      ]);
      expect(all.blocks).toEqual([
        expect.objectContaining({
          id: 'b1',
          start_at: T0,
          ended_how: 'checked',
        }),
      ]);
    });
  });

  describe('GET /sync2', () => {
    it('빈 계정은 표 네 개를 차례로 비어 있게 돌려주고 끝난다', async () => {
      const all = await restoreAll();
      expect(all.pages).toBe(4);
      expect(all.entries).toEqual([]);
    });

    it('페이지 경계에서 빠지거나 겹치지 않는다(키 커서, D12)', async () => {
      // 1001건: 500 + 500 + 1 페이지. 모두 같은 서버 updated_at일 수 있다.
      const ids = Array.from(
        { length: 1001 },
        (_, i) => `e${String(i).padStart(4, '0')}`,
      );
      for (let i = 0; i < ids.length; i += 500) {
        const items = ids.slice(i, i + 500).map((id, j) => entry(j, id));
        const res = await post('/sync2/entries', { items }).expect(200);
        expect(result(res).rejected).toEqual([]);
      }
      const goals = Array.from({ length: 3 }, (_, i) => ({
        qid: i,
        local_date: `2026-11-2${i}`,
        item_id: 'focus',
        target_minutes: 30,
        position: 0,
        deleted: false,
        updated_at: T0,
      }));
      await post('/sync2/goals', { items: goals }).expect(200);

      const all = await restoreAll();
      expect(all.entries.map(e => e.id)).toEqual(ids);
      expect(all.goals).toHaveLength(3);
      // item 1 + entry 3 + goal 1 + block 1
      expect(all.pages).toBe(6);
    });

    it('다른 사용자의 기록은 보이지 않는다', async () => {
      await post('/sync2/entries', { items: [entry(1, 'e1')] }).expect(200);
      const other = await login(app, 3002);
      await post(
        '/sync2/entries',
        { items: [entry(1, 'e1')] },
        other.access,
      ).expect(200);
      const all = await restoreAll(other.access);
      expect(all.entries).toHaveLength(1);
      const [{ count }] = await dataSource.query<{ count: number }[]>(
        'SELECT count(*)::int AS count FROM entry',
      );
      expect(count).toBe(2);
    });

    it('잘못된 커서는 400', async () => {
      await restore('not-a-cursor').expect(400);
      const bad = Buffer.from(JSON.stringify({ t: 9, k: null })).toString(
        'base64url',
      );
      await restore(bad).expect(400);
    });
  });

  it('DELETE /me는 새 표의 기록도 지운다', async () => {
    await post('/sync2/entries', { items: [entry(1, 'e1')] }).expect(200);
    await post('/sync2/items', {
      items: [{ qid: 1, id: 'x', deleted: true, updated_at: T0 }],
    }).expect(200);
    await request(app.getHttpServer())
      .delete('/me')
      .set('Authorization', `Bearer ${access}`)
      .expect(200);
    for (const table of ['entry', 'item', 'goal', 'plan_block']) {
      const [{ count }] = await dataSource.query<{ count: number }[]>(
        `SELECT count(*)::int AS count FROM "${table}" WHERE user_id = $1`,
        [userId],
      );
      expect(count).toBe(0);
    }
  });
});
