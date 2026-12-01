import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { answersIn, continueCandidate, deleteAnswer, emptyParts, saveEntry, undoEntry, type Answer } from './entries';
import { startTimer } from './timerLogic';

const T = (hhmm: string) => `2026-11-19T${hhmm}:00.000Z`;
const ms = (hhmm: string) => Date.parse(T(hhmm));

function row(hhmm: string, extra: Partial<Answer> = {}): Answer {
  return {
    slot_start: T(hhmm),
    tz: 'Asia/Seoul',
    item_id: 'work',
    note: null,
    source: 'answered',
    updated_at: ms(hhmm),
    ...extra,
  };
}

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  return db;
}

type E = { item_id: string; how: string; start_at: number; end_at: number | null; note: string | null };
const entries = (db: Awaited<ReturnType<typeof setup>>) =>
  db.all<E>("SELECT item_id, how, start_at, end_at, note FROM entry WHERE how NOT IN ('stopwatch', 'pomodoro', 'timer') ORDER BY start_at");

async function addTimer(
  db: Awaited<ReturnType<typeof setup>>,
  id: string,
  start: number,
  end: number | null,
  pauses: [number, number | null][] = [],
) {
  await db.run(
    `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
     VALUES (?, 'focus', 'stopwatch', ?, ?, NULL, 'Asia/Seoul', NULL, 0, 1)`,
    [id, start, end],
  );
  for (const [s, e] of pauses) await db.run('INSERT INTO pause VALUES (?, ?, ?)', [id, s, e]);
}

describe('saveEntry: 기록 쓰기 입구(T2)', () => {
  it('칸 하나를 30분 기록으로만 쓴다(옛 칸·slot 큐에는 쓰지 않음, R17)', async () => {
    const db = await setup();
    const saved = await saveEntry(db, [row('05:00', { source: 'continued', note: '메일' })]);
    expect(saved).toHaveLength(1);
    expect(await entries(db)).toEqual([
      { item_id: 'work', how: 'continued', start_at: ms('05:00'), end_at: ms('05:30'), note: '메일' },
    ]);
    expect(await db.all('SELECT * FROM slot')).toEqual([]);
    expect(await db.all('SELECT * FROM sync_queue')).toEqual([]);
  });

  it('같은 칸을 다시 쓰면(고치기·메모) 기록이 하나로 바뀐다', async () => {
    const db = await setup();
    await saveEntry(db, [row('05:00', { item_id: 'rest' })]);
    await saveEntry(db, [row('05:00', { item_id: 'exercise', note: '산책' })]);
    expect(await entries(db)).toEqual([
      { item_id: 'exercise', how: 'answered', start_at: ms('05:00'), end_at: ms('05:30'), note: '산책' },
    ]);
  });

  it('타이머가 덮은 부분은 빼고 빈 부분만 쓴다(OVERLAP D12: 15:00~15:47 타이머 뒤 15:30 칸 → 15:47~16:00)', async () => {
    const db = await setup();
    await addTimer(db, 't1', ms('15:00'), ms('15:47'));
    await saveEntry(db, [row('15:30')]);
    expect(await entries(db)).toEqual([
      { item_id: 'work', how: 'answered', start_at: ms('15:47'), end_at: ms('16:00'), note: null },
    ]);
  });

  it('진행 중 타이머가 칸 전체를 덮으면 기록은 쓰지 않고 저장으로 치지 않는다', async () => {
    const db = await setup();
    await addTimer(db, 't1', ms('15:00'), null);
    expect(await saveEntry(db, [row('15:30')])).toEqual([]);
    expect(await entries(db)).toEqual([]);
  });

  it('5분 이상 멈춘 틈은 채우고, 5분 미만 멈춤은 세션 안으로 본다(PAUSE)', async () => {
    const db = await setup();
    await addTimer(db, 'long', ms('15:00'), ms('16:00'), [[ms('15:40'), ms('15:50')]]);
    await addTimer(db, 'short', ms('17:00'), ms('18:00'), [[ms('17:40'), ms('17:43')]]);
    await saveEntry(db, [row('15:30'), row('17:30')]);
    expect((await entries(db)).map((e) => [e.start_at, e.end_at])).toEqual([[ms('15:40'), ms('15:50')]]);
  });

  it('지금 멈춤 중인 구간도 채울 수 있다', async () => {
    const db = await setup();
    await addTimer(db, 't1', ms('15:00'), null, [[ms('15:45'), null]]);
    await saveEntry(db, [row('15:30')]);
    expect((await entries(db)).map((e) => [e.start_at, e.end_at])).toEqual([[ms('15:45'), ms('16:00')]]);
  });

  it('여러 칸은 한 트랜잭션: 하나가 실패하면 아무것도 남지 않는다', async () => {
    const db = await setup();
    const bad = row('06:00', { item_id: 'bogus' }); // 없는 항목이라 외래 키에서 실패
    await expect(saveEntry(db, [row('05:30'), bad])).rejects.toThrow();
    expect(await db.all('SELECT * FROM entry')).toEqual([]);
  });
});

describe('undoEntry: 기록 직후 되돌리기', () => {
  it('새로 만든 칸을 되돌리면 그 칸의 답만 사라진다', async () => {
    const db = await setup();
    const keep = row('04:30');
    const saved = row('05:00');
    await saveEntry(db, [keep]);
    await saveEntry(db, [saved]);
    await undoEntry(db, saved, null);
    expect((await entries(db)).map((e) => e.start_at)).toEqual([ms('04:30')]);
  });

  it('고친 칸을 되돌리면 이전 답이 더 최신 시각으로 다시 저장된다', async () => {
    const db = await setup();
    const prev = row('05:00', { item_id: 'rest' });
    await saveEntry(db, [prev]);
    const saved = { ...prev, item_id: 'work', updated_at: ms('05:31') };
    await saveEntry(db, [saved]);
    await undoEntry(db, saved, prev);
    const now = (await answersIn(db, [T('05:00')])).get(T('05:00'))!;
    expect(now.item_id).toBe('rest');
    expect(now.updated_at).toBeGreaterThan(saved.updated_at);
  });

  it('되돌리기는 타이머 기록을 지우지 않는다', async () => {
    const db = await setup();
    await addTimer(db, 't1', ms('05:00'), ms('05:10'));
    const saved = row('05:00');
    await saveEntry(db, [saved]);
    await undoEntry(db, saved, null);
    expect(await db.all("SELECT id FROM entry WHERE id = 't1'")).toEqual([{ id: 't1' }]);
    expect(await entries(db)).toEqual([]);
  });
});

describe('정한 끝이 지난 타이머와 답(R24)', () => {
  const SEOUL = 'Asia/Seoul';
  it('14:35~14:50 타이머가 진행 중으로 남아 있으면 답 저장 때 14:50에 끝내고, 14:30 칸은 빈 부분만 쓴다', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: ms('14:35'), tz: SEOUL, minutes: 15 });
    const saved = await saveEntry(db, [row('14:30'), row('15:00')], ms('15:31'));
    expect(saved.map((a) => a.slot_start)).toEqual([T('14:30'), T('15:00')]);
    expect(await db.all("SELECT end_at FROM entry WHERE how = 'timer'")).toEqual([{ end_at: ms('14:50') }]);
    expect((await entries(db)).map((e) => [e.start_at, e.end_at])).toEqual([
      [ms('14:30'), ms('14:35')],
      [ms('14:50'), ms('15:00')],
      [ms('15:00'), ms('15:30')],
    ]);
  });

  it('아직 안 끝난 타이머는 그대로 둔다', async () => {
    const db = await setup();
    await startTimer(db, { kind: 'timer', itemId: 'focus', now: ms('14:35'), tz: SEOUL, minutes: 60 });
    await saveEntry(db, [row('13:00')], ms('15:00'));
    expect(await db.all("SELECT end_at FROM entry WHERE how = 'timer'")).toEqual([{ end_at: null }]);
  });
});

describe('answersIn: 칸마다 지금 답', () => {
  it('타이머가 아닌 첫 조각의 항목·출처·메모, 답 없는 칸은 빠진다', async () => {
    const db = await setup();
    await addTimer(db, 't1', ms('15:10'), ms('15:20'));
    await saveEntry(db, [row('15:00', { item_id: 'meal', note: '점심' })]);
    const m = await answersIn(db, [T('14:30'), T('15:00')]);
    expect([...m.keys()]).toEqual([T('15:00')]);
    expect(m.get(T('15:00'))).toMatchObject({ item_id: 'meal', note: '점심', source: 'answered' });
  });
});

describe('continueCandidate: [그대로 계속 · 항목] 후보', () => {
  const name = async (db: Awaited<ReturnType<typeof setup>>, slot: string) =>
    (await continueCandidate(db, T(slot)))?.name ?? null;

  it('직전 칸의 답, 끝난 지 30분이 넘은 답은 후보가 아니다', async () => {
    const db = await setup();
    await saveEntry(db, [row('13:00', { item_id: 'exercise' })]);
    expect(await name(db, '13:30')).toBe('운동');
    expect(await name(db, '14:00')).toBe('운동');
    expect(await name(db, '14:30')).toBeNull();
  });

  it('타이머 세션도 후보이고 가장 늦게 끝난 것을 고른다. 1분 미만 타이머는 뺀다(R26)', async () => {
    const db = await setup();
    await saveEntry(db, [row('13:00', { item_id: 'meal' })]);
    await addTimer(db, 't1', ms('13:30'), ms('13:45'));
    expect(await name(db, '13:30')).toBe('공부');
    await db.run("DELETE FROM entry WHERE id = 't1'");
    await addTimer(db, 'short', ms('13:40'), ms('13:40') + 5000);
    expect(await name(db, '13:30')).toBe('식사');
  });

  it('칸 전체가 타이머로 덮였으면 후보 없음', async () => {
    const db = await setup();
    await saveEntry(db, [row('13:00', { item_id: 'meal' })]);
    await addTimer(db, 't1', ms('13:30'), null);
    expect(await name(db, '13:30')).toBeNull();
  });
});

describe('emptyParts', () => {
  it.each([
    ['자르는 것 없음', [], [[0, 30]]],
    ['앞부분', [[-5, 10]], [[10, 30]]],
    ['가운데', [[10, 20]], [[0, 10], [20, 30]]],
    ['전부', [[-1, Infinity]], []],
    ['겹친 두 구간', [[5, 15], [10, 20]], [[0, 5], [20, 30]]],
    ['밖', [[30, 40]], [[0, 30]]],
  ] as const)('%s', (_name, cut, expected) => {
    expect(emptyParts([0, 30], cut.map((c) => [c[0], c[1]] as [number, number]))).toEqual(expected);
  });
});

// 기록 쓰기 입구는 하나다(eng 리뷰 1 레드 플래그 6). 앱 코드가 옛 칸 쓰기 함수를 직접 부르면 실패한다.
describe('쓰기 입구 하나', () => {
  const ROOT = join(__dirname, '..');
  const ALLOWED = new Set([join('record', 'entries.ts'), join('test', 'legacySlot.ts')]);
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name.startsWith('.') || name === 'android' || name === 'ios') continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path);
    }
  };
  walk(ROOT);

  it('앱 코드는 옛 칸(slot)에 쓰지 않는다(R17). 옛 DB 준비용 test/legacySlot.ts만', () => {
    const offenders = files
      .filter((f) => !f.endsWith(join('test', 'legacySlot.ts')))
      .filter((f) => /INSERT\s+INTO\s+slot\b|\b(saveSlots?|writeSlot)\s*\(/i.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('기록 이전(db/schema.ts), 타이머 세션(record/timerLogic.ts), 서버 복원(sync/restore.ts)만 entry에 직접 INSERT한다', () => {
    const TIMER = join('record', 'timerLogic.ts');
    const RESTORE = join('sync', 'restore.ts');
    const offenders = files
      .filter(
        (f) =>
          !ALLOWED.has(f.slice(ROOT.length + 1)) &&
          !f.endsWith(join('db', 'schema.ts')) &&
          !f.endsWith(TIMER) &&
          !f.endsWith(RESTORE),
      )
      .filter((f) => /INSERT\s+INTO\s+entry\b/i.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('deleteAnswer: 기록 시트 [지우기](2026-11-30)', () => {
  it('그 칸의 알림 답만 지우고, 되돌리면 지운 답이 돌아온다', async () => {
    const db = await setup();
    const keep = row('04:30');
    const gone = row('05:00', { item_id: 'exercise', note: '달리기' });
    await saveEntry(db, [keep, gone]);
    await deleteAnswer(db, T('05:00'));
    expect((await entries(db)).map((e) => e.start_at)).toEqual([ms('04:30')]);
    await undoEntry(db, gone, gone);
    const back = (await answersIn(db, [T('05:00')])).get(T('05:00'))!;
    expect([back.item_id, back.note]).toEqual(['exercise', '달리기']);
  });

  it('타이머 기록은 지우지 않는다', async () => {
    const db = await setup();
    await addTimer(db, 't1', ms('05:00'), ms('05:10'));
    await saveEntry(db, [row('05:00')]);
    await deleteAnswer(db, T('05:00'));
    expect(await entries(db)).toEqual([]);
    expect(await db.all("SELECT id FROM entry WHERE how = 'stopwatch'")).toHaveLength(1);
  });
});
