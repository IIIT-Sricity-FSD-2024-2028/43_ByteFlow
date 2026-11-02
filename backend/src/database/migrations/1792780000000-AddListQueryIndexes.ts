import { MigrationInterface, QueryRunner } from "typeorm";

/** Indexes backing the server-side list pagination/search filters. */
export class AddListQueryIndexes1792780000000 implements MigrationInterface {
  name = "AddListQueryIndexes1792780000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_tasks_created_at" ON "tasks" ("created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_tasks_status" ON "tasks" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_issues_reporter_created_at" ON "issues" ("reporter_id", "created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_issues_status" ON "issues" ("status")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_issues_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_issues_reporter_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tasks_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tasks_created_at"`);
  }
}
