import { MigrationInterface, QueryRunner } from 'typeorm';

export class Ratings1796970000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE "rating_evaluations" ("id" SERIAL PRIMARY KEY, "type" varchar(30) NOT NULL, "evaluator_id" integer NOT NULL REFERENCES "users"("id"),
      "evaluated_id" integer NOT NULL REFERENCES "users"("id"), "target_id" integer NOT NULL, "scores" jsonb NOT NULL, "average" numeric(4,2) NOT NULL,
      "comment" varchar(1000), "previous_rating" numeric(7,2) NOT NULL, "new_rating" numeric(7,2) NOT NULL, "created_at" timestamptz NOT NULL DEFAULT now(),
      UNIQUE ("type", "evaluator_id", "evaluated_id", "target_id"))`);
    await q.query(`CREATE TABLE "rating_profiles" ("user_id" integer PRIMARY KEY REFERENCES "users"("id"), "score" numeric(7,2) NOT NULL,
      "total" integer NOT NULL DEFAULT 0, "average" numeric(4,2), "warnings" integer NOT NULL DEFAULT 0)`);
    await q.query(`CREATE TABLE "rating_penalties" ("id" SERIAL PRIMARY KEY, "user_id" integer NOT NULL REFERENCES "users"("id"), "amount" numeric(10,2) NOT NULL,
      "rating_at" numeric(7,2) NOT NULL, "status" varchar(10) NOT NULL DEFAULT 'assessed' CHECK ("status" IN ('assessed','upheld','waived')),
      "review_note" varchar(500), "reviewed_by" integer REFERENCES "users"("id"), "reviewed_at" timestamptz, "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "rating_config" ("id" integer PRIMARY KEY CHECK ("id" = 1), "settings" jsonb NOT NULL)`);
  }

  async down(q: QueryRunner) {
    for (const table of ['rating_config', 'rating_penalties', 'rating_profiles', 'rating_evaluations']) await q.query(`DROP TABLE "${table}"`);
  }
}
