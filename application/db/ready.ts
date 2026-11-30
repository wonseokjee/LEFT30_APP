import type { Db } from './types';
import { openAppDb } from './expoDb';
import { initDb, type InitResult } from './migrate';
import { MIGRATIONS } from './schema';

/*
 * 마이그레이션까지 끝난 앱 DB를 JS 실행 하나에서 한 번만 만든다(2026-11-30 /review).
 * 앱 부팅(bootRuntime)과 알림 버튼 백그라운드 작업(backgroundDb)이 같은 순간 따로 initDb를 부르면
 * 둘 다 user_version을 옛 값으로 읽고 같은 마이그레이션을 두 번 돌려 "table already exists"로 부팅이 실패할 수 있었다.
 * 실패하면 약속을 버려 다음 호출이 다시 시도한다.
 */
let ready: Promise<{ db: Db; result: InitResult }> | null = null;

export function openReadyDb(): Promise<{ db: Db; result: InitResult }> {
  ready ??= (async () => {
    const db = await openAppDb();
    const result = await initDb(db, MIGRATIONS);
    if (!result.ok) ready = null;
    return { db, result };
  })().catch((e: unknown) => {
    ready = null;
    throw e;
  });
  return ready;
}
