import { MigrationInterface, QueryRunner } from 'typeorm';

/*
 * W2 기록 동기화(docs/designs/left30-sync-w2.md 3.2). 앱 SQLite의 entry·item·plan_v3·block(새 모양)을 그대로 받는다.
 * 시각은 앱과 같은 정수 ms(bigint). 지우기 표시(deleted=true)는 키와 client_updated_at만 있어도 되므로
 * 키가 아닌 열은 NULL을 허용하고, 값 검증은 서버 DTO가 deleted=false일 때만 한다(외부 검토 7).
 * 계정을 지우면 user 외래 키로 함께 지워진다.
 */
export class SyncW21796112000000 implements MigrationInterface {
  name = 'SyncW21796112000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "item" (
        "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "id" varchar(64) NOT NULL,
        "parent_id" varchar(64),
        "name" varchar(50),
        "hidden" boolean,
        "deleted" boolean NOT NULL DEFAULT false,
        "client_updated_at" bigint NOT NULL,
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY ("user_id", "id")
      )`);
    await queryRunner.query(`
      CREATE TABLE "entry" (
        "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "id" varchar(64) NOT NULL,
        "item_id" varchar(64),
        "how" varchar(16),
        "start_at" bigint,
        "end_at" bigint,
        "planned_end_at" bigint,
        "tz" varchar(64),
        "note" varchar(1000),
        "pauses" jsonb,
        "pomodoro" jsonb,
        "deleted" boolean NOT NULL DEFAULT false,
        "client_updated_at" bigint NOT NULL,
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY ("user_id", "id")
      )`);
    await queryRunner.query(`
      CREATE TABLE "goal" (
        "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "local_date" date NOT NULL,
        "item_id" varchar(64) NOT NULL,
        "target_minutes" int,
        "position" int,
        "deleted" boolean NOT NULL DEFAULT false,
        "client_updated_at" bigint NOT NULL,
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY ("user_id", "local_date", "item_id")
      )`);
    await queryRunner.query(`
      CREATE TABLE "plan_block" (
        "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
        "id" varchar(64) NOT NULL,
        "item_id" varchar(64),
        "title" varchar(100),
        "start_at" bigint,
        "end_at" bigint,
        "tz" varchar(64),
        "state" varchar(16),
        "ended_how" varchar(16),
        "deleted" boolean NOT NULL DEFAULT false,
        "client_updated_at" bigint NOT NULL,
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY ("user_id", "id")
      )`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "plan_block"`);
    await queryRunner.query(`DROP TABLE "goal"`);
    await queryRunner.query(`DROP TABLE "entry"`);
    await queryRunner.query(`DROP TABLE "item"`);
  }
}
