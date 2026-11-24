import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Phase 1 of the reciprocal rating system.
 *
 * Creates the four additive rating tables and backfills a 1,000-point profile
 * for every existing Farmer / Supervisor / Worker. Nothing existing is altered.
 *
 * Hand-written on purpose: this repo's TypeORM schema diff is unmanaged (it
 * wants to drop every foreign key), so a generated migration must not be used.
 */
export class CreateRatingsSchema1793010000000 implements MigrationInterface {
  name = "CreateRatingsSchema1793010000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_rating_profiles" (
        "id" SERIAL NOT NULL,
        "user_id" integer NOT NULL,
        "role" character varying(40) NOT NULL,
        "rating_score" numeric(12,2) NOT NULL DEFAULT '1000',
        "initial_score" numeric(12,2) NOT NULL DEFAULT '1000',
        "total_ratings" integer NOT NULL DEFAULT '0',
        "average_evaluation_score" numeric(5,2),
        "total_penalties" integer NOT NULL DEFAULT '0',
        "total_warnings" integer NOT NULL DEFAULT '0',
        "warning_active" boolean NOT NULL DEFAULT false,
        "severe_warning_active" boolean NOT NULL DEFAULT false,
        "last_rating_update" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_rating_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "FK_rating_profiles_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_rating_profiles_user" ON "user_rating_profiles" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_rating_profiles_role" ON "user_rating_profiles" ("role")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_rating_profiles_score" ON "user_rating_profiles" ("rating_score")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rating_evaluations" (
        "id" SERIAL NOT NULL,
        "evaluator_id" integer NOT NULL,
        "evaluated_user_id" integer NOT NULL,
        "evaluator_role" character varying(40) NOT NULL,
        "evaluated_user_role" character varying(40) NOT NULL,
        "evaluation_type" character varying(40) NOT NULL,
        "inspection_id" integer,
        "task_id" integer,
        "parameters" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "parameter_count" integer NOT NULL DEFAULT '0',
        "average_score" numeric(5,2),
        "overall_score" numeric(5,2),
        "status" character varying(20) NOT NULL DEFAULT 'submitted',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rating_evaluations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_rating_eval_evaluator" FOREIGN KEY ("evaluator_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_rating_eval_evaluated" FOREIGN KEY ("evaluated_user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_rating_eval_inspection" FOREIGN KEY ("inspection_id")
          REFERENCES "inspections"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_rating_eval_task" FOREIGN KEY ("task_id")
          REFERENCES "tasks"("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_rating_eval_not_self" CHECK ("evaluator_id" <> "evaluated_user_id"),
        CONSTRAINT "CHK_rating_eval_target" CHECK ("inspection_id" IS NOT NULL OR "task_id" IS NOT NULL),
        CONSTRAINT "CHK_rating_eval_score" CHECK ("average_score" IS NULL OR ("average_score" >= 1 AND "average_score" <= 10))
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_rating_eval_inspection"
         ON "rating_evaluations" ("evaluator_id", "evaluation_type", "inspection_id")
         WHERE "inspection_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_rating_eval_task"
         ON "rating_evaluations" ("evaluator_id", "evaluation_type", "task_id")
         WHERE "task_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_rating_eval_evaluated"
         ON "rating_evaluations" ("evaluated_user_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_rating_eval_type" ON "rating_evaluations" ("evaluation_type")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rating_transactions" (
        "id" SERIAL NOT NULL,
        "user_id" integer NOT NULL,
        "previous_rating" numeric(12,2) NOT NULL,
        "rating_change" numeric(12,2) NOT NULL,
        "new_rating" numeric(12,2) NOT NULL,
        "reason" text,
        "evaluation_id" integer,
        "dedupe_key" character varying(200),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rating_transactions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_rating_txn_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_rating_txn_evaluation" FOREIGN KEY ("evaluation_id")
          REFERENCES "rating_evaluations"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_rating_txn_evaluation"
         ON "rating_transactions" ("evaluation_id") WHERE "evaluation_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_rating_txn_dedupe"
         ON "rating_transactions" ("dedupe_key") WHERE "dedupe_key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_rating_txn_user"
         ON "rating_transactions" ("user_id", "created_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rating_penalties" (
        "id" SERIAL NOT NULL,
        "user_id" integer NOT NULL,
        "amount" numeric(12,2) NOT NULL DEFAULT '0',
        "reason" text,
        "rating_at_penalty" numeric(12,2) NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'assessed',
        "payment_status" character varying(20) NOT NULL DEFAULT 'unpaid',
        "threshold_event_key" character varying(200),
        "notes" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "resolved_by" integer,
        "resolved_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rating_penalties" PRIMARY KEY ("id"),
        CONSTRAINT "FK_rating_penalty_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_rating_penalty_event"
         ON "rating_penalties" ("threshold_event_key")
         WHERE "threshold_event_key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_rating_penalty_user"
         ON "rating_penalties" ("user_id", "status")`,
    );

    // Backfill: every existing rated user starts at 1,000/1,000.
    await queryRunner.query(`
      INSERT INTO "user_rating_profiles" ("user_id", "role", "rating_score", "initial_score")
      SELECT "id", "role", 1000, 1000
      FROM "users"
      WHERE "role" IN ('Farmer', 'Supervisor', 'Worker')
        AND "deleted_at" IS NULL
      ON CONFLICT ("user_id") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "rating_penalties"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rating_transactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "rating_evaluations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_rating_profiles"`);
  }
}
