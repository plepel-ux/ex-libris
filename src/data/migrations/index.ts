import { m001 } from './001_initial';
import { m002 } from './002_session_lookup_index';
import type { Migration } from './types';

/** All migrations in order. Only ever append. */
export const MIGRATIONS: Migration[] = [m001, m002];
export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;
