import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Data repair for rating_request notifications created before the emitter was
 * fixed. Those links encoded the *inspection_request* id where the rating API
 * expects the *inspection* id, which surfaced as
 * "This inspection is not linked to a farmer request, so it cannot be rated".
 *
 * The dedupe key (`rating:req:inspection:<requestId>:<party>`) still carries
 * the original request id, so a row is only rewritten when its link id equals
 * that request id — already-correct rows are left untouched.
 */
export class RepairRatingNotificationLinks1793030000000
  implements MigrationInterface
{
  name = "RepairRatingNotificationLinks1793030000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "notifications" AS n
      SET "link" = regexp_replace(n."link", 'inspection=[0-9]+', 'inspection=' || i."id")
      FROM "inspections" AS i
      WHERE n."type" = 'rating_request'
        AND n."dedupe_key" ~ '^rating:req:inspection:[0-9]+:'
        AND n."link" ~ 'inspection=[0-9]+'
        AND substring(n."link" from 'inspection=([0-9]+)')::int
            = substring(n."dedupe_key" from '^rating:req:inspection:([0-9]+):')::int
        AND i."inspection_request_id"
            = substring(n."dedupe_key" from '^rating:req:inspection:([0-9]+):')::int
    `);
  }

  public async down(): Promise<void> {
    // Intentionally irreversible: restoring stale links would re-break the flow.
  }
}
