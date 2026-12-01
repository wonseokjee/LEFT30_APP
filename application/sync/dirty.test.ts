// W2 바뀐 행 표시(sync_dirty)와 보내기(docs/designs/left30-sync-w2.md 3.4, 5절).
import { openNodeDb } from '@/test/nodeDb';
import { initDb } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import type { Auth, Transport } from './engine';
import { createDirtySync } from './dirty';
import { wipeLocalData } from '@/db/records';

async function fresh() {
  const db = openNodeDb();
  const r = await initDb(db, MIGRATIONS);
  if (!r.ok) throw new Error('init failed');
  await db.run('DELETE FROM sync_dirty'); // 새 DB의 기본 항목 backfill은 따로 본다
  return db;
}
const dirty = (db: Awaited<ReturnType<typeof fresh>>) =>
  db.all<{ kind: string; key: string; rev: number }>('SELECT kind, key, rev FROM sync_dirty ORDER BY kind, key');

describe('sync_dirty 트리거', () => {
  it('표마다 INSERT·UPDATE·DELETE 트리거가 있다(표를 다시 만드는 이전이 지우면 여기서 걸린다)', async () => {
    const db = await fresh();
    const names = (await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'trigger'")).map((r) => r.name);
    for (const t of ['item', 'entry', 'pause', 'pomodoro', 'plan_v3', 'block']) {
      for (const op of ['insert', 'update', 'delete']) expect(names).toContain(`sync_dirty_${t}_${op}`);
    }
  });

  it('쓸 때마다 rev가 오르고, 멈춤은 기록 키로, 목표는 날짜|항목 키로 적힌다', async () => {
    const db = await fresh();
    await db.run(
      "INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at) VALUES ('e1', 'focus', 'stopwatch', 1, NULL, NULL, 'Asia/Seoul', NULL, 0, 1)",
    );
    await db.run("INSERT INTO pause (entry_id, start_at, end_at) VALUES ('e1', 5, NULL)");
    await db.run("INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES ('2026-12-01', 'focus', 60, 0, 1)");
    expect(await dirty(db)).toEqual([
      { kind: 'entry', key: 'e1', rev: 2 },
      { kind: 'goal', key: '2026-12-01|focus', rev: 1 },
    ]);
  });

  it('키가 바뀌는 UPDATE는 옛 키와 새 키를 둘 다 적는다(D10)', async () => {
    const db = await fresh();
    await db.run("INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES ('2026-12-01', 'focus', 60, 0, 1)");
    await db.run('DELETE FROM sync_dirty');
    await db.run("UPDATE plan_v3 SET item_id = 'work' WHERE item_id = 'focus'");
    expect((await dirty(db)).map((d) => d.key)).toEqual(['2026-12-01|focus', '2026-12-01|work']);
  });

  it('sync_mute에 줄이 있으면 쉰다(D4)', async () => {
    const db = await fresh();
    await db.run('INSERT INTO sync_mute (one) VALUES (1)');
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('i1', 'focus', '수학', 0, 1)");
    expect(await dirty(db)).toEqual([]);
  });

  it('로컬 지우기(wipeLocalData) 뒤 dirty·실패 보관함·끄기 표시가 모두 비어 있고 트리거는 다시 돈다(D4)', async () => {
    const db = await fresh();
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('i1', 'focus', '수학', 0, 1)");
    await db.run("INSERT INTO sync_dirty_dead (kind, key, reason, at) VALUES ('item', 'x', 'bad', 1)");
    await wipeLocalData(db);
    expect(await dirty(db)).toEqual([]);
    expect(await db.all('SELECT * FROM sync_dirty_dead')).toEqual([]);
    expect(await db.all('SELECT * FROM sync_mute')).toEqual([]);
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('i2', 'focus', '영어', 0, 1)");
    expect((await dirty(db)).map((d) => d.key)).toEqual(['i2']);
  });

  it('기록을 지우면 멈춤이 함께 지워져도 기록 키 하나로 남는다', async () => {
    const db = await fresh();
    await db.run(
      "INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at) VALUES ('e1', 'focus', 'stopwatch', 1, 9, NULL, 'Asia/Seoul', NULL, 0, 1)",
    );
    await db.run("INSERT INTO pause (entry_id, start_at, end_at) VALUES ('e1', 5, 6)");
    await db.run('DELETE FROM sync_dirty');
    await db.run("DELETE FROM entry WHERE id = 'e1'");
    expect(await dirty(db)).toEqual([{ kind: 'entry', key: 'e1', rev: 2 }]);
  });
});

type Item = Record<string, unknown> & { qid: number };
type Call = { path: string; items: Item[] };

function fakeTransport(handle?: (c: Call) => { status: number; data?: unknown } | Promise<{ status: number; data?: unknown }>) {
  const calls: Call[] = [];
  const transport: Transport = {
    post: async (path, body) => {
      const c = { path, items: (body as { items: Item[] }).items };
      calls.push(c);
      if (handle) return handle(c);
      return { status: 200, data: { accepted: c.items.map((i) => i.qid), rejected: [] } };
    },
  };
  return { calls, transport };
}
const auth: Auth = { refresh: async () => 'ok' };
const NOW = Date.UTC(2026, 11, 1);

async function withEntry(db: Awaited<ReturnType<typeof fresh>>) {
  await db.run(
    "INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at) VALUES ('e1', 'focus', 'pomodoro', 100, NULL, 900, 'Asia/Seoul', NULL, 0, 200)",
  );
  await db.run("INSERT INTO pause (entry_id, start_at, end_at) VALUES ('e1', 150, 160)");
  await db.run("INSERT INTO pomodoro (entry_id, focus_min, break_min, rounds) VALUES ('e1', 25, 5, 4)");
}

describe('dirty 보내기', () => {
  it('항목 → 기록 → 목표 → 블록 순서로, 기록은 멈춤·뽀모도로를 담아 보내고 받은 줄을 지운다', async () => {
    const db = await fresh();
    await withEntry(db);
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('i1', 'focus', '수학', 0, 50)");
    await db.run("INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES ('2026-12-01', 'i1', 60, 0, 70)");
    const t = fakeTransport();
    const out = await createDirtySync({ db, transport: t.transport, auth, now: () => NOW }).requestSync();
    expect(out).toEqual({ status: 'done', sent: 3 });
    expect(t.calls.map((c) => c.path)).toEqual(['/sync2/items', '/sync2/entries', '/sync2/goals']);
    expect(t.calls[1].items[0]).toEqual({
      qid: 0,
      id: 'e1',
      item_id: 'focus',
      how: 'pomodoro',
      start_at: 100,
      end_at: null,
      planned_end_at: 900,
      tz: 'Asia/Seoul',
      note: null,
      deleted: false,
      updated_at: 200,
      pauses: [{ start_at: 150, end_at: 160 }],
      pomodoro: { focus_min: 25, break_min: 5, rounds: 4 },
    });
    expect(t.calls[0].items[0]).toMatchObject({ id: 'i1', hidden: false, deleted: false });
    expect(t.calls[2].items[0]).toMatchObject({ local_date: '2026-12-01', item_id: 'i1', target_minutes: 60 });
    expect(await dirty(db)).toEqual([]);
  });

  it('지운 행은 지우기 표시로 보낸다', async () => {
    const db = await fresh();
    await db.run("INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES ('2026-12-01', 'focus', 60, 0, 70)");
    await db.run('DELETE FROM plan_v3');
    const t = fakeTransport();
    await createDirtySync({ db, transport: t.transport, auth, now: () => NOW }).requestSync();
    expect(t.calls[0].items).toEqual([
      { qid: 0, local_date: '2026-12-01', item_id: 'focus', deleted: true, updated_at: NOW },
    ]);
  });

  it('응답을 기다리는 사이 또 고친 행은 rev가 달라 남는다(D3)', async () => {
    const db = await fresh();
    await withEntry(db);
    const t = fakeTransport(async (c) => {
      await db.run("UPDATE pause SET end_at = 170 WHERE entry_id = 'e1'"); // 보내는 중 멈춤 고침
      return { status: 200, data: { accepted: c.items.map((i) => i.qid), rejected: [] } };
    });
    await createDirtySync({ db, transport: t.transport, auth, now: () => NOW }).requestSync();
    expect((await dirty(db)).map((d) => d.key)).toEqual(['e1']);
  });

  it('거절된 줄은 sync_dirty_dead로 옮기고 나머지는 지운다', async () => {
    const db = await fresh();
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('a', 'focus', '가', 0, 1), ('b', 'focus', '나', 0, 1)");
    const t = fakeTransport(() => ({ status: 200, data: { accepted: [0], rejected: [{ qid: 1, reason: 'bad' }] } }));
    await createDirtySync({ db, transport: t.transport, auth, now: () => NOW }).requestSync();
    expect(await dirty(db)).toEqual([]);
    expect(await db.all('SELECT kind, key, reason FROM sync_dirty_dead')).toEqual([{ kind: 'item', key: 'b', reason: 'bad' }]);
  });

  it('400은 반씩 나눠 틀린 한 줄만 실패 보관함으로 보낸다', async () => {
    const db = await fresh();
    for (const id of ['a', 'b', 'c', 'd']) {
      await db.run(`INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('${id}', 'focus', '${id}', 0, 1)`);
    }
    const t = fakeTransport((c) =>
      c.items.some((i) => i.id === 'c')
        ? { status: 400 }
        : { status: 200, data: { accepted: c.items.map((i) => i.qid), rejected: [] } },
    );
    expect(await createDirtySync({ db, transport: t.transport, auth, now: () => NOW }).requestSync()).toEqual({
      status: 'done',
      sent: 4,
    });
    expect(await dirty(db)).toEqual([]);
    expect(await db.all('SELECT key FROM sync_dirty_dead')).toEqual([{ key: 'c' }]);
  });

  it('네트워크 오류는 retry이고 dirty를 남긴다. 401은 refresh 거절이면 needs_login', async () => {
    const db = await fresh();
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('a', 'focus', '가', 0, 1)");
    const down: Transport = { post: async () => Promise.reject(new Error('offline')) };
    expect(await createDirtySync({ db, transport: down, auth }).requestSync()).toEqual({ status: 'retry', sent: 0 });
    const t = fakeTransport(() => ({ status: 401 }));
    const denied: Auth = { refresh: async () => 'denied' };
    expect(await createDirtySync({ db, transport: t.transport, auth: denied }).requestSync()).toEqual({
      status: 'needs_login',
      sent: 0,
    });
    expect(await dirty(db)).toHaveLength(1);
  });

  it('maxItems를 넘으면 나눠 보낸다', async () => {
    const db = await fresh();
    for (let i = 0; i < 5; i++) {
      await db.run(`INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('i${i}', 'focus', 'n${i}', 0, 1)`);
    }
    const t = fakeTransport();
    await createDirtySync({ db, transport: t.transport, auth, maxItems: 2 }).requestSync();
    expect(t.calls.map((c) => c.items.length)).toEqual([2, 2, 1]);
  });
});
