import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Repairs databases where TaskAcceptanceDeadline was already recorded as
 * applied before acceptance_status was added to that migration's source.
 */
export class RepairTaskAcceptanceStatus1792930000000
  implements MigrationInterface
{
  name = "RepairTaskAcceptanceStatus1792930000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tasks"
      ADD COLUMN IF NOT EXISTS "acceptance_status" varchar(20)
      NOT NULL DEFAULT 'not-required'
    `);

    // Preserve active response windows recorded by the earlier deadline-only
    // migration. Already-started work is treated as accepted so the repair
    // does not put existing workers back into an acceptance prompt.
    await queryRunner.query(`
      UPDATE "tasks" t
         SET "acceptance_status" = CASE
           WHEN t."status" = 'pending'
             AND EXISTS (
               SELECT 1 FROM "task_workers" tw WHERE tw."task_id" = t."id"
             ) THEN 'awaiting'
           WHEN t."status" <> 'pending'
             AND EXISTS (
               SELECT 1 FROM "task_workers" tw WHERE tw."task_id" = t."id"
             ) THEN 'accepted'
           ELSE 'not-required'
         END
       WHERE t."acceptance_deadline" IS NOT NULL
         AND t."acceptance_status" = 'not-required'
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tasks" DROP COLUMN IF EXISTS "acceptance_status"`,
    );
  }
}
