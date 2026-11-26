import { MigrationInterface, QueryRunner } from "typeorm";

export class TaskStartLocation1793040000000 implements MigrationInterface {
  name = "TaskStartLocation1793040000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tasks"
        ADD COLUMN IF NOT EXISTS "started_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "start_location" jsonb
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "tasks"
        DROP COLUMN IF EXISTS "start_location",
        DROP COLUMN IF EXISTS "started_at"
    `);
  }
}
