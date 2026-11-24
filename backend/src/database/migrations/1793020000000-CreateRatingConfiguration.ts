import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Phase 6/11: singleton rating configuration (id = 1).
 * Values are seeded lazily with the documented defaults by RatingConfigService,
 * so this migration only needs to create the table and the single row.
 */
export class CreateRatingConfiguration1793020000000 implements MigrationInterface {
  name = "CreateRatingConfiguration1793020000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rating_configuration" (
        "id" integer NOT NULL DEFAULT 1,
        "initial_rating" numeric(12,2) NOT NULL DEFAULT '1000',
        "min_rating" numeric(12,2) NOT NULL DEFAULT '0',
        "max_rating" numeric(12,2) NOT NULL DEFAULT '2000',
        "warning_threshold" numeric(12,2) NOT NULL DEFAULT '800',
        "severe_threshold" numeric(12,2) NOT NULL DEFAULT '750',
        "supervisor_penalty_amount" numeric(12,2) NOT NULL DEFAULT '500',
        "farmer_penalty_amount" numeric(12,2) NOT NULL DEFAULT '300',
        "worker_penalty_amount" numeric(12,2) NOT NULL DEFAULT '200',
        "penalty_enabled" boolean NOT NULL DEFAULT true,
        "recent_weight" numeric(5,4) NOT NULL DEFAULT '0.15',
        "notification_templates" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "parameter_definitions" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "updated_by" integer,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_rating_configuration" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `INSERT INTO "rating_configuration" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "rating_configuration"`);
  }
}
