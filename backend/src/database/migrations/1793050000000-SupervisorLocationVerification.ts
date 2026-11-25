import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Supervisor location at verification time.
 *
 * The current position already lives on `users.workplace_*` (added by
 * SupervisorGeographicDiscovery / SupervisorWorkplaceAddress). This migration
 * adds the two pieces the verification workflow needs:
 *
 *   users.workplace_accuracy_m        GPS accuracy in metres, captured with the
 *                                     point. Never invented; NULL for manual
 *                                     points and for every pre-existing row.
 *   verification_submissions.workplace  An immutable snapshot of the location
 *                                     that a given submission version was
 *                                     reviewed against. The current location can
 *                                     be edited later; the evidence cannot.
 *
 * No coordinates are backfilled. A supervisor without a saved workplace keeps
 * NULL coordinates, stays out of nearby discovery, and is surfaced as needing
 * location completion. Existing verified supervisors are not downgraded.
 */
export class SupervisorLocationVerification1793050000000
  implements MigrationInterface
{
  name = "SupervisorLocationVerification1793050000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "workplace_accuracy_m" numeric(8,1)
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_users_workplace_accuracy'
        ) THEN
          ALTER TABLE "users"
            ADD CONSTRAINT "CHK_users_workplace_accuracy"
            CHECK (
              "workplace_accuracy_m" IS NULL
              OR ("workplace_accuracy_m" >= 0 AND "workplace_accuracy_m" <= 100000)
            );
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_users_workplace_source'
        ) THEN
          ALTER TABLE "users"
            ADD CONSTRAINT "CHK_users_workplace_source"
            CHECK (
              "workplace_source" IS NULL
              OR "workplace_source" IN ('GPS', 'MANUAL', 'LEGACY')
            );
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "verification_submissions"
      ADD COLUMN IF NOT EXISTS "workplace" jsonb
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "verification_submissions" DROP COLUMN IF EXISTS "workplace"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_workplace_source"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "CHK_users_workplace_accuracy"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "workplace_accuracy_m"`,
    );
  }
}
