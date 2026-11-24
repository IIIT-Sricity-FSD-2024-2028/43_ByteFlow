import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Open (announced) tasks that the first worker to claim gets, and per-task
 * tips that are added to the worker's next wage payment.
 */
export class TaskAnnouncementsAndTips1792980000000 implements MigrationInterface {
  name = "TaskAnnouncementsAndTips1792980000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tasks"
        ADD COLUMN IF NOT EXISTS "assignment_mode" character varying(10) NOT NULL DEFAULT 'direct',
        ADD COLUMN IF NOT EXISTS "announced_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "claimed_by" integer REFERENCES "users"("id") ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS "claimed_at" timestamptz
    `);
    await queryRunner.query(`
      ALTER TABLE "tasks" ADD CONSTRAINT "CHK_tasks_assignment_mode" CHECK ("assignment_mode" IN ('direct', 'open'))
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_tasks_open_board" ON "tasks" ("created_by")
       WHERE "assignment_mode" = 'open' AND "claimed_by" IS NULL
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "task_tips" (
        "id" SERIAL PRIMARY KEY,
        "task_id" integer NOT NULL UNIQUE REFERENCES "tasks"("id") ON DELETE CASCADE,
        "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "worker_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "amount" numeric(10,2) NOT NULL CHECK ("amount" >= 0 AND "amount" <= 5000),
        "payment_id" integer REFERENCES "worker_payments"("id") ON DELETE SET NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_task_tips_unpaid" ON "task_tips" ("farmer_id", "worker_id") WHERE "payment_id" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "task_tips"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tasks_open_board"`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP CONSTRAINT IF EXISTS "CHK_tasks_assignment_mode"`);
    await queryRunner.query(`
      ALTER TABLE "tasks"
        DROP COLUMN IF EXISTS "claimed_at",
        DROP COLUMN IF EXISTS "claimed_by",
        DROP COLUMN IF EXISTS "announced_at",
        DROP COLUMN IF EXISTS "assignment_mode"
    `);
  }
}
