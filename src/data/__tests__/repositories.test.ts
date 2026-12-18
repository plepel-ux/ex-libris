import { nodeDb } from '../../../test/nodeDb';
import { getSchemaVersion, migrate } from '../migrate';
import { LATEST_SCHEMA_VERSION, MIGRATIONS } from '../migrations';
import {
  createBook, deleteBook, duplicateCandidates, getBook, listByStatus, listLibrary, moveInReadingList, setBookTags, updateBook,
} from '../repositories/books';
import { addNote, listNotes } from '../repositories/notes';
import { addSession, changeStatus, deleteSession, listSessions, startReread, updateSession } from '../repositories/sessions';
import { loadSettings, saveSetting } from '../repositories/settings';
import { loadStatSessions } from '../repositories/stats';
import { csvRows } from '../repositories/export';
import { toCsv } from '../../domain/csv';

async function freshDb() {
  const db = nodeDb();
  await db.exec('PRAGMA foreign_keys = ON');
  await migrate(db);
  return db;
}

describe('migrations', () => {
  it('migrates an empty database to the latest version and seeds genres', async () => {
    const db = nodeDb();
    const res = await migrate(db);
    expect(res).toEqual({ from: 0, to: LATEST_SCHEMA_VERSION });
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION);
    const genres = await db.all<{ id: string }>('SELECT id FROM genres');
    expect(genres.length).toBeGreaterThan(20);
  });

  it('is idempotent and keeps data on a second run', async () => {
    const db = await freshDb();
    await createBook(db, { title: 'Stoner', authors: [{ name: 'John Williams' }] });
    const before = jest.fn();
    const res = await migrate(db, { beforeMigrate: before });
    expect(res.from).toBe(LATEST_SCHEMA_VERSION);
    expect(before).not.toHaveBeenCalled();
    expect((await listLibrary(db)).length).toBe(1);
  });

  it('runs a future migration on existing data, calls the backup hook and rolls back failures', async () => {
    const db = await freshDb();
    await createBook(db, { title: 'Stoner', authors: [{ name: 'John Williams' }] });
    const backup = jest.fn(async () => undefined);
    const { MIGRATIONS } = jest.requireActual('../migrations');
    const next = { version: LATEST_SCHEMA_VERSION + 1, name: 'test', up: async (d: typeof db) => d.exec('ALTER TABLE books ADD COLUMN test_col TEXT') };
    await migrate(db, { migrations: [...MIGRATIONS, next], beforeMigrate: backup });
    expect(backup).toHaveBeenCalledWith(LATEST_SCHEMA_VERSION);
    expect((await listLibrary(db))[0].title).toBe('Stoner');

    const broken = { version: LATEST_SCHEMA_VERSION + 2, name: 'broken', up: async (d: typeof db) => { await d.exec('ALTER TABLE books ADD COLUMN x2 TEXT'); throw new Error('boom'); } };
    await expect(migrate(db, { migrations: [...MIGRATIONS, next, broken] })).rejects.toThrow('boom');
    expect(await getSchemaVersion(db)).toBe(LATEST_SCHEMA_VERSION + 1);
    const cols = await db.all<{ name: string }>('PRAGMA table_info(books)');
    expect(cols.some((c) => c.name === 'x2')).toBe(false);
  });

  it('refuses a database from a newer app version', async () => {
    const db = await freshDb();
    await db.exec('PRAGMA user_version = 999');
    await expect(migrate(db)).rejects.toThrow('newer');
  });
});

describe('books repository', () => {
  it('creates, reads, updates and deletes a book with authors, subjects and tags', async () => {
    const db = await freshDb();
    const id = await createBook(
      db,
      { title: 'Der Zauberberg', authors: [{ name: 'Thomas Mann', sourceAuthorId: 'OL1A' }], pageCount: 1008, subjects: ['Fiction', 'Davos'], genreId: 'novel' },
      { tags: ['Klassiker'], status: 'want_to_read' },
    );
    const d = await getBook(db, id);
    expect(d?.book.title).toBe('Der Zauberberg');
    expect(d?.book.authors[0].name).toBe('Thomas Mann');
    expect(d?.subjects).toEqual(['Davos', 'Fiction']);
    expect(d?.tags).toEqual(['Klassiker']);
    expect(d?.genreName).toBe('Roman');

    await updateBook(db, id, { title: 'Der Zauberberg', subtitle: 'Roman', authors: [{ name: 'T. Mann' }] });
    const d2 = await getBook(db, id);
    expect(d2?.book.subtitle).toBe('Roman');
    expect(d2?.book.authors.map((a) => a.name)).toEqual(['T. Mann']);
    // orphan author removed
    expect((await db.all('SELECT * FROM authors')).length).toBe(1);

    await addSession(db, id, { status: 'finished', finishedOn: '2025-01-01', finishedPrecision: 'day', rating: 8 });
    await addNote(db, id, { kind: 'quote', text: 'Zeit ist kein Fluss' });
    await deleteBook(db, id);
    expect(await getBook(db, id)).toBeNull();
    expect((await db.all('SELECT * FROM reading_sessions')).length).toBe(0);
    expect((await db.all('SELECT * FROM notes')).length).toBe(0);
    expect((await db.all('SELECT * FROM tags')).length).toBe(0);
    expect((await db.all('SELECT * FROM authors')).length).toBe(0);
  });

  it('reuses authors across books by normalized name', async () => {
    const db = await freshDb();
    await createBook(db, { title: 'A', authors: [{ name: 'Thomas Mann' }] });
    await createBook(db, { title: 'B', authors: [{ name: 'thomas  mann' }] });
    expect((await db.all('SELECT * FROM authors')).length).toBe(1);
  });

  it('filters, searches and sorts the library', async () => {
    const db = await freshDb();
    const a = await createBook(db, { title: 'Die Blechtrommel', authors: [{ name: 'Günter Grass' }], genreId: 'novel' }, { isFavorite: true });
    const b = await createBook(db, { title: 'Accelerando', authors: [{ name: 'Charles Stross' }], genreId: 'scifi' });
    await setBookTags(db, b, ['Lieblingsbuch']);
    await addSession(db, a, { status: 'finished', finishedOn: '2024-06-01', finishedPrecision: 'day', rating: 10 });
    await addSession(db, b, { status: 'finished', finishedOn: '2025-06-01', finishedPrecision: 'day', rating: 6 });

    expect((await listLibrary(db, { search: 'grass' })).map((x) => x.id)).toEqual([a]);
    expect((await listLibrary(db, { search: 'blech' })).map((x) => x.id)).toEqual([a]);
    expect((await listLibrary(db, { search: 'lieblings' })).map((x) => x.id)).toEqual([b]);
    expect((await listLibrary(db, { genreIds: ['scifi'] })).map((x) => x.id)).toEqual([b]);
    expect((await listLibrary(db, { minRating: 8 })).map((x) => x.id)).toEqual([a]);
    expect((await listLibrary(db, { readYear: 2025 })).map((x) => x.id)).toEqual([b]);
    expect((await listLibrary(db, { favoritesOnly: true })).map((x) => x.id)).toEqual([a]);
    expect((await listLibrary(db, { statuses: ['finished'] })).length).toBe(2);
    expect((await listLibrary(db, { sort: 'title' })).map((x) => x.title)).toEqual(['Accelerando', 'Die Blechtrommel']);
    expect((await listLibrary(db, { sort: 'rating' })).map((x) => x.id)).toEqual([a, b]);
    expect((await listLibrary(db, { sort: 'last_read' })).map((x) => x.id)).toEqual([b, a]);
    expect((await listLibrary(db, { sort: 'author' })).map((x) => x.id)).toEqual([a, b]); // Grass < Stross
    const item = (await listLibrary(db, { search: 'grass' }))[0];
    expect(item).toMatchObject({ authors: 'Günter Grass', rating: 10, isFavorite: true, lastFinished: '2024-06-01' });
    expect((await duplicateCandidates(db)).find((c) => c.id === a)?.firstAuthor).toBe('Günter Grass');
  });

  it('orders and reorders the reading list', async () => {
    const db = await freshDb();
    const x = await createBook(db, { title: 'X', authors: [] }, { status: 'want_to_read' });
    const y = await createBook(db, { title: 'Y', authors: [] }, { status: 'want_to_read' });
    expect((await listByStatus(db, 'want_to_read')).map((b) => b.id)).toEqual([x, y]);
    await moveInReadingList(db, y, -1);
    expect((await listByStatus(db, 'want_to_read')).map((b) => b.id)).toEqual([y, x]);
  });
});

describe('sessions repository', () => {
  it('applies status changes and keeps reading history on reread', async () => {
    const db = await freshDb();
    const id = await createBook(db, { title: 'Stoner', authors: [] }, { status: 'want_to_read' });
    await changeStatus(db, id, 'reading', '2026-01-01');
    expect((await getBook(db, id))?.book.status).toBe('reading');
    const [s1] = await listSessions(db, id);
    await updateSession(db, s1.id, { progressPages: 100, review: 'stark' });
    const plan = await changeStatus(db, id, 'finished', '2026-01-20');
    expect(plan.askForRating).toBe(true);
    await updateSession(db, s1.id, { rating: 9 });
    expect(await startReread(db, id, '2026-06-01')).toBe(true);
    const sessions = await listSessions(db, id);
    expect(sessions).toHaveLength(2);
    expect(sessions.find((s) => s.id === s1.id)).toMatchObject({ status: 'finished', rating: 9, review: 'stark' });
    expect((await getBook(db, id))?.book.status).toBe('reading');
    // deleting the open session restores the derived status
    const open = sessions.find((s) => s.id !== s1.id)!;
    await deleteSession(db, open.id);
    expect((await getBook(db, id))?.book.status).toBe('finished');
  });

  it('loads finished sessions for statistics with authors', async () => {
    const db = await freshDb();
    const id = await createBook(db, { title: 'Stoner', authors: [{ name: 'John Williams' }], pageCount: 288 });
    await addSession(db, id, { status: 'finished', finishedOn: '2026-02-01', finishedPrecision: 'day', rating: 9 });
    await addSession(db, id, { status: 'abandoned', finishedOn: '2026-03-01', finishedPrecision: 'day' });
    const st = await loadStatSessions(db);
    expect(st).toHaveLength(1);
    expect(st[0]).toMatchObject({ title: 'Stoner', pageCount: 288, rating: 9, authors: [{ name: 'John Williams' }] });
  });
});

describe('notes and settings', () => {
  it('stores notes and settings', async () => {
    const db = await freshDb();
    const id = await createBook(db, { title: 'Stoner', authors: [] });
    await addNote(db, id, { kind: 'note', text: '  Gedanke  ', page: '12' });
    expect((await listNotes(db, id))[0]).toMatchObject({ text: 'Gedanke', page: '12', kind: 'note' });
    expect((await loadSettings(db)).yearlyGoal).toBe(24);
    await saveSetting(db, 'yearlyGoal', 40);
    await saveSetting(db, 'theme', 'dark');
    expect(await loadSettings(db)).toMatchObject({ yearlyGoal: 40, theme: 'dark' });
  });
});

describe('csv export rows', () => {
  it('summarises readings, latest rating, tags and authors per book', async () => {
    const db = await freshDb();
    const id = await createBook(db, { title: 'Der Zauberberg', authors: [{ name: 'Thomas Mann' }], pageCount: 1000, category: 'fiction' }, { tags: ['Klassiker'] });
    await addSession(db, id, { status: 'finished', startedOn: '2020-01-01', finishedOn: '2020-03-01', rating: 6 });
    await addSession(db, id, { status: 'finished', startedOn: '2025-01-01', finishedOn: '2025-02-01', rating: 9 });
    await createBook(db, { title: 'Ohne Lektüre', authors: [] });
    const rows = await csvRows(db);
    expect(rows).toHaveLength(2);
    const z = rows.find((r) => r.title === 'Der Zauberberg')!;
    expect(z).toMatchObject({ authors: ['Thomas Mann'], readCount: 2, rating: 9, lastFinished: '2025-02-01', lastStarted: '2025-01-01', tags: ['Klassiker'], category: 'Belletristik' });
    const csv = toCsv(rows);
    expect(csv).toContain('Der Zauberberg;;Thomas Mann');
  });
});

describe('migration 002', () => {
  it('upgrades a v1 database with data without losing anything', async () => {
    const db = nodeDb();
    await db.exec('PRAGMA foreign_keys = ON');
    await migrate(db, { migrations: MIGRATIONS.slice(0, 1) });
    expect(await getSchemaVersion(db)).toBe(1);
    const id = await createBook(db, { title: 'Alt', authors: [{ name: 'A' }] });
    await addSession(db, id, { status: 'finished', finishedOn: '2024-01-01', rating: 8 });
    const res = await migrate(db);
    expect(res).toEqual({ from: 1, to: 2 });
    expect((await listLibrary(db))[0]).toMatchObject({ title: 'Alt', rating: 8, lastFinished: '2024-01-01' });
    const idx = await db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_sessions_book_status'");
    expect(idx).toHaveLength(1);
  });
});
