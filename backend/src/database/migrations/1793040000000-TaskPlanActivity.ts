import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A farmer's task must belong to a crop plan activity.
 *
 * Before this column the only crop-plan association was an optional `crop_id`
 * that the API never validated, so a farmer could POST any title straight to a
 * worker's schedule. `plan_activity_id` records which activity of the accepted
 * timeline the task executes, so the service can verify the activity really
 * exists in that plan version.
 */
export class TaskPlanActivity1793040000000 implements MigrationInterface {
  name = "TaskPlanActivity1793040000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "plan_activity_id" character varying(60)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_tasks_plan_activity" ON "tasks" ("crop_id", "plan_activity_id") WHERE "plan_activity_id" IS NOT NULL`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tasks_plan_activity"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN IF EXISTS "plan_activity_id"`);
  }
}
