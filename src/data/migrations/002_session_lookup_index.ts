import type { Migration } from './types';

/**
 * Per-book session lookups (library list: rating, last finished, progress) must not scan
 * all finished sessions. Found with the 5,000-book performance test (list took 2.4 s).
 */
export const m002: Migration = {
  version: 2,
  name: 'session_lookup_index',
  up: async (db) => {
    await db.exec('CREATE INDEX IF NOT EXISTS idx_sessions_book_status ON reading_sessions(book_id, status, finished_on)');
  },
};
