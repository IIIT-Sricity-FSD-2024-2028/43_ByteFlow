import { MigrationInterface, QueryRunner } from 'typeorm';

export class Crops1796910000000 implements MigrationInterface {
  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "farm_plots" (
      "id" SERIAL PRIMARY KEY,
      "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "name" varchar(80) NOT NULL,
      "area" numeric(12,2),
      "area_unit" varchar(12) NOT NULL,
      "soil_type" varchar(40),
      "irrigation" varchar(40),
      "is_default" boolean NOT NULL DEFAULT false)`);
    await q.query(`CREATE TABLE "soil_tests" (
      "id" SERIAL PRIMARY KEY,
      "plot_id" integer NOT NULL REFERENCES "farm_plots"("id") ON DELETE CASCADE,
      "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "tested_on" date NOT NULL,
      "lab" varchar(120),
      "ph" numeric(12,2),
      "organic_carbon" numeric(12,2),
      "nitrogen" numeric(12,2),
      "phosphorus" numeric(12,2),
      "potassium" numeric(12,2),
      "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "farm_soil_estimates" (
      "farmer_id" integer PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
      "position" varchar(30) NOT NULL,
      "status" varchar(10) NOT NULL,
      "ph" numeric(12,2),
      "organic_carbon" numeric(12,2),
      "total_nitrogen" numeric(12,2),
      "fetched_at" timestamptz NOT NULL)`);
    await q.query(`CREATE TABLE "crop_plans" (
      "id" SERIAL PRIMARY KEY,
      "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "plot_id" integer NOT NULL REFERENCES "farm_plots"("id"),
      "supervisor_id" integer REFERENCES "users"("id"),
      "ref_crop_id" varchar(60) NOT NULL,
      "crop_name" varchar(80) NOT NULL,
      "variety" varchar(120),
      "season" varchar(30) NOT NULL,
      "sowing_date" date NOT NULL,
      "area" numeric(12,2) NOT NULL,
      "area_unit" varchar(12) NOT NULL,
      "budget" numeric(12,2) NOT NULL,
      "status" varchar(30) NOT NULL,
      "assessment" jsonb NOT NULL,
      "overrides" jsonb NOT NULL DEFAULT '{}',
      "needs_verification" boolean NOT NULL DEFAULT false,
      "current_version_id" integer,
      "accepted_version_id" integer,
      "harvest_date" date,
      "actual_yield" numeric(12,2),
      "yield_unit" varchar(20),
      "dataset_version" varchar(40) NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "crop_plan_versions" (
      "id" SERIAL PRIMARY KEY,
      "plan_id" integer NOT NULL REFERENCES "crop_plans"("id") ON DELETE CASCADE,
      "version_no" integer NOT NULL,
      "kind" varchar(20) NOT NULL,
      "activities" jsonb NOT NULL,
      "author_role" varchar(20) NOT NULL,
      "comment" varchar(2000),
      "created_at" timestamptz NOT NULL DEFAULT now(),
      UNIQUE (plan_id, version_no))`);
    await q.query(`CREATE TABLE "crop_plan_events" (
      "id" SERIAL PRIMARY KEY,
      "plan_id" integer NOT NULL REFERENCES "crop_plans"("id") ON DELETE CASCADE,
      "to_status" varchar(30) NOT NULL,
      "action" varchar(30) NOT NULL,
      "actor_role" varchar(20) NOT NULL,
      "message" varchar(2000),
      "activity_ids" jsonb NOT NULL DEFAULT '[]',
      "version_id" integer,
      "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "crop_plan_progress" (
      "plan_id" integer NOT NULL REFERENCES "crop_plans"("id") ON DELETE CASCADE,
      "activity_id" varchar(60) NOT NULL,
      "actual_start" date,
      "actual_end" date,
      "actual_cost" numeric(12,2),
      "note" varchar(500),
      "completed_at" timestamptz,
      PRIMARY KEY (plan_id, activity_id))`);
    await q.query(`CREATE TABLE "crop_history" (
      "id" SERIAL PRIMARY KEY,
      "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "plot_id" integer NOT NULL,
      "plan_id" integer NOT NULL REFERENCES "crop_plans"("id") ON DELETE CASCADE UNIQUE,
      "crop_name" varchar(80) NOT NULL,
      "family" varchar(60),
      "variety" varchar(120),
      "season" varchar(30) NOT NULL,
      "sowing_date" date NOT NULL,
      "harvest_date" date NOT NULL,
      "area" numeric(12,2) NOT NULL,
      "area_unit" varchar(12) NOT NULL,
      "actual_cost" numeric(12,2),
      "actual_yield" numeric(12,2),
      "yield_unit" varchar(20))`);
    await q.query(`CREATE TABLE "weather_warnings" (
      "id" SERIAL PRIMARY KEY,
      "farmer_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "supervisor_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "supervisor_name" varchar(120) NOT NULL,
      "hazard_type" varchar(30) NOT NULL,
      "severity" varchar(10) NOT NULL,
      "title" varchar(140) NOT NULL,
      "message" varchar(1000) NOT NULL,
      "valid_until" timestamptz NOT NULL,
      "acknowledged_at" timestamptz,
      "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "notifications" (
      "id" SERIAL PRIMARY KEY,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "title" varchar(200) NOT NULL,
      "body" varchar(1000) NOT NULL,
      "link" varchar(200) NOT NULL,
      "dedupe_key" varchar(200),
      "read_at" timestamptz,
      "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE UNIQUE INDEX "farm_plot_main" ON "farm_plots" ("farmer_id") WHERE "is_default"`);
    await q.query(`CREATE INDEX "crop_plan_farmer" ON "crop_plans" ("farmer_id", "status")`);
    await q.query(`CREATE INDEX "crop_plan_supervisor" ON "crop_plans" ("supervisor_id", "status")`);
    await q.query(`CREATE UNIQUE INDEX "notification_once" ON "notifications" ("user_id", "dedupe_key")`);
    await q.query(`CREATE INDEX "notification_user" ON "notifications" ("user_id", "id")`);
  }

  public async down(q: QueryRunner): Promise<void> {
    for (const table of ['notifications', 'weather_warnings', 'crop_history', 'crop_plan_progress', 'crop_plan_events', 'crop_plan_versions', 'crop_plans', 'farm_soil_estimates', 'soil_tests', 'farm_plots']) await q.query(`DROP TABLE "${table}"`);
  }
}
