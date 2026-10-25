import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Worker task submissions now carry the worker's inspection note and the
 * farmer's review decision. The field is jsonb so the review payload can grow
 * without another schema change.
 */
export class AddTaskCompletionReport1792760000000
  implements MigrationInterface
{
  name = "AddTaskCompletionReport1792760000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tasks" ADD COLUMN IF NOT EXISTS "completion_report" jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tasks" DROP COLUMN IF EXISTS "completion_report"`,
    );
  }
}
