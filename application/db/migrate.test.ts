import { openNodeDb } from '@/test/nodeDb';
import { initDb, LocalMigrationError, migrate } from './migrate';
import { MIGRATIONS, V3_ITEMS, type Migration } from './schema';
import { blocksBetween, saveBlock, wipeLocalData } from './records';
import { saveSlot } from '@/test/legacySlot';
import { newBlock, saveOldBlock, type OldBlock } from '@/test/legacyBlock';
import { answersIn, continueCandidate } from '@/record/entries';
import { SYSTEM_ITEMS, type SlotRow } from './types';

const version = async (db: ReturnType<typeof openNodeDb>) =>
  (await db.first<{ user_version: number }>('PRAGMA user_version'))!.user_version;

const slot = {
  slot_start: '2026-10-21T00:00:00.000Z',
  tz: 'Asia/Seoul',
  category: 'work' as const,
  note: null,
  source: 'answered' as const,
  answered_at: '2026-10-21T00:31:00.000Z',
  client_updated_at: '2026-10-21T00:31:00.000Z',
};

describe('로컬 SQLite 마이그레이션(R1)', () => {
  it('버전은 1부터 빈틈없이 이어진다', () => {
    expect(MIGRATIONS.map((m) => m.version)).toEqual(MIGRATIONS.map((_, i) => i + 1));
  });

  it('새 DB는 최신 버전까지 올라가고, 다시 실행하면 아무것도 하지 않는다', async () => {
    const db = openNodeDb();
    expect(await migrate(db, MIGRATIONS)).toEqual({ from: 0, to: MIGRATIONS.length });
    expect(await version(db)).toBe(MIGRATIONS.length);
    expect(await migrate(db, MIGRATIONS)).toEqual({ from: MIGRATIONS.length, to: MIGRATIONS.length });
  });

  it('v1 데이터를 가진 DB가 v2로 올라가도 데이터가 남는다', async () => {
    const db = openNodeDb();
    const v1 = MIGRATIONS.filter((m) => m.version === 1);
    await migrate(db, v1);
    await saveSlot(db, slot);

    const v2: Migration = {
      version: 2,
      up: (tx) => tx.exec("ALTER TABLE slot ADD COLUMN mood TEXT NOT NULL DEFAULT 'none'"),
    };
    expect(await migrate(db, [...v1, v2])).toEqual({ from: 1, to: 2 });
    expect(await db.all('SELECT slot_start, category, mood FROM slot')).toEqual([
      { slot_start: slot.slot_start, category: 'work', mood: 'none' },
    ]);
  });

  it('실제 v1 → v2: 보내지 못한 큐와 순번을 그대로 이어 받는다(블록은 W2부터 큐 대신 sync_dirty)', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS.filter((m) => m.version === 1));
    await saveSlot(db, slot);
    await saveSlot(db, { ...slot, slot_start: '2026-10-21T00:30:00.000Z' });
    // 첫 항목은 이미 보냈다고 치고 지운다. 순번(2)은 남아야 한다.
    await db.run('DELETE FROM sync_queue WHERE id = 1');

    expect(await migrate(db, MIGRATIONS)).toEqual({ from: 1, to: MIGRATIONS.length });
    expect(await db.all('SELECT id, kind FROM sync_queue')).toEqual([{ id: 2, kind: 'slot' }]);

    await saveBlock(db, newBlock({
      id: 'b1',
      kind: 'plan',
      category: 'work',
      title: null,
      start_at: '2026-10-21T01:00:00.000Z',
      end_at: '2026-10-21T03:00:00.000Z',
      tz: 'Asia/Seoul',
      state: 'active',
      ended_how: null,
      deleted: false,
      client_updated_at: '2026-10-21T01:00:00.000Z',
    }));
    expect(await db.all('SELECT id, kind FROM sync_queue ORDER BY id')).toEqual([{ id: 2, kind: 'slot' }]);
    expect(await db.all("SELECT key FROM sync_dirty WHERE kind = 'block'")).toEqual([{ key: 'b1' }]);
    expect(await blocksBetween(db, Date.parse('2026-10-21T00:00:00.000Z'), Date.parse('2026-10-22T00:00:00.000Z'))).toHaveLength(1);
  });

  it('(v2 고침) 보낸 마지막 큐 뒤에도 순번을 이어 받아 id를 다시 쓰지 않는다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS.filter((m) => m.version === 1));
    for (const min of ['00', '30']) await saveSlot(db, { ...slot, slot_start: `2026-10-21T00:${min}:00.000Z` });
    await saveSlot(db, { ...slot, slot_start: '2026-10-21T01:00:00.000Z' });
    await db.run('DELETE FROM sync_queue WHERE id = 3'); // 가장 최근 항목은 이미 보냄
    await migrate(db, MIGRATIONS);
    await db.run("INSERT INTO sync_queue (kind, payload, created_at) VALUES ('event', '{}', 'x')");
    expect((await db.all<{ id: number }>('SELECT id FROM sync_queue ORDER BY id')).map((r) => r.id)).toEqual([1, 2, 4]);
    expect(await db.all("SELECT seq FROM sqlite_sequence WHERE name = 'sync_queue'")).toEqual([{ seq: 4 }]);
  });

  it('(v7) 고치기 전 v2가 남긴 순번 두 행을 가장 큰 값 하나로 정리해 실패 보관함 id와 겹치지 않는다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS.filter((m) => m.version <= 6));
    await db.run("INSERT INTO sync_queue (kind, payload, created_at) VALUES ('event', '{}', 'x')"); // id 1
    await db.run("INSERT INTO sync_dead_letter (queue_id, kind, payload, reason, rejected_at) VALUES (3, 'event', '{}', 'r', 'x')");
    // 옛 v2의 상태를 흉내 낸다: 같은 이름 행 둘(앞의 작은 값이 쓰인다)
    await db.run("DELETE FROM sqlite_sequence WHERE name = 'sync_queue'");
    await db.run("INSERT INTO sqlite_sequence (name, seq) VALUES ('sync_queue', 2), ('sync_queue', 1)");
    await migrate(db, MIGRATIONS);
    expect(await db.all("SELECT seq FROM sqlite_sequence WHERE name = 'sync_queue'")).toEqual([{ seq: 3 }]);
    await db.run("INSERT INTO sync_queue (kind, payload, created_at) VALUES ('event', '{}', 'x')");
    expect((await db.all<{ id: number }>('SELECT id FROM sync_queue ORDER BY id')).map((r) => r.id)).toEqual([1, 4]);
  });

  it('실패한 버전은 통째로 롤백되고 데이터와 버전은 그대로다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    await saveSlot(db, slot);
    const before = await version(db);

    const broken: Migration = {
      version: before + 1,
      up: async (tx) => {
        await tx.exec('ALTER TABLE slot ADD COLUMN half_done TEXT');
        await tx.exec('THIS IS NOT SQL');
      },
    };
    await expect(migrate(db, [...MIGRATIONS, broken])).rejects.toBeInstanceOf(LocalMigrationError);
    expect(await version(db)).toBe(before);
    const columns = await db.all<{ name: string }>('PRAGMA table_info(slot)');
    expect(columns.map((c) => c.name)).not.toContain('half_done');
    expect(await db.all('SELECT category FROM slot')).toEqual([{ category: 'work' }]);
  });

  it('initDb는 실패를 돌려주고 local_migration_failed를 큐에 남긴다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    const broken: Migration = {
      version: MIGRATIONS.length + 1,
      up: (tx) => tx.exec('THIS IS NOT SQL'),
    };
    const result = await initDb(db, [...MIGRATIONS, broken]);
    expect(result.ok).toBe(false);

    const queued = await db.all<{ kind: string; payload: string }>('SELECT kind, payload FROM sync_queue');
    expect(queued).toHaveLength(1);
    expect(queued[0].kind).toBe('event');
    expect(JSON.parse(queued[0].payload)).toMatchObject({
      type: 'local_migration_failed',
      props: { from: MIGRATIONS.length, failed: MIGRATIONS.length + 1 },
    });
  });
});

describe('v3: 항목·기록·멈춤·목표 표(eng 리뷰 2 R7, eng 리뷰 3 R8·R14)', () => {
  const upTo = (v: number) => MIGRATIONS.filter((m) => m.version <= v);
  const ms = (iso: string) => Date.parse(iso);
  const T = (hhmm: string) => `2026-11-18T${hhmm}:00.000Z`;
  const block = (patch: Partial<OldBlock>): OldBlock => ({
    id: 'b1',
    kind: 'focus',
    category: 'work',
    title: null,
    start_at: T('01:00'),
    end_at: T('03:00'),
    tz: 'Asia/Seoul',
    state: 'active',
    ended_how: null,
    deleted: false,
    client_updated_at: T('01:00'),
    ...patch,
  });
  const at = (start: string, patch: Partial<SlotRow> = {}): SlotRow => ({
    ...slot,
    slot_start: start,
    client_updated_at: start,
    ...patch,
  });
  type E = { item_id: string; how: string; start_at: number; end_at: number | null; planned_end_at: number | null };

  it('기본 항목 여섯 개를 넣고, 옛 휴식·관계·수면은 숨긴다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(4));
    // v3는 배포 때 목록(얼린 사본)을 넣는다. 지금 목록으로 맞추는 것은 v5(T16).
    const expected = V3_ITEMS.map((i) => ({ id: i.id, parent_id: null, name: i.name, hidden: i.hidden ? 1 : 0 }));
    expected.sort((a, b) => (a.id < b.id ? -1 : 1));
    expect(await db.all('SELECT id, parent_id, name, hidden FROM item ORDER BY id')).toEqual(expected);
  });

  it('slot은 30분 기록이 되고 업무·자기개발은 집중으로, 출처는 how로 옮겨진다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(2));
    await saveSlot(db, at(T('00:00'), { category: 'work', source: 'answered' }));
    await saveSlot(db, at(T('00:30'), { category: 'self_dev', source: 'continued' }));
    await saveSlot(db, at(T('01:00'), { category: 'exercise', source: 'late', note: '산책' }));
    await saveSlot(db, at(T('01:30'), { category: 'sleep', source: 'inferred' }));

    await migrate(db, upTo(4));
    const rows = await db.all<E & { note: string | null; id: string }>(
      'SELECT id, item_id, how, start_at, end_at, planned_end_at, note FROM entry ORDER BY start_at',
    );
    expect(rows.map(({ id: _id, ...r }) => r)).toEqual([
      { item_id: 'focus', how: 'answered', start_at: ms(T('00:00')), end_at: ms(T('00:30')), planned_end_at: null, note: null },
      { item_id: 'focus', how: 'continued', start_at: ms(T('00:30')), end_at: ms(T('01:00')), planned_end_at: null, note: null },
      { item_id: 'exercise', how: 'late', start_at: ms(T('01:00')), end_at: ms(T('01:30')), planned_end_at: null, note: '산책' },
      { item_id: 'sleep', how: 'inferred', start_at: ms(T('01:30')), end_at: ms(T('02:00')), planned_end_at: null, note: null },
    ]);
    // 분 합계가 같다(4칸 × 30분)
    const total = rows.reduce((sum, r) => sum + (r.end_at! - r.start_at), 0);
    expect(total).toBe(4 * 30 * 60_000);
    // id는 uuid v7이고 시작 시각을 담는다
    expect(parseInt(rows[0].id.replace(/-/g, '').slice(0, 12), 16)).toBe(ms(T('00:00')));
    // 옛 slot은 지우지 않는다(W2까지)
    expect(await db.all('SELECT slot_start FROM slot')).toHaveLength(4);
  });

  it('진행 중 집중 블록은 진행 중 타이머 기록이 되고, 그 블록의 declared 칸은 옮기지 않는다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(2));
    await saveOldBlock(db, block({}));
    await saveSlot(db, at(T('00:30'), { category: 'work', source: 'answered' })); // 블록 앞
    await saveSlot(db, at(T('01:00'), { category: 'work', source: 'declared' })); // 블록 안, 앱 열 때 채움
    await saveSlot(db, at(T('01:30'), { category: 'work', source: 'declared' }));

    await migrate(db, upTo(4));
    expect(
      await db.all<E>('SELECT item_id, how, start_at, end_at, planned_end_at FROM entry ORDER BY start_at'),
    ).toEqual([
      { item_id: 'focus', how: 'answered', start_at: ms(T('00:30')), end_at: ms(T('01:00')), planned_end_at: null },
      { item_id: 'focus', how: 'timer', start_at: ms(T('01:00')), end_at: null, planned_end_at: ms(T('03:00')) },
    ]);
  });

  it('끝난 집중 블록과 계획 블록은 옮기지 않는다(끝난 칸은 이미 slot에 있음)', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(2));
    await saveOldBlock(db, block({ state: 'ended', ended_how: 'answer' }));
    await saveOldBlock(db, block({ id: 'p1', kind: 'plan', state: 'active' }));
    await saveSlot(db, at(T('01:00'), { category: 'work', source: 'declared' }));

    await migrate(db, upTo(4));
    expect(await db.all('SELECT how FROM entry')).toEqual([{ how: 'declared' }]);
  });

  it('진행 중 기록은 동시에 하나만 허락한다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(4));
    const insert = (id: string) =>
      db.run(
        `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
         VALUES (?, 'focus', 'stopwatch', 1, NULL, NULL, 'Asia/Seoul', NULL, 0, 1)`,
        [id],
      );
    await insert('e1');
    await expect(insert('e2')).rejects.toThrow(/UNIQUE/);
  });

  it('STRICT와 외래 키: 글자 시각·없는 항목은 거절하고, 기록을 지우면 멈춤도 지워진다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(4));
    const insert = (item: string, start: string | number) =>
      db.run(
        `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
         VALUES ('e1', ?, 'answered', ?, 2, NULL, 'Asia/Seoul', NULL, 0, 1)`,
        [item, start],
      );
    await expect(insert('focus', '2026-11-18T00:00:00.000Z')).rejects.toThrow(/cannot store TEXT/);
    await expect(insert('nope', 1)).rejects.toThrow(/FOREIGN KEY/);
    await insert('focus', 1);
    await db.run('INSERT INTO pause (entry_id, start_at, end_at) VALUES (?, ?, ?)', ['e1', 1, 2]);
    await db.run("DELETE FROM entry WHERE id = 'e1'");
    expect(await db.all('SELECT * FROM pause')).toEqual([]);
  });

  it('목표 표는 날짜 + 항목이 열쇠이고 순서 칸이 있다(R8)', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(4));
    const add = (item: string, position: number) =>
      db.run('INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES (?, ?, 60, ?, 1)', [
        '2026-11-18',
        item,
        position,
      ]);
    await add('exercise', 1);
    await add('focus', 0);
    await expect(add('focus', 2)).rejects.toThrow(/UNIQUE/);
    expect(await db.all('SELECT item_id FROM plan_v3 ORDER BY position')).toEqual([
      { item_id: 'focus' },
      { item_id: 'exercise' },
    ]);
  });

  it('옮기다 실패하면 v3 전체가 롤백되고 slot은 그대로다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(2));
    await saveSlot(db, at(T('00:00')));
    await db.run("UPDATE slot SET category = 'bogus'"); // 알 수 없는 카테고리 → item_id NULL
    await expect(migrate(db, upTo(4))).rejects.toBeInstanceOf(LocalMigrationError);
    expect(await version(db)).toBe(2);
    const tables = await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    expect(tables.map((t) => t.name)).not.toContain('entry');
    expect(await db.all('SELECT category FROM slot')).toEqual([{ category: 'bogus' }]);
  });

  it('회원탈퇴 지우기는 기록·목표·사용자 항목을 지우고 기본 항목은 남긴다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(2));
    await saveSlot(db, at(T('00:00')));
    await migrate(db, upTo(4));
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('u1', 'focus', '영어', 0, 1)");
    await migrate(db, MIGRATIONS); // 지우기는 앱이 늘 쓰는 최신 스키마에서 돈다(v8 sync_mute)
    await wipeLocalData(db);
    expect(await db.all('SELECT * FROM entry')).toEqual([]);
    // 기본 항목은 남고 사용자 항목만 지운다.
    const ids = (await db.all<{ id: string }>('SELECT id FROM item ORDER BY id')).map((r) => r.id);
    expect(ids).toEqual(SYSTEM_ITEMS.map((i) => i.id).sort());
  });
});

describe('v4: 뽀모도로 구간 설정 표(T3)', () => {
  const pomodoroEntry = async (db: ReturnType<typeof openNodeDb>) => {
    await db.run(
      `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
       VALUES ('p1', 'focus', 'pomodoro', 0, NULL, 7200000, 'Asia/Seoul', NULL, 0, 0)`,
    );
  };

  it('세션마다 한 줄, 범위 밖 값은 막고 기록을 지우면 같이 지운다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    await pomodoroEntry(db);
    await expect(db.run("INSERT INTO pomodoro VALUES ('p1', 4, 5, 4)")).rejects.toThrow(/CHECK/);
    await expect(db.run("INSERT INTO pomodoro VALUES ('nope', 25, 5, 4)")).rejects.toThrow(/FOREIGN KEY/);
    await db.run("INSERT INTO pomodoro VALUES ('p1', 25, 5, 4)");
    await db.run("DELETE FROM entry WHERE id = 'p1'");
    expect(await db.all('SELECT * FROM pomodoro')).toEqual([]);
  });

  it('회원탈퇴 지우기는 뽀모도로 설정도 지운다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    await pomodoroEntry(db);
    await db.run("INSERT INTO pomodoro VALUES ('p1', 25, 5, 4)");
    await wipeLocalData(db);
    expect(await db.all('SELECT * FROM pomodoro')).toEqual([]);
  });
});

describe('v5: 알림 답 7칸 기본 항목(eng 5 v5 이전, T16)', () => {
  type Db = ReturnType<typeof openNodeDb>;
  const upTo = (v: number) => MIGRATIONS.filter((m) => m.version <= v);
  const T = (hhmm: string) => `2026-11-18T${hhmm}:00.000Z`;
  const ms = (hhmm: string) => Date.parse(T(hhmm));
  const at = (start: string, patch: Partial<SlotRow> = {}): SlotRow => ({
    ...slot,
    slot_start: start,
    client_updated_at: start,
    ...patch,
  });
  const addEntry = (
    db: Db,
    id: string,
    item: string,
    start: string,
    end: string | null,
    extra: { how?: string; deleted?: number } = {},
  ) =>
    db.run(
      `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, 'Asia/Seoul', NULL, ?, 0)`,
      [id, item, extra.how ?? 'answered', ms(start), end === null ? null : ms(end), extra.deleted ?? 0],
    );
  const addUserItem = (db: Db, id: string, name: string) =>
    db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES (?, 'focus', ?, 0, 0)", [id, name]);
  const addPlan = (db: Db, date: string, item: string, minutes: number, position: number) =>
    db.run('INSERT INTO plan_v3 (local_date, item_id, target_minutes, position, updated_at) VALUES (?, ?, ?, ?, 0)', [
      date,
      item,
      minutes,
      position,
    ]);
  const setPrefs = (db: Db, itemId: string | null) =>
    db.run("INSERT INTO setting (key, value) VALUES ('timer_last', ?)", [JSON.stringify({ kind: 'stopwatch', itemId })]);
  const prefsItem = async (db: Db) => {
    const row = await db.first<{ value: string }>("SELECT value FROM setting WHERE key = 'timer_last'");
    return (JSON.parse(row!.value) as { itemId: string | null }).itemId;
  };
  const itemOf = async (db: Db, id: string) =>
    (await db.first<{ item_id: string }>('SELECT item_id FROM entry WHERE id = ?', [id]))?.item_id;

  it('새 DB는 기본 항목 일곱 개(일·공부·운동·식사·이동·쉼·기타)만 갖고 모두 보인다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    const expected = SYSTEM_ITEMS.map((i) => ({ id: i.id, parent_id: null, name: i.name, hidden: 0 }));
    expected.sort((a, b) => (a.id < b.id ? -1 : 1));
    expect(await db.all('SELECT id, parent_id, name, hidden FROM item ORDER BY id')).toEqual(expected);
  });

  it('옛 업무 칸의 답은 일, 자기개발은 공부, 수면은 쉼, 관계는 기타로(타이머는 그대로)', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(2));
    await saveSlot(db, at(T('00:00'), { category: 'work' }));
    await saveSlot(db, at(T('00:30'), { category: 'self_dev' }));
    await saveSlot(db, at(T('01:00'), { category: 'sleep' }));
    await saveSlot(db, at(T('01:30'), { category: 'relationship' }));
    await migrate(db, upTo(4));
    await addEntry(db, 't1', 'focus', '00:10', '00:20', { how: 'stopwatch' }); // 업무 칸 안 타이머
    await addPlan(db, '2026-11-18', 'sleep', 60, 0);
    await migrate(db, MIGRATIONS);
    const rows = await db.all<{ item_id: string; how: string }>('SELECT item_id, how FROM entry ORDER BY start_at, how');
    expect(rows.map((r) => [r.item_id, r.how])).toEqual([
      ['work', 'answered'],
      ['focus', 'stopwatch'],
      ['focus', 'answered'],
      ['rest', 'answered'],
      ['other', 'answered'],
    ]);
    expect(await db.all('SELECT item_id FROM plan_v3')).toEqual([{ item_id: 'rest' }]);
    expect(await db.all("SELECT id FROM item WHERE id IN ('sleep', 'relationship')")).toEqual([]);
    // 옛 칸은 그대로(W2에서 올림)
    expect(await db.all('SELECT category FROM slot ORDER BY slot_start')).toEqual([
      { category: 'work' },
      { category: 'self_dev' },
      { category: 'sleep' },
      { category: 'relationship' },
    ]);
  });

  it('공부 아래 사용자 "공부"는 공부로 합치고(지운 기록 포함), 같은 날 계획은 분을 더하고 앞 순서를 쓴다(OV4)', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(4));
    await addUserItem(db, 'u-study', '공부');
    await addEntry(db, 'a', 'u-study', '02:00', '02:30');
    await addEntry(db, 'b', 'u-study', '03:00', '03:30', { deleted: 1 });
    await addPlan(db, '2026-11-18', 'focus', 60, 1);
    await addPlan(db, '2026-11-18', 'u-study', 30, 0);
    await addPlan(db, '2026-11-19', 'u-study', 20, 2);
    await setPrefs(db, 'u-study');
    await migrate(db, MIGRATIONS);
    expect([await itemOf(db, 'a'), await itemOf(db, 'b')]).toEqual(['focus', 'focus']);
    expect(
      await db.all('SELECT local_date, item_id, target_minutes, position FROM plan_v3 ORDER BY local_date'),
    ).toEqual([
      { local_date: '2026-11-18', item_id: 'focus', target_minutes: 90, position: 0 },
      { local_date: '2026-11-19', item_id: 'focus', target_minutes: 20, position: 2 },
    ]);
    expect(await prefsItem(db)).toBe('focus');
    expect(await db.all("SELECT id FROM item WHERE id = 'u-study'")).toEqual([]);
  });

  it('공부 아래 사용자 "일"은 끝난 기록·계획은 일로, 진행 중 타이머·지난번 칩은 공부로(R28)', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(4));
    await addUserItem(db, 'u-work', '일');
    await addUserItem(db, 'u-toeic', 'TOEIC');
    await addEntry(db, 'done', 'u-work', '02:00', '02:30', { how: 'stopwatch' });
    await addEntry(db, 'run', 'u-work', '04:00', null, { how: 'stopwatch' });
    await addEntry(db, 'toeic', 'u-toeic', '01:00', '01:30', { how: 'stopwatch' });
    await addPlan(db, '2026-11-18', 'u-work', 30, 0);
    await setPrefs(db, 'u-work');
    await migrate(db, MIGRATIONS);
    expect([await itemOf(db, 'done'), await itemOf(db, 'run'), await itemOf(db, 'toeic')]).toEqual([
      'work',
      'focus',
      'u-toeic',
    ]);
    expect(await db.all('SELECT item_id FROM plan_v3')).toEqual([{ item_id: 'work' }]);
    expect(await prefsItem(db)).toBe('focus');
    const children = await db.all<{ id: string }>("SELECT id FROM item WHERE parent_id = 'focus'");
    expect(children.map((r) => r.id)).toEqual(['u-toeic']);
  });

  it('회원탈퇴 지우기 뒤에도 기본 항목 일곱 개는 남는다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    await addUserItem(db, 'u1', '영어');
    await wipeLocalData(db);
    const ids = (await db.all<{ id: string }>('SELECT id FROM item ORDER BY id')).map((r) => r.id);
    expect(ids).toEqual(SYSTEM_ITEMS.map((i) => i.id).sort());
  });

  it('이전 중 실패하면 v5 전체가 롤백되고 v4 그대로다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(4));
    // 같은 id가 이미 있으면 기본 항목 넣기가 실패한다
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('meal', NULL, '밥', 0, 0)");
    await expect(migrate(db, MIGRATIONS)).rejects.toBeInstanceOf(LocalMigrationError);
    expect(await version(db)).toBe(4);
    expect(await db.first("SELECT name FROM item WHERE id = 'focus'")).toEqual({ name: '집중' });
  });
});

describe('R22: 실제 모양 v4 DB를 v5로 올린 뒤 답 읽기·후보', () => {
  const upTo = (v: number) => MIGRATIONS.filter((m) => m.version <= v);
  const T = (hhmm: string) => `2026-11-18T${hhmm}:00.000Z`;
  const at = (start: string, patch: Partial<SlotRow> = {}): SlotRow => ({
    ...slot,
    slot_start: start,
    client_updated_at: start,
    ...patch,
  });

  it('옛 6칸 답(메모), 타이머에 잘린 조각, 사용자 "일", 진행 중 타이머가 섞여 있어도 칸마다 답과 후보가 맞다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(2));
    await saveSlot(db, at(T('01:00'), { category: 'work', note: '메일' }));
    await saveSlot(db, at(T('01:30'), { category: 'sleep' }));
    await migrate(db, upTo(4));
    // 02:00 칸: 02:00~02:10 타이머 뒤 남은 조각만 옛 집중 답(v4 앱이 그렇게 썼다)
    await db.run(
      `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at) VALUES
       ('t1', 'focus', 'stopwatch', ?, ?, NULL, 'Asia/Seoul', NULL, 0, 0),
       ('a1', 'focus', 'answered', ?, ?, NULL, 'Asia/Seoul', NULL, 0, 0)`,
      [Date.parse(T('02:00')), Date.parse(T('02:10')), Date.parse(T('02:10')), Date.parse(T('02:30'))],
    );
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES ('u-work', 'focus', '일', 0, 0)");
    await db.run(
      `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
       VALUES ('run', 'u-work', 'stopwatch', ?, NULL, NULL, 'Asia/Seoul', NULL, 0, 0)`,
      [Date.parse(T('03:00'))],
    );
    await migrate(db, MIGRATIONS);

    const answers = await answersIn(db, [T('01:00'), T('01:30'), T('02:00')]);
    expect(answers.get(T('01:00'))).toMatchObject({ item_id: 'work', note: '메일' });
    expect(answers.get(T('01:30'))).toMatchObject({ item_id: 'rest' });
    expect(answers.get(T('02:00'))).toMatchObject({ item_id: 'focus' });
    expect(await continueCandidate(db, T('02:30'))).toEqual({ item_id: 'focus', name: '공부' });
    // 진행 중 타이머는 공부로 옮겨지고(R28) 그 뒤 칸을 덮는다
    expect(await db.first("SELECT item_id FROM entry WHERE id = 'run'")).toEqual({ item_id: 'focus' });
    expect(await continueCandidate(db, T('03:00'))).toBeNull();
  });
});

describe('v6: 할 일 블록을 항목으로(T9 R7·R18)', () => {
  const upTo = (v: number) => MIGRATIONS.filter((m) => m.version <= v);
  const old = (patch: Partial<OldBlock>): OldBlock => ({
    id: 'p1',
    kind: 'plan',
    category: 'self_dev',
    title: '보고서',
    start_at: '2026-11-18T01:00:00.000Z',
    end_at: '2026-11-18T02:00:00.000Z',
    tz: 'Asia/Seoul',
    state: 'ended',
    ended_how: 'checked',
    deleted: false,
    client_updated_at: '2026-11-18T02:10:00.000Z',
    ...patch,
  });

  it('계획 블록은 항목(F2)·밀리초로 옮기고 제목은 메모로 남긴다. 옛 집중 블록은 옮기지 않는다', async () => {
    const db = openNodeDb();
    await migrate(db, upTo(5));
    await saveOldBlock(db, old({}));
    await saveOldBlock(db, old({ id: 'p2', category: 'sleep', title: null, deleted: true }));
    await saveOldBlock(db, old({ id: 'f1', kind: 'focus', category: 'work' }));
    await migrate(db, MIGRATIONS);
    expect(await db.all('SELECT * FROM block ORDER BY id')).toEqual([
      {
        id: 'p1',
        item_id: 'focus',
        title: '보고서',
        start_at: Date.parse('2026-11-18T01:00:00.000Z'),
        end_at: Date.parse('2026-11-18T02:00:00.000Z'),
        tz: 'Asia/Seoul',
        state: 'ended',
        ended_how: 'checked',
        deleted: 0,
        updated_at: Date.parse('2026-11-18T02:10:00.000Z'),
      },
      expect.objectContaining({ id: 'p2', item_id: 'rest', deleted: 1 }),
    ]);
    // v8: 옛 /sync/blocks로 가던 큐 항목은 지우고, 새 경로로 올릴 표시를 남긴다(W2 외부 검토 2)
    expect(await db.all('SELECT kind FROM sync_queue')).toEqual([]);
    expect(await db.all("SELECT key FROM sync_dirty WHERE kind = 'block' ORDER BY key")).toEqual([
      { key: 'p1' },
      { key: 'p2' },
    ]);
  });
});
