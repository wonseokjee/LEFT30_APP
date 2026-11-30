import { TIMER_HOWS, type Db, type EntryHow, type PauseRow } from '@/db/types';
import { localParts, MINUTE_MS } from '@/lib/localTime';
import { emptyParts } from './entries';
import { cycleMs, type PomodoroCfg } from './timerLogic';
import { daySlots, shiftDate } from './timetable';

/*
 * 시간표 = 구간 타임라인(T4, left30-visual.md 4.3a, timer-modes TIMELINE·PAUSE·BREAK).
 *
 *  entry + pause + pomodoro ──buildColumn──▶ 블록(그날 0시부터 분), 계획 상자
 *
 *  - 알림 답(타이머 아닌 기록)이 같은 항목으로 맞닿아 이어지면 한 덩어리. 출처가 다르면(알림 답 → 타이머) 따로.
 *  - 멈춤: 1분 미만은 없는 셈, 1~5분은 블록 안 옅은 구간, 5분 이상(또는 지금 멈춤 중)은 빈 틈 + 앞뒤 조각을 점선으로 잇고
 *    뒤 조각에는 이름을 쓰지 않는다. 뽀모도로 휴식도 옅은 구간(BREAK A).
 *  - 15분 미만 블록은 이름 없이(D28). 진행 중 블록은 지금까지 자란다.
 *  - 계획 상자: 기록이 없는 곳에만, 15분 미만으로 남는 조각은 그리지 않는다(D27).
 */

const TIMERS = new Set<string>(TIMER_HOWS);
const SOFT_MIN_MS = MINUTE_MS;
const GAP_MIN_MS = 5 * MINUTE_MS;
const NAME_MIN = 15;
const PLAN_MIN = 15;
export const DAY_MIN = 24 * 60;

type Span = [number, number];

export type TimelineEntry = {
  id: string;
  name: string; // 항목 이름
  item_id: string;
  root_id: string; // 카테고리 항목(세부 항목이면 부모)
  how: EntryHow;
  start_at: number;
  end_at: number | null;
  planned_end_at: number | null; // 타이머·뽀모도로의 정한 끝(eng 6)
  pauses: Pick<PauseRow, 'start_at' | 'end_at'>[];
  pomodoro: PomodoroCfg | null;
};

export type TimelineBlock = {
  key: string;
  entryIds: string[];
  itemId: string;
  name: string;
  how: EntryHow;
  timer: boolean;
  from: number; // 그날 0시부터 분(소수 가능)
  to: number;
  soft: Span[]; // 옅게 칠할 구간(같은 분 단위)
  showName: boolean;
  running: boolean; // 진행 중 세션의 마지막 조각
  linked: boolean; // 같은 세션의 앞 조각과 점선으로 잇는다
  startAt: number; // 이 조각의 실제 시각(UTC 밀리초)
  endAt: number;
};

export type TimelinePlan = { from: number; to: number; label: string };
export type TimelineColumn = { blocks: TimelineBlock[]; plans: TimelinePlan[] };

// 현지 날짜의 시작·끝(UTC 밀리초). 서머타임 날은 23·25시간.
export function dayBounds(date: string, tz: string): Span {
  return [Date.parse(daySlots(date, tz)[0]), Date.parse(daySlots(shiftDate(date, 1), tz)[0])];
}

// 세션이 흐른 시간 offset(멈춘 시간 뺀 값)을 벽시계 시각으로.
function activeToWall(start: number, pauses: Span[], offset: number): number {
  let wall = start + offset;
  for (const [s, e] of pauses) {
    if (s < wall) wall += e - s;
    else break;
  }
  return wall;
}

/*
 * 한 세션의 집중·멈춤·뽀모도로 휴식을 벽시계 구간으로(eng 6 R30). 큰 숫자·바닥 줄·정지 줄·홈 막대·고정 알림·
 * 시간표가 모두 이것 하나를 쓴다.
 *
 *   start ──집중──┬─멈춤─┬──집중──┬─뽀모도로 휴식─┬─집중── end
 *   end   = min(끝 또는 지금, 정한 끝). 정한 끝은 열린 멈춤이면 멈춘 만큼 뒤로(재개할 때 미는 것과 같다, 정정 1).
 *           정한 끝이 없으면(스톱워치·알림 답) 상한 없음(정정 7). 끝에 닿은 뒤 시간은 어디에도 넣지 않는다.
 *   focus = [start, end] − 멈춤 − 뽀모도로 휴식. 멈춤과 휴식은 겹칠 수 있다(휴식 중 멈춤).
 */
export type StudyInput = Pick<TimelineEntry, 'start_at' | 'end_at' | 'planned_end_at' | 'pauses' | 'pomodoro'>;
export type StudySpans = { end: number; focus: Span[]; pauses: Span[]; breaks: Span[] };

export function studySpans(e: StudyInput, now: number): StudySpans {
  const open = e.end_at === null ? e.pauses.find((p) => p.end_at === null) : undefined;
  const cap =
    e.planned_end_at === null || e.planned_end_at === undefined
      ? Infinity
      : e.planned_end_at + (open ? Math.max(0, now - open.start_at) : 0);
  const end = Math.max(e.start_at, Math.min(e.end_at ?? now, cap));
  const pauses = e.pauses
    .map((p): Span => [Math.max(p.start_at, e.start_at), Math.min(p.end_at ?? now, end)])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  const breaks: Span[] = [];
  if (e.pomodoro) {
    const focusMs = e.pomodoro.focus_min * MINUTE_MS;
    const cycle = cycleMs(e.pomodoro);
    for (let i = 0; i < e.pomodoro.rounds; i++) {
      const a = activeToWall(e.start_at, pauses, i * cycle + focusMs);
      const b = activeToWall(e.start_at, pauses, (i + 1) * cycle);
      if (a > end) break; // 휴식이 막 시작된 순간(a == end)도 휴식 단계로 본다(길이 0)
      breaks.push([a, Math.min(b, end)]);
    }
  }
  return { end, focus: emptyParts([e.start_at, end], [...pauses, ...breaks]), pauses, breaks };
}

// 휴식 = 멈춤 ∪ 뽀모도로 휴식(겹침 없이). 끝난 세션은 마지막 집중 뒤 휴식을 뺀다(S7·S10: 휴식 = 공부와 공부 사이).
export function restSpans(sp: StudySpans, ended: boolean): Span[] {
  let rest = mergeSpans([...sp.pauses, ...sp.breaks]);
  if (ended) {
    const lastFocus = sp.focus.length > 0 ? sp.focus[sp.focus.length - 1][1] : -Infinity;
    rest = rest.map(([a, b]): Span => [a, Math.min(b, lastFocus)]).filter(([a, b]) => b > a);
  }
  return rest;
}

export function mergeSpans(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

// 구간들 중 [day) 안의 길이 합(밀리초).
export function msIn(spans: Span[], day: Span = [-Infinity, Infinity]): number {
  return spans.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, day[1]) - Math.max(a, day[0])), 0);
}

// 한 세션의 조각들(벽시계 시각). 5분 이상 멈춤에서 끊고, 옅은 구간(1~5분 멈춤, 뽀모도로 휴식)을 붙인다.
export function sessionPieces(e: TimelineEntry, now: number): { span: Span; soft: Span[] }[] {
  const sp = studySpans(e, now);
  const open = e.end_at === null && e.pauses.some((p) => p.end_at === null);
  // 지금 멈춤 중인 구간은 길이와 상관없이 틈(멈춘 시각까지만 그린다).
  const cuts = sp.pauses.filter(([s, t], i) => t - s >= GAP_MIN_MS || (open && i === sp.pauses.length - 1 && t === sp.end));
  const soft = [
    ...sp.pauses.filter(([s, t]) => t - s >= SOFT_MIN_MS && t - s < GAP_MIN_MS && !cuts.some((c) => c[0] === s)),
    ...sp.breaks,
  ];
  return emptyParts([e.start_at, sp.end], cuts).map((span) => ({
    span,
    soft: soft
      .map(([s, t]): Span => [Math.max(s, span[0]), Math.min(t, span[1])])
      .filter(([s, t]) => t > s)
      .sort((a, b) => a[0] - b[0]),
  }));
}

export function buildColumn(p: {
  day: Span;
  tz: string;
  now: number;
  entries: TimelineEntry[];
  plans?: { start: number; end: number; label: string }[];
}): TimelineColumn {
  const [dayStart, dayEnd] = p.day;
  // 현지 시각 자리(분). 정시 눈금과 맞도록 경과 시간이 아니라 현지 시:분을 쓴다(서머타임 날에도 09:00은 09:00 자리).
  const toMin = (t: number) =>
    t >= dayEnd ? DAY_MIN : t <= dayStart ? 0 : localParts(new Date(t), p.tz).minuteOfDay + (t % MINUTE_MS) / MINUTE_MS;
  const raw: TimelineBlock[] = [];
  for (const e of [...p.entries].sort((a, b) => a.start_at - b.start_at)) {
    const pieces = sessionPieces(e, p.now);
    pieces.forEach(({ span, soft }, i) => {
      const s = Math.max(span[0], dayStart);
      const t = Math.min(span[1], dayEnd);
      if (t <= s || toMin(t) <= toMin(s)) return;
      raw.push({
        key: `${e.id}:${i}`,
        entryIds: [e.id],
        itemId: e.item_id,
        name: e.name,
        how: e.how,
        timer: TIMERS.has(e.how),
        from: toMin(s),
        to: toMin(t),
        soft: soft.map(([a, b]): Span => [toMin(Math.max(a, s)), toMin(Math.min(b, t))]).filter(([a, b]) => b > a),
        showName: i === 0,
        running: e.end_at === null && i === pieces.length - 1,
        linked: i > 0,
        startAt: s,
        endAt: t,
      });
    });
  }
  // 알림 답이 같은 항목으로 맞닿으면 한 덩어리.
  const blocks: TimelineBlock[] = [];
  for (const b of raw) {
    const prev = blocks[blocks.length - 1];
    if (prev && !prev.timer && !b.timer && prev.itemId === b.itemId && prev.endAt === b.startAt) {
      prev.to = b.to;
      prev.endAt = b.endAt;
      prev.entryIds.push(...b.entryIds);
      continue;
    }
    blocks.push(b);
  }
  const out = blocks.map((b) => ({ ...b, showName: b.showName && b.to - b.from >= NAME_MIN }));

  const taken = out.map((b): Span => [b.startAt, b.endAt]);
  const plans: TimelinePlan[] = [];
  for (const pl of p.plans ?? []) {
    for (const [s, t] of emptyParts([Math.max(pl.start, dayStart), Math.min(pl.end, dayEnd)], taken)) {
      if (t - s >= PLAN_MIN * MINUTE_MS && toMin(t) > toMin(s)) plans.push({ from: toMin(s), to: toMin(t), label: pl.label });
    }
  }
  return { blocks: out, plans };
}

// 그날 [day) 안의 집중 분(멈춤·뽀모도로 휴식 뺌, CEO 4 S3). 알림 답은 그 길이 그대로. 진행 중은 지금까지.
export function activeMinutesIn(e: TimelineEntry, day: Span, now: number): number {
  return msIn(studySpans(e, now).focus, day) / MINUTE_MS;
}

// 누른 자리(그날 0시부터 분)에 있는 블록. 없으면 null(빈 곳).
export function blockAt(column: TimelineColumn, minute: number): TimelineBlock | null {
  return column.blocks.find((b) => b.from <= minute && minute < b.to) ?? null;
}

// 시간표 점선 계획 상자 이름(D27): "계획 TOEIC". 항목 이름이 없으면 옛 제목.
export function planLabel(b: { name: string; title: string | null }): string {
  return `계획 ${b.name || b.title || ''}`.trim();
}

type EntryJoin = {
  id: string;
  item_id: string;
  root_id: string;
  name: string;
  how: EntryHow;
  start_at: number;
  end_at: number | null;
  planned_end_at: number | null;
};

// [from, to)와 겹치는 지우지 않은 기록과 그 멈춤·뽀모도로 설정.
// 멈춤·뽀모도로는 같은 범위 조건의 하위 질의로 읽는다(id를 '?'로 나열하면 한 달치에서 SQLite 변수 한도에 걸릴 수 있음, eng 7 R45).
const IN_RANGE = `SELECT id FROM entry WHERE deleted = 0 AND start_at < ? AND (end_at IS NULL OR end_at > ?)`;

export async function loadTimelineEntries(db: Db, from: number, to: number): Promise<TimelineEntry[]> {
  const rows = await db.all<EntryJoin>(
    `SELECT e.id, e.item_id, COALESCE(i.parent_id, i.id) AS root_id, i.name, e.how, e.start_at, e.end_at, e.planned_end_at
     FROM entry e JOIN item i ON i.id = e.item_id
     WHERE e.deleted = 0 AND e.start_at < ? AND (e.end_at IS NULL OR e.end_at > ?)
     ORDER BY e.start_at`,
    [to, from],
  );
  if (rows.length === 0) return [];
  const pauses = await db.all<PauseRow>(`SELECT * FROM pause WHERE entry_id IN (${IN_RANGE})`, [to, from]);
  const pomos = await db.all<PomodoroCfg & { entry_id: string }>(
    `SELECT entry_id, focus_min, break_min, rounds FROM pomodoro WHERE entry_id IN (${IN_RANGE})`,
    [to, from],
  );
  const pausesOf = new Map<string, PauseRow[]>();
  for (const p of pauses) {
    const list = pausesOf.get(p.entry_id);
    if (list) list.push(p);
    else pausesOf.set(p.entry_id, [p]);
  }
  const pomoOf = new Map(pomos.map((x) => [x.entry_id, x]));
  return rows.map((r) => {
    const cfg = pomoOf.get(r.id);
    return {
      ...r,
      pauses: pausesOf.get(r.id) ?? [],
      pomodoro: cfg ? { focus_min: cfg.focus_min, break_min: cfg.break_min, rounds: cfg.rounds } : null,
    };
  });
}
