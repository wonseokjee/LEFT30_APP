import * as Notifications from 'expo-notifications';
import type { Db } from '@/db/types';
import { type InitResult } from '@/db/migrate';
import { openReadyDb } from '@/db/ready';
import { noteTz, wipeLocalData } from '@/db/records';
import { backoffMs, createSyncEngine } from '@/sync/engine';
import { createDirtySync } from '@/sync/dirty';
import { createRestore, restorePending } from '@/sync/restore';
import { httpFetcher, httpTransport, secureStoreAuth } from '@/sync/http';
import { createScheduler, readPause, readQuiet } from '@/scheduler/scheduler';
import { ensurePingChannel, expoNotifier } from '@/scheduler/expoNotifier';
import { deviceTz } from '@/lib/localTime';
import { settleBlocks } from '@/record/blockLogic';
import { settleTimer } from '@/record/timerLogic';
import { loadMissedRun } from '@/record/batchLogic';
import { takeMorningOffer } from '@/record/morningPlan';
import { logPingDisplayed, logPingScheduled } from '@/scheduler/pingEvents';
import { useAppStore } from '@/store/appStore';
import { syncOngoing } from '@/notifications/ongoingTask';

// 앱 전체에서 하나만 쓰는 DB·동기화·스케줄러. 앱 시작 시 bootRuntime()으로 만든다.
type Runtime = {
  db: Db;
  sync: ReturnType<typeof createSyncEngine>;
  dirty: ReturnType<typeof createDirtySync>; // W2 기록·항목·목표·블록(/sync2)
  restore: ReturnType<typeof createRestore>; // W2 복원(GET /sync2)
  scheduler: ReturnType<typeof createScheduler>;
};

let runtime: Runtime | null = null;
let failures = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

export async function bootRuntime(): Promise<InitResult> {
  // 백그라운드 작업과 같은 약속을 써서 마이그레이션을 한 번만 돌린다(db/ready.ts)
  const { db, result } = await openReadyDb();
  if (!result.ok) return result;
  runtime = {
    db,
    sync: createSyncEngine({
      db,
      transport: httpTransport,
      auth: secureStoreAuth,
      getTz: deviceTz,
    }),
    dirty: createDirtySync({ db, transport: httpTransport, auth: secureStoreAuth }),
    restore: createRestore({ db, fetcher: httpFetcher, auth: secureStoreAuth }),
    scheduler: createScheduler({ db, notifier: expoNotifier, getTz: deviceTz }),
  };
  await ensurePingChannel();
  return result;
}

export function getRuntime(): Runtime {
  if (!runtime) throw new Error('runtime not booted');
  return runtime;
}

/*
 * 계정이 바뀌는 사이에는 동기화를 멈춘다(2026-11-30 /review).
 * 로그아웃 뒤 남은 큐(앞 사람의 이벤트)가 다음 사람의 토큰으로 서버에 올라가지 않게:
 *   로그아웃·새 로그인 시작 → pauseSync() → 토큰 저장 → afterLogin의 계정 정리(claimAccount) → resumeSync()
 */
let syncPaused = false;

export function pauseSync(): void {
  syncPaused = true;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

export function resumeSync(): void {
  syncPaused = false;
}

// 실패하면 5초부터 두 배씩(최대 10분) 늘려 다시 시도한다. 큐는 버리지 않는다.
export async function syncNow(): Promise<void> {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (syncPaused) return;
  try {
    // 옛 큐(칸·옛 계획·이벤트) 다음에 W2 바뀐 행(sync_dirty)을 보낸다.
    let result = await getRuntime().sync.requestSync();
    if (result.status === 'done') result = await getRuntime().dirty.requestSync();
    if (result.status === 'needs_login') {
      useAppStore.getState().setNeedsLogin(true);
      return;
    }
    if (result.status === 'done') {
      failures = 0;
      useAppStore.getState().setNeedsLogin(false);
      return;
    }
  } catch (e) {
    console.warn('sync failed', e);
  }
  failures++;
  retryTimer = setTimeout(() => void syncNow(), backoffMs(failures));
}

// 프로세스가 새로 시작된 뒤 첫 재계산은 전부 다시 건다(구현 D4: 강제 종료로 지워진 알람 복구).
let coldStart = true;

export async function rescheduleNow(): Promise<void> {
  try {
    const { scheduler } = getRuntime();
    if (coldStart) {
      coldStart = false;
      await scheduler.rearm();
    } else {
      await scheduler.reschedule();
    }
  } catch (e) {
    console.warn('reschedule failed', e);
  }
}

// 정확한 알람 권한을 켜고 돌아왔을 때(D14). 이미 걸린 알람은 부정확한 채로 남아 있어 전부 다시 건다.
export async function rearmNow(): Promise<void> {
  try {
    await getRuntime().scheduler.rearm();
  } catch (e) {
    console.warn('rearm failed', e);
  }
}

// 블록 상태를 시각에 맞게 옮기고, 답을 기다리는 블록이 있으면 끝 시트를 연다.
export async function settleBlocksNow(): Promise<void> {
  if (!runtime) return;
  try {
    const { endSheet } = await settleBlocks(runtime.db, new Date());
    const store = useAppStore.getState();
    store.bumpBlocks();
    if (endSheet && !store.sheetSlot) store.openBlockSheet(endSheet);
  } catch (e) {
    console.warn('settle blocks failed', e);
  }
}

// 시간이 지난 타이머 세션 정리(뽀모도로 마지막 바퀴 끝, 타이머 끝 뒤 30분 무응답).
// 타이머가 정한 끝에 닿았으면 끝 시트를 연다(칸 기록 시트가 먼저).
export async function settleTimerNow(): Promise<{ endSheet: string | null }> {
  if (!runtime) return { endSheet: null };
  try {
    const { endSheet, ended } = await settleTimer(runtime.db, Date.now());
    const store = useAppStore.getState();
    if (ended) {
      store.bumpBlocks();
      await syncOngoing(runtime.db);
      await rescheduleNow();
    }
    if (endSheet && !store.sheetSlot) store.openTimerSheet(endSheet);
    else if (!endSheet && store.sheetTimer) store.closeTimerSheet();
    return { endSheet };
  } catch (e) {
    console.warn('settle timer failed', e);
    return { endSheet: null };
  }
}

// 그날 첫 진입이 15시 이전이면 아침 계획 제안(E1).
async function offerMorningPlan(): Promise<void> {
  if (!runtime) return;
  try {
    const offer = await takeMorningOffer(runtime.db, new Date(), deviceTz());
    if (offer) useAppStore.getState().openMorningSheet(offer);
  } catch (e) {
    console.warn('morning offer failed', e);
  }
}

// S3 핑 이벤트: 도래한 예약 칸(소급)과 알림창에 남아 있는 30분 알림(표시 관측).
async function notePings(): Promise<void> {
  if (!runtime) return;
  try {
    await logPingScheduled(runtime.db, new Date());
    for (const n of await Notifications.getPresentedNotificationsAsync()) {
      const data = n.request.content.data;
      if (data?.kind === 'ping' && typeof data.slotStart === 'string') {
        await logPingDisplayed(runtime.db, data.slotStart, new Date(n.date || Date.now()));
      }
    }
  } catch (e) {
    console.warn('ping events failed', e);
  }
}

// 블록 정리 뒤: 최근 5시간 안에 연속 빈칸이 있으면 놓친 칸 묶음 시트를 띄운다(UX-3).
export async function offerMissedRun(): Promise<void> {
  if (!runtime) return;
  try {
    const db = runtime.db;
    const run = await loadMissedRun(db, new Date(), deviceTz(), await readQuiet(db), await readPause(db));
    const store = useAppStore.getState();
    if (run) store.openBatchSheet(run);
    else if (store.sheetBatch) store.closeBatchSheet();
  } catch (e) {
    console.warn('missed run failed', e);
  }
}

// 앱 시작, 포그라운드 복귀 때. 시간대 변경 기록 → 블록 정리 → 예약 연장 → 동기화.
export async function onForeground(): Promise<void> {
  if (!runtime) return;
  await noteTz(runtime.db, deviceTz(), new Date());
  await settleBlocksNow();
  await settleTimerNow();
  await syncOngoing(runtime.db);
  await offerMissedRun();
  await offerMorningPlan();
  await notePings();
  await rescheduleNow();
  await syncNow();
  void restoreNow();
}

/*
 * 끝나지 않은 복원(로그인 직후 시작, 끊기면 다음 시작·포그라운드에 이어서, D12)이 있으면 받는다.
 * 다 받으면 화면을 다시 읽고, 합치며 옮긴 행(sync_dirty)을 올린다.
 */
export async function restoreNow(): Promise<void> {
  if (!runtime || syncPaused || !(await restorePending(runtime.db))) return;
  const store = useAppStore.getState();
  store.setRestoring(true);
  try {
    const out = await runtime.restore.requestRestore();
    if (out === 'needs_login') store.setNeedsLogin(true);
    if (out === 'done') {
      store.bumpBlocks();
      await settleTimerNow();
      await rescheduleNow();
      void syncNow();
    }
  } catch (e) {
    console.warn('restore failed', e);
  } finally {
    useAppStore.getState().setRestoring(false);
  }
}

// 블록을 만들거나 바꾼 뒤: 화면 갱신 → 알림 다시 계산 → 동기화.
export async function afterBlockChange(): Promise<void> {
  useAppStore.getState().bumpBlocks();
  await rescheduleNow();
  void syncNow();
}

// 타이머를 시작·일시정지·재개·정지·정지 취소·연장한 뒤: 화면 갱신 → 알림 다시 계산(T3).
// 정지하면 진행 중 세션이 없어져 다음 :00/:30 알림부터 다시 걸린다(G15, CEO CRITICAL "정지 뒤 재예약").
// 타이머 기록은 W2부터 서버로 간다(sync_dirty) → 끝에 동기화(외부 검토 10).
export async function afterTimerChange(): Promise<void> {
  useAppStore.getState().bumpBlocks();
  if (runtime) await syncOngoing(runtime.db);
  await rescheduleNow();
  void syncNow();
}

// 목표·항목처럼 연달아 고치는 화면에서: 잠깐 모았다가 한 번 보낸다.
let soonTimer: ReturnType<typeof setTimeout> | null = null;
export function syncSoon(delayMs = 2_000): void {
  if (soonTimer) clearTimeout(soonTimer);
  soonTimer = setTimeout(() => {
    soonTimer = null;
    void syncNow();
  }, delayMs);
}

// DELETE /me 성공 후: 로컬 데이터 전체와 예약된 알림을 지운다.
export async function clearAfterWithdrawal(): Promise<void> {
  await wipeLocalData(getRuntime().db);
  await Notifications.cancelAllScheduledNotificationsAsync();
}
