import { openNodeDb } from '@/test/nodeDb';
import { migrate } from '@/db/migrate';
import { MIGRATIONS } from '@/db/schema';
import { copyGoals, goalActuals, goalsOn, loadGoalLines, putGoal, restoreGoal } from './goals';
import { saveEntry } from './entries';
import { startTimer, stopTimer } from './timerLogic';
import { loadTimelineEntries } from './timeline';

const TZ = 'Asia/Seoul';
const D = '2026-11-21';
const K = (hhmm: string, day = 21) => {
  const [h, m] = hhmm.split(':').map(Number);
  return Date.UTC(2026, 10, day, h - 9, m);
};

async function setup() {
  const db = openNodeDb();
  await migrate(db, MIGRATIONS);
  for (const [id, name] of [
    ['toeic', 'TOEIC'],
    ['math', '수학'],
  ]) {
    await db.run("INSERT INTO item (id, parent_id, name, hidden, updated_at) VALUES (?, 'focus', ?, 0, 0)", [id, name]);
  }
  return db;
}
const order = async (db: Awaited<ReturnType<typeof setup>>, date = D) => (await goalsOn(db, date)).map((g) => [g.item_id, g.target_minutes]);

describe('(R8) 목표 순서', () => {
  it('추가한 순서, 공부 줄은 먼저 넣어도 맨 아래, 고쳐도 순서 그대로', async () => {
    const db = await setup();
    await putGoal(db, D, 'focus', 120, 0);
    await putGoal(db, D, 'toeic', 60, 0);
    await putGoal(db, D, 'math', 30, 0);
    await putGoal(db, D, 'toeic', 90, 0);
    expect(await order(db)).toEqual([
      ['toeic', 90],
      ['math', 30],
      ['focus', 120],
    ]);
  });
});

describe('(R9) 지우기·되돌리기', () => {
  it('0으로 쓰면 줄이 없어지고, 되돌리면 같은 분·같은 자리. 자리가 차 있으면 뒤 줄을 민다', async () => {
    const db = await setup();
    await putGoal(db, D, 'toeic', 60, 0);
    await putGoal(db, D, 'math', 30, 0);
    const r = await putGoal(db, D, 'toeic', 0, 0);
    expect(r).toMatchObject({ ok: true, removed: { item_id: 'toeic', target_minutes: 60, position: 0 } });
    expect(await order(db)).toEqual([['math', 30]]);
    // 그 사이 같은 자리(0)에 다른 줄이 생겨도 되돌리면 원래 자리, 뒤 줄은 밀림
    await db.run("UPDATE plan_v3 SET position = 0 WHERE item_id = 'math'");
    if (!r.ok || !r.removed) throw new Error('no removed');
    await restoreGoal(db, D, r.removed, 77);
    expect(await order(db)).toEqual([
      ['toeic', 60],
      ['math', 30],
    ]);
    // 민 줄도 updated_at이 올라 서버가 새 자리를 받는다(W2 LWW)
    expect(await db.first("SELECT updated_at FROM plan_v3 WHERE item_id = 'math'")).toEqual({ updated_at: 77 });
  });
});

describe('(R13) 하루 24시간', () => {
  it('고치기·추가·되돌리기는 넘으면 저장하지 않고 남은 분을 준다', async () => {
    const db = await setup();
    await putGoal(db, D, 'toeic', 1300, 0);
    expect(await putGoal(db, D, 'math', 200, 0)).toEqual({ ok: false, remaining: 140 });
    expect(await restoreGoal(db, D, { item_id: 'math', name: '수학', target_minutes: 141, position: 1 }, 0)).toEqual({
      ok: false,
      remaining: 140,
    });
    expect(await putGoal(db, D, 'math', 140, 0)).toEqual({ ok: true, removed: null });
  });

  it('어제 복사가 넘으면 마지막 줄부터 줄이고, 오늘 목표가 있으면 복사하지 않는다', async () => {
    const db = await setup();
    await db.run("INSERT INTO plan_v3 VALUES ('2026-11-20', 'toeic', 1000, 0, 0), ('2026-11-20', 'math', 445, 1, 0)");
    expect(await copyGoals(db, '2026-11-20', D, 0)).toBe(2);
    expect(await order(db)).toEqual([
      ['toeic', 1000],
      ['math', 440],
    ]);
    expect(await copyGoals(db, '2026-11-20', D, 0)).toBe(0);
  });
});

describe('(R12·R20) 목표 줄 실제 = 타이머 공부만', () => {
  it('자기 줄이 있으면 그 줄, 없으면 공부 줄. 알림 답 공부는 세지 않는다', async () => {
    const db = await setup();
    await putGoal(db, D, 'toeic', 60, 0);
    await putGoal(db, D, 'focus', 120, 0);
    const timer = async (item: string, from: string, to: string) => {
      await startTimer(db, { kind: 'stopwatch', itemId: item, now: K(from), tz: TZ });
      await stopTimer(db, K(to));
    };
    await timer('toeic', '09:00', '09:40');
    await timer('math', '10:00', '10:30'); // 수학 줄 없음 → 공부 줄
    await timer('focus', '11:00', '11:15');
    await saveEntry(db, [{ slot_start: new Date(K('12:00')).toISOString(), tz: TZ, item_id: 'focus', note: null, source: 'answered', updated_at: 0 }]);
    const lines = await loadGoalLines(db, D, TZ, K('20:00'));
    expect(lines.map((l) => [l.item_id, l.actual_minutes])).toEqual([
      ['toeic', 40],
      ['focus', 45],
    ]);
  });

  it('자정을 넘는 세션은 그날 몫만', async () => {
    const db = await setup();
    await putGoal(db, D, 'focus', 60, 0);
    await startTimer(db, { kind: 'stopwatch', itemId: 'focus', now: K('23:30', 20), tz: TZ });
    await stopTimer(db, K('00:20'));
    const day: [number, number] = [K('00:00'), K('00:00', 22)];
    const lines = goalActuals(await goalsOn(db, D), await loadTimelineEntries(db, day[0], day[1]), day, K('12:00'));
    expect(lines[0].actual_minutes).toBe(20);
  });
});
