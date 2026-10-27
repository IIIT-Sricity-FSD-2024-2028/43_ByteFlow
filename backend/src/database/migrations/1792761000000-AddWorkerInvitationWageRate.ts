import { MigrationInterface, QueryRunner } from "typeorm";

export class AddWorkerInvitationWageRate1792761000000 implements MigrationInterface {
  name = "AddWorkerInvitationWageRate1792761000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "worker_farmer_requests" ADD COLUMN IF NOT EXISTS "daily_wage_rate" numeric(12,2)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "worker_farmer_requests" DROP COLUMN IF EXISTS "daily_wage_rate"`,
    );
  }
}
