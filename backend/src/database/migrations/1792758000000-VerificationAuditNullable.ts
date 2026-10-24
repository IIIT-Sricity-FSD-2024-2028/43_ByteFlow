import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Supervisor-level approval/rejection actions may not have a verification
 * record (a supervisor can be approved without uploading documents), so the
 * audit row's verification_id must be nullable.
 */
export class VerificationAuditNullable1792758000000
  implements MigrationInterface
{
  name = "VerificationAuditNullable1792758000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "verification_audit_log" ALTER COLUMN "verification_id" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "verification_audit_log" SET "verification_id" = 0 WHERE "verification_id" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "verification_audit_log" ALTER COLUMN "verification_id" SET NOT NULL`,
    );
  }
}
