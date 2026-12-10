import { MigrationInterface, QueryRunner } from 'typeorm';

// Terms end, renewals wait behind the running term, and cancelled paid terms are refunded.
export class Subscriptions1796940000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE "supervision_agreements" ADD "follows_id" integer REFERENCES "supervision_agreements"("id")`);
    await q.query(`ALTER TABLE "supervision_agreements" DROP CONSTRAINT "supervision_agreements_status_check"`);
    await q.query(`ALTER TABLE "supervision_agreements" ADD CONSTRAINT "supervision_agreements_status_check" CHECK ("status" IN ('pending','changes_requested','accepted','rejected','expired','cancelled','ended'))`);
    await q.query(`DROP INDEX "agreement_one_active"`);
    await q.query(`DROP INDEX "agreement_one_open"`);
    // One running agreement and at most one waiting behind it.
    await q.query(`CREATE UNIQUE INDEX "agreement_one_active" ON "supervision_agreements" ("farmer_id") WHERE "status" = 'accepted' AND "follows_id" IS NULL`);
    await q.query(`CREATE UNIQUE INDEX "agreement_one_next" ON "supervision_agreements" ("farmer_id") WHERE "status" = 'accepted' AND "follows_id" IS NOT NULL`);
    await q.query(`CREATE UNIQUE INDEX "agreement_one_open" ON "supervision_agreements" ("farmer_id", "supervisor_id", "plan_code") WHERE "status" IN ('pending','changes_requested')`);
    await q.query(`CREATE TABLE "refunds" ("id" SERIAL PRIMARY KEY, "agreement_id" integer NOT NULL UNIQUE REFERENCES "supervision_agreements"("id"),
      "farmer_id" integer NOT NULL REFERENCES "users"("id"), "amount" numeric(10,2) NOT NULL, "months" integer NOT NULL, "reason" varchar(500) NOT NULL,
      "reference" varchar(40) NOT NULL UNIQUE, "created_at" timestamptz NOT NULL DEFAULT now())`);
    // Accepted requests still unpaid get the full 48 hours from now.
    await q.query(`UPDATE "supervision_agreements" a SET "expires_at" = now() + interval '48 hours' WHERE a."status" = 'accepted'
      AND NOT EXISTS (SELECT 1 FROM "payments" p WHERE p."agreement_id" = a."id" AND p."status" = 'succeeded')`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "refunds"`);
    await q.query(`DROP INDEX "agreement_one_next"`);
    await q.query(`ALTER TABLE "supervision_agreements" DROP COLUMN "follows_id"`);
  }
}
