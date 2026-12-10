import { MigrationInterface, QueryRunner } from 'typeorm';

// Accepted visits create a task that belongs to the supervisor, not to a crop activity.
export class InspectionTasks1796930000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`ALTER TABLE "tasks" ALTER COLUMN "plan_id" DROP NOT NULL, ALTER COLUMN "activity_id" DROP NOT NULL, ALTER COLUMN "mode" TYPE character varying(10), ADD "inspection_request_id" integer`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_tasks_inspection_request" ON "tasks" ("inspection_request_id") WHERE inspection_request_id IS NOT NULL`);
    // Visits accepted before this change get their task too.
    await queryRunner.query(`INSERT INTO "tasks" ("farmer_id", "inspection_request_id", "title", "description", "status", "priority", "deadline", "estimated_hours", "mode")
      SELECT farmer_id, id, 'Farm Inspection', message, 'pending', 'medium', COALESCE(scheduled_date, preferred_date), 0, 'inspection' FROM "visit_requests" WHERE status = 'accepted'`);
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`DELETE FROM "tasks" WHERE "inspection_request_id" IS NOT NULL`);
    await queryRunner.query(`ALTER TABLE "tasks" DROP COLUMN "inspection_request_id", ALTER COLUMN "plan_id" SET NOT NULL, ALTER COLUMN "activity_id" SET NOT NULL, ALTER COLUMN "mode" TYPE character varying(8)`);
  }
}
