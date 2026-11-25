import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Structured supervisor workplace address.
 *
 * The geographic search only needs a coordinate pair, but a reviewer and a
 * farmer both need to know *where* that pair is. Storing the address as one
 * free-text blob makes the workplace impossible to verify, so the parts the
 * supervisor entered are kept separately, alongside the existing
 * `workplace_address` line.
 *
 * Everything is nullable: no address is invented for a supervisor who has not
 * saved a workplace, and the 15 km search keeps excluding supervisors without
 * coordinates.
 */
export class SupervisorWorkplaceAddress1793030000000 implements MigrationInterface {
  name = "SupervisorWorkplaceAddress1793030000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    const columns: Array<[string, string]> = [
      ["workplace_locality", "text"],
      ["workplace_city", "text"],
      ["workplace_district", "text"],
      ["workplace_state", "varchar(60)"],
      ["workplace_pin", "varchar(10)"],
      ["workplace_source", "varchar(20)"],
      ["workplace_confirmed", "boolean"],
    ];
    for (const [name, type] of columns) {
      await queryRunner.query(
        `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "${name}" ${type}`,
      );
    }

    // A workplace saved before this migration came from the browser's
    // geolocation button unless it was typed in, which the UI cannot now
    // distinguish. Mark the provenance explicitly rather than guessing.
    await queryRunner.query(`
      UPDATE "users"
      SET "workplace_source" = 'LEGACY'
      WHERE "workplace_latitude" IS NOT NULL
        AND "workplace_longitude" IS NOT NULL
        AND "workplace_source" IS NULL
    `);
    await queryRunner.query(`
      UPDATE "users"
      SET "workplace_confirmed" = true
      WHERE "workplace_latitude" IS NOT NULL
        AND "workplace_longitude" IS NOT NULL
        AND "workplace_confirmed" IS NULL
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_users_workplace_latitude'
        ) THEN
          ALTER TABLE "users"
            ADD CONSTRAINT "CHK_users_workplace_latitude"
            CHECK ("workplace_latitude" IS NULL OR ("workplace_latitude" >= -90 AND "workplace_latitude" <= 90));
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_users_workplace_longitude'
        ) THEN
          ALTER TABLE "users"
            ADD CONSTRAINT "CHK_users_workplace_longitude"
            CHECK ("workplace_longitude" IS NULL OR ("workplace_longitude" >= -180 AND "workplace_longitude" <= 180));
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_users_workplace_pin'
        ) THEN
          ALTER TABLE "users"
            ADD CONSTRAINT "CHK_users_workplace_pin"
            CHECK ("workplace_pin" IS NULL OR "workplace_pin" ~ '^[1-9][0-9]{5}$');
        END IF;
      END $$;
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const name of [
      "CHK_users_workplace_latitude",
      "CHK_users_workplace_longitude",
      "CHK_users_workplace_pin",
    ]) {
      await queryRunner.query(
        `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "${name}"`,
      );
    }
    for (const name of [
      "workplace_locality",
      "workplace_city",
      "workplace_district",
      "workplace_state",
      "workplace_pin",
      "workplace_source",
      "workplace_confirmed",
    ]) {
      await queryRunner.query(
        `ALTER TABLE "users" DROP COLUMN IF EXISTS "${name}"`,
      );
    }
  }
}
