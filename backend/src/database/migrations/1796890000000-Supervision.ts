import { MigrationInterface, QueryRunner } from 'typeorm';

export class Supervision1796890000000 implements MigrationInterface {
  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "supervision_agreements" (
      "id" SERIAL PRIMARY KEY,
      "farmer_id" integer NOT NULL REFERENCES "users"("id"),
      "supervisor_id" integer NOT NULL REFERENCES "users"("id"),
      "plan_code" varchar(20) NOT NULL,
      "plan" jsonb NOT NULL,
      "price" numeric(10,2) NOT NULL,
      "status" varchar(20) NOT NULL CHECK ("status" IN ('pending','changes_requested','accepted','rejected','expired','cancelled')),
      "notes" varchar(1000),
      "requested_start_date" date NOT NULL,
      "start_date" date,
      "end_date" date,
      "reason" varchar(1000),
      "revision" integer NOT NULL DEFAULT 1,
      "supersedes_id" integer REFERENCES "supervision_agreements"("id"),
      "expires_at" timestamptz NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "updated_at" timestamptz NOT NULL DEFAULT now())`);
    // One active agreement per farmer, and one open request per farmer, supervisor and plan.
    await q.query(`CREATE UNIQUE INDEX "agreement_one_active" ON "supervision_agreements" ("farmer_id") WHERE "status" = 'accepted'`);
    await q.query(`CREATE UNIQUE INDEX "agreement_one_open" ON "supervision_agreements" ("farmer_id", "supervisor_id", "plan_code") WHERE "status" IN ('pending','changes_requested','accepted')`);
    await q.query(`CREATE INDEX "agreement_supervisor" ON "supervision_agreements" ("supervisor_id", "status")`);
    await q.query(`CREATE TABLE "supervision_events" (
      "id" SERIAL PRIMARY KEY,
      "agreement_id" integer NOT NULL REFERENCES "supervision_agreements"("id") ON DELETE CASCADE,
      "action" varchar(30) NOT NULL,
      "actor_role" varchar(20) NOT NULL,
      "detail" varchar(1000),
      "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "payments" (
      "id" SERIAL PRIMARY KEY,
      "agreement_id" integer NOT NULL REFERENCES "supervision_agreements"("id"),
      "farmer_id" integer NOT NULL REFERENCES "users"("id"),
      "amount" numeric(10,2) NOT NULL,
      "platform_amount" numeric(10,2) NOT NULL,
      "supervisor_amount" numeric(10,2) NOT NULL,
      "status" varchar(12) NOT NULL CHECK ("status" IN ('pending','succeeded','failed','cancelled')),
      "reference" varchar(40) NOT NULL UNIQUE,
      "receipt_number" varchar(30) UNIQUE,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "completed_at" timestamptz)`);
    await q.query(`CREATE UNIQUE INDEX "payment_one_success" ON "payments" ("agreement_id") WHERE "status" = 'succeeded'`);
    await q.query(`CREATE UNIQUE INDEX "payment_one_open" ON "payments" ("agreement_id") WHERE "status" = 'pending'`);
    // Access is now derived from agreements and payments.
    await q.query(`ALTER TABLE "users" DROP COLUMN "farm_access_unlocked"`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "farm_access_unlocked" boolean NOT NULL DEFAULT false`);
    await q.query(`DROP TABLE "payments"`);
    await q.query(`DROP TABLE "supervision_events"`);
    await q.query(`DROP TABLE "supervision_agreements"`);
  }
}
