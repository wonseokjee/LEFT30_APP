import type { Db } from '@/db/types';
import { openReadyDb } from '@/db/ready';
import { getRuntime } from '@/runtime/appRuntime';

/*
 * 백그라운드 작업(알림 버튼)용 DB. 앱이 떠 있으면 같은 JS에서 돌므로 앱의 런타임을 쓰고(liveRuntime),
 * 앱이 꺼져 있을 때만 따로 연다.
 */
// 앱 부팅과 같은 약속(openReadyDb)을 써서 마이그레이션이 두 번 돌지 않는다. 실패는 남겨 두지 않아 다음에 다시 시도한다.
export async function backgroundDb(): Promise<Db> {
  const { db, result } = await openReadyDb();
  if (!result.ok) throw new Error('db init failed');
  return db;
}

export function liveRuntime() {
  try {
    return getRuntime();
  } catch {
    return null;
  }
}
