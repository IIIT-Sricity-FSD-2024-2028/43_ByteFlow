import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * G-20 supervision lifecycle:
 *  - expires_at: a pending request expires 7 days after it was (re)submitted
 *  - change_request / change_requested_at: distinct "request changes" state
 *  - supersedes_id / revision: traceability for Request Again and resubmits
 *  - history: append-only lifecycle log (system + actor + timestamp)
 *
 * Backfill policy (deliberately conservative):
 *  - pending rows created within the last 7 days get created_at + 7 days, so
 *    they keep the remainder of the real window.
 *  - older pending rows (or rows with a missing timestamp) get a fresh 7-day
 *    grace window starting now. They are NOT mass-expired from an invented
 *    historical timestamp; the sweep only expires rows whose new deadline
 *    genuinely passes.
 */
export class AddSupervisionLifecycle1792790000000 implements MigrationInterface {
  name = "AddSupervisionLifecycle1792790000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "supervisions" ADD COLUMN IF NOT EXISTS "expires_at" timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisions" ADD COLUMN IF NOT EXISTS "change_request" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisions" ADD COLUMN IF NOT EXISTS "change_requested_at" timestamptz`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisions" ADD COLUMN IF NOT EXISTS "supersedes_id" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisions" ADD COLUMN IF NOT EXISTS "revision" integer NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisions" ADD COLUMN IF NOT EXISTS "history" jsonb`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_supervisions_pending_expiry"
         ON "supervisions" ("status", "expires_at")
         WHERE "status" = 'pending'`,
    );

    await queryRunner.query(
      `UPDATE "supervisions"
          SET "expires_at" = "created_at" + interval '7 days'
        WHERE "status" = 'pending'
          AND "expires_at" IS NULL
          AND "created_at" > now() - interval '7 days'`,
    );
    await queryRunner.query(
      `UPDATE "supervisions"
          SET "expires_at" = now() + interval '7 days'
        WHERE "status" = 'pending'
          AND "expires_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_supervisions_pending_expiry"`);
    await queryRunner.query(`ALTER TABLE "supervisions" DROP COLUMN IF EXISTS "history"`);
    await queryRunner.query(`ALTER TABLE "supervisions" DROP COLUMN IF EXISTS "revision"`);
    await queryRunner.query(`ALTER TABLE "supervisions" DROP COLUMN IF EXISTS "supersedes_id"`);
    await queryRunner.query(`ALTER TABLE "supervisions" DROP COLUMN IF EXISTS "change_requested_at"`);
    await queryRunner.query(`ALTER TABLE "supervisions" DROP COLUMN IF EXISTS "change_request"`);
    await queryRunner.query(`ALTER TABLE "supervisions" DROP COLUMN IF EXISTS "expires_at"`);
  }
}
