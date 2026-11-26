import * as SQLite from 'expo-sqlite';
import type { SqlValue } from './types';
import { serialDb } from './serial';

export const DB_NAME = 'left30.db';

/*
 * JS 실행 하나에 연결 하나. 앱 부팅(bootRuntime)과 알림 버튼 백그라운드 작업(notifications/backgroundDb)이 같은
 * 연결을 쓴다. 트랜잭션과 다른 호출의 순서는 serialDb가 맞춘다.
 * - 같은 JS에서 연결을 둘 열면, 백그라운드 작업이 알림을 다시 계산하는 동안 앱을 열 때 부팅의 쓰기가
 *   "database is locked"로 실패했다(2026-11-21 실기기, 고정 알림 [재개] 직후 앱 열기).
 * - useNewConnection: expo-sqlite는 같은 파일을 다시 열면 네이티브 연결을 재사용하는데, 그 연결을 쥔 JS 객체 하나가
 *   수거되면(sharedObjectDidRelease) 연결을 닫아 버린다. 개발 빌드에서 JS가 다시 시작되면 앞 실행의 객체가 수거되며
 *   새 실행의 연결까지 닫혀 부팅이 NullPointerException으로 실패했다(같은 날 실기기).
 * - busy_timeout: 다른 프로세스·연결이 잠깐 잠그면 바로 실패하지 않고 기다린다.
 */
let shared: ReturnType<typeof open> | null = null;
export function openAppDb() {
  shared ??= open().catch((e) => {
    shared = null;
    throw e;
  });
  return shared;
}

async function open() {
  const raw = await SQLite.openDatabaseAsync(DB_NAME, { useNewConnection: true });
  // v3 표의 REFERENCES(항목·기록·멈춤)를 지키게 한다. 연결마다 켜야 하고 트랜잭션 안에서는 바뀌지 않는다.
  await raw.execAsync('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  return serialDb({
    exec: (sql) => raw.execAsync(sql),
    run: async (sql, params: SqlValue[] = []) => {
      const r = await raw.runAsync(sql, params);
      return { changes: r.changes, lastInsertRowId: r.lastInsertRowId };
    },
    all: (sql, params: SqlValue[] = []) => raw.getAllAsync(sql, params),
    first: (sql, params: SqlValue[] = []) => raw.getFirstAsync(sql, params),
  });
}
