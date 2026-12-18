import { BUILTIN_GENRES } from '../domain/genres';
import type { Db } from './db';
import { MIGRATIONS } from './migrations';
import type { Migration } from './migrations/types';

export async function getSchemaVersion(db: Db): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

export interface MigrateOptions {
  /** Called once before the first pending migration runs, e.g. to copy the database file. */
  beforeMigrate?: (fromVersion: number) => Promise<void>;
  migrations?: Migration[];
}

/**
 * Runs pending migrations, each in its own transaction (CLAUDE.md section 6).
 * Returns the version before and after.
 */
export async function migrate(db: Db, opts: MigrateOptions = {}): Promise<{ from: number; to: number }> {
  const list = opts.migrations ?? MIGRATIONS;
  const from = await getSchemaVersion(db);
  const pending = list.filter((m) => m.version > from).sort((a, b) => a.version - b.version);
  const latest = list.length ? list[list.length - 1].version : 0;
  if (from > latest) {
    throw new Error(`Database schema ${from} is newer than this app (${latest}).`);
  }
  if (pending.length > 0 && from > 0 && opts.beforeMigrate) await opts.beforeMigrate(from);
  for (const m of pending) {
    await db.transaction(async () => {
      await m.up(db);
      await db.exec(`PRAGMA user_version = ${m.version}`);
    });
  }
  await ensureReferenceData(db);
  return { from, to: await getSchemaVersion(db) };
}

/** Built-in genres are kept in sync on every start (new ones added, names updated). */
export async function ensureReferenceData(db: Db): Promise<void> {
  await db.transaction(async () => {
    for (let i = 0; i < BUILTIN_GENRES.length; i++) {
      const g = BUILTIN_GENRES[i];
      await db.run(
        `INSERT INTO genres (id, name, is_builtin, sort) VALUES (?, ?, 1, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, is_builtin = 1, sort = excluded.sort`,
        [g.id, g.name, i],
      );
    }
  });
}
