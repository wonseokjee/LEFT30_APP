import { MigrationInterface, QueryRunner } from 'typeorm';

// event 기본 키를 id에서 (user_id, id)로(2026-11-30 /review).
// 다른 사용자가 같은 이벤트 id를 보내면(로그인 전 'local' 열쇠로 만든 칸 이벤트 등) accepted로 답하고도 버려지던 것을 막는다.
export class EventUserKey1796011200000 implements MigrationInterface {
  name = 'EventUserKey1796011200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "event" DROP CONSTRAINT "event_pkey"`);
    await queryRunner.query(
      `ALTER TABLE "event" ADD CONSTRAINT "event_pkey" PRIMARY KEY ("user_id", "id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // 되돌리면 사용자 사이에 겹친 id 중 하나만 남긴다.
    await queryRunner.query(`
      DELETE FROM "event" a USING "event" b
      WHERE a."id" = b."id" AND a."user_id" > b."user_id"`);
    await queryRunner.query(`ALTER TABLE "event" DROP CONSTRAINT "event_pkey"`);
    await queryRunner.query(
      `ALTER TABLE "event" ADD CONSTRAINT "event_pkey" PRIMARY KEY ("id")`,
    );
  }
}
