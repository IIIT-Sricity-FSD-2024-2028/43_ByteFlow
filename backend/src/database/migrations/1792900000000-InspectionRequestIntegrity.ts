import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Inspection request integrity.
 *
 * - Makes `tasks.inspection_request_id` unique per request so two concurrent
 *   accepts can never create two "Farm Inspection" tasks.
 * - Constrains `inspection_requests.status` to the four lifecycle states the
 *   application understands.
 * - Links `inspections` back to the request it closes.
 *
 * Every step is guarded so the migration is safe to apply to a database that
 * already has some of these objects (the local stack booted with a partial
 * schema before this migration existed).
 */
export class InspectionRequestIntegrity1792900000000
  implements MigrationInterface
{
  name = "InspectionRequestIntegrity1792900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Pre-flight for the unique index: one task per inspection request.
    //    Keep the lowest task id per request; NULL out the extras so no task
    //    row is deleted (they stay visible as ordinary history tasks).
    await queryRunner.query(`
      WITH ranked AS (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY inspection_request_id ORDER BY id
               ) AS rn
          FROM tasks
         WHERE inspection_request_id IS NOT NULL
      )
      UPDATE tasks
         SET inspection_request_id = NULL
       WHERE id IN (SELECT id FROM ranked WHERE rn > 1)
    `);

    // 2. Second line of defence behind the row lock in respond().
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_tasks_inspection_request"
          ON tasks(inspection_request_id)
       WHERE inspection_request_id IS NOT NULL
    `);

    // 3. Status lifecycle check (guarded: only when no status check exists).
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
            FROM pg_constraint c
           WHERE c.conrelid = 'inspection_requests'::regclass
             AND c.contype = 'c'
             AND pg_get_constraintdef(c.oid) ILIKE '%status%'
        ) THEN
          ALTER TABLE inspection_requests
            ADD CONSTRAINT inspection_requests_status_chk
            CHECK (status IN ('pending','accepted','rejected','completed'));
        END IF;
      END $$;
    `);

    // 4. inspections.inspection_request_id + unique index + FK (ON DELETE SET
    //    NULL so a report survives its request being deleted). One inspection
    //    per request: the index also backs up the second-POST 400.
    await queryRunner.query(
      `ALTER TABLE inspections ADD COLUMN IF NOT EXISTS inspection_request_id integer`,
    );
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_inspections_inspection_request"
          ON inspections(inspection_request_id)
       WHERE inspection_request_id IS NOT NULL
    `);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
            FROM pg_constraint
           WHERE conname = 'FK_inspections_inspection_request'
             AND conrelid = 'inspections'::regclass
        ) THEN
          ALTER TABLE inspections
            ADD CONSTRAINT "FK_inspections_inspection_request"
            FOREIGN KEY (inspection_request_id)
            REFERENCES inspection_requests(id) ON DELETE SET NULL;
        END IF;
      END $$;
    `);

    // 5. supervisor_id -> users(id). Only when no FK already covers the column
    //    and every existing row satisfies it (the local DB already has
    //    FK_inspection_requests_supervisor, so this is a no-op there).
    await queryRunner.query(`
      DO $$
      DECLARE orphan_count integer;
      BEGIN
        IF NOT EXISTS (
          SELECT 1
            FROM pg_constraint c
            JOIN pg_attribute a
              ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
           WHERE c.conrelid = 'inspection_requests'::regclass
             AND c.contype = 'f'
             AND a.attname = 'supervisor_id'
        ) THEN
          SELECT COUNT(*) INTO orphan_count
            FROM inspection_requests r
            LEFT JOIN users u ON u.id = r.supervisor_id
           WHERE u.id IS NULL;

          IF orphan_count = 0 THEN
            ALTER TABLE inspection_requests
              ADD CONSTRAINT "FK_inspection_requests_supervisor_users"
              FOREIGN KEY (supervisor_id) REFERENCES users(id);
          ELSE
            RAISE NOTICE
              'Skipped FK_inspection_requests_supervisor_users: % orphan row(s)',
              orphan_count;
          END IF;
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE inspection_requests DROP CONSTRAINT IF EXISTS "FK_inspection_requests_supervisor_users"`,
    );
    await queryRunner.query(
      `ALTER TABLE inspections DROP CONSTRAINT IF EXISTS "FK_inspections_inspection_request"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_inspections_inspection_request"`,
    );
    await queryRunner.query(
      `ALTER TABLE inspections DROP COLUMN IF EXISTS inspection_request_id`,
    );
    await queryRunner.query(
      `ALTER TABLE inspection_requests DROP CONSTRAINT IF EXISTS inspection_requests_status_chk`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "UQ_tasks_inspection_request"`,
    );
  }
}
