import Database from 'better-sqlite3';
import type { Db, SqlValue } from '../src/data/db';

/** better-sqlite3 implementation of the Db interface for Jest tests. */
export function nodeDb(file = ':memory:'): Db & { raw: Database.Database } {
  const raw = new Database(file);
  return {
    raw,
    exec: async (sql) => {
      raw.exec(sql);
    },
    run: async (sql, params: SqlValue[] = []) => ({ changes: raw.prepare(sql).run(...params).changes }),
    all: async <T,>(sql: string, params: SqlValue[] = []) => {
      const st = raw.prepare(sql);
      return (st.reader ? st.all(...params) : (st.run(...params), [])) as T[];
    },
    get: async <T,>(sql: string, params: SqlValue[] = []) => {
      const st = raw.prepare(sql);
      if (!st.reader) {
        st.run(...params);
        return null;
      }
      return (st.get(...params) as T | undefined) ?? null;
    },
    transaction: async (fn) => {
      raw.exec('BEGIN');
      try {
        await fn();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
