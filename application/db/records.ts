import type { BlockRow, Db, EventRow } from './types';
import { BUILTIN_ITEM_IDS } from './types';

export type QueueKind = 'slot' | 'plan' | 'event' | 'block';

// 로컬에 먼저 쓰고 같은 트랜잭션에서 동기화 큐에 넣는다.
// 큐 payload는 저장 시점의 스냅숏이다. 같은 칸을 다시 고치면 새 큐 항목이 생긴다(R4).
export async function enqueue(tx: Db, kind: QueueKind, payload: object): Promise<void> {
  await tx.run(
    'INSERT INTO sync_queue (kind, payload, created_at) VALUES (?, ?, ?)',
    [kind, JSON.stringify(payload), new Date().toISOString()],
  );
}

// 블록 저장. 지우기도 deleted=true로 저장해 서버에 알린다(복원에 삭제가 없어서).
// 큐에는 새 모양(item_id·밀리초)으로 넣는다. 서버가 받게 되는 W2까지 serverKnown이 보내지 않고 남겨 둔다.
export async function saveBlock(db: Db, block: BlockRow): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO block (id, item_id, title, start_at, end_at, tz, state, ended_how, deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         item_id = excluded.item_id, title = excluded.title,
         start_at = excluded.start_at, end_at = excluded.end_at, tz = excluded.tz,
         state = excluded.state, ended_how = excluded.ended_how, deleted = excluded.deleted,
         updated_at = excluded.updated_at`,
      [
        block.id,
        block.item_id,
        block.title,
        block.start_at,
        block.end_at,
        block.tz,
        block.state,
        block.ended_how,
        block.deleted ? 1 : 0,
        block.updated_at,
      ],
    );
  });
  // 서버로는 v8 트리거가 sync_dirty에 적어 sync/dirty.ts가 /sync2/blocks로 보낸다(W2). 옛 큐에는 넣지 않는다.
}

type BlockDbRow = Omit<BlockRow, 'deleted'> & { deleted: number };

function toBlock(row: BlockDbRow): BlockRow {
  return { ...row, deleted: row.deleted === 1 };
}

// [from, to)와 겹치는 지우지 않은 블록, 시작 순(UTC 밀리초).
export async function blocksBetween(db: Db, from: number, to: number): Promise<BlockRow[]> {
  const rows = await db.all<BlockDbRow>(
    `SELECT * FROM block WHERE deleted = 0 AND start_at < ? AND end_at > ? ORDER BY start_at`,
    [to, from],
  );
  return rows.map(toBlock);
}

export async function getBlock(db: Db, id: string): Promise<BlockRow | null> {
  const row = await db.first<BlockDbRow>('SELECT * FROM block WHERE id = ?', [id]);
  return row ? toBlock(row) : null;
}

// 같은 id는 한 번만 기록하고 한 번만 큐에 넣는다.
export async function logEvent(db: Db, event: EventRow): Promise<void> {
  await db.transaction(async (tx) => {
    const { changes } = await tx.run(
      'INSERT OR IGNORE INTO event (id, type, ts, props) VALUES (?, ?, ?, ?)',
      [event.id, event.type, event.ts, event.props ? JSON.stringify(event.props) : null],
    );
    if (changes > 0) await enqueue(tx, 'event', event);
  });
}

// 회원탈퇴(DELETE /me) 성공 후 로컬 데이터를 모두 지운다. 남은 큐가 다시 로그인했을 때 재업로드되지 않게 한다.
export async function wipeLocalData(db: Db): Promise<void> {
  await db.transaction(async (tx) => {
    // 지우는 동안 동기화 트리거를 쉬게 한다. 앞 계정의 지우기 표시가 다음 계정으로 올라가지 않게(W2 D4).
    await tx.run('INSERT OR IGNORE INTO sync_mute (one) VALUES (1)');
    // v3: 멈춤·뽀모도로 → 기록 → 목표 → 사용자 항목 순(외래 키). 기본 항목(지금 목록 + 아직 안 지운 옛 항목)은 남긴다.
    await tx.run('DELETE FROM pause');
    await tx.run('DELETE FROM pomodoro');
    await tx.run('DELETE FROM entry');
    await tx.run('DELETE FROM plan_v3');
    await tx.run('DELETE FROM block'); // 항목을 가리킨다(v6)
    await tx.run(`DELETE FROM item WHERE id NOT IN (${BUILTIN_ITEM_IDS.map(() => '?').join(', ')})`, [
      ...BUILTIN_ITEM_IDS,
    ]);
    for (const table of [
      'slot',
      'plan',
      'event',
      'block',
      'scheduled_slot',
      'tz_change',
      'sync_queue',
      'sync_dead_letter',
      'sync_dirty',
      'sync_dirty_dead',
      'sync_mute',
      'setting',
    ]) {
      await tx.run(`DELETE FROM ${table}`);
    }
  });
}

// 서버 사용자 id. 알림 이벤트 id를 만드는 열쇠로도 쓴다(pingEvents). 지우기 판단에는 쓰지 않는다.
export const ACCOUNT_KEY = 'account_user_id';
// 카카오 회원 번호. 사람마다 늘 같아서 "같은 사람인가"는 이것으로 본다(2026-11-30 /review).
// 서버 id는 같은 사람이어도 서버 DB를 옮기거나 예전 Play Store 앱에서 올라오면 바뀐다.
export const ACCOUNT_KAKAO_KEY = 'account_kakao_id';

/*
 * 로그인 직후: 이 기기의 로컬 데이터가 다른 사람 것이면 지운다(eng review D10, 기록이 섞이지 않게).
 * 다른 사람 = 전에 저장한 카카오 번호와 지금 카카오 번호가 다를 때뿐이다.
 * 카카오 번호를 모르면(예전 앱 토큰으로 자동 진입, 개발용 시작) 지우지 않는다. 기록은 아직 이 폰에만 있어(W2 전) 지우면 되살릴 수 없다.
 * 지웠으면 true. 예약된 알림 취소는 호출하는 쪽이 한다.
 */
export async function claimAccount(db: Db, account: { userId: string; kakaoId: string | null }): Promise<boolean> {
  const previousKakao = await getSetting<string>(db, ACCOUNT_KAKAO_KEY);
  const wiped = account.kakaoId !== null && previousKakao !== null && previousKakao !== account.kakaoId;
  if (wiped) await wipeLocalData(db);
  if (account.kakaoId !== null) await setSetting(db, ACCOUNT_KAKAO_KEY, account.kakaoId);
  await setSetting(db, ACCOUNT_KEY, account.userId);
  return wiped;
}

export async function getSetting<T>(db: Db, key: string): Promise<T | null> {
  const row = await db.first<{ value: string }>('SELECT value FROM setting WHERE key = ?', [key]);
  return row ? (JSON.parse(row.value) as T) : null;
}

export async function setSetting(db: Db, key: string, value: unknown): Promise<void> {
  await db.run(
    'INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)],
  );
}

// 시간대가 바뀌었을 때만 기록한다. 늦게 채우는 칸은 그 칸 시각에 유효했던 시간대를 쓴다.
export async function noteTz(db: Db, tz: string, at: Date): Promise<boolean> {
  const last = await db.first<{ tz: string }>(
    'SELECT tz FROM tz_change ORDER BY at DESC, rowid DESC LIMIT 1',
  );
  if (last?.tz === tz) return false;
  await db.run('INSERT INTO tz_change (at, tz) VALUES (?, ?)', [at.toISOString(), tz]);
  return true;
}

export async function tzAt(db: Db, instant: Date, fallback: string): Promise<string> {
  const row = await db.first<{ tz: string }>(
    'SELECT tz FROM tz_change WHERE at <= ? ORDER BY at DESC, rowid DESC LIMIT 1',
    [instant.toISOString()],
  );
  return row?.tz ?? fallback;
}
