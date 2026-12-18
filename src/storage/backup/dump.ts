import type { Db, SqlValue } from '../../data/db';
import { TABLES, type BackupData, type Row, type TableName } from './format';

export async function dumpDatabase(db: Db): Promise<BackupData> {
  const out = {} as BackupData;
  for (const t of TABLES) out[t] = await db.all<Row>(`SELECT * FROM ${t}`);
  return out;
}

async function columnsOf(db: Db, table: TableName): Promise<Set<string>> {
  const rows = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(rows.map((r) => r.name));
}

/**
 * Replaces ALL data in one transaction. If anything fails, the previous state stays untouched.
 * Only columns the current schema knows are inserted (older backups simply lack newer columns).
 */
export async function replaceDatabase(db: Db, data: BackupData): Promise<void> {
  const cols = new Map<TableName, Set<string>>();
  for (const t of TABLES) cols.set(t, await columnsOf(db, t));
  await db.transaction(async () => {
    for (const t of [...TABLES].reverse()) await db.run(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      const known = cols.get(t)!;
      for (const row of data[t]) {
        const keys = Object.keys(row).filter((k) => known.has(k));
        if (keys.length === 0) continue;
        await db.run(
          `INSERT OR REPLACE INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          keys.map((k) => row[k] as SqlValue),
        );
      }
    }
  });
}

/** Deletes everything (SPEC 10.4). Built-in genres are re-seeded by the caller via ensureReferenceData. */
export async function wipeDatabase(db: Db): Promise<void> {
  await db.transaction(async () => {
    for (const t of [...TABLES].reverse()) await db.run(`DELETE FROM ${t}`);
  });
}

/** Removes only sample data (SPEC 11). */
export async function removeSampleData(db: Db): Promise<number> {
  let removed = 0;
  await db.transaction(async () => {
    const r = await db.run('DELETE FROM books WHERE is_sample = 1');
    removed = r.changes;
    await db.run('DELETE FROM shelves WHERE is_sample = 1');
    await db.run('DELETE FROM authors WHERE id NOT IN (SELECT author_id FROM book_authors)');
    await db.run('DELETE FROM subjects WHERE id NOT IN (SELECT subject_id FROM book_subjects)');
    await db.run('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM book_tags)');
  });
  return removed;
}
