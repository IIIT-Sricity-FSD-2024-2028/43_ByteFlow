import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A worker may now work for more than one farmer: one active row per
 * (worker, farmer) pair instead of one active row per worker. "ended" records
 * a relationship that was left, and is not an active link.
 */
export class MultiFarmerWorkerLinks1792970000000
  implements MigrationInterface
{
  name = "MultiFarmerWorkerLinks1792970000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "worker_farmer_requests_active_uq"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "worker_farmer_requests_pair_uq" ON "worker_farmer_requests" ("worker_id", "farmer_id") WHERE "status" IN ('pending','accepted')`,
    );
    await queryRunner.query(
      `ALTER TABLE "worker_farmer_requests" DROP CONSTRAINT IF EXISTS "worker_farmer_requests_status_chk"`,
    );
    await queryRunner.query(
      `ALTER TABLE "worker_farmer_requests" ADD CONSTRAINT "worker_farmer_requests_status_chk" CHECK ("status" IN ('pending','accepted','rejected','cancelled','ended'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "worker_farmer_requests" DROP CONSTRAINT IF EXISTS "worker_farmer_requests_status_chk"`,
    );
    await queryRunner.query(
      `ALTER TABLE "worker_farmer_requests" ADD CONSTRAINT "worker_farmer_requests_status_chk" CHECK ("status" IN ('pending','accepted','rejected','cancelled'))`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "worker_farmer_requests_pair_uq"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "worker_farmer_requests_active_uq" ON "worker_farmer_requests" ("worker_id") WHERE "status" IN ('pending','accepted')`,
    );
  }
}
