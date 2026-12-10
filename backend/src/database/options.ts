import { join } from 'path';
import { DataSourceOptions } from 'typeorm';

// One definition shared by the app and the migration CLI.
export function databaseOptions(url: string, ssl: boolean, log: boolean): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities: [join(__dirname, '..', '**', '*.entity{.ts,.js}')],
    migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
    migrationsTableName: 'typeorm_migrations',
    synchronize: false,
    migrationsRun: false,
    logging: log ? ['error', 'warn', 'query'] : ['error'],
    ssl: ssl ? { rejectUnauthorized: true } : false,
  };
}
