/** SQL parameter values accepted by both expo-sqlite and better-sqlite3. */
export type SqlValue = string | number | null | Uint8Array;

/**
 * Thin database interface. The app uses expo-sqlite (expoDb.ts), tests use better-sqlite3 –
 * both run exactly the same SQL.
 */
export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  get<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  /** Runs fn inside a transaction; rolls back if fn throws. */
  transaction(fn: () => Promise<void>): Promise<void>;
}

export const DB_NAME = 'exlibris.db';

export function bool(v: boolean | null | undefined): number {
  return v ? 1 : 0;
}

/** Converts undefined to null (better-sqlite3 rejects undefined). */
export function n<T>(v: T | undefined): T | null {
  return v === undefined ? null : v;
}
