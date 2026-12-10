import { MigrationInterface, QueryRunner } from 'typeorm';

// State wage rules. Deliberately empty: rates are entered from official sources.
export class WageRules1796950000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE "wage_rules" ("id" SERIAL PRIMARY KEY, "state" varchar(80) NOT NULL, "effective_from" date NOT NULL,
      "minimum_daily_wage" numeric(12,2), "daily_hours" numeric(4,2), "weekly_hours" numeric(5,2), "overtime_multiplier" numeric(4,2),
      "source" varchar(300) NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE UNIQUE INDEX "wage_rule_state_date" ON "wage_rules" (lower("state"), "effective_from")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "wage_rules"`);
  }
}
