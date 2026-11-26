import type { Db } from '@/db/types';
import { getSetting, logEvent, setSetting } from '@/db/records';
import { localParts, MINUTE_MS } from '@/lib/localTime';
import { uuidv4 } from '@/lib/uuid';
import { goalsOn, hasGoals, writeAll } from './goals';
import { dayBounds, loadTimelineEntries, msIn, studySpans } from './timeline';
import { isTimerStudy } from './timerHome';
import { shiftDate } from './todoLogic';

/*
 * 아침 계획 제안(재출시 설계 E1, T9 eng 3 R11). 각 local_date의 첫 앱 진입이 15시 이전이면 한 번 띄운다.
 *   [어제와 동일]: 어제 목표 줄을 같은 순서로 복사. 어제 목표가 없으면 어제 실제로 목표를 만든다:
 *     어제 타이머 공부(공부와 공부 아래 항목, 목표 줄과 같은 규칙)를 항목별로 합쳐 5분 단위로 반올림,
 *     5분 미만 항목은 빼고, 합이 240분(옛 8칸) 이상일 때만. 순서는 많이 한 순(같으면 id 순).
 *   [새로 짜기]: 할 일 탭에서 목표 추가 시트(D4).
 * 오늘 목표가 이미 있으면 띄우지 않는다.
 */

export const MORNING_CUTOFF_MIN = 15 * 60;
const MIN_ACTUAL_MIN = 240;
const OFFERED_KEY = 'morning_offered_date';

export type OfferGoal = { item_id: string; name: string; target_minutes: number };
export type MorningOffer =
  | { kind: 'suggest'; date: string; goals: OfferGoal[]; source: 'yesterday_plan' | 'yesterday_actual' }
  | { kind: 'new'; date: string };

// 오늘 처음 열었을 때 한 번만 판단한다(띄우지 않는 경우도 그날은 다시 보지 않는다).
export async function takeMorningOffer(db: Db, now: Date, tz: string): Promise<MorningOffer | null> {
  const { date, minuteOfDay } = localParts(now, tz);
  if ((await getSetting<string>(db, OFFERED_KEY)) === date) return null;
  await setSetting(db, OFFERED_KEY, date);
  if (minuteOfDay >= MORNING_CUTOFF_MIN) return null;
  if (await hasGoals(db, date)) return null;

  const yesterday = shiftDate(date, -1);
  const plan = await goalsOn(db, yesterday);
  if (plan.length > 0) {
    return {
      kind: 'suggest',
      date,
      goals: plan.map((g) => ({ item_id: g.item_id, name: g.name, target_minutes: g.target_minutes })),
      source: 'yesterday_plan',
    };
  }
  const goals = await yesterdayActual(db, yesterday, tz, now.getTime());
  return goals ? { kind: 'suggest', date, goals, source: 'yesterday_actual' } : { kind: 'new', date };
}

async function yesterdayActual(db: Db, date: string, tz: string, now: number): Promise<OfferGoal[] | null> {
  const day = dayBounds(date, tz);
  const ms = new Map<string, { name: string; ms: number }>();
  for (const e of await loadTimelineEntries(db, day[0], day[1])) {
    if (!isTimerStudy(e)) continue;
    const cur = ms.get(e.item_id) ?? { name: e.name, ms: 0 };
    cur.ms += msIn(studySpans(e, now).focus, day);
    ms.set(e.item_id, cur);
  }
  const goals = [...ms.entries()]
    .map(([item_id, v]) => ({ item_id, name: v.name, target_minutes: Math.round(v.ms / MINUTE_MS / 5) * 5 }))
    .filter((g) => g.target_minutes >= 5)
    .sort((a, b) => b.target_minutes - a.target_minutes || (a.item_id < b.item_id ? -1 : 1));
  const total = goals.reduce((s, g) => s + g.target_minutes, 0);
  return total >= MIN_ACTUAL_MIN ? goals : null;
}

export async function acceptSame(db: Db, offer: Extract<MorningOffer, { kind: 'suggest' }>, now: Date): Promise<void> {
  // 공부 줄은 읽을 때 맨 아래로 가므로 여기서는 제안 순서대로 자리를 준다.
  await writeAll(
    db,
    offer.date,
    offer.goals.map((g, i) => ({ item_id: g.item_id, target_minutes: g.target_minutes, position: i })),
    now.getTime(),
  );
  await logEvent(db, {
    id: uuidv4(),
    type: 'plan_set',
    ts: now.toISOString(),
    props: { local_date: offer.date, mode: 'same_as_yesterday', source: offer.source, count: offer.goals.length },
  });
}
