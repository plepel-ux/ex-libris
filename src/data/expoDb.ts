import type { SQLiteDatabase } from 'expo-sqlite';
import type { Db, SqlValue } from './db';

export function expoDb(db: SQLiteDatabase): Db {
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params: SqlValue[] = []) => {
      const r = await db.runAsync(sql, params);
      return { changes: r.changes };
    },
    all: <T,>(sql: string, params: SqlValue[] = []) => db.getAllAsync<T>(sql, params),
    get: async <T,>(sql: string, params: SqlValue[] = []) => (await db.getFirstAsync<T>(sql, params)) ?? null,
    // Statements inside fn go through the same connection; the UI never runs two writes in parallel.
    transaction: (fn) => db.withTransactionAsync(fn),
  };
}
