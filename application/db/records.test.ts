import { openNodeDb } from '@/test/nodeDb';
import { migrate } from './migrate';
import { MIGRATIONS } from './schema';
import {
  ACCOUNT_KAKAO_KEY,
  ACCOUNT_KEY,
  blocksBetween,
  claimAccount,
  getBlock,
  getSetting,
  saveBlock,
  setSetting,
  wipeLocalData,
} from './records';
import { saveSlot } from '@/test/legacySlot';
import { newBlock } from '@/test/legacyBlock';

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  await saveSlot(db, {
    slot_start: '2026-10-21T00:30:00.000Z',
    tz: 'Asia/Seoul',
    category: 'work',
    note: null,
    source: 'answered',
    answered_at: '2026-10-21T01:00:00.000Z',
    client_updated_at: '2026-10-21T01:00:00.000Z',
  });
  return db;
}

const count = async (db: Awaited<ReturnType<typeof setup>>, table: string) =>
  (await db.first<{ n: number }>(`SELECT count(*) AS n FROM ${table}`))!.n;

describe('계정 전환 (D10, 2026-11-30 카카오 번호로 비교)', () => {
  const A = { userId: 'user-a', kakaoId: '1001' };
  it('이 기기의 첫 로그인은 기록과 보내지 못한 큐를 지우지 않는다', async () => {
    const db = await setup();
    expect(await claimAccount(db, A)).toBe(false);
    expect(await count(db, 'slot')).toBe(1);
    expect(await count(db, 'sync_queue')).toBe(1);
    expect([await getSetting(db, ACCOUNT_KEY), await getSetting(db, ACCOUNT_KAKAO_KEY)]).toEqual(['user-a', '1001']);
  });

  it('같은 카카오 계정이면 서버 id가 바뀌어도(서버 DB 이전, 예전 앱에서 올라옴) 지우지 않는다', async () => {
    const db = await setup();
    await claimAccount(db, A);
    expect(await claimAccount(db, { userId: 'user-a-new', kakaoId: '1001' })).toBe(false);
    expect(await count(db, 'slot')).toBe(1);
    expect(await getSetting(db, ACCOUNT_KEY)).toBe('user-a-new');
  });

  it('카카오 번호를 모르면(예전 토큰 자동 진입·개발용 시작) 지우지 않는다', async () => {
    const db = await setup();
    await setSetting(db, ACCOUNT_KEY, 'old-server-id');
    expect(await claimAccount(db, { userId: 'user-x', kakaoId: null })).toBe(false);
    await claimAccount(db, A);
    expect(await claimAccount(db, { userId: 'user-b', kakaoId: null })).toBe(false);
    expect(await count(db, 'slot')).toBe(1);
  });

  it('다른 카카오 계정이면 이전 사람의 기록과 큐를 지우고 새 계정을 기억한다(섞이지 않게)', async () => {
    const db = await setup();
    await claimAccount(db, A);
    expect(await claimAccount(db, { userId: 'user-b', kakaoId: '2002' })).toBe(true);
    expect(await count(db, 'slot')).toBe(0);
    expect(await count(db, 'sync_queue')).toBe(0);
    expect([await getSetting(db, ACCOUNT_KEY), await getSetting(db, ACCOUNT_KAKAO_KEY)]).toEqual(['user-b', '2002']);
  });
});

describe('블록 저장 (E1)', () => {
  const base = {
    id: 'p1',
    kind: 'plan' as const,
    category: 'work' as const,
    title: '보고서 쓰기',
    start_at: '2026-10-21T05:00:00.000Z',
    end_at: '2026-10-21T07:00:00.000Z',
    tz: 'Asia/Seoul',
    state: 'planned' as const,
    ended_how: null,
    deleted: false,
    client_updated_at: '2026-10-21T00:00:00.000Z',
  };

  it('저장할 때마다 스냅숏을 큐에 넣고, 겹치는 구간의 지우지 않은 블록만 돌려준다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    await saveBlock(db, newBlock(base));
    await saveBlock(db, newBlock({ ...base, id: 'p2', start_at: '2026-10-21T10:00:00.000Z', end_at: '2026-10-21T11:00:00.000Z' }));

    // 06:00–06:30(UTC)과 겹치는 것은 p1뿐, 07:00에 끝나는 p1은 07:00–08:00과 겹치지 않는다.
    const t = (iso: string) => Date.parse(iso);
    expect((await blocksBetween(db, t('2026-10-21T06:00:00.000Z'), t('2026-10-21T06:30:00.000Z'))).map((b) => b.id)).toEqual(['p1']);
    expect(await blocksBetween(db, t('2026-10-21T07:00:00.000Z'), t('2026-10-21T08:00:00.000Z'))).toEqual([]);

    // 지우기는 deleted=true 저장. 조회에서 빠지고 큐에는 지운 스냅숏이 간다.
    await saveBlock(db, newBlock({ ...base, deleted: true, client_updated_at: '2026-10-21T01:00:00.000Z' }));
    expect((await blocksBetween(db, t('2026-10-21T00:00:00.000Z'), t('2026-10-22T00:00:00.000Z'))).map((b) => b.id)).toEqual(['p2']);
    expect(await getBlock(db, 'p1')).toMatchObject({ deleted: true });
    const queued = await db.all<{ kind: string; payload: string }>('SELECT kind, payload FROM sync_queue ORDER BY id');
    expect(queued.map((q) => q.kind)).toEqual(['block', 'block', 'block']);
    expect(JSON.parse(queued[2].payload)).toMatchObject({ id: 'p1', item_id: 'work', deleted: true });
  });

  it('회원탈퇴 정리에서 블록도 지운다', async () => {
    const db = openNodeDb();
    await migrate(db, MIGRATIONS);
    await saveBlock(db, newBlock(base));
    await wipeLocalData(db);
    expect(await db.all('SELECT id FROM block')).toEqual([]);
  });
});

