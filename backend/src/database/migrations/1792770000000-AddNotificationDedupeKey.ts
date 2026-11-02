import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Idempotency key for notifications: retries of the same business event
 * (double click, queue retry, repeated webhook) must not create duplicates.
 * The key is scoped per recipient.
 */
export class AddNotificationDedupeKey1792770000000
  implements MigrationInterface
{
  name = "AddNotificationDedupeKey1792770000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "dedupe_key" varchar(200)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_notifications_user_dedupe"
       ON "notifications" ("user_id", "dedupe_key")
       WHERE "dedupe_key" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notifications_user_dedupe"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP COLUMN IF EXISTS "dedupe_key"`,
    );
  }
}
