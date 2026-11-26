import type { Category, Db } from '@/db/types';
import { getSetting, logEvent, savePlan, setSetting } from '@/db/records';
import { localParts } from '@/lib/localTime';
import { uuidv4 } from '@/lib/uuid';
import { planRowsOn, shiftDate } from './todoLogic';

/*
 * 아침 계획 제안(재출시 설계 E1). 각 local_date의 첫 앱 진입이 15시 이전이면 한 번 띄운다.
 *   [어제와 동일]: 어제 plan 복사. 어제 plan이 없으면 어제 실제 기록(entry, inferred 제외)으로 옛 6칸 목표를 만든다:
 *   일 → 업무, 공부(와 그 아래 항목) → 자기개발, 쉼 → 휴식, 운동 → 운동, 식사·이동·기타는 뺌(eng 4 R17). T9(R11)가 바꾼다.
 *   [새로 짜기]: 총량 스테퍼 시트(D11).
 * 어제 plan도 없고 어제 기록이 240분(8칸) 미만이면 제안 없이 바로 새로 짜기. 오늘 계획이 이미 있으면 띄우지 않는다.
 */

export const MORNING_CUTOFF_MIN = 15 * 60;
const MIN_ACTUAL_MIN = 8 * 30;
// 어제 실제 → 옛 6칸(맨 위 항목 기준). 없는 항목은 뺀다.
const OLD_CATEGORY: Record<string, Category> = { work: 'work', focus: 'self_dev', rest: 'rest', exercise: 'exercise' };
const OFFERED_KEY = 'morning_offered_date';

export type Targets = Partial<Record<Category, number>>;
export type MorningOffer =
  | { kind: 'suggest'; date: string; targets: Targets; source: 'yesterday_plan' | 'yesterday_actual' }
  | { kind: 'new'; date: string };

// 오늘 처음 열었을 때 한 번만 판단한다(띄우지 않는 경우도 그날은 다시 보지 않는다).
export async function takeMorningOffer(db: Db, now: Date, tz: string): Promise<MorningOffer | null> {
  const { date, minuteOfDay } = localParts(now, tz);
  if ((await getSetting<string>(db, OFFERED_KEY)) === date) return null;
  await setSetting(db, OFFERED_KEY, date);
  if (minuteOfDay >= MORNING_CUTOFF_MIN) return null;
  if ((await planRowsOn(db, date)).length > 0) return null;

  const yesterday = shiftDate(date, -1);
  const plan = (await planRowsOn(db, yesterday)).filter((r) => r.target_minutes > 0);
  if (plan.length > 0) {
    return {
      kind: 'suggest',
      date,
      targets: Object.fromEntries(plan.map((r) => [r.category, r.target_minutes])),
      source: 'yesterday_plan',
    };
  }
  const rows = await db.all<{ root_id: string; start_at: number; end_at: number; tz: string }>(
    `SELECT COALESCE(i.parent_id, i.id) AS root_id, e.start_at, e.end_at, e.tz
     FROM entry e JOIN item i ON i.id = e.item_id
     WHERE e.deleted = 0 AND e.end_at IS NOT NULL AND e.how != 'inferred' AND e.start_at >= ? AND e.start_at < ?`,
    [now.getTime() - 3 * 86400_000, now.getTime()],
  );
  const mine = rows.filter((r) => localParts(new Date(r.start_at), r.tz).date === yesterday);
  const minutes = new Map<Category, number>();
  let total = 0;
  for (const r of mine) {
    const m = (r.end_at - r.start_at) / 60_000;
    total += m;
    const c = OLD_CATEGORY[r.root_id];
    if (c) minutes.set(c, (minutes.get(c) ?? 0) + m);
  }
  if (total < MIN_ACTUAL_MIN) return { kind: 'new', date };
  const targets: Targets = {};
  for (const [c, m] of minutes) {
    const rounded = Math.round(m / 5) * 5;
    if (rounded > 0) targets[c] = rounded;
  }
  return { kind: 'suggest', date, targets, source: 'yesterday_actual' };
}

export async function acceptSame(db: Db, offer: Extract<MorningOffer, { kind: 'suggest' }>, now: Date): Promise<void> {
  await savePlan(db, offer.date, offer.targets, now.toISOString());
  await logEvent(db, {
    id: uuidv4(),
    type: 'plan_set',
    ts: now.toISOString(),
    props: { local_date: offer.date, mode: 'same_as_yesterday', source: offer.source },
  });
}
