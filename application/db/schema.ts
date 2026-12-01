import { SLOT_MS } from '@/lib/localTime';
import { uuidv7 } from '@/lib/uuid';
import { isoToMs } from './time';
import type { Category, Db, EntryRow, SlotRow } from './types';

export type Migration = {
  version: number;
  up: (tx: Db) => Promise<void>;
};

// 로컬 SQLite 스키마(R1). 버전은 1부터 빈틈없이 올린다. 이미 배포한 버전은 고치지 않고 새 버전을 추가한다.
// slot·plan·event는 서버와 같은 구조(user_id 제외)이고, 나머지는 앱 전용이다.
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE slot (
          slot_start TEXT PRIMARY KEY,
          tz TEXT NOT NULL,
          category TEXT NOT NULL,
          note TEXT,
          source TEXT NOT NULL,
          answered_at TEXT,
          client_updated_at TEXT NOT NULL
        );
        CREATE TABLE plan (
          local_date TEXT NOT NULL,
          category TEXT NOT NULL,
          target_minutes INTEGER NOT NULL,
          client_updated_at TEXT NOT NULL,
          PRIMARY KEY (local_date, category)
        );
        CREATE TABLE event (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          ts TEXT NOT NULL,
          props TEXT
        );
        CREATE TABLE scheduled_slot (
          slot_start TEXT PRIMARY KEY,
          notification_id TEXT NOT NULL,
          scheduled_at TEXT NOT NULL,
          text_kind TEXT NOT NULL
        );
        CREATE TABLE tz_change (
          at TEXT NOT NULL,
          tz TEXT NOT NULL
        );
        CREATE TABLE sync_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kind TEXT NOT NULL CHECK (kind IN ('slot', 'plan', 'event')),
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE TABLE sync_dead_letter (
          queue_id INTEGER PRIMARY KEY,
          kind TEXT NOT NULL,
          payload TEXT NOT NULL,
          reason TEXT NOT NULL,
          rejected_at TEXT NOT NULL
        );
        CREATE TABLE setting (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
    },
  },
  {
    // 집중 블록·계획 블록(docs/designs/left30-focus-block.md E1). 서버 block과 같은 구조(user_id 제외).
    // sync_queue의 kind CHECK에 'block'을 더하려면 SQLite는 표를 다시 만들어야 한다.
    // AUTOINCREMENT 순번을 이어 받아 qid와 dead-letter queue_id가 겹치지 않게 한다.
    version: 2,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE block (
          id TEXT PRIMARY KEY,
          kind TEXT NOT NULL,
          category TEXT NOT NULL,
          title TEXT,
          start_at TEXT NOT NULL,
          end_at TEXT NOT NULL,
          tz TEXT NOT NULL,
          state TEXT NOT NULL,
          ended_how TEXT,
          deleted INTEGER NOT NULL DEFAULT 0,
          client_updated_at TEXT NOT NULL
        );
        CREATE INDEX idx_block_start ON block (start_at);
        CREATE TABLE sync_queue_v2 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          kind TEXT NOT NULL CHECK (kind IN ('slot', 'plan', 'event', 'block')),
          payload TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        INSERT INTO sync_queue_v2 (id, kind, payload, created_at)
          SELECT id, kind, payload, created_at FROM sync_queue;
        -- sqlite_sequence에는 이름 UNIQUE가 없어 INSERT OR REPLACE는 행을 하나 더 만든다(2026-11-30 /review).
        -- 위 INSERT가 만든 행을 지우고, 옛 순번과 옮긴 최대 id 중 큰 값 하나만 남긴다.
        DELETE FROM sqlite_sequence WHERE name = 'sync_queue_v2';
        INSERT INTO sqlite_sequence (name, seq)
          SELECT 'sync_queue_v2', COALESCE(MAX(v), 0) FROM (
            SELECT seq AS v FROM sqlite_sequence WHERE name = 'sync_queue'
            UNION ALL SELECT MAX(id) FROM sync_queue_v2
          );
        DROP TABLE sync_queue;
        ALTER TABLE sync_queue_v2 RENAME TO sync_queue;
      `);
    },
  },
  {
    // 타이머 개편 v3(docs/designs/left30-timer-modes.md eng 리뷰 2 R7, eng 리뷰 3 R8·R14).
    // 새 표는 STRICT, 시각은 UTC 밀리초. slot·plan·block은 W2까지 그대로 둔다(옛 표는 지우지 않음).
    // block을 item_id로 바꾸는 일은 할 일 화면 작업(T9)에서 한다(T1 범위 결정, 2026-11-18).
    version: 3,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE item (
          id TEXT PRIMARY KEY,
          parent_id TEXT REFERENCES item(id),
          name TEXT NOT NULL,
          hidden INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL
        ) STRICT, WITHOUT ROWID;
        CREATE UNIQUE INDEX item_name ON item (IFNULL(parent_id, ''), name);

        CREATE TABLE entry (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL REFERENCES item(id),
          how TEXT NOT NULL,
          start_at INTEGER NOT NULL,
          end_at INTEGER,
          planned_end_at INTEGER,
          tz TEXT NOT NULL,
          note TEXT,
          deleted INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL
        ) STRICT;
        CREATE INDEX entry_start ON entry (start_at);
        CREATE UNIQUE INDEX entry_running ON entry ((1)) WHERE end_at IS NULL AND deleted = 0;

        CREATE TABLE pause (
          entry_id TEXT NOT NULL REFERENCES entry(id) ON DELETE CASCADE,
          start_at INTEGER NOT NULL,
          end_at INTEGER,
          PRIMARY KEY (entry_id, start_at)
        ) STRICT, WITHOUT ROWID;

        CREATE TABLE plan_v3 (
          local_date TEXT NOT NULL,
          item_id TEXT NOT NULL REFERENCES item(id),
          target_minutes INTEGER NOT NULL,
          position INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          PRIMARY KEY (local_date, item_id)
        ) STRICT, WITHOUT ROWID;
      `);
      await migrateToV3(tx, Date.now());
    },
  },
  {
    // 뽀모도로 세션마다 집중·휴식 분과 바퀴 수(T3, 사용자 "작은 표 하나", 2026-11-20).
    // 설정은 다음 시작부터 바뀌므로 세션에 남긴다. 단계·집중 분은 저장하지 않고 이 값과 멈춤으로 계산한다.
    version: 4,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE pomodoro (
          entry_id TEXT PRIMARY KEY REFERENCES entry(id) ON DELETE CASCADE,
          focus_min INTEGER NOT NULL CHECK (focus_min BETWEEN 5 AND 90),
          break_min INTEGER NOT NULL CHECK (break_min BETWEEN 1 AND 30),
          rounds INTEGER NOT NULL CHECK (rounds >= 1)
        ) STRICT, WITHOUT ROWID;
      `);
    },
  },
  {
    // 알림 답 7칸(타이머 개편 eng 리뷰 5 "v5 이전" 최종, T16). 기본 항목을 일·공부·운동·식사·이동·쉼·기타로 맞춘다.
    // 값은 여기 적은 그대로 얼린다(db/types.ts 목록이 나중에 바뀌어도 이 이전은 바뀌지 않는다).
    version: 5,
    up: (tx) => migrateToV5(tx, Date.now()),
  },
  {
    // 할 일 블록을 항목으로(T9, eng 2 R7·eng 4 R18). 시각은 UTC 밀리초, 카테고리 대신 item_id(알림 답 7칸·공부 아래 항목).
    // 옛 계획 블록만 옮긴다(옛 집중 블록은 T5부터 만들지 않고, 진행 중인 것은 v3에서 타이머가 됐다). 옛 제목은 title로 남긴다.
    // 서버 block은 W2에서 바꾼다: 그때까지 새 블록의 큐 항목은 serverKnown이 막아 폰에 남는다.
    version: 6,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE block_v6 (
          id TEXT PRIMARY KEY,
          item_id TEXT NOT NULL REFERENCES item(id),
          title TEXT,
          start_at INTEGER NOT NULL,
          end_at INTEGER NOT NULL,
          tz TEXT NOT NULL,
          state TEXT NOT NULL,
          ended_how TEXT,
          deleted INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL
        ) STRICT;
      `);
      const old = await tx.all<V2Block>("SELECT * FROM block WHERE kind = 'plan'");
      for (const b of old) {
        const item = V6_CATEGORY_ITEM[b.category];
        if (!item) continue;
        await tx.run(
          `INSERT INTO block_v6 (id, item_id, title, start_at, end_at, tz, state, ended_how, deleted, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [b.id, item, b.title, isoToMs(b.start_at), isoToMs(b.end_at), b.tz, b.state, b.ended_how, b.deleted, isoToMs(b.client_updated_at)],
        );
      }
      await tx.exec(`
        DROP TABLE block;
        ALTER TABLE block_v6 RENAME TO block;
        CREATE INDEX block_start ON block (start_at);
      `);
    },
  },
  {
    // 고치기 전 v2를 거친 기기: sync_queue 순번 행이 둘일 수 있다(앞의 작은 값이 쓰여 큐 id가 다시 쓰이고,
    // 실패 보관함 queue_id와 겹치면 옛 행을 덮어쓴다). 가장 큰 값(옛 순번·남은 큐·실패 보관함) 하나로 정리한다(2026-11-30 /review).
    version: 7,
    up: async (tx) => {
      await tx.exec(`
        CREATE TEMP TABLE seq_v7 AS
          SELECT COALESCE(MAX(v), 0) AS v FROM (
            SELECT seq AS v FROM sqlite_sequence WHERE name = 'sync_queue'
            UNION ALL SELECT MAX(id) FROM sync_queue
            UNION ALL SELECT MAX(queue_id) FROM sync_dead_letter
          );
        DELETE FROM sqlite_sequence WHERE name = 'sync_queue';
        INSERT INTO sqlite_sequence (name, seq) SELECT 'sync_queue', v FROM seq_v7;
        DROP TABLE seq_v7;
      `);
    },
  },
  {
    // W2 기록 동기화(docs/designs/left30-sync-w2.md 3.4). 값은 여기 적은 그대로 얼린다.
    version: 8,
    up: async (tx) => {
      await tx.exec(`
        CREATE TABLE sync_dirty (
          kind TEXT NOT NULL,
          key TEXT NOT NULL,
          rev INTEGER NOT NULL,
          PRIMARY KEY (kind, key)
        ) STRICT, WITHOUT ROWID;
        CREATE TABLE sync_mute (one INTEGER PRIMARY KEY CHECK (one = 1)) STRICT;
        CREATE TABLE sync_dirty_dead (
          kind TEXT NOT NULL,
          key TEXT NOT NULL,
          reason TEXT NOT NULL,
          at INTEGER NOT NULL,
          PRIMARY KEY (kind, key)
        ) STRICT, WITHOUT ROWID;
      `);
      for (const t of V8_TRIGGERS) {
        for (const op of ['INSERT', 'UPDATE', 'DELETE'] as const) {
          // INSERT는 NEW, DELETE는 OLD, UPDATE는 키가 바뀔 수 있어 둘 다(D10).
          const rows = op === 'INSERT' ? ['NEW'] : op === 'DELETE' ? ['OLD'] : ['OLD', 'NEW'];
          const body = rows
            .map((r) => {
              const key = t.key.replaceAll('$', r);
              // OR IGNORE·UPSERT는 쓰지 않는다: 바깥 문장(ON CONFLICT ... DO UPDATE 등)의 충돌 처리가
              // 트리거 안 문장의 충돌 처리를 덮어써 UNIQUE 오류가 난다(SQLite 규칙). NOT EXISTS로 거른다.
              return `INSERT INTO sync_dirty (kind, key, rev) SELECT '${t.kind}', ${key}, 0
                  WHERE NOT EXISTS (SELECT 1 FROM sync_dirty WHERE kind = '${t.kind}' AND key = ${key});
                UPDATE sync_dirty SET rev = rev + 1 WHERE kind = '${t.kind}' AND key = ${key};`;
            })
            .join('\n');
          await tx.exec(`
            CREATE TRIGGER sync_dirty_${t.table}_${op.toLowerCase()} AFTER ${op} ON ${t.table}
            WHEN NOT EXISTS (SELECT 1 FROM sync_mute)
            BEGIN
              ${body}
            END;
          `);
        }
      }
      // 지금 행 전체를 한 번 올린다(backfill). 기본 항목도 보낸다(이름·숨김을 서버에 남김).
      await tx.exec(`
        INSERT OR IGNORE INTO sync_dirty (kind, key, rev) SELECT 'item', id, 1 FROM item;
        INSERT OR IGNORE INTO sync_dirty (kind, key, rev) SELECT 'entry', id, 1 FROM entry;
        INSERT OR IGNORE INTO sync_dirty (kind, key, rev) SELECT 'goal', local_date || '|' || item_id, 1 FROM plan_v3;
        INSERT OR IGNORE INTO sync_dirty (kind, key, rev) SELECT 'block', id, 1 FROM block;
        DELETE FROM sync_queue WHERE kind = 'block';
      `);
      // 옛 /sync/blocks는 새 모양 블록을 받지 못한다. 새 경로가 위에서 다시 올린다(외부 검토 2).
    },
  },
];

/*
 * v8 동기화 트리거(얼림). 행이 바뀌면 그 문서의 키를 sync_dirty에 적고 rev를 올린다.
 * 멈춤·뽀모도로는 기록 문서의 일부라 기록 키를 적는다. 목표 키는 'YYYY-MM-DD|item_id'.
 *
 *   쓰기 ─▶ 트리거(sync_mute가 비었을 때만) ─▶ sync_dirty(kind, key, rev+1) ─▶ sync/dirty.ts가 보냄
 */
const V8_TRIGGERS = [
  { table: 'item', kind: 'item', key: '$.id' },
  { table: 'entry', kind: 'entry', key: '$.id' },
  { table: 'pause', kind: 'entry', key: '$.entry_id' },
  { table: 'pomodoro', kind: 'entry', key: '$.entry_id' },
  { table: 'plan_v3', kind: 'goal', key: "$.local_date || '|' || $.item_id" },
  { table: 'block', kind: 'block', key: '$.id' },
] as const;

// v6 이전에 쓰는 옛 카테고리 → 항목(F2, 얼림).
const V6_CATEGORY_ITEM: Record<string, string> = {
  work: 'work',
  self_dev: 'focus',
  exercise: 'exercise',
  rest: 'rest',
  sleep: 'rest',
  relationship: 'other',
};

/*
 * v3가 만든 기본 항목과 옛 카테고리 대응(2026-11 배포 그대로 얼림, eng 4 발견 1).
 * 이미 배포한 이전은 고치지 않으므로 db/types.ts의 지금 목록(SYSTEM_ITEMS·CATEGORY_ITEM)을 쓰지 않는다.
 */
export const V3_ITEMS = [
  { id: 'focus', name: '집중', hidden: false },
  { id: 'exercise', name: '운동', hidden: false },
  { id: 'other', name: '기타', hidden: false },
  { id: 'rest', name: '휴식', hidden: true },
  { id: 'relationship', name: '관계', hidden: true },
  { id: 'sleep', name: '수면', hidden: true },
] as const;
export const V3_CATEGORY_ITEM: Record<Category, (typeof V3_ITEMS)[number]['id']> = {
  work: 'focus',
  self_dev: 'focus',
  exercise: 'exercise',
  rest: 'rest',
  relationship: 'relationship',
  sleep: 'sleep',
};

// v2~v5의 block 줄(v6 전 옛 모양, 이전 코드만 쓴다).
type V2Block = {
  id: string;
  kind: string;
  category: Category;
  title: string | null;
  start_at: string;
  end_at: string;
  tz: string;
  state: string;
  ended_how: string | null;
  deleted: number;
  client_updated_at: string;
};

const FOCUS_STATES_RUNNING = ['active', 'awaiting'];

// v3 데이터 옮기기. 옛 계획(plan)은 옮기지 않는다(CEO 리뷰 2 "옛 계획은 무시").
async function migrateToV3(tx: Db, now: number): Promise<void> {
  for (const it of V3_ITEMS) {
    await tx.run('INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES (?, NULL, ?, ?, ?)', [
      it.id,
      it.name,
      it.hidden ? 1 : 0,
      now,
    ]);
  }

  // 진행 중(또는 끝 시트를 기다리는) 집중 블록은 진행 중 타이머 기록 하나가 된다.
  // 그 블록이 앱을 열 때 미리 채운 declared 칸은 이 기록과 겹치므로 옮기지 않는다.
  const running = await tx.first<V2Block>(
    `SELECT * FROM block WHERE kind = 'focus' AND deleted = 0 AND state IN (${FOCUS_STATES_RUNNING.map(() => '?').join(', ')})
     ORDER BY start_at DESC LIMIT 1`,
    FOCUS_STATES_RUNNING,
  );
  const runStart = running ? isoToMs(running.start_at) : 0;
  const runEnd = running ? isoToMs(running.end_at) : 0;
  const insideRunning = (s: SlotRow) =>
    running !== null &&
    s.source === 'declared' &&
    s.category === running.category &&
    isoToMs(s.slot_start) >= runStart &&
    isoToMs(s.slot_start) < runEnd;

  const slots = await tx.all<SlotRow>('SELECT * FROM slot ORDER BY slot_start');
  for (const s of slots) {
    if (insideRunning(s)) continue;
    const start = isoToMs(s.slot_start);
    await insertEntry(tx, {
      id: uuidv7(start),
      item_id: V3_CATEGORY_ITEM[s.category],
      how: s.source,
      start_at: start,
      end_at: start + SLOT_MS,
      planned_end_at: null,
      tz: s.tz,
      note: s.note,
      deleted: 0,
      updated_at: isoToMs(s.client_updated_at),
    });
  }

  if (running) {
    await insertEntry(tx, {
      id: uuidv7(runStart),
      item_id: V3_CATEGORY_ITEM[running.category],
      how: 'timer',
      start_at: runStart,
      end_at: null,
      planned_end_at: runEnd,
      tz: running.tz,
      note: null,
      deleted: 0,
      updated_at: now,
    });
  }
}

async function insertEntry(tx: Db, e: EntryRow): Promise<void> {
  await tx.run(
    `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [e.id, e.item_id, e.how, e.start_at, e.end_at, e.planned_end_at, e.tz, e.note, e.deleted, e.updated_at],
  );
}

// ── v5 ─────────────────────────────────────────────────────────

const V5_TIMER_HOWS = ['stopwatch', 'pomodoro', 'timer'];
const V5_TIMER_IN = V5_TIMER_HOWS.map((h) => `'${h}'`).join(', ');

/*
 * v5 이전 순서(eng 5 외부 검토 뒤 최종). 한 트랜잭션이고 외래 키는 바로 검사된다.
 *  1. 기본 항목 work·meal·move(맨 위)를 넣고, focus → 공부, rest → 쉼(숨김 풂)
 *  2. focus 아래 사용자 '공부' → focus로 합침(OV4)
 *  3. focus 아래 사용자 '일' → 기록·계획은 work, 진행 중 타이머·지난번 칩은 focus(R28, 타이머는 늘 공부)
 *  4. 옛 slot이 업무인 칸의 focus 답(타이머 아님) → work
 *  5. sleep → rest, relationship → other 로 옮기고 지움
 *  6. slot·sync_queue는 건드리지 않는다
 */
async function migrateToV5(tx: Db, now: number): Promise<void> {
  for (const [id, name] of [
    ['work', '일'],
    ['meal', '식사'],
    ['move', '이동'],
  ]) {
    await tx.run('INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES (?, NULL, ?, 0, ?)', [id, name, now]);
  }
  await tx.run("UPDATE item SET name = '공부', updated_at = ? WHERE id = 'focus'", [now]);
  await tx.run("UPDATE item SET name = '쉼', hidden = 0, updated_at = ? WHERE id = 'rest'", [now]);

  const userStudy = await tx.first<{ id: string }>("SELECT id FROM item WHERE parent_id = 'focus' AND name = '공부'");
  if (userStudy) await mergeItem(tx, userStudy.id, { records: 'focus', running: 'focus' });
  const userWork = await tx.first<{ id: string }>("SELECT id FROM item WHERE parent_id = 'focus' AND name = '일'");
  if (userWork) await mergeItem(tx, userWork.id, { records: 'work', running: 'focus' });

  const workSlots = await tx.all<{ slot_start: string }>("SELECT slot_start FROM slot WHERE category = 'work'");
  for (const s of workSlots) {
    const start = isoToMs(s.slot_start);
    await tx.run(
      `UPDATE entry SET item_id = 'work' WHERE item_id = 'focus' AND how NOT IN (${V5_TIMER_IN})
       AND start_at >= ? AND start_at < ?`,
      [start, start + SLOT_MS],
    );
  }

  await mergeItem(tx, 'sleep', { records: 'rest', running: 'rest' });
  await mergeItem(tx, 'relationship', { records: 'other', running: 'other' });

}

// 항목 하나를 다른 항목으로 합치고 지운다. 기록(지운 것 포함)은 records로, 진행 중 기록은 running으로.
// plan_v3에 같은 날 두 줄이 되면 분을 더하고 앞 position을 쓴다. timer_last가 가리키면 running으로.
async function mergeItem(tx: Db, from: string, to: { records: string; running: string }): Promise<void> {
  await tx.run('UPDATE entry SET item_id = ? WHERE item_id = ? AND end_at IS NULL AND deleted = 0', [to.running, from]);
  await tx.run('UPDATE entry SET item_id = ? WHERE item_id = ?', [to.records, from]);

  const plans = await tx.all<{ local_date: string; target_minutes: number; position: number }>(
    'SELECT local_date, target_minutes, position FROM plan_v3 WHERE item_id = ?',
    [from],
  );
  for (const p of plans) {
    const same = await tx.first<{ position: number }>('SELECT position FROM plan_v3 WHERE local_date = ? AND item_id = ?', [
      p.local_date,
      to.records,
    ]);
    if (same) {
      await tx.run(
        'UPDATE plan_v3 SET target_minutes = target_minutes + ?, position = MIN(position, ?) WHERE local_date = ? AND item_id = ?',
        [p.target_minutes, p.position, p.local_date, to.records],
      );
      await tx.run('DELETE FROM plan_v3 WHERE local_date = ? AND item_id = ?', [p.local_date, from]);
    } else {
      await tx.run('UPDATE plan_v3 SET item_id = ? WHERE local_date = ? AND item_id = ?', [to.records, p.local_date, from]);
    }
  }

  const prefs = await tx.first<{ value: string }>("SELECT value FROM setting WHERE key = 'timer_last'");
  if (prefs) {
    const v = JSON.parse(prefs.value) as { itemId?: string | null };
    if (v.itemId === from) {
      await tx.run("UPDATE setting SET value = ? WHERE key = 'timer_last'", [JSON.stringify({ ...v, itemId: to.running })]);
    }
  }
  await tx.run('DELETE FROM item WHERE id = ?', [from]);
}
