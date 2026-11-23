import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Smart crop planning: reference tables, plots, soil tests, plans, timeline
 * versions, audit events, progress and crop history.
 *
 * Additive. Existing crops rows and their timelines are untouched; crops gets
 * a nullable plan_id and a wider season column. Backfill: one "Main farm"
 * plot per farmer, and harvested crops copied to crop_history as 'legacy'.
 */
export class CreateCropPlanningTables1792960000000 implements MigrationInterface {
  name = "CreateCropPlanningTables1792960000000";

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE "ref_dataset" (
        "version" character varying(40) NOT NULL PRIMARY KEY,
        "loaded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "counts" jsonb NOT NULL DEFAULT '{}'::jsonb
      )`);
    await q.query(`
      CREATE TABLE "ref_crops" (
        "id" character varying(60) NOT NULL PRIMARY KEY,
        "name" text NOT NULL,
        "aliases" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "family" text,
        "nitrogen_fixing" boolean,
        "duration_min" integer,
        "duration_max" integer,
        "water_need_min" integer,
        "water_need_max" integer,
        "drought_sensitivity" text,
        "stages" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "fao_name" text,
        "notes" text,
        "sources" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "dataset_version" character varying(40) NOT NULL
      )`);
    await q.query(`
      CREATE TABLE "ref_crop_calendars" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "crop_id" character varying(60) NOT NULL REFERENCES "ref_crops"("id") ON DELETE CASCADE,
        "level" character varying(20) NOT NULL,
        "state" text,
        "districts" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "exclude_districts" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "season" text NOT NULL,
        "sow_start" character varying(5) NOT NULL,
        "sow_end" character varying(5) NOT NULL,
        "duration_text" text,
        "water_regime" character varying(20),
        "variety" text,
        "provisional" boolean NOT NULL DEFAULT false,
        "note" text,
        "source_title" text NOT NULL,
        "source_url" text NOT NULL,
        "verified_on" character varying(10) NOT NULL,
        "dataset_version" character varying(40) NOT NULL
      )`);
    await q.query(`CREATE INDEX "IDX_ref_crop_calendars_crop" ON "ref_crop_calendars" ("crop_id")`);
    await q.query(`
      CREATE TABLE "ref_rotation_rules" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "kind" character varying(30) NOT NULL,
        "family" text,
        "effect" character varying(20) NOT NULL,
        "min_gap_years" integer,
        "reason" text NOT NULL,
        "provisional" boolean NOT NULL DEFAULT false,
        "source_title" text NOT NULL,
        "source_url" text NOT NULL,
        "dataset_version" character varying(40) NOT NULL
      )`);
    await q.query(`
      CREATE TABLE "ref_soil_ranges" (
        "parameter" character varying(30) NOT NULL PRIMARY KEY,
        "unit" text NOT NULL,
        "low_below" double precision,
        "high_above" double precision,
        "classes" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "note" text,
        "source_title" text NOT NULL,
        "source_url" text NOT NULL,
        "dataset_version" character varying(40) NOT NULL
      )`);
    await q.query(`
      CREATE TABLE "ref_cultivation_costs" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "crop_id" character varying(60) NOT NULL REFERENCES "ref_crops"("id") ON DELETE CASCADE,
        "state" text,
        "cost_year" character varying(20) NOT NULL,
        "per_hectare" double precision NOT NULL,
        "components" jsonb,
        "source_title" text NOT NULL,
        "source_url" text NOT NULL,
        "dataset_version" character varying(40) NOT NULL
      )`);

    await q.query(`
      CREATE TABLE "farm_plots" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "name" text NOT NULL,
        "area" numeric(12,2),
        "area_unit" character varying(20) NOT NULL DEFAULT 'Acres',
        "soil_type" text,
        "irrigation" text,
        "is_default" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX "IDX_farm_plots_farmer" ON "farm_plots" ("farmer_id")`);
    await q.query(`
      CREATE TABLE "soil_tests" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "plot_id" integer NOT NULL REFERENCES "farm_plots"("id") ON DELETE CASCADE,
        "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "tested_on" character varying(10) NOT NULL,
        "lab" text,
        "method" text,
        "ph" double precision,
        "organic_carbon" double precision,
        "nitrogen" double precision,
        "phosphorus" double precision,
        "potassium" double precision,
        "units" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "micronutrients" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX "IDX_soil_tests_plot_date" ON "soil_tests" ("plot_id", "tested_on")`);
    await q.query(`
      CREATE TABLE "crop_plans" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "plot_id" integer NOT NULL REFERENCES "farm_plots"("id"),
        "supervisor_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
        "ref_crop_id" character varying(60) NOT NULL,
        "crop_name" text NOT NULL,
        "variety" text,
        "season" text NOT NULL,
        "season_verified" boolean NOT NULL DEFAULT false,
        "sowing_date" character varying(10) NOT NULL,
        "area" numeric(12,2) NOT NULL,
        "area_unit" character varying(20) NOT NULL DEFAULT 'Acres',
        "budget" numeric(14,2) NOT NULL,
        "status" character varying(30) NOT NULL DEFAULT 'draft',
        "assessment" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "overrides" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "needs_verification" boolean NOT NULL DEFAULT false,
        "dataset_version" character varying(40) NOT NULL,
        "current_version_id" integer,
        "accepted_version_id" integer,
        "crop_id" integer REFERENCES "crops"("id") ON DELETE SET NULL,
        "harvest_date" character varying(10),
        "actual_yield" double precision,
        "yield_unit" character varying(20),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX "IDX_crop_plans_farmer_status" ON "crop_plans" ("farmer_id", "status")`);
    await q.query(`CREATE INDEX "IDX_crop_plans_supervisor_status" ON "crop_plans" ("supervisor_id", "status")`);
    await q.query(`
      CREATE TABLE "crop_plan_versions" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "plan_id" integer NOT NULL REFERENCES "crop_plans"("id") ON DELETE CASCADE,
        "version_no" integer NOT NULL,
        "kind" character varying(20) NOT NULL,
        "activities" jsonb NOT NULL,
        "author_id" integer,
        "author_role" character varying(30),
        "comment" text,
        "dataset_version" character varying(40) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_crop_plan_versions_no" UNIQUE ("plan_id", "version_no")
      )`);
    await q.query(`
      CREATE TABLE "crop_plan_events" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "plan_id" integer NOT NULL REFERENCES "crop_plans"("id") ON DELETE CASCADE,
        "from_status" character varying(30),
        "to_status" character varying(30) NOT NULL,
        "action" character varying(40) NOT NULL,
        "actor_id" integer,
        "actor_role" character varying(30),
        "message" text,
        "activity_ids" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "version_id" integer,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX "IDX_crop_plan_events_plan" ON "crop_plan_events" ("plan_id")`);
    await q.query(`
      CREATE TABLE "crop_plan_progress" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "plan_id" integer NOT NULL REFERENCES "crop_plans"("id") ON DELETE CASCADE,
        "activity_id" character varying(60) NOT NULL,
        "actual_start" character varying(10),
        "actual_end" character varying(10),
        "actual_cost" double precision,
        "completed_at" TIMESTAMP WITH TIME ZONE,
        "note" text,
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_crop_plan_progress_activity" UNIQUE ("plan_id", "activity_id")
      )`);
    await q.query(`
      CREATE TABLE "crop_history" (
        "id" SERIAL NOT NULL PRIMARY KEY,
        "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "plot_id" integer REFERENCES "farm_plots"("id") ON DELETE SET NULL,
        "plan_id" integer UNIQUE REFERENCES "crop_plans"("id") ON DELETE SET NULL,
        "legacy_crop_id" integer UNIQUE,
        "ref_crop_id" character varying(60),
        "crop_name" text NOT NULL,
        "family" text,
        "variety" text,
        "season" text,
        "sowing_date" character varying(10),
        "harvest_date" character varying(10),
        "area" double precision,
        "actual_cost" double precision,
        "actual_yield" double precision,
        "yield_unit" character varying(20),
        "soil_test_id" integer,
        "source" character varying(20) NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'completed',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
      )`);
    await q.query(`CREATE INDEX "IDX_crop_history_plot" ON "crop_history" ("plot_id")`);
    await q.query(`CREATE INDEX "IDX_crop_history_farmer" ON "crop_history" ("farmer_id")`);

    // Existing crops: link to a plan, and room for regional season names.
    await q.query(`ALTER TABLE "crops" ADD COLUMN "plan_id" integer`);
    await q.query(`ALTER TABLE "crops" ALTER COLUMN "season" TYPE character varying(60)`);

    // Backfill: one default plot per farmer, from the saved farm profile.
    await q.query(`
      INSERT INTO "farm_plots" ("farmer_id", "name", "area", "area_unit", "soil_type", "irrigation", "is_default")
      SELECT u."id",
             'Main farm',
             NULLIF(substring(COALESCE(u."farmer_profile"->>'farmArea', '') from '^[0-9]+(?:\\.[0-9]+)?'), '')::numeric,
             COALESCE(NULLIF(u."farmer_profile"->>'farmAreaUnit', ''), 'Acres'),
             NULLIF(u."farmer_profile"->>'soilType', ''),
             NULLIF(u."farmer_profile"->>'irrigationSource', ''),
             true
        FROM "users" u
       WHERE u."role" = 'Farmer'`);
    // Backfill: harvested crops become legacy history, so rotation checks can use them.
    await q.query(`
      INSERT INTO "crop_history" ("farmer_id", "plot_id", "legacy_crop_id", "crop_name", "variety", "season",
                                  "sowing_date", "harvest_date", "area", "source", "status")
      SELECT c."created_by", p."id", c."id", c."name", c."variety", c."season",
             left(c."sowing_date", 10), left(c."harvest_date", 10), c."area", 'legacy', 'completed'
        FROM "crops" c
        JOIN "users" u ON u."id" = c."created_by" AND u."role" = 'Farmer'
        LEFT JOIN "farm_plots" p ON p."farmer_id" = c."created_by" AND p."is_default"
       WHERE c."status" = 'harvested'`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "crops" DROP COLUMN "plan_id"`);
    // Season names longer than 20 characters are cut, so the old type fits again.
    await q.query(`UPDATE "crops" SET "season" = left("season", 20) WHERE length("season") > 20`);
    await q.query(`ALTER TABLE "crops" ALTER COLUMN "season" TYPE character varying(20)`);
    for (const table of [
      "crop_history",
      "crop_plan_progress",
      "crop_plan_events",
      "crop_plan_versions",
      "crop_plans",
      "soil_tests",
      "farm_plots",
      "ref_cultivation_costs",
      "ref_soil_ranges",
      "ref_rotation_rules",
      "ref_crop_calendars",
      "ref_crops",
      "ref_dataset",
    ]) {
      await q.query(`DROP TABLE "${table}"`);
    }
  }
}
