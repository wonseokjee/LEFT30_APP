// W2 복원(docs/designs/left30-sync-w2.md 3.4, D6·D10·D11·D12).
import { openNodeDb } from '@/test/nodeDb';
import { initDb } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import type { Db } from '@/db/types';
import type { Auth } from './engine';
import { closeAt, createRestore, restorePending, startRestore, type Fetcher } from './restore';

async function fresh() {
  const db = openNodeDb();
  const r = await initDb(db, MIGRATIONS);
  if (!r.ok) throw new Error('init failed');
  await db.run('DELETE FROM sync_dirty');
  return db;
}
const dirty = (db: Db) => db.all<{ kind: string; key: string }>('SELECT kind, key FROM sync_dirty ORDER BY kind, key');

type Page = { table: 'items' | 'entries' | 'goals' | 'blocks'; rows: Record<string, unknown>[]; cursor: string | null };

// 페이지를 차례로 돌려준다. cursor는 'c1', 'c2' … 로 다음 페이지 번호를 담는다.
function fakeFetcher(pages: Omit<Page, 'cursor'>[], fail?: (i: number) => { status: number } | 'throw' | null) {
  const calls: Record<string, string>[] = [];
  const fetcher: Fetcher = {
    get: async (_path, params) => {
      calls.push(params);
      const i = params.cursor ? Number(params.cursor.slice(1)) : 0;
      const f = fail?.(calls.length - 1);
      if (f === 'throw') throw new Error('network');
      if (f) return f;
      const cursor = i + 1 < pages.length ? `c${i + 1}` : null;
      return { status: 200, data: { ...pages[i], cursor } };
    },
  };
  return { calls, fetcher };
}
const auth: Auth = { refresh: async () => 'ok' };
const NOW = Date.UTC(2026, 11, 1, 3);

const item = (id: string, name: string, at: number, parent: string | null = 'focus') => ({
  id,
  parent_id: parent,
  name,
  hidden: false,
  deleted: false,
  updated_at: at,
});
const entry = (id: string, itemId: string, start: number, end: number | null, at: number, extra: Record<string, unknown> = {}) => ({
  id,
  item_id: itemId,
  how: 'stopwatch',
  start_at: start,
  end_at: end,
  planned_end_at: null,
  tz: 'Asia/Seoul',
  note: null,
  deleted: false,
  updated_at: at,
  pauses: [],
  pomodoro: null,
  ...extra,
});
const insertEntry = (db: Db, id: string, itemId: string, start: number, end: number | null, at: number) =>
  db.run(
    'INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, 0, ?)',
    [id, itemId, 'stopwatch', start, end, 'Asia/Seoul', at],
  );

async function restore(db: Db, pages: Omit<Page, 'cursor'>[]) {
  await startRestore(db);
  const f = fakeFetcher(pages);
  const out = await createRestore({ db, fetcher: f.fetcher, auth, now: () => NOW }).requestRestore();
  return { out, calls: f.calls };
}

describe('W2 복원', () => {
  it('빈 기기: 항목·기록(멈춤·뽀모도로)·목표·블록을 받고, 받은 행은 다시 올리지 않는다', async () => {
    const db = await fresh();
    const { out, calls } = await restore(db, [
      { table: 'items', rows: [item('s1', '수학', 10)] },
      {
        table: 'entries',
        rows: [
          entry('e1', 's1', 1000, 5000, 20, {
            how: 'pomodoro',
            pauses: [{ start_at: 2000, end_at: 2500 }],
            pomodoro: { focus_min: 25, break_min: 5, rounds: 4 },
          }),
        ],
      },
      { table: 'goals', rows: [{ local_date: '2026-12-01', item_id: 's1', target_minutes: 60, position: 0, deleted: false, updated_at: 30 }] },
      {
        table: 'blocks',
        rows: [
          {
            id: 'b1',
            item_id: 's1',
            title: null,
            start_at: 7000,
            end_at: 9000,
            tz: 'Asia/Seoul',
            state: 'planned',
            ended_how: null,
            deleted: false,
            updated_at: 40,
          },
        ],
      },
    ]);
    expect(out).toBe('done');
    expect(calls.map((c) => c.cursor ?? null)).toEqual([null, 'c1', 'c2', 'c3']);
    expect(await db.first('SELECT name, parent_id FROM item WHERE id = ?', ['s1'])).toEqual({ name: '수학', parent_id: 'focus' });
    expect(await db.first('SELECT item_id, how, end_at FROM entry WHERE id = ?', ['e1'])).toEqual({
      item_id: 's1',
      how: 'pomodoro',
      end_at: 5000,
    });
    expect(await db.all('SELECT start_at, end_at FROM pause WHERE entry_id = ?', ['e1'])).toEqual([{ start_at: 2000, end_at: 2500 }]);
    expect(await db.first('SELECT rounds FROM pomodoro WHERE entry_id = ?', ['e1'])).toEqual({ rounds: 4 });
    expect(await db.first('SELECT target_minutes FROM plan_v3 WHERE item_id = ?', ['s1'])).toEqual({ target_minutes: 60 });
    expect(await db.first('SELECT state FROM block WHERE id = ?', ['b1'])).toEqual({ state: 'planned' });
    expect(await dirty(db)).toEqual([]);
    expect(await db.all('SELECT * FROM sync_mute')).toEqual([]);
    expect(await restorePending(db)).toBe(false);
  });

  it('같은 키는 updated_at이 큰 쪽이 남는다(같으면 로컬)', async () => {
    const db = await fresh();
    await insertEntry(db, 'new', 'focus', 1000, 2000, 50); // 로컬이 더 새것
    await insertEntry(db, 'old', 'focus', 3000, 4000, 10); // 서버가 더 새것
    await insertEntry(db, 'tie', 'focus', 5000, 6000, 30);
    await db.run('DELETE FROM sync_dirty');
    await restore(db, [
      {
        table: 'entries',
        rows: [entry('new', 'focus', 1000, 2500, 40), entry('old', 'focus', 3000, 4500, 20), entry('tie', 'focus', 5000, 6500, 30)],
      },
    ]);
    const ends = await db.all<{ id: string; end_at: number }>('SELECT id, end_at FROM entry ORDER BY id');
    expect(ends).toEqual([
      { id: 'new', end_at: 2000 },
      { id: 'old', end_at: 4500 },
      { id: 'tie', end_at: 6000 },
    ]);
  });

  it('서버 지우기 표시: 기록은 더 새것이면 지우고, 항목은 지우지 않는다', async () => {
    const db = await fresh();
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('i1', 'focus', '수학', 0, 1)");
    await insertEntry(db, 'e1', 'i1', 1000, 2000, 5);
    await restore(db, [
      { table: 'items', rows: [{ id: 'i1', deleted: true, updated_at: 99 }] },
      { table: 'entries', rows: [{ id: 'e1', deleted: true, updated_at: 99 }] },
    ]);
    expect(await db.first('SELECT 1 AS x FROM item WHERE id = ?', ['i1'])).toEqual({ x: 1 });
    expect(await db.first('SELECT 1 AS x FROM entry WHERE id = ?', ['e1'])).toBeNull();
  });

  it('같은 이름 항목이 다른 id면 서버 id로 묶고, 옮긴 기록·목표·옛 항목을 다시 올린다(D10)', async () => {
    const db = await fresh();
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('l1', 'focus', '수학', 0, 1)");
    await insertEntry(db, 'e1', 'l1', 1000, 2000, 5);
    await db.run("INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES ('2026-12-01', 'l1', 90, 0, 50)");
    await db.run("INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES ('2026-11-30', 'l1', 30, 0, 5)");
    await db.run('DELETE FROM sync_dirty');
    await restore(db, [
      { table: 'items', rows: [item('s1', '수학', 10)] },
      {
        table: 'goals',
        rows: [
          // 같은 날 목표가 양쪽에: 로컬(50)이 더 새것이라 서버 줄(20)은 덮지 않는다.
          { local_date: '2026-12-01', item_id: 's1', target_minutes: 60, position: 0, deleted: false, updated_at: 20 },
        ],
      },
    ]);
    expect(await db.all("SELECT id FROM item WHERE name = '수학'")).toEqual([{ id: 's1' }]);
    expect(await db.first('SELECT item_id, updated_at FROM entry WHERE id = ?', ['e1'])).toEqual({ item_id: 's1', updated_at: NOW });
    expect(await db.all('SELECT local_date, item_id, target_minutes FROM plan_v3 ORDER BY local_date')).toEqual([
      { local_date: '2026-11-30', item_id: 's1', target_minutes: 30 },
      { local_date: '2026-12-01', item_id: 's1', target_minutes: 90 },
    ]);
    expect(await dirty(db)).toEqual([
      { kind: 'entry', key: 'e1' },
      { kind: 'goal', key: '2026-11-30|l1' },
      { kind: 'goal', key: '2026-11-30|s1' },
      { kind: 'goal', key: '2026-12-01|l1' },
      { kind: 'goal', key: '2026-12-01|s1' },
      { kind: 'item', key: 'l1' },
    ]);
  });

  it('같은 날 목표가 양쪽에 있고 서버 쪽이 더 새것이면 서버 목표를 남긴다', async () => {
    const db = await fresh();
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('l1', 'focus', '수학', 0, 1)");
    await db.run("INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES ('2026-12-01', 'l1', 90, 0, 5)");
    await restore(db, [
      { table: 'items', rows: [item('s1', '수학', 10)] },
      { table: 'goals', rows: [{ local_date: '2026-12-01', item_id: 's1', target_minutes: 60, position: 0, deleted: false, updated_at: 20 }] },
    ]);
    expect(await db.all('SELECT item_id, target_minutes FROM plan_v3')).toEqual([{ item_id: 's1', target_minutes: 60 }]);
  });

  it('로컬 항목 이름이 서버의 다른 항목 이름과 겹치게 바뀌어도 하나로 묶인다(이름 바꾸기 충돌)', async () => {
    const db = await fresh();
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('s1', 'focus', '영어', 0, 1)");
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('l2', 'focus', '수학', 0, 1)");
    await insertEntry(db, 'e2', 'l2', 1000, 2000, 5);
    // 다른 기기에서 s1 이름을 '수학'으로 바꿨다.
    await restore(db, [{ table: 'items', rows: [item('s1', '수학', 10)] }]);
    expect(await db.all("SELECT id, name FROM item WHERE parent_id = 'focus' ORDER BY id")).toEqual([{ id: 's1', name: '수학' }]);
    expect(await db.first('SELECT item_id FROM entry WHERE id = ?', ['e2'])).toEqual({ item_id: 's1' });
  });

  it('맨 위 기본 항목과 이름이 겹치는 다른 id 줄은 건너뛴다', async () => {
    const db = await fresh();
    await restore(db, [{ table: 'items', rows: [item('x-focus', '공부', 10, null)] }]);
    expect(await db.first('SELECT 1 AS x FROM item WHERE id = ?', ['x-focus'])).toBeNull();
    expect(await db.first("SELECT id FROM item WHERE name = '공부' AND parent_id IS NULL")).toEqual({ id: 'focus' });
  });

  it('항목이 없는 기록은 건너뛴다', async () => {
    const db = await fresh();
    await restore(db, [{ table: 'entries', rows: [entry('e9', 'missing', 1000, 2000, 5)] }]);
    expect(await db.first('SELECT 1 AS x FROM entry WHERE id = ?', ['e9'])).toBeNull();
  });

  it('진행 중 기록이 둘이면 늦게 시작한 서버 기록만 남기고 로컬은 그 시작에서 닫는다(D11)', async () => {
    const db = await fresh();
    await insertEntry(db, 'local', 'focus', NOW - 3_600_000, null, 5);
    await db.run('DELETE FROM sync_dirty');
    await restore(db, [{ table: 'entries', rows: [entry('remote', 'focus', NOW - 600_000, null, 10)] }]);
    expect(await db.all('SELECT id, end_at FROM entry ORDER BY id')).toEqual([
      { id: 'local', end_at: NOW - 600_000 },
      { id: 'remote', end_at: null },
    ]);
    expect(await dirty(db)).toEqual([{ kind: 'entry', key: 'local' }]);
  });

  it('로컬 진행 중 기록이 더 늦게 시작했으면 서버 기록을 닫아 쓰고 그 기록을 다시 올린다(D11)', async () => {
    const db = await fresh();
    await insertEntry(db, 'local', 'focus', NOW - 600_000, null, 5);
    await db.run('DELETE FROM sync_dirty');
    await restore(db, [
      {
        table: 'entries',
        rows: [entry('remote', 'focus', NOW - 3_600_000, null, 10, { pauses: [{ start_at: NOW - 300_000, end_at: null }] })],
      },
    ]);
    expect(await db.all('SELECT id, end_at, updated_at FROM entry ORDER BY id')).toEqual([
      { id: 'local', end_at: null, updated_at: 5 },
      { id: 'remote', end_at: NOW - 600_000, updated_at: NOW },
    ]);
    // 닫힌 뒤에 시작한 열린 멈춤은 버린다.
    expect(await db.all('SELECT * FROM pause WHERE entry_id = ?', ['remote'])).toEqual([]);
    expect(await dirty(db)).toEqual([{ kind: 'entry', key: 'remote' }]);
  });

  it('closeAt: 다음 시작·열린 멈춤·정한 끝·지금 중 가장 이른 때, 시작보다 앞서지 않음', () => {
    expect(closeAt(100, null, [], 500, 1000)).toBe(500);
    expect(closeAt(100, 300, [], 500, 1000)).toBe(300);
    expect(closeAt(100, null, [{ start_at: 200, end_at: null }], 500, 1000)).toBe(200);
    expect(closeAt(100, null, [], 5000, 400)).toBe(400);
    expect(closeAt(100, null, [], 50, 1000)).toBe(100);
  });

  it('끊기면 받은 페이지까지 저장하고, 다음 실행에서 이어 받는다(D12)', async () => {
    const db = await fresh();
    await startRestore(db);
    const pages: Omit<Page, 'cursor'>[] = [
      { table: 'items', rows: [item('s1', '수학', 10)] },
      { table: 'entries', rows: [entry('e1', 's1', 1000, 2000, 20)] },
    ];
    const first = fakeFetcher(pages, (i) => (i === 1 ? 'throw' : null));
    expect(await createRestore({ db, fetcher: first.fetcher, auth, now: () => NOW }).requestRestore()).toBe('retry');
    expect(await db.first('SELECT 1 AS x FROM item WHERE id = ?', ['s1'])).toEqual({ x: 1 });
    expect(await restorePending(db)).toBe(true);

    const second = fakeFetcher(pages);
    expect(await createRestore({ db, fetcher: second.fetcher, auth, now: () => NOW }).requestRestore()).toBe('done');
    expect(second.calls).toEqual([{ cursor: 'c1' }]);
    expect(await db.first('SELECT item_id FROM entry WHERE id = ?', ['e1'])).toEqual({ item_id: 's1' });
    expect(await restorePending(db)).toBe(false);
  });

  it('시작하지 않았거나 끝난 복원은 받지 않는다', async () => {
    const db = await fresh();
    const f = fakeFetcher([{ table: 'items', rows: [] }]);
    expect(await createRestore({ db, fetcher: f.fetcher, auth, now: () => NOW }).requestRestore()).toBe('idle');
    expect(f.calls).toEqual([]);
  });

  it('401이면 refresh 뒤 한 번 더, refresh가 거절되면 needs_login', async () => {
    const db = await fresh();
    await startRestore(db);
    const once = fakeFetcher([{ table: 'items', rows: [] }], (i) => (i === 0 ? { status: 401 } : null));
    expect(await createRestore({ db, fetcher: once.fetcher, auth, now: () => NOW }).requestRestore()).toBe('done');
    expect(once.calls).toHaveLength(2);

    await startRestore(db);
    const denied: Auth = { refresh: async () => 'denied' };
    const always = fakeFetcher([{ table: 'items', rows: [] }], () => ({ status: 401 }));
    expect(await createRestore({ db, fetcher: always.fetcher, auth: denied, now: () => NOW }).requestRestore()).toBe('needs_login');
    expect(await restorePending(db)).toBe(true);
  });

  it('5xx는 retry, 상태는 그대로', async () => {
    const db = await fresh();
    await startRestore(db);
    const f = fakeFetcher([{ table: 'items', rows: [] }], () => ({ status: 503 }));
    expect(await createRestore({ db, fetcher: f.fetcher, auth, now: () => NOW }).requestRestore()).toBe('retry');
    expect(await restorePending(db)).toBe(true);
  });
});
