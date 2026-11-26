import type { Db } from '@/db/types';
import { getSetting, setSetting } from '@/db/records';
import { singleFlight } from '@/lib/singleFlight';
import {
  desiredSchedule,
  EXPIRY_CONTENT,
  normalizePause,
  normalizeQuiet,
  PAUSE_KEY,
  pingContent,
  contextKind,
  continueLabel,
  CONTINUE_CATEGORY,
  parseContext,
  type Pause,
  type Quiet,
  type ScheduleBlock,
  type ScheduleTimer,
} from './plan';
import { continueCandidate } from '@/record/entries';
import { coverUntil, readRunning, signalBody, timerSignals } from '@/record/timerLogic';
import { SLOT_MS } from '@/lib/localTime';

export { PAUSE_KEY };

/*
 * 알림 예약 재계산(R5).
 *
 *  [미예약] --앱 진입/기록/방해금지 변경--> [재계산 중(single-flight)] --차이 반영--> [예약됨(N일)]
 *  [예약됨] --만료 전날--> [안내 알림] --앱 진입--> [재계산 중]
 *  [예약됨] --권한 회수--> [권한 없음: 배너] --권한 복구--> [재계산 중]
 *  불가능: [재계산 중] → [재계산 중]  (진행 중 요청은 끝난 뒤 1회로 합친다)
 *
 * 전부 지우고 다시 걸지 않는다. scheduled_slot(우리가 건 예약 기록)과 비교해 바뀐 칸만 취소·추가한다.
 * 이미 지난 칸의 행은 남겨 둔다(ping_scheduled 소급 기록에 쓴다).
 *
 * 예외(구현 D4): 앱 프로세스가 새로 시작된 뒤 첫 재계산은 rearm으로 원하는 예약을 같은 id로 전부 다시 건다.
 * Android는 강제 종료 시 앱의 알람을 모두 지우는데, expo의 예약 목록에는 그대로 남아 앱이 알 수 없기 때문이다.
 * 같은 id로 덮어쓰므로 중복이나 빈 구간은 생기지 않는다.
 */

export const QUIET_KEY = 'quiet';

// 방해금지 목록을 읽는다. 예전 한 개짜리 형식도 목록으로 바꿔 돌려준다.
export async function readQuiet(db: Db): Promise<Quiet> {
  return normalizeQuiet(await getSetting<unknown>(db, QUIET_KEY));
}

// 알림 일시 중지 값(구현 D25). 없거나 잘못된 값이면 null.
export async function readPause(db: Db): Promise<Pause | null> {
  return normalizePause(await getSetting<unknown>(db, PAUSE_KEY));
}
export const EXPIRY_ID = 'expiry';
const EXPIRY_KEY = 'expiry_at';
// 우리가 건 블록 끝 알림: { [blockId]: "fireAt|body" }. 칸 알림의 scheduled_slot과 같은 역할이다.
const BLOCK_ENDS_KEY = 'scheduled_block_ends';

export function blockEndId(blockId: string): string {
  return `block:${blockId}`;
}

// 끝 알림을 걸 블록: 지우지 않았고 아직 진행 중이거나 예정된 블록.
export async function readScheduleBlocks(db: Db, at: Date): Promise<ScheduleBlock[]> {
  const rows = await db.all<{ id: string; name: string; title: string | null; start_at: number; end_at: number }>(
    `SELECT b.id, i.name, b.title, b.start_at, b.end_at FROM block b JOIN item i ON i.id = b.item_id
      WHERE b.deleted = 0 AND b.state IN ('planned', 'active') AND b.end_at > ?
      ORDER BY b.start_at`,
    [at.getTime()],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name || r.title || '',
    startAt: new Date(r.start_at).toISOString(),
    endAt: new Date(r.end_at).toISOString(),
  }));
}

// 우리가 건 타이머 신호: { [key]: "fireAt|body" }. 블록 끝 알림과 같은 방식으로 바뀐 것만 고친다.
const SIGNALS_KEY = 'scheduled_timer_signals';

export function signalId(key: string): string {
  return `timer:${key}`;
}

// 진행 중 타이머를 예약 계산에 넘길 모양으로 읽는다(T3).
export async function readScheduleTimer(db: Db, at: Date): Promise<ScheduleTimer | null> {
  const r = await readRunning(db);
  if (!r) return null;
  const item = await db.first<{ name: string }>('SELECT name FROM item WHERE id = ?', [r.entry.item_id]);
  return {
    startAt: r.entry.start_at,
    coverUntil: coverUntil(r),
    signals: timerSignals(r, at.getTime()).map((s) => ({
      key: s.key,
      fireAt: new Date(s.fireAt).toISOString(),
      body: signalBody(s, item?.name ?? '', r.pomodoro),
    })),
  };
}

export interface Notifier {
  hasPermission(): Promise<boolean>;
  schedule(
    id: string,
    fireAt: Date,
    content: { title: string; body: string; data: Record<string, string>; categoryIdentifier?: string },
  ): Promise<void>;
  cancel(id: string): Promise<void>;
  // 버튼 묶음 'continue'의 글자를 바꿔 등록한다(R19). 실패하면 던진다.
  setContinueButton(title: string): Promise<void>;
}

export type RescheduleResult =
  | { status: 'no_permission' }
  | { status: 'ok'; days: number; added: number; cancelled: number };

type ScheduledRow = { slot_start: string; notification_id: string; text_kind: string };

export function pingId(slotStart: string): string {
  return `slot:${slotStart}`;
}

export function createScheduler(opts: {
  db: Db;
  notifier: Notifier;
  getTz: () => string;
  now?: () => Date;
}) {
  const { db, notifier } = opts;
  const now = opts.now ?? (() => new Date());

  async function reconcile(rearm: boolean): Promise<RescheduleResult> {
    if (!(await notifier.hasPermission())) return { status: 'no_permission' };

    const at = now();
    const quiet = await readQuiet(db);
    const pause = await readPause(db);
    const blocks = await readScheduleBlocks(db, at);
    const timer = await readScheduleTimer(db, at);
    const desired = desiredSchedule({ now: at, tz: opts.getTz(), quiet, pause, blocks, timer });
    // 다음 칸 하나에 맥락 문구·[그대로 계속 · 항목](기록 시트와 같은 후보).
    if (desired.pings.length > 0) {
      desired.pings[0].textKind = contextKind(await continueCandidate(db, desired.pings[0].slotStart));
    }

    // 아직 울리지 않은 예약만 비교한다.
    const existing = await db.all<ScheduledRow>(
      'SELECT slot_start, notification_id, text_kind FROM scheduled_slot WHERE slot_start > ?',
      [new Date(at.getTime() - SLOT_MS).toISOString()],
    );
    const want = new Map(desired.pings.map((p) => [p.slotStart, p]));
    const have = new Map(existing.map((r) => [r.slot_start, r]));

    let cancelled = 0;
    for (const row of existing) {
      const p = want.get(row.slot_start);
      if (p && p.textKind === row.text_kind) continue;
      await notifier.cancel(row.notification_id);
      await db.run('DELETE FROM scheduled_slot WHERE slot_start = ?', [row.slot_start]);
      cancelled++;
    }

    let added = 0;
    for (const p of desired.pings) {
      const row = have.get(p.slotStart);
      if (!rearm && row && row.text_kind === p.textKind) continue;
      const id = pingId(p.slotStart);
      // 옛 알림 취소(위) → 버튼 글자 등록 → 예약 순서(R19). 등록이 실패하면 버튼 없이 기본 문구로 걸고
      // text_kind를 'default'로 남겨 다음 재계산에서 다시 건다(R25).
      let textKind = p.textKind;
      const ctx = parseContext(textKind);
      if (ctx) {
        try {
          await notifier.setContinueButton(continueLabel(ctx.name));
        } catch (e) {
          console.warn('continue button register failed', e);
          textKind = 'default';
        }
      }
      const button = textKind === p.textKind ? ctx : null;
      await notifier.schedule(id, new Date(p.fireAt), {
        ...pingContent(textKind),
        data: button
          ? { kind: 'ping', slotStart: p.slotStart, item: button.item_id }
          : { kind: 'ping', slotStart: p.slotStart },
        ...(button ? { categoryIdentifier: CONTINUE_CATEGORY } : {}),
      });
      await db.run(
        `INSERT OR REPLACE INTO scheduled_slot (slot_start, notification_id, scheduled_at, text_kind)
         VALUES (?, ?, ?, ?)`,
        [p.slotStart, id, at.toISOString(), textKind],
      );
      added++;
    }

    // 블록 끝 알림. 바뀐 것만 취소·추가하고 rearm이면 전부 다시 건다.
    const prevEnds = (await getSetting<Record<string, string>>(db, BLOCK_ENDS_KEY)) ?? {};
    const nextEnds: Record<string, string> = {};
    for (const e of desired.blockEnds) nextEnds[e.blockId] = `${e.fireAt}|${e.body}`;
    for (const id of Object.keys(prevEnds)) {
      if (nextEnds[id] === prevEnds[id]) continue;
      await notifier.cancel(blockEndId(id));
      cancelled++;
    }
    for (const e of desired.blockEnds) {
      if (!rearm && prevEnds[e.blockId] === nextEnds[e.blockId]) continue;
      await notifier.schedule(blockEndId(e.blockId), new Date(e.fireAt), {
        title: 'LEFT30',
        body: e.body,
        data: { kind: 'block_end', blockId: e.blockId },
      });
      added++;
    }
    await setSetting(db, BLOCK_ENDS_KEY, nextEnds);

    // 타이머 신호(뽀모도로 단계·타이머 끝). 일시정지·재개·정지로 바뀌면 바뀐 것만 다시 건다.
    const prevSignals = (await getSetting<Record<string, string>>(db, SIGNALS_KEY)) ?? {};
    const nextSignals: Record<string, string> = {};
    for (const g of desired.signals) nextSignals[g.key] = `${g.fireAt}|${g.body}`;
    for (const key of Object.keys(prevSignals)) {
      if (nextSignals[key] === prevSignals[key]) continue;
      await notifier.cancel(signalId(key));
      cancelled++;
    }
    for (const g of desired.signals) {
      if (!rearm && prevSignals[g.key] === nextSignals[g.key]) continue;
      await notifier.schedule(signalId(g.key), new Date(g.fireAt), {
        title: 'LEFT30',
        body: g.body,
        data: { kind: 'timer_signal', key: g.key },
      });
      added++;
    }
    await setSetting(db, SIGNALS_KEY, nextSignals);

    // 만료 안내는 예약이 연장될 때마다 뒤로 민다.
    const prevExpiry = await getSetting<string>(db, EXPIRY_KEY);
    if (rearm || prevExpiry !== desired.expiryAt) {
      // 같은 id로 예약하면 덮어쓰므로, 안내를 없앨 때만 취소한다.
      if (prevExpiry && !desired.expiryAt) await notifier.cancel(EXPIRY_ID);
      if (desired.expiryAt) {
        await notifier.schedule(EXPIRY_ID, new Date(desired.expiryAt), {
          ...EXPIRY_CONTENT,
          data: { kind: 'expiry' },
        });
      }
      await setSetting(db, EXPIRY_KEY, desired.expiryAt);
    }

    return { status: 'ok', days: desired.days, added, cancelled };
  }

  // 재계산은 하나의 single-flight로만 돈다. rearm은 "다음 실행에서 전부 다시 걸기" 표시만 남긴다.
  let rearmPending = false;
  const run = singleFlight(async () => {
    const rearm = rearmPending;
    rearmPending = false;
    let done = false;
    try {
      const result = await reconcile(rearm);
      // 권한이 없어 못 걸었으면 다음 실행에서 다시 시도한다.
      done = result.status === 'ok';
      return result;
    } finally {
      // 예외(알림 API·DB 실패)로 중간에 멈춰도 다음 실행에서 전부 다시 건다.
      if (rearm && !done) rearmPending = true;
    }
  });

  return {
    reschedule: run,
    rearm: () => {
      rearmPending = true;
      return run();
    },
  };
}
