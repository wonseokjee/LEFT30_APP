import { EntityManager } from 'typeorm';

/*
 * 항목 하나를 SAVEPOINT 안에서 쓴다(2026-11-30 /review). class-validator는 통과했지만 Postgres가 거절하는 값
 * (\u0000, 외래 키, CHECK 등)이 하나 있어도 트랜잭션 전체가 깨져 500이 되지 않게, 그 항목만 rejected로 돌려준다(R3 "항상 200").
 * 옛 /sync와 새 /sync2가 함께 쓴다(W2 eng D7).
 */
export async function writeItem(
  manager: EntityManager,
  write: () => Promise<unknown>,
): Promise<boolean> {
  await manager.query('SAVEPOINT sync_item');
  try {
    await write();
    await manager.query('RELEASE SAVEPOINT sync_item');
    return true;
  } catch (e) {
    await manager.query('ROLLBACK TO SAVEPOINT sync_item');
    console.error(
      'sync item rejected by db:',
      e instanceof Error ? e.message : String(e),
    );
    return false;
  }
}
