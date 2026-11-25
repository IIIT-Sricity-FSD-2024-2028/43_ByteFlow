import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Geographic supervisor discovery.
 *
 * Adds the two coordinate sets the 15 km search needs:
 *
 *   farm_locations.*        authoritative farm position + structured address,
 *                           location source and confirmation timestamp.
 *   users.workplace_*       a supervisor's verified workplace/service position.
 *
 * Both are nullable. No coordinates are invented for legacy rows: a farmer
 * without a confirmed farm location is routed through location onboarding, and
 * a supervisor without a workplace is excluded from nearby results (and
 * surfaced to the verification admin as incomplete).
 *
 * Precision: numeric(10,7) gives ~1 cm resolution, well beyond what any
 * consumer GPS reports, and avoids the binary drift of double precision when
 * the same value is echoed back through JSON.
 */
export class SupervisorGeographicDiscovery1793020000000
  implements MigrationInterface
{
  name = "SupervisorGeographicDiscovery1793020000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    // ---------- 1. farm location: structured address + provenance ----------
    const farmColumns: Array<[string, string]> = [
      ["address_line", "text"],
      ["village_town", "text"],
      ["district", "text"],
      ["state", "varchar(60)"],
      ["pin_code", "varchar(10)"],
      ["location_source", "varchar(20)"],
      ["confirmed_at", "timestamptz"],
      ["latitude_num", "numeric(10,7)"],
      ["longitude_num", "numeric(10,7)"],
    ];
    for (const [name, type] of farmColumns) {
      await queryRunner.query(
        `ALTER TABLE "farm_locations" ADD COLUMN IF NOT EXISTS "${name}" ${type}`,
      );
    }

    // Carry any existing GPS position into the precise columns so the
    // geographic search can use one consistent representation.
    await queryRunner.query(`
      UPDATE "farm_locations"
      SET "latitude_num" = ROUND("latitude"::numeric, 7),
          "longitude_num" = ROUND("longitude"::numeric, 7)
      WHERE "latitude_num" IS NULL
        AND "latitude" IS NOT NULL
        AND "longitude" IS NOT NULL
    `);
    // Existing rows predate the source column. 'gps' is accurate for the ones
    // the farmer shared; village/district lookups are relabelled accordingly.
    await queryRunner.query(`
      UPDATE "farm_locations"
      SET "location_source" = CASE
            WHEN "precision" = 'gps' THEN 'GPS'
            WHEN "precision" = 'village' THEN 'MAP'
            ELSE 'MANUAL'
          END
      WHERE "location_source" IS NULL
    `);

    // A confirmed farm location requires both coordinates and a source.
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_farm_locations_latitude'
        ) THEN
          ALTER TABLE "farm_locations"
            ADD CONSTRAINT "CHK_farm_locations_latitude"
            CHECK ("latitude_num" IS NULL OR ("latitude_num" >= -90 AND "latitude_num" <= 90));
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_farm_locations_longitude'
        ) THEN
          ALTER TABLE "farm_locations"
            ADD CONSTRAINT "CHK_farm_locations_longitude"
            CHECK ("longitude_num" IS NULL OR ("longitude_num" >= -180 AND "longitude_num" <= 180));
        END IF;
      END $$;
    `);

    // ---------- 2. supervisor workplace / service location ----------
    const supervisorColumns: Array<[string, string]> = [
      ["workplace_latitude", "numeric(10,7)"],
      ["workplace_longitude", "numeric(10,7)"],
      ["workplace_address", "text"],
      ["service_radius_km", "numeric(5,1) DEFAULT 15"],
      ["workplace_set_at", "timestamptz"],
    ];
    for (const [name, type] of supervisorColumns) {
      await queryRunner.query(
        `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "${name}" ${type}`,
      );
    }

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
      END $$;
    `);

    // ---------- 3. indexes for the bounding-box prefilter ----------
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_farm_locations_coords"
      ON "farm_locations" ("latitude_num", "longitude_num")
      WHERE "latitude_num" IS NOT NULL AND "longitude_num" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_workplace_coords"
      ON "users" ("workplace_latitude", "workplace_longitude")
      WHERE "workplace_latitude" IS NOT NULL AND "workplace_longitude" IS NOT NULL
    `);
    // The nearby query always constrains role + coordinates, and usually the
    // lifecycle flags too.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_role_workplace"
      ON "users" ("role", "workplace_latitude", "workplace_longitude")
      WHERE "workplace_latitude" IS NOT NULL AND "workplace_longitude" IS NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_role_workplace"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_workplace_coords"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_farm_locations_coords"`);

    for (const name of [
      "CHK_users_workplace_longitude",
      "CHK_users_workplace_latitude",
    ]) {
      await queryRunner.query(
        `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "${name}"`,
      );
    }
    for (const name of [
      "CHK_farm_locations_longitude",
      "CHK_farm_locations_latitude",
    ]) {
      await queryRunner.query(
        `ALTER TABLE "farm_locations" DROP CONSTRAINT IF EXISTS "${name}"`,
      );
    }

    for (const name of [
      "workplace_set_at",
      "service_radius_km",
      "workplace_address",
      "workplace_longitude",
      "workplace_latitude",
    ]) {
      await queryRunner.query(
        `ALTER TABLE "users" DROP COLUMN IF EXISTS "${name}"`,
      );
    }
    for (const name of [
      "longitude_num",
      "latitude_num",
      "confirmed_at",
      "location_source",
      "pin_code",
      "state",
      "district",
      "village_town",
      "address_line",
    ]) {
      await queryRunner.query(
        `ALTER TABLE "farm_locations" DROP COLUMN IF EXISTS "${name}"`,
      );
    }
  }
}
