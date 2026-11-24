import { MigrationInterface, QueryRunner } from "typeorm";

/** An issue a worker raises about a task; the task is on hold until the issue is closed. */
export class IssueTaskLink1793000000000 implements MigrationInterface {
  name = "IssueTaskLink1793000000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "issues" ADD COLUMN IF NOT EXISTS "task_id" integer REFERENCES "tasks"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_issues_task" ON "issues" ("task_id") WHERE "task_id" IS NOT NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_issues_task"`);
    await queryRunner.query(`ALTER TABLE "issues" DROP COLUMN IF EXISTS "task_id"`);
  }
}
