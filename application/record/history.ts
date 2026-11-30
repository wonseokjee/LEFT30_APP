import type { Db } from '@/db/types';
import { localParts } from '@/lib/localTime';
import { dayBounds, loadTimelineEntries, mergeSpans, msIn, studySpans, type TimelineEntry } from './timeline';
import { isTimerStudy, studyByItem, todayStudy } from './timerHome';
import { shiftDate } from './timetable';

/*
 * 지난 기록 계산(timer-modes CEO 리뷰 5, 디자인 6 K1~K12, eng 7 R40~R45). 저장은 그대로, 보일 때 entry에서 계산(C1).
 *
 *   loadTimelineEntries(기간 한 번) ─┬─ daySummary(날마다) ─ 숫자 = todayStudy(그날), 막대 = 진함·옅음 구간
 *                                   └─ studyByItem(기간)   ─ 공부 아래 항목별(R42)
 *   날짜별 쪽(R41): 오늘(또는 앞 기록 날)부터 거꾸로 30일, 기록 없는 날이 이어지면 한 줄,
 *                  다음 쪽은 바로 앞 기록 날(끝 시각 기준)로 건너뛴다. 첫 기록 날에서 끝.
 *   기간 통계: 분모 = max(기간 첫날, 첫 기록 날) ~ min(기간 끝, 오늘)(R44), 주 = 월~일.
 */

export type Span = [number, number];
export type BarPart = { kind: 'study' | 'other'; from: number; to: number };

export type DayRow = {
  date: string;
  studyMs: number; // 타이머 공부(S4), 홈과 같은 값
  otherMs: number; // 진함 밖 기록(알림 답 공부·휴식 포함)
  dayMs: number; // 그날 길이(서머타임 23·25시간)
  bar: BarPart[]; // [시작, 끝) 밀리초, 시간 순
  recorded: boolean;
};

export type ListItem = { kind: 'day'; row: DayRow } | { kind: 'empty'; from: string; to: string }; // from ≥ to(최근 → 옛)

export const PAGE_DAYS = 30;

// [a,b)에서 cuts를 뺀 조각들.
function subtract(span: Span, cuts: Span[]): Span[] {
  const out: Span[] = [];
  let cur = span[0];
  for (const [a, b] of mergeSpans(cuts)) {
    if (b <= cur || a >= span[1]) continue;
    if (a > cur) out.push([cur, Math.min(a, span[1])]);
    cur = Math.max(cur, b);
  }
  if (cur < span[1]) out.push([cur, span[1]]);
  return out;
}

function clip(spans: Span[], day: Span): Span[] {
  return spans.map(([a, b]): Span => [Math.max(a, day[0]), Math.min(b, day[1])]).filter(([a, b]) => b > a);
}

// 한 날의 숫자와 막대(K8). 진함 = 타이머 공부의 집중, 옅음 = 나머지 기록(휴식 포함), 겹치면 진함만.
export function daySummary(entries: TimelineEntry[], date: string, tz: string, now: number): DayRow {
  const day = dayBounds(date, tz);
  const study: Span[] = [];
  const all: Span[] = [];
  for (const e of entries) {
    const end = Math.min(e.end_at ?? now, now);
    if (end <= e.start_at) continue;
    all.push([e.start_at, end]);
    if (isTimerStudy(e)) study.push(...studySpans(e, now).focus);
  }
  const dark = clip(mergeSpans(study), day);
  const light = clip(mergeSpans(all).flatMap((s) => subtract(s, dark)), day);
  const bar: BarPart[] = [
    ...dark.map(([from, to]): BarPart => ({ kind: 'study', from, to })),
    ...mergeSpans(light).map(([from, to]): BarPart => ({ kind: 'other', from, to })),
  ].sort((a, b) => a.from - b.from);
  return {
    date,
    studyMs: todayStudy(entries, now, day).focusMs,
    otherMs: msIn(mergeSpans(light)),
    dayMs: day[1] - day[0],
    bar,
    recorded: bar.length > 0,
  };
}

// newest → oldest 날짜의 DayRow. 기간을 한 번 읽는다.
export async function dayRows(db: Db, newest: string, oldest: string, tz: string, now: number): Promise<DayRow[]> {
  const entries = await loadTimelineEntries(db, dayBounds(oldest, tz)[0], dayBounds(newest, tz)[1]);
  const out: DayRow[] = [];
  for (let d = newest; d >= oldest; d = shiftDate(d, -1)) out.push(daySummary(entries, d, tz, now));
  return out;
}

export async function firstRecordDay(db: Db, tz: string): Promise<string | null> {
  const r = await db.first<{ t: number | null }>('SELECT MIN(start_at) AS t FROM entry WHERE deleted = 0');
  return r?.t == null ? null : localParts(new Date(r.t), tz).date;
}

// before(밀리초) 전에 기록이 있던 마지막 날. 자정을 넘긴 기록은 끝 시각으로 본다(eng 7 R41 정정).
export async function previousRecordDay(db: Db, before: number, tz: string, now: number): Promise<string | null> {
  const r = await db.first<{ t: number | null }>(
    'SELECT MAX(MIN(COALESCE(end_at, ?), ?)) AS t FROM entry WHERE deleted = 0 AND start_at < ?',
    [now, before - 1, before],
  );
  return r?.t == null ? null : localParts(new Date(r.t), tz).date;
}

/*
 * 날짜별 한 쪽(R41). start부터 거꾸로 30일(첫 기록 날 아래로는 안 감).
 * 첫 쪽(start = 오늘)은 오늘 줄을 늘 보인다. 쪽 끝의 빈 날들은 다음 기록 날까지의 빈 기간과 한 줄로 합친다.
 * next = 다음 쪽 시작(바로 앞 기록 날), 없으면 null(목록 끝).
 */
export async function loadPage(
  db: Db,
  start: string,
  tz: string,
  now: number,
  first: string | null,
): Promise<{ items: ListItem[]; next: string | null }> {
  const today = localParts(new Date(now), tz).date;
  let oldest = shiftDate(start, -(PAGE_DAYS - 1));
  if (first && oldest < first) oldest = first;
  if (oldest > start) oldest = start;
  const rows = await dayRows(db, start, oldest, tz, now);

  // 이 쪽에서 가장 옛 기록 날(없으면 start). 그 뒤의 빈 날은 다음 빈 기간과 합친다.
  let keep = rows.length - 1;
  while (keep > 0 && !rows[keep].recorded) keep--;
  const items: ListItem[] = [];
  for (let i = 0; i <= keep; i++) {
    const r = rows[i];
    if (r.recorded || (i === 0 && r.date === today)) {
      items.push({ kind: 'day', row: r });
      continue;
    }
    const last = items[items.length - 1];
    if (last?.kind === 'empty') last.to = r.date;
    else items.push({ kind: 'empty', from: r.date, to: r.date });
  }

  const edge = rows[keep].date;
  const prev = first && edge > first ? await previousRecordDay(db, dayBounds(edge, tz)[0], tz, now) : null;
  if (prev && prev < shiftDate(edge, -1)) items.push({ kind: 'empty', from: shiftDate(edge, -1), to: shiftDate(prev, 1) });
  return { items, next: prev };
}

// 그 날이 든 주의 월요일.
export function weekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = 일
  return shiftDate(date, -((wd + 6) % 7));
}

export function monthRange(date: string): { from: string; to: string } {
  const [y, m] = date.split('-').map(Number);
  const from = `${date.slice(0, 7)}-01`;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from, to: `${date.slice(0, 7)}-${String(last).padStart(2, '0')}` };
}

export type CalendarCell = { date: string; studyMs: number | null; enabled: boolean }; // null = 숫자 없음(미래·첫 기록 전)
export type PeriodStats = {
  from: string;
  to: string;
  totalMs: number;
  avgMs: number; // 분모 0이면 0
  studiedDays: number;
  countedDays: number; // R44 분모
  byItem: { itemId: string; name: string; ms: number }[]; // 많은 순
  cells: CalendarCell[]; // from → to
};

// [from, to] 날짜(포함) 통계. first = 첫 기록 날(null이면 기록 없음).
export async function periodStats(
  db: Db,
  from: string,
  to: string,
  tz: string,
  now: number,
  first: string | null,
): Promise<PeriodStats> {
  const today = localParts(new Date(now), tz).date;
  const lo = first && first > from ? first : from;
  const hi = to < today ? to : today;
  const counted = first && lo <= hi ? lo : null;
  const span: Span | null = counted ? [dayBounds(lo, tz)[0], dayBounds(hi, tz)[1]] : null;
  const entries = span ? await loadTimelineEntries(db, span[0], span[1]) : [];
  const cells: CalendarCell[] = [];
  let totalMs = 0;
  let studiedDays = 0;
  let countedDays = 0;
  for (let d = from; d <= to; d = shiftDate(d, 1)) {
    const inRange = counted !== null && d >= lo && d <= hi;
    if (!inRange) {
      cells.push({ date: d, studyMs: null, enabled: false });
      continue;
    }
    const ms = todayStudy(entries, now, dayBounds(d, tz)).focusMs;
    cells.push({ date: d, studyMs: ms, enabled: true });
    totalMs += ms;
    countedDays++;
    if (ms > 0) studiedDays++;
  }
  const names = new Map(entries.map((e) => [e.item_id, e.name]));
  const byItem = [...(span ? studyByItem(entries, now, span) : new Map<string, number>())]
    .map(([itemId, ms]) => ({ itemId, name: names.get(itemId) ?? '', ms }))
    .sort((a, b) => b.ms - a.ms);
  return { from, to, totalMs, avgMs: countedDays ? Math.floor(totalMs / countedDays) : 0, studiedDays, countedDays, byItem, cells };
}

// 기록 시트 이어하기 제안: 어제·오늘 칸만(eng 7 R40, CEO 5 D12).
export function offersContinue(slotStart: string, now: Date, tz: string): boolean {
  const today = localParts(now, tz).date;
  return localParts(new Date(slotStart), tz).date >= shiftDate(today, -1);
}

// ── 화면 글자(디자인 6 K9·K12) ──
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// 오늘·어제는 말로, 나머지는 요일(K12).
function dayWord(date: string, today: string): string {
  if (date === today) return '오늘';
  if (date === shiftDate(today, -1)) return '어제';
  return WEEKDAY[weekdayOf(date)];
}

// '11/27 (오늘)', '11/25 (수)'
export function shortDateLabel(date: string, today: string): string {
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))} (${dayWord(date, today)})`;
}

// '11월 25일 (수)'
export function longDateLabel(date: string, today: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일 (${dayWord(date, today)})`;
}

// 화면 읽기용 '11월 25일 수요일'
export function spokenDate(date: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일 ${WEEKDAY[weekdayOf(date)]}요일`;
}

// '11/20' 또는 '11/1~11/20'(from이 최근)
export function emptyRunLabel(from: string, to: string): string {
  const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
  return from === to ? `${md(from)} 기록 없음` : `${md(to)}~${md(from)} 기록 없음`;
}

// 공부 숫자 h:mm(분 버림). 100시간 넘어도 그대로 '123:45'.
export function hmText(ms: number): string {
  const total = Math.floor(ms / 60_000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
