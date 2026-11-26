import { MigrationInterface, QueryRunner } from "typeorm";

export class TaskDeadlineUnfinishedIndex1793050000000
  implements MigrationInterface
{
  name = "TaskDeadlineUnfinishedIndex1793050000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_tasks_active_deadline"
        ON "tasks" ("deadline")
        WHERE "status" IN ('pending', 'in-progress') AND "deadline" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tasks_active_deadline"`);
  }
}
