import type { Db } from '@/db/types';
import { getSetting, logEvent, setSetting } from '@/db/records';
import { localParts } from '@/lib/localTime';
import { uuidv4 } from '@/lib/uuid';
import type { Quiet } from '@/scheduler/plan';
import { loadGoalLines } from './goals';

/*
 * 홈 "오늘 지금까지"(visual 4.3c D37·G19, D16, T9). 줄 = 할 일 목표 줄(공부와 공부 아래 항목, H3).
 * 실제 = 목표 줄과 같은 계산(타이머 공부만, 자기 줄 없으면 공부 줄, R20, 2026-11-26 결정).
 * 목표가 없으면 "오늘 계획 없음 ›" 한 줄(누르면 할 일 탭의 목표 추가 시트, D4).
 */

export type PvaRow = { item: string; name: string; target: number; actual: number }; // 분
export type Pva = { rows: PvaRow[] };

export async function loadPva(db: Db, now: Date, tz: string): Promise<Pva> {
  const date = localParts(now, tz).date;
  const lines = await loadGoalLines(db, date, tz, now.getTime());
  return { rows: lines.map((l) => ({ item: l.item_id, name: l.name, target: l.target_minutes, actual: l.actual_minutes })) };
}

/*
 * S2용 plan_vs_actual_viewed(디자인 리뷰 D5): 그날 저녁 시작 이후 오늘(홈)이 처음 보일 때 하루 1회.
 * 저녁 시작 = 그 요일에 시작해 자정을 넘기는 방해금지(취침)의 시작 시각, 없으면 23:30.
 */
export function eveningStartMin(quiet: Quiet, weekday: number): number {
  const night = quiet.filter((w) => w.startMin > w.endMin && w.days.includes(weekday));
  return night.length > 0 ? Math.min(...night.map((w) => w.startMin)) : 23 * 60 + 30;
}

const VIEWED_KEY = 'pva_viewed_date';

export async function noteHomeViewed(db: Db, now: Date, tz: string, quiet: Quiet): Promise<boolean> {
  const p = localParts(now, tz);
  if (p.minuteOfDay < eveningStartMin(quiet, p.weekday)) return false;
  if ((await getSetting<string>(db, VIEWED_KEY)) === p.date) return false;
  await setSetting(db, VIEWED_KEY, p.date);
  await logEvent(db, {
    id: uuidv4(),
    type: 'plan_vs_actual_viewed',
    ts: now.toISOString(),
    props: { local_date: p.date },
  });
  return true;
}

// 홈 "오늘 지금까지"(visual 4.3c D37·G19): 목표가 있는 줄만, 셋 이상이면 진행률(실제 ÷ 계획)이 높은 두 개, 같으면 실제가 긴 쪽.
// 목표가 하나도 없으면 null("오늘 계획 없음 ›" 한 줄).
export const HOME_BARS_MAX = 2;
export function homeBars(rows: PvaRow[]): PvaRow[] | null {
  const goals = rows.filter((r) => r.target > 0);
  if (goals.length === 0) return null;
  return [...goals]
    .sort((a, b) => b.actual / b.target - a.actual / a.target || b.actual - a.actual)
    .slice(0, HOME_BARS_MAX);
}

// 홈에 "오늘 지금까지"를 보일지(계정 관리 스위치, G19). 기본은 보임.
export const HOME_BARS_KEY = 'home_bars';
