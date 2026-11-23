import { MigrationInterface, QueryRunner } from "typeorm";

/** Cached SoilGrids topsoil estimates, one per farm (used when a plot has no soil test). */
export class CreateFarmSoilEstimates1792970000000 implements MigrationInterface {
  name = "CreateFarmSoilEstimates1792970000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "farm_soil_estimates" (
        "farmer_id" integer PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
        "latitude" double precision NOT NULL,
        "longitude" double precision NOT NULL,
        "precision" character varying(20) NOT NULL,
        "status" character varying(20) NOT NULL,
        "ph" double precision,
        "organic_carbon" double precision,
        "total_nitrogen" double precision,
        "depth" character varying(20) NOT NULL DEFAULT '0-15cm',
        "error" text,
        "fetched_at" timestamptz NOT NULL
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "farm_soil_estimates"`);
  }
}
