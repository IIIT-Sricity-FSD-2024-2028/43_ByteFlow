import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * G-20: the original supervisions_status_chk constraint predates the lifecycle
 * states. Extend it so 'changes_requested' and 'expired' can be persisted.
 */
export class AllowSupervisionLifecycleStatuses1792800000000
  implements MigrationInterface
{
  name = "AllowSupervisionLifecycleStatuses1792800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "supervisions" DROP CONSTRAINT IF EXISTS "supervisions_status_chk"`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisions"
         ADD CONSTRAINT "supervisions_status_chk"
         CHECK ("status" IN (
           'pending','accepted','rejected','cancelled','changes_requested','expired'
         ))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "supervisions" DROP CONSTRAINT IF EXISTS "supervisions_status_chk"`,
    );
    await queryRunner.query(
      `UPDATE "supervisions"
          SET "status" = 'cancelled'
        WHERE "status" IN ('changes_requested','expired')`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisions"
         ADD CONSTRAINT "supervisions_status_chk"
         CHECK ("status" IN ('pending','accepted','rejected','cancelled'))`,
    );
  }
}
