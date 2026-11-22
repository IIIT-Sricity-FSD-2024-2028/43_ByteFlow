import { MigrationInterface, QueryRunner } from "typeorm";

export class TaskAcceptanceDeadline1792920000000 implements MigrationInterface {
  name = "TaskAcceptanceDeadline1792920000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "acceptance_deadline" timestamptz`,
    );
    await queryRunner.query(`
      ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "acceptance_status" varchar(20) NOT NULL DEFAULT 'not-required'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tasks" DROP COLUMN IF EXISTS "acceptance_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tasks" DROP COLUMN IF EXISTS "acceptance_deadline"`,
    );
  }
}
