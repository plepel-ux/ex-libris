import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import type { Db } from '../../data/db';
import { copyDatabaseFile, pruneSafetyCopies, safetyDir } from '../../data/init';
import { ensureReferenceData } from '../../data/migrate';
import { LATEST_SCHEMA_VERSION } from '../../data/migrations';
import { csvRows } from '../../data/repositories/export';
import { toCsv } from '../../domain/csv';
import { today } from '../../lib/dates';
import { emit } from '../../lib/events';
import { cleanupOrphanCovers, readCoverBytes, writeCoverBytes } from '../covers';
import { dumpDatabase, replaceDatabase } from './dump';
import { buildBackupZip, parseBackupZip, type BackupContents } from './format';

/**
 * Device side of the backup (SPEC 10): builds files in the cache, lets the user save them
 * outside the app (folder picker / share sheet) and restores a picked ZIP.
 * Pure format logic lives in format.ts and is unit-tested there.
 */

const ZIP_MIME = 'application/zip';
const CSV_MIME = 'text/csv';

function exportDir(): Directory {
  const dir = new Directory(Paths.cache, 'export');
  if (dir.exists) dir.delete(); // never keep old exports around
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export interface ExportFile {
  file: File;
  name: string;
  mime: string;
}

export async function createBackupFile(db: Db, appVersion: string): Promise<ExportFile> {
  const data = await dumpDatabase(db);
  const names = new Set(data.books.map((b) => b.cover_file).filter((x): x is string => typeof x === 'string' && x.length > 0));
  const covers: { name: string; bytes: Uint8Array }[] = [];
  for (const name of names) {
    const bytes = readCoverBytes(name);
    if (bytes) covers.push({ name, bytes });
  }
  const zip = buildBackupZip(data, covers, { appVersion, schemaVersion: LATEST_SCHEMA_VERSION, createdAt: new Date().toISOString() });
  const name = `ExLibris-Sicherung-${today()}.zip`;
  const file = new File(exportDir(), name);
  file.create();
  file.writeSync(zip);
  return { file, name, mime: ZIP_MIME };
}

export async function createCsvFile(db: Db): Promise<ExportFile> {
  const name = `ExLibris-Bibliothek-${today()}.csv`;
  const file = new File(exportDir(), name);
  file.create();
  file.writeSync(toCsv(await csvRows(db)));
  return { file, name, mime: CSV_MIME };
}

/** Lets the user choose a folder (Android: Storage Access Framework). Returns false if cancelled. */
export async function saveToFolder(f: ExportFile): Promise<boolean> {
  let dir: Directory;
  try {
    dir = await Directory.pickDirectoryAsync();
  } catch {
    return false; // user cancelled
  }
  const base = f.name.replace(/\.(zip|csv)$/, '');
  const target = dir.createFile(base, f.mime);
  target.writeSync(f.file.bytesSync());
  cleanup(f);
  return true;
}

export async function shareFile(f: ExportFile): Promise<void> {
  await Sharing.shareAsync(f.file.uri, { mimeType: f.mime, dialogTitle: f.name, UTI: f.mime === ZIP_MIME ? 'public.zip-archive' : 'public.comma-separated-values-text' });
}

export function cleanup(f: ExportFile): void {
  try {
    if (f.file.exists) f.file.delete();
  } catch {
    // cache is cleared by the system anyway
  }
}

/** Opens the system file picker and validates the chosen backup. Returns null if cancelled. Throws BackupError. */
export async function pickBackup(): Promise<BackupContents | null> {
  const res = await File.pickFileAsync({ mimeTypes: [ZIP_MIME, 'application/x-zip-compressed', 'application/octet-stream'] });
  if (res.canceled || !res.result) return null;
  const bytes = await res.result.bytes();
  return parseBackupZip(bytes, LATEST_SCHEMA_VERSION);
}

/**
 * Replaces the library with the backup. Order matters for safety:
 * 1. raw copy of the current database file, 2. cover files, 3. one DB transaction, 4. clean up.
 */
export async function restoreBackup(sqlite: SQLiteDatabase, db: Db, contents: BackupContents): Promise<{ missingCovers: number }> {
  await copyDatabaseFile(sqlite, `pre-restore-${Date.now()}.db`);
  pruneSafetyCopies(safetyDir(), 'pre-restore-', 3);

  for (const [name, bytes] of contents.covers) writeCoverBytes(name, bytes);

  const data = { ...contents.data };
  let missingCovers = 0;
  data.books = data.books.map((b) => {
    if (typeof b.cover_file === 'string' && b.cover_file && !contents.covers.has(b.cover_file)) {
      missingCovers++;
      return { ...b, cover_file: null, cover_source: null };
    }
    return b;
  });

  await replaceDatabase(db, data);
  await ensureReferenceData(db);
  const referenced = await db.all<{ f: string }>('SELECT cover_file AS f FROM books WHERE cover_file IS NOT NULL');
  cleanupOrphanCovers(new Set(referenced.map((r) => r.f)));
  emit(['all']);
  return { missingCovers };
}
