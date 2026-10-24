import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Adds the cancellation reason used when a supervision is cancelled.
 * Hand-written on purpose: the initial schema contains partial/expression
 * indexes and CHECK constraints that TypeORM's schema differ does not model,
 * so `migration:generate` must not be used to rewrite this schema.
 */
export class AddSupervisionCancelledReason1792757876857
  implements MigrationInterface
{
  name = "AddSupervisionCancelledReason1792757876857";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "supervisions" ADD "cancelled_reason" text`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "supervisions" DROP COLUMN "cancelled_reason"`,
    );
  }
}
