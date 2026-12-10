import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { databaseOptions } from './options';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. Run `npm run db:setup`.');

export default new DataSource(
  databaseOptions(process.env.DATABASE_URL, process.env.DB_SSL === 'true', process.env.DB_LOG === 'true'),
);
