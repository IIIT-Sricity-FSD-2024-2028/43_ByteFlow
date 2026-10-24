import { DataSource } from "typeorm";
import { buildDataSourceOptions } from "../database/data-source";

/**
 * Test database helper.
 *
 * Uses TEST_DATABASE_URL and refuses to run unless the database name ends in
 * `_test`. The schema is created by the committed migrations, never by
 * synchronize().
 */
export function createTestDataSource(): DataSource {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Run `bash backend/scripts/pg-local.sh init` first.",
    );
  }
  const dbName = url.split("/").pop()?.split("?")[0] || "";
  if (!dbName.endsWith("_test")) {
    throw new Error(
      `Refusing to run tests against '${dbName}': the database name must end with _test.`,
    );
  }
  return new DataSource({
    ...buildDataSourceOptions(url),
    migrationsRun: true,
  });
}

/** Truncate every application table, leaving the migrations table intact. */
export async function resetTestDatabase(ds: DataSource): Promise<void> {
  const tables = await ds.query(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'typeorm_migrations'`,
  );
  if (!tables.length) return;
  const list = tables.map((t: any) => `"${t.tablename}"`).join(", ");
  await ds.query(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}
