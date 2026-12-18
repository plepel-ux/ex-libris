import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

/** Backup file format (SPEC 10.1). Increase FORMAT_VERSION on incompatible changes and add an upgrader. */
export const FORMAT_VERSION = 1;
export const APP_ID = 'ex-libris';

/** Restore order respects foreign keys; delete in reverse order. */
export const TABLES = [
  'genres', 'books', 'authors', 'book_authors', 'subjects', 'book_subjects', 'tags', 'book_tags',
  'reading_sessions', 'notes', 'shelves', 'shelf_books', 'settings',
] as const;
export type TableName = (typeof TABLES)[number];

export type Row = Record<string, string | number | null>;
export type BackupData = Record<TableName, Row[]>;

export interface Manifest {
  app: typeof APP_ID;
  formatVersion: number;
  appVersion: string;
  schemaVersion: number;
  createdAt: string;
  counts: Record<TableName, number>;
  coverFiles: string[];
  dataHash: string;
}

export interface BackupContents {
  manifest: Manifest;
  data: BackupData;
  covers: Map<string, Uint8Array>;
  warnings: BackupWarning[];
}

export type BackupErrorCode =
  | 'not_zip'
  | 'no_manifest'
  | 'foreign_file'
  | 'newer_format'
  | 'newer_schema'
  | 'corrupt_data'
  | 'hash_mismatch'
  | 'count_mismatch'
  | 'broken_reference';

export type BackupWarning = { code: 'missing_cover'; count: number };

export class BackupError extends Error {
  constructor(public code: BackupErrorCode, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'BackupError';
  }
}

/** FNV-1a 32 bit – detects truncated or edited data.json. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const REQUIRED: Record<TableName, string[]> = {
  genres: ['id', 'name'],
  books: ['id', 'title', 'title_sort', 'status', 'created_at', 'updated_at'],
  authors: ['id', 'name', 'name_sort', 'name_norm'],
  book_authors: ['book_id', 'author_id', 'position'],
  subjects: ['id', 'name', 'name_norm'],
  book_subjects: ['book_id', 'subject_id'],
  tags: ['id', 'name', 'name_norm'],
  book_tags: ['book_id', 'tag_id'],
  reading_sessions: ['id', 'book_id', 'status', 'created_at'],
  notes: ['id', 'book_id', 'kind', 'text'],
  shelves: ['id', 'name'],
  shelf_books: ['shelf_id', 'book_id'],
  settings: ['key', 'value'],
};

export function buildBackupZip(
  data: BackupData,
  covers: { name: string; bytes: Uint8Array }[],
  meta: { appVersion: string; schemaVersion: number; createdAt: string },
): Uint8Array {
  const json = JSON.stringify(data);
  const counts = Object.fromEntries(TABLES.map((t) => [t, data[t].length])) as Record<TableName, number>;
  const manifest: Manifest = {
    app: APP_ID,
    formatVersion: FORMAT_VERSION,
    appVersion: meta.appVersion,
    schemaVersion: meta.schemaVersion,
    createdAt: meta.createdAt,
    counts,
    coverFiles: covers.map((c) => c.name),
    dataHash: hash(json),
  };
  const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
    'data.json': strToU8(json),
  };
  // JPEGs are already compressed – store them without deflate (faster, same size)
  for (const c of covers) files[`covers/${c.name}`] = [c.bytes, { level: 0 }];
  return zipSync(files, { level: 6 });
}

/** Upgrades older backup formats to the current one. v1 is current – nothing to do yet. */
function upgrade(manifest: Manifest, data: BackupData): BackupData {
  // Example for the future: if (manifest.formatVersion === 1) data = v1ToV2(data);
  void manifest;
  return data;
}

/** Parses and fully validates a backup before anything is overwritten (SPEC 10.2). */
export function parseBackupZip(bytes: Uint8Array, appSchemaVersion: number): BackupContents {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch {
    throw new BackupError('not_zip');
  }
  const manifestRaw = entries['manifest.json'];
  if (!manifestRaw) throw new BackupError('no_manifest');

  let manifest: Manifest;
  try {
    manifest = JSON.parse(strFromU8(manifestRaw));
  } catch {
    throw new BackupError('no_manifest');
  }
  if (manifest?.app !== APP_ID) throw new BackupError('foreign_file');
  if (typeof manifest.formatVersion !== 'number' || manifest.formatVersion > FORMAT_VERSION) throw new BackupError('newer_format');
  if (typeof manifest.schemaVersion !== 'number' || manifest.schemaVersion > appSchemaVersion) throw new BackupError('newer_schema');

  const dataRaw = entries['data.json'];
  if (!dataRaw) throw new BackupError('corrupt_data', 'data.json missing');
  const json = strFromU8(dataRaw);
  if (hash(json) !== manifest.dataHash) throw new BackupError('hash_mismatch');

  let data: BackupData;
  try {
    data = JSON.parse(json);
  } catch {
    throw new BackupError('corrupt_data', 'invalid JSON');
  }
  data = upgrade(manifest, data);

  for (const t of TABLES) {
    const rows = data[t];
    if (!Array.isArray(rows)) throw new BackupError('corrupt_data', `table ${t}`);
    if (rows.length !== manifest.counts?.[t]) throw new BackupError('count_mismatch', t);
    for (const r of rows) {
      if (r == null || typeof r !== 'object') throw new BackupError('corrupt_data', t);
      for (const col of REQUIRED[t]) {
        if (r[col] === undefined || r[col] === null) throw new BackupError('corrupt_data', `${t}.${col}`);
      }
    }
  }

  // Referential integrity
  const ids = (t: TableName, col = 'id') => new Set(data[t].map((r) => r[col] as string));
  const books = ids('books');
  const refs: [TableName, string, Set<string>][] = [
    ['book_authors', 'book_id', books], ['book_authors', 'author_id', ids('authors')],
    ['book_subjects', 'book_id', books], ['book_subjects', 'subject_id', ids('subjects')],
    ['book_tags', 'book_id', books], ['book_tags', 'tag_id', ids('tags')],
    ['reading_sessions', 'book_id', books], ['notes', 'book_id', books],
    ['shelf_books', 'book_id', books], ['shelf_books', 'shelf_id', ids('shelves')],
  ];
  const genres = ids('genres');
  for (const [t, col, set] of refs) {
    for (const r of data[t]) if (!set.has(r[col] as string)) throw new BackupError('broken_reference', `${t}.${col}`);
  }
  for (const b of data.books) if (b.genre_id && !genres.has(b.genre_id as string)) throw new BackupError('broken_reference', 'books.genre_id');

  // Covers: a missing image is not fatal – the book gets a placeholder (warning)
  const covers = new Map<string, Uint8Array>();
  for (const [path, content] of Object.entries(entries)) {
    if (path.startsWith('covers/') && path.length > 7) covers.set(path.slice(7), content);
  }
  let missing = 0;
  for (const b of data.books) {
    if (b.cover_file && !covers.has(b.cover_file as string)) {
      b.cover_file = null;
      b.cover_source = null;
      missing++;
    }
  }
  const warnings: BackupWarning[] = missing ? [{ code: 'missing_cover', count: missing }] : [];
  return { manifest, data, covers, warnings };
}
