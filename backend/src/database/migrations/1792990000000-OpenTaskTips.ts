import { MigrationInterface, QueryRunner } from "typeorm";

/** A tip can be set on an announced task before anyone takes it; the worker is filled in when someone does. */
export class OpenTaskTips1792990000000 implements MigrationInterface {
  name = "OpenTaskTips1792990000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "task_tips" ALTER COLUMN "worker_id" DROP NOT NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "task_tips" WHERE "worker_id" IS NULL`);
    await queryRunner.query(`ALTER TABLE "task_tips" ALTER COLUMN "worker_id" SET NOT NULL`);
  }
}
