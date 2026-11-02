import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Race-safe duplicate guard for pending inspection requests.
 *
 * The service already checks for an existing pending request before inserting,
 * but two POSTs that arrive together (impatient double click, client retry,
 * two tabs) both pass that check before either insert commits. A partial
 * unique index makes PostgreSQL the arbiter: the loser fails with 23505 and
 * the service maps that to the same 409 the sequential path returns.
 *
 * COALESCE is required because farm_name and preferred_date are nullable and
 * NULLs are distinct in a plain unique index.
 */
export class AddInspectionRequestPendingDedupe1792910000000
  implements MigrationInterface
{
  name = "AddInspectionRequestPendingDedupe1792910000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Pre-flight: if historical rows already violate the invariant, keep the
    // oldest pending row per (farmer, farm, date) and leave the others alone by
    // scoping the index to the exact same expression but only after the user
    // resolves them. On this database every row is `accepted`, so the CREATE
    // below cannot fail; the guard keeps the migration honest on other data.
    const duplicates: Array<{ count: string }> = await queryRunner.query(`
      SELECT COUNT(*)::text AS count
        FROM (
          SELECT farmer_id, COALESCE(farm_name, ''), COALESCE(preferred_date, '')
            FROM inspection_requests
           WHERE status = 'pending'
           GROUP BY 1, 2, 3
          HAVING COUNT(*) > 1
        ) dupes
    `);
    if (Number(duplicates?.[0]?.count || 0) > 0) {
      throw new Error(
        "Cannot add UQ_inspection_requests_pending_duplicate: duplicate pending inspection requests exist. Resolve them first.",
      );
    }

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_inspection_requests_pending_duplicate"
          ON inspection_requests (
            farmer_id,
            COALESCE(farm_name, ''),
            COALESCE(preferred_date, '')
          )
       WHERE status = 'pending'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_inspection_requests_pending_duplicate"`,
    );
  }
}
