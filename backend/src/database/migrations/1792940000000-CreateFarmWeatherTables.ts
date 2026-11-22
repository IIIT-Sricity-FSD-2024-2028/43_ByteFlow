import { MigrationInterface, QueryRunner } from "typeorm";

/** Farm coordinates and supervisor-issued weather warnings. Additive only. */
export class CreateFarmWeatherTables1792940000000 implements MigrationInterface {
  name = "CreateFarmWeatherTables1792940000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "farm_locations" (
        "farmer_id" integer NOT NULL,
        "latitude" double precision NOT NULL,
        "longitude" double precision NOT NULL,
        "precision" character varying(20) NOT NULL,
        "address_key" text NOT NULL,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        PRIMARY KEY ("farmer_id"),
        FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "weather_warnings" (
        "id" SERIAL NOT NULL,
        "farmer_id" integer NOT NULL,
        "supervisor_id" integer NOT NULL,
        "supervisor_name" text NOT NULL,
        "hazard_type" character varying(30) NOT NULL,
        "severity" character varying(20) NOT NULL,
        "title" text NOT NULL,
        "message" text NOT NULL,
        "valid_until" TIMESTAMP WITH TIME ZONE NOT NULL,
        "acknowledged_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        PRIMARY KEY ("id"),
        FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE,
        FOREIGN KEY ("supervisor_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_weather_warnings_farmer_valid"
          ON "weather_warnings" ("farmer_id", "valid_until")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "weather_warnings"`);
    await queryRunner.query(`DROP TABLE "farm_locations"`);
  }
}
