import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { expoDb } from './expoDb';
import { migrate } from './migrate';

/** Keeps the newest `keep` files in a directory that start with a prefix. */
export function pruneSafetyCopies(dir: Directory, prefix: string, keep: number): void {
  const files = dir
    .list()
    .filter((f): f is File => f instanceof File && f.name.startsWith(prefix))
    .sort((a, b) => (b.modificationTime ?? 0) - (a.modificationTime ?? 0));
  files.slice(keep).forEach((f) => f.delete());
}

export function safetyDir(): Directory {
  const dir = new Directory(Paths.document, 'safety');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** Copies the database file (after a WAL checkpoint) – used before migrations and restores. */
export async function copyDatabaseFile(sqlite: SQLiteDatabase, name: string): Promise<void> {
  await sqlite.execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
  const p = sqlite.databasePath;
  const src = new File(p.startsWith('file://') ? p : `file://${p}`);
  if (!src.exists) return;
  const target = new File(safetyDir(), name);
  if (target.exists) target.delete();
  await src.copy(target);
}

/** Runs on every app start before any screen renders. */
export async function initDatabase(sqlite: SQLiteDatabase): Promise<void> {
  await sqlite.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(expoDb(sqlite), {
    beforeMigrate: async (from) => {
      await copyDatabaseFile(sqlite, `pre-migration-v${from}-${Date.now()}.db`);
      pruneSafetyCopies(safetyDir(), 'pre-migration-', 3);
    },
  });
}
