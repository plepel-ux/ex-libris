import { m001 } from './001_initial';
import type { Migration } from './types';

/** All migrations in order. Only ever append. */
export const MIGRATIONS: Migration[] = [m001];
export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;
