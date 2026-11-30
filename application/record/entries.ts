import { TIMER_HOWS, type Db, type SlotSource } from '@/db/types';
import { MINUTE_MS, SLOT_MS } from '@/lib/localTime';
import { uuidv7 } from '@/lib/uuid';
import { activeMs, stopIn } from './timerLogic';

/*
 * 기록 쓰기·읽기의 유일한 입구(타이머 개편 T2, eng 리뷰 4 R17 확정 설계).
 *
 *  [쓰기] 기록 시트 · 알림 버튼 · 놓친 시간 · 블록 체크 · 메모
 *            │ Answer(30분 칸 하나, 항목 id)
 *            ▼
 *        saveEntry ── 한 트랜잭션 ─┬▶ 정한 끝이 지난 세션(일시정지 아님)을 그 시각에 정지(R24)
 *                                 └▶ entry: 칸에서 타이머가 덮은 부분을 뺀 빈 조각만(OVERLAP D12)
 *        옛 slot 표·slot 큐에는 쓰지 않는다(R17). 기록은 W2 때 entry 표째로 올린다.
 *
 *  [읽기] answersIn(칸들)        칸마다 지금 답
 *         coveredSlots(칸들)     기록이 조금이라도 겹친 칸(빈 칸 판단)
 *         continueCandidate(칸)  [그대로 계속 · 항목] 후보(기록 시트·알림 버튼이 같이 씀)
 *
 * 칸 하나의 답 = 그 30분 안에 완전히 든, 타이머가 아닌 기록들. 여러 조각이면 첫 조각의 항목·출처·메모.
 * 같은 칸에 다시 쓰면(고치기·메모·되돌리기) 그 기록들을 지우고 새로 쓴다. 타이머 기록은 지우지 않는다.
 * 5분 이상 멈춘 구간(또는 지금 멈춤 중)은 타이머가 덮지 않은 것으로 본다(PAUSE).
 */

const TIMER_IN = TIMER_HOWS.map((h) => `'${h}'`).join(', ');
const GAP_MIN_MS = 5 * MINUTE_MS;
// 이보다 짧게 흐른 타이머 세션은 [그대로 계속] 후보가 아니다(R26).
export const CONTINUE_MIN_TIMER_MS = MINUTE_MS;

type Span = [number, number];

// 30분 칸 하나의 답.
export type Answer = {
  slot_start: string; // UTC ISO
  tz: string;
  item_id: string;
  source: SlotSource;
  note: string | null;
  updated_at: number; // UTC ms
};

/*
 * 여러 칸을 한 트랜잭션으로(놓친 칸 묶음이 일부만 써지지 않게). 실제로 조각이 하나라도 써진 칸만 돌려준다.
 * 타이머가 칸 전체를 덮어 아무것도 못 쓴 칸은 저장이 아니다(ping_answered도 남기지 않는다, R24).
 */
export async function saveEntry(db: Db, answers: Answer[], now = Date.now()): Promise<Answer[]> {
  if (answers.length === 0) return [];
  return db.transaction(async (tx) => {
    await stopExpired(tx, now);
    const saved: Answer[] = [];
    for (const a of answers) if (await putAnswer(tx, a)) saved.push(a);
    return saved;
  });
}

// 정한 끝이 지났는데 아직 진행 중인 타이머·뽀모도로(일시정지 중 아님)는 정한 끝에서 끝낸다(R24).
async function stopExpired(tx: Db, now: number): Promise<void> {
  const r = await tx.first<{ planned_end_at: number }>(
    `SELECT e.planned_end_at FROM entry e
     WHERE e.end_at IS NULL AND e.deleted = 0 AND e.how IN (${TIMER_IN}) AND e.planned_end_at IS NOT NULL
       AND e.planned_end_at < ?
       AND NOT EXISTS (SELECT 1 FROM pause p WHERE p.entry_id = e.id AND p.end_at IS NULL)`,
    [now],
  );
  if (r) await stopIn(tx, now, r.planned_end_at);
}

// 기록 직후 [되돌리기]. 저장 전 답이 있으면 그 답으로 다시 쓰고, 없던 칸이면 그 칸의 답을 지운다.
export async function undoEntry(db: Db, saved: Answer, previous: Answer | null): Promise<void> {
  await db.transaction(async (tx) => {
    if (previous) {
      await putAnswer(tx, { ...previous, updated_at: Date.now() });
      return;
    }
    const start = Date.parse(saved.slot_start);
    await clearAnswers(tx, start, start + SLOT_MS);
  });
}

// 기록 시트 [지우기](2026-11-30): 그 칸의 알림 답 기록을 지운다. 타이머 세션은 건드리지 않는다(세션 고치기는 보류 E4).
// 되돌리기는 토스트가 지운 답(previous)을 undoEntry로 다시 쓴다.
export async function deleteAnswer(db: Db, slotStart: string): Promise<void> {
  const start = Date.parse(slotStart);
  await db.transaction((tx) => clearAnswers(tx, start, start + SLOT_MS));
}

async function clearAnswers(tx: Db, start: number, end: number): Promise<void> {
  await tx.run(
    `DELETE FROM entry WHERE start_at >= ? AND end_at IS NOT NULL AND end_at <= ? AND how NOT IN (${TIMER_IN})`,
    [start, end],
  );
}

async function putAnswer(tx: Db, a: Answer): Promise<boolean> {
  const start = Date.parse(a.slot_start);
  const end = start + SLOT_MS;
  await clearAnswers(tx, start, end);
  const parts = emptyParts([start, end], await timerCover(tx, start, end));
  for (const [s, e] of parts) {
    await tx.run(
      `INSERT INTO entry (id, item_id, how, start_at, end_at, planned_end_at, tz, note, deleted, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 0, ?)`,
      [uuidv7(s), a.item_id, a.source, s, e, a.tz, a.note, a.updated_at],
    );
  }
  return parts.length > 0;
}

// [start, end)에서 타이머 기록이 덮은 구간들(5분 이상 멈춘 구간은 뺌). 진행 중 기록·멈춤은 끝을 열린 것으로 본다.
export async function timerCover(db: Db, start: number, end: number): Promise<Span[]> {
  const timers = await db.all<{ id: string; start_at: number; end_at: number | null }>(
    `SELECT id, start_at, end_at FROM entry
     WHERE deleted = 0 AND how IN (${TIMER_IN}) AND start_at < ? AND (end_at IS NULL OR end_at > ?)`,
    [end, start],
  );
  const cover: Span[] = [];
  for (const t of timers) {
    const pauses = await db.all<{ start_at: number; end_at: number | null }>(
      'SELECT start_at, end_at FROM pause WHERE entry_id = ?',
      [t.id],
    );
    const session: Span = [t.start_at, t.end_at ?? Infinity];
    const paused = pauses
      .filter((p) => p.end_at === null || p.end_at - p.start_at >= GAP_MIN_MS)
      .map((p): Span => [p.start_at, p.end_at ?? Infinity]);
    cover.push(...emptyParts(session, paused));
  }
  return cover;
}

// 칸 하나에서 실제로 답이 저장될 조각들(타이머가 덮은 부분을 뺀 것). 비면 칸 전체가 덮였다(H4).
export async function freeParts(db: Db, slotStart: string): Promise<Span[]> {
  const start = Date.parse(slotStart);
  return emptyParts([start, start + SLOT_MS], await timerCover(db, start, start + SLOT_MS));
}

type AnswerRow = {
  item_id: string;
  how: SlotSource;
  start_at: number;
  end_at: number;
  tz: string;
  note: string | null;
  updated_at: number;
};

// 칸(UTC ISO 시작)마다 지금 답. 답이 없는 칸은 빠진다.
export async function answersIn(db: Db, slots: string[]): Promise<Map<string, Answer>> {
  const out = new Map<string, Answer>();
  if (slots.length === 0) return out;
  const starts = slots.map((s) => Date.parse(s));
  const rows = await db.all<AnswerRow>(
    `SELECT item_id, how, start_at, end_at, tz, note, updated_at FROM entry
     WHERE deleted = 0 AND end_at IS NOT NULL AND how NOT IN (${TIMER_IN}) AND start_at >= ? AND end_at <= ?
     ORDER BY start_at`,
    [Math.min(...starts), Math.max(...starts) + SLOT_MS],
  );
  slots.forEach((iso, i) => {
    const s = starts[i];
    const first = rows.find((r) => r.start_at >= s && r.end_at <= s + SLOT_MS);
    if (first) {
      out.set(iso, {
        slot_start: iso,
        tz: first.tz,
        item_id: first.item_id,
        source: first.how,
        note: first.note,
        updated_at: first.updated_at,
      });
    }
  });
  return out;
}

export async function answerAt(db: Db, slotStart: string): Promise<Answer | null> {
  return (await answersIn(db, [slotStart])).get(slotStart) ?? null;
}

// 칸들(UTC ISO 시작) 중 지우지 않은 기록이 조금이라도 겹치는 칸(GAP: 타이머 구간은 빈 시간이 아니다).
// 타이머 끝과 다음 알림 사이 자투리(15:47–16:00)는 다음 알림 답이 채우므로 겹친 칸은 묶음에 넣지 않는다.
export async function coveredSlots(db: Db, slots: string[]): Promise<Set<string>> {
  if (slots.length === 0) return new Set();
  const starts = slots.map((s) => Date.parse(s));
  const from = Math.min(...starts);
  const to = Math.max(...starts) + SLOT_MS;
  const rows = await db.all<{ start_at: number; end_at: number | null }>(
    'SELECT start_at, end_at FROM entry WHERE deleted = 0 AND start_at < ? AND (end_at IS NULL OR end_at > ?)',
    [to, from],
  );
  return new Set(
    slots.filter((iso) => {
      const s = Date.parse(iso);
      return rows.some((r) => r.start_at < s + SLOT_MS && (r.end_at === null || r.end_at > s));
    }),
  );
}

export type Candidate = { item_id: string; name: string };

type CandRow = {
  id: string;
  item_id: string;
  name: string;
  how: string;
  start_at: number;
  end_at: number | null;
  planned_end_at: number | null;
};

/*
 * [그대로 계속 · 항목] 후보(eng 4 확정 설계). 기록 시트·알림 버튼·알림 문구가 같은 규칙을 쓴다.
 *   g = 그 칸에서 타이머가 덮지 않은 첫 빈 조각의 시작(칸 전체가 덮였으면 후보 없음)
 *   후보 = 시작 < g 이고 끝(g에서 자름) >= 칸 시작 − 30분인 answered·continued 답과 타이머 세션 중
 *          가장 늦게 끝난 것(같으면 늦게 시작한 것)
 *   진행 중 타이머·뽀모도로는 정한 끝이 알림 시각(칸 끝)보다 앞이고 일시정지가 아니면 그때 끝난 것으로 본다.
 *   실제로 흐른 시간이 1분 미만인 타이머 세션은 뺀다(R26).
 */
export async function continueCandidate(db: Db, slotStart: string): Promise<Candidate | null> {
  const start = Date.parse(slotStart);
  const fire = start + SLOT_MS;
  const parts = await freeParts(db, slotStart);
  if (parts.length === 0) return null;
  const g = parts[0][0];
  const rows = await db.all<CandRow>(
    `SELECT e.id, e.item_id, i.name, e.how, e.start_at, e.end_at, e.planned_end_at
     FROM entry e JOIN item i ON i.id = e.item_id
     WHERE e.deleted = 0 AND e.start_at < ? AND (e.end_at IS NULL OR e.end_at >= ?)
       AND e.how IN ('answered', 'continued', ${TIMER_IN})`,
    [g, start - SLOT_MS],
  );
  let best: { c: Candidate; end: number; start: number } | null = null;
  for (const r of rows) {
    const timer = (TIMER_HOWS as readonly string[]).includes(r.how);
    let end = r.end_at;
    if (timer) {
      const pauses = await db.all<{ entry_id: string; start_at: number; end_at: number | null }>(
        'SELECT entry_id, start_at, end_at FROM pause WHERE entry_id = ?',
        [r.id],
      );
      if (end === null) {
        const paused = pauses.some((p) => p.end_at === null);
        if (paused || r.planned_end_at === null || r.planned_end_at > fire) continue;
        end = r.planned_end_at;
      }
      if (activeMs({ start_at: r.start_at, end_at: end }, pauses, end) < CONTINUE_MIN_TIMER_MS) continue;
    }
    if (end === null) continue;
    const cut = Math.min(end, g);
    if (cut < start - SLOT_MS) continue;
    if (!best || cut > best.end || (cut === best.end && r.start_at > best.start)) {
      best = { c: { item_id: r.item_id, name: r.name }, end: cut, start: r.start_at };
    }
  }
  return best?.c ?? null;
}

// span에서 cut 구간들을 뺀 나머지 조각들(시작 순). 길이 0인 조각은 버린다.
export function emptyParts(span: Span, cut: Span[]): Span[] {
  const sorted = [...cut].sort((a, b) => a[0] - b[0]);
  const out: Span[] = [];
  let from = span[0];
  for (const [s, e] of sorted) {
    if (e <= from || s >= span[1]) continue;
    if (s > from) out.push([from, Math.min(s, span[1])]);
    from = Math.max(from, e);
    if (from >= span[1]) break;
  }
  if (from < span[1]) out.push([from, span[1]]);
  return out;
}
