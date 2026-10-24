import "reflect-metadata";
import "dotenv/config";
import { join } from "path";
import { DataSource, DataSourceOptions } from "typeorm";
import { ALL_ENTITIES } from "./entities";

export function buildDataSourceOptions(
  url = process.env.DATABASE_URL,
): DataSourceOptions {
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Run `bash backend/scripts/pg-local.sh init` or set it in backend/.env.",
    );
  }
  return {
    type: "postgres",
    url,
    entities: ALL_ENTITIES,
    migrations: [join(__dirname, "migrations", "*{.ts,.js}")],
    migrationsTableName: "typeorm_migrations",
    synchronize: false,
    logging: process.env.DB_LOG === "true" ? ["error", "warn", "query"] : ["error"],
    ssl:
      process.env.DB_SSL === "true"
        ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false" }
        : false,
  };
}

/**
 * CLI DataSource used by `npm run db:migrate` / `db:seed` / `db:import`.
 * The Nest app builds its own connection from the same options in
 * DatabaseModule.
 */
export const AppDataSource = new DataSource(buildDataSourceOptions());
