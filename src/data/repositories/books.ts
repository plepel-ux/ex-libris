import { nowIso } from '../../lib/dates';
import { emit } from '../../lib/events';
import { newId } from '../../lib/id';
import { authorSortName, likePattern, normalize, titleSortKey } from '../../lib/normalize';
import type { DuplicateCandidate } from '../../domain/duplicates';
import type { Book, BookDraft, BookStatus } from '../../domain/types';
import { bool, n, type Db, type SqlValue } from '../db';
import { toBook, type BookRow } from './rows';

export interface CreateBookOptions {
  status?: BookStatus;
  isFavorite?: boolean;
  tags?: string[];
  isSample?: boolean;
  coverFile?: string | null;
  coverSource?: 'openlibrary' | 'user' | null;
}

async function upsertAuthor(db: Db, name: string, sourceAuthorId: string | null | undefined, isSample: boolean): Promise<string> {
  const norm = normalize(name);
  const existing = await db.get<{ id: string; source_author_id: string | null }>('SELECT id, source_author_id FROM authors WHERE name_norm = ?', [norm]);
  if (existing) {
    if (!existing.source_author_id && sourceAuthorId) {
      await db.run('UPDATE authors SET source_author_id = ?, updated_at = ? WHERE id = ?', [sourceAuthorId, nowIso(), existing.id]);
    }
    return existing.id;
  }
  const id = newId();
  const ts = nowIso();
  await db.run(
    'INSERT INTO authors (id, name, name_sort, name_norm, source_author_id, is_sample, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, name.trim(), authorSortName(name), norm, n(sourceAuthorId), bool(isSample), ts, ts],
  );
  return id;
}

async function linkAuthors(db: Db, bookId: string, authors: BookDraft['authors'], isSample: boolean): Promise<void> {
  await db.run('DELETE FROM book_authors WHERE book_id = ?', [bookId]);
  const seen = new Set<string>();
  let pos = 0;
  for (const a of authors) {
    if (!a.name?.trim()) continue;
    const id = await upsertAuthor(db, a.name, a.sourceAuthorId, isSample);
    if (seen.has(id)) continue;
    seen.add(id);
    await db.run('INSERT INTO book_authors (book_id, author_id, position) VALUES (?, ?, ?)', [bookId, id, pos++]);
  }
}

async function linkSubjects(db: Db, bookId: string, subjects: string[]): Promise<void> {
  await db.run('DELETE FROM book_subjects WHERE book_id = ?', [bookId]);
  for (const name of subjects) {
    const norm = normalize(name);
    if (!norm) continue;
    let row = await db.get<{ id: string }>('SELECT id FROM subjects WHERE name_norm = ?', [norm]);
    if (!row) {
      row = { id: newId() };
      await db.run('INSERT INTO subjects (id, name, name_norm) VALUES (?, ?, ?)', [row.id, name.trim(), norm]);
    }
    await db.run('INSERT OR IGNORE INTO book_subjects (book_id, subject_id) VALUES (?, ?)', [bookId, row.id]);
  }
}

export async function setBookTags(db: Db, bookId: string, tags: string[], notify = true): Promise<void> {
  const run = async () => {
    await db.run('DELETE FROM book_tags WHERE book_id = ?', [bookId]);
    for (const name of tags) {
      const norm = normalize(name);
      if (!norm) continue;
      let row = await db.get<{ id: string }>('SELECT id FROM tags WHERE name_norm = ?', [norm]);
      if (!row) {
        row = { id: newId() };
        await db.run('INSERT INTO tags (id, name, name_norm, created_at) VALUES (?, ?, ?, ?)', [row.id, name.trim(), norm, nowIso()]);
      }
      await db.run('INSERT OR IGNORE INTO book_tags (book_id, tag_id) VALUES (?, ?)', [bookId, row.id]);
    }
    await db.run('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM book_tags)');
  };
  if (notify) {
    await db.transaction(run);
    emit(['books', 'tags']);
  } else await run();
}

function draftValues(d: BookDraft): SqlValue[] {
  return [
    d.title.trim(),
    n(d.subtitle?.trim() || null),
    titleSortKey(d.title),
    n(d.isbn10 || null),
    n(d.isbn13 || null),
    n(d.publisher?.trim() || null),
    n(d.editionYear),
    n(d.firstPublishYear),
    n(d.pageCount),
    n(d.language || null),
    n(d.description?.trim() || null),
    n(d.genreId || null),
    n(d.category || null),
    n(d.seriesName?.trim() || null),
    n(d.seriesIndex?.trim() || null),
    n(d.source || null),
    n(d.sourceWorkId || null),
    n(d.sourceEditionId || null),
    n(d.sourceCoverId),
  ];
}

const DRAFT_COLUMNS =
  'title, subtitle, title_sort, isbn10, isbn13, publisher, edition_year, first_publish_year, page_count, language, description, genre_id, category, series_name, series_index, source, source_work_id, source_edition_id, source_cover_id';

async function nextReadingListPos(db: Db): Promise<number> {
  const r = await db.get<{ m: number | null }>("SELECT MAX(reading_list_pos) AS m FROM books WHERE status = 'want_to_read'");
  return (r?.m ?? 0) + 1;
}

export async function createBook(db: Db, draft: BookDraft, opts: CreateBookOptions = {}, notify = true): Promise<string> {
  const id = newId();
  const ts = nowIso();
  const status = opts.status ?? 'none';
  const isSample = !!opts.isSample;
  const run = async () => {
    const pos = status === 'want_to_read' ? await nextReadingListPos(db) : null;
    await db.run(
      `INSERT INTO books (id, ${DRAFT_COLUMNS}, cover_file, cover_source, status, reading_list_pos, is_favorite, is_sample, created_at, updated_at)
       VALUES (?, ${DRAFT_COLUMNS.split(',').map(() => '?').join(', ')}, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, ...draftValues(draft), n(opts.coverFile), n(opts.coverSource), status, pos, bool(opts.isFavorite), bool(isSample), ts, ts],
    );
    await linkAuthors(db, id, draft.authors, isSample);
    await linkSubjects(db, id, draft.subjects ?? []);
    if (opts.tags?.length) await setBookTags(db, id, opts.tags, false);
  };
  if (notify) {
    await db.transaction(run);
    emit(['books']);
  } else await run();
  return id;
}

export async function updateBook(db: Db, id: string, draft: BookDraft): Promise<void> {
  await db.transaction(async () => {
    const sets = DRAFT_COLUMNS.split(',').map((c) => `${c.trim()} = ?`).join(', ');
    await db.run(`UPDATE books SET ${sets}, updated_at = ? WHERE id = ?`, [...draftValues(draft), nowIso(), id]);
    const sample = await db.get<{ is_sample: number }>('SELECT is_sample FROM books WHERE id = ?', [id]);
    await linkAuthors(db, id, draft.authors, sample?.is_sample === 1);
    if (draft.subjects) await linkSubjects(db, id, draft.subjects);
    await cleanupOrphans(db);
  });
  emit(['books']);
}

export async function setCover(db: Db, id: string, file: string | null, source: 'openlibrary' | 'user' | null): Promise<void> {
  await db.run('UPDATE books SET cover_file = ?, cover_source = ?, updated_at = ? WHERE id = ?', [file, source, nowIso(), id]);
  emit(['books']);
}

export async function setFavorite(db: Db, id: string, fav: boolean): Promise<void> {
  await db.run('UPDATE books SET is_favorite = ?, updated_at = ? WHERE id = ?', [bool(fav), nowIso(), id]);
  emit(['books']);
}

/** Removes authors, subjects and tags that no book references anymore. */
export async function cleanupOrphans(db: Db): Promise<void> {
  await db.run('DELETE FROM authors WHERE id NOT IN (SELECT author_id FROM book_authors)');
  await db.run('DELETE FROM subjects WHERE id NOT IN (SELECT subject_id FROM book_subjects)');
  await db.run('DELETE FROM tags WHERE id NOT IN (SELECT tag_id FROM book_tags)');
}

/** Deletes a book incl. sessions, notes and links (R-9.1). Returns the cover file so the caller can delete it. */
export async function deleteBook(db: Db, id: string): Promise<{ coverFile: string | null }> {
  const row = await db.get<{ cover_file: string | null }>('SELECT cover_file FROM books WHERE id = ?', [id]);
  await db.transaction(async () => {
    await db.run('DELETE FROM books WHERE id = ?', [id]);
    await cleanupOrphans(db);
  });
  emit(['books', 'sessions', 'notes', 'tags', 'shelves']);
  return { coverFile: row?.cover_file ?? null };
}

export async function getAuthors(db: Db, bookId: string): Promise<Book['authors']> {
  return db.all<{ id: string; name: string; sourceAuthorId: string | null }>(
    `SELECT a.id, a.name, a.source_author_id AS sourceAuthorId FROM book_authors ba JOIN authors a ON a.id = ba.author_id
     WHERE ba.book_id = ? ORDER BY ba.position`,
    [bookId],
  );
}

export interface BookDetail {
  book: Book;
  subjects: string[];
  tags: string[];
  genreName: string | null;
}

export async function getBook(db: Db, id: string): Promise<BookDetail | null> {
  const row = await db.get<BookRow & { genre_name: string | null }>(
    'SELECT b.*, g.name AS genre_name FROM books b LEFT JOIN genres g ON g.id = b.genre_id WHERE b.id = ?',
    [id],
  );
  if (!row) return null;
  const authors = await getAuthors(db, id);
  const subjects = await db.all<{ name: string }>(
    'SELECT s.name FROM book_subjects bs JOIN subjects s ON s.id = bs.subject_id WHERE bs.book_id = ? ORDER BY s.name',
    [id],
  );
  const tags = await db.all<{ name: string }>(
    'SELECT t.name FROM book_tags bt JOIN tags t ON t.id = bt.tag_id WHERE bt.book_id = ? ORDER BY t.name',
    [id],
  );
  return { book: toBook(row, authors), subjects: subjects.map((s) => s.name), tags: tags.map((t) => t.name), genreName: row.genre_name };
}

export async function getBookCount(db: Db): Promise<number> {
  return (await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM books'))?.c ?? 0;
}

export async function duplicateCandidates(db: Db): Promise<DuplicateCandidate[]> {
  const rows = await db.all<{ id: string; title: string; isbn10: string | null; isbn13: string | null; source_work_id: string | null; first_author: string | null }>(
    `SELECT b.id, b.title, b.isbn10, b.isbn13, b.source_work_id,
       (SELECT a.name FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id ORDER BY ba.position LIMIT 1) AS first_author
     FROM books b`,
  );
  return rows.map((r) => ({ id: r.id, title: r.title, isbn10: r.isbn10, isbn13: r.isbn13, sourceWorkId: r.source_work_id, firstAuthor: r.first_author }));
}

// ---------- Library list ----------

export type LibrarySort = 'title' | 'author' | 'last_read' | 'rating' | 'added';

export interface LibraryFilter {
  search?: string;
  statuses?: BookStatus[];
  genreIds?: string[];
  minRating?: number | null; // half stars
  unratedOnly?: boolean;
  readYear?: number | null;
  favoritesOnly?: boolean;
  shelfId?: string | null;
  sort?: LibrarySort;
}

export interface LibraryItem {
  id: string;
  title: string;
  subtitle: string | null;
  coverFile: string | null;
  status: BookStatus;
  isFavorite: boolean;
  pageCount: number | null;
  authors: string | null;
  rating: number | null;
  lastFinished: string | null;
  editionYear: number | null;
  firstPublishYear: number | null;
  readingListPos: number | null;
  progressPages: number | null;
  progressPercent: number | null;
}

const RATING_SQL = `(SELECT s.rating FROM reading_sessions s WHERE s.book_id = b.id AND s.status = 'finished' AND s.rating IS NOT NULL
  ORDER BY COALESCE(s.finished_on, s.started_on, substr(s.created_at, 1, 10)) DESC, s.created_at DESC LIMIT 1)`;

export const LIBRARY_SELECT = `SELECT b.id, b.title, b.subtitle, b.cover_file AS coverFile, b.status, b.is_favorite AS isFavorite,
  b.page_count AS pageCount, b.edition_year AS editionYear, b.first_publish_year AS firstPublishYear, b.reading_list_pos AS readingListPos,
  (SELECT group_concat(name, ', ') FROM (SELECT a.name FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id ORDER BY ba.position)) AS authors,
  (SELECT a.name_sort FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id ORDER BY ba.position LIMIT 1) AS authorSort,
  ${RATING_SQL} AS rating,
  (SELECT MAX(s.finished_on) FROM reading_sessions s WHERE s.book_id = b.id AND s.status = 'finished') AS lastFinished,
  (SELECT s.progress_pages FROM reading_sessions s WHERE s.book_id = b.id AND s.status IN ('reading','paused') ORDER BY s.created_at DESC LIMIT 1) AS progressPages,
  (SELECT s.progress_percent FROM reading_sessions s WHERE s.book_id = b.id AND s.status IN ('reading','paused') ORDER BY s.created_at DESC LIMIT 1) AS progressPercent
FROM books b`;

type RawItem = Omit<LibraryItem, 'isFavorite'> & { isFavorite: number; authorSort: string | null };

export function toItem(r: RawItem): LibraryItem {
  const { authorSort: _ignored, ...rest } = r;
  return { ...rest, isFavorite: r.isFavorite === 1 };
}

const ORDER: Record<LibrarySort, string> = {
  title: 'b.title_sort COLLATE NOCASE ASC',
  author: "COALESCE(authorSort, 'zzz') COLLATE NOCASE ASC, b.title_sort ASC",
  last_read: 'lastFinished IS NULL, lastFinished DESC, b.title_sort ASC',
  rating: 'rating IS NULL, rating DESC, b.title_sort ASC',
  added: 'b.created_at DESC',
};

export async function listLibrary(db: Db, f: LibraryFilter = {}): Promise<LibraryItem[]> {
  const where: string[] = [];
  const params: SqlValue[] = [];
  const term = f.search ? normalize(f.search) : '';
  if (term) {
    const p = likePattern(term);
    where.push(`(b.title_sort LIKE ? ESCAPE '\\' OR lower(b.title) LIKE ? ESCAPE '\\' OR lower(COALESCE(b.subtitle, '')) LIKE ? ESCAPE '\\'
      OR EXISTS (SELECT 1 FROM book_authors ba JOIN authors a ON a.id = ba.author_id WHERE ba.book_id = b.id AND a.name_norm LIKE ? ESCAPE '\\')
      OR EXISTS (SELECT 1 FROM book_tags bt JOIN tags t ON t.id = bt.tag_id WHERE bt.book_id = b.id AND t.name_norm LIKE ? ESCAPE '\\')
      OR b.isbn13 LIKE ? ESCAPE '\\' OR b.isbn10 LIKE ? ESCAPE '\\')`);
    params.push(p, p, p, p, p, p, p);
  }
  if (f.statuses?.length) {
    where.push(`b.status IN (${f.statuses.map(() => '?').join(',')})`);
    params.push(...f.statuses);
  }
  if (f.genreIds?.length) {
    where.push(`b.genre_id IN (${f.genreIds.map(() => '?').join(',')})`);
    params.push(...f.genreIds);
  }
  if (f.unratedOnly) where.push(`${RATING_SQL} IS NULL`);
  else if (f.minRating != null) {
    where.push(`${RATING_SQL} >= ?`);
    params.push(f.minRating);
  }
  if (f.readYear) {
    where.push("EXISTS (SELECT 1 FROM reading_sessions s WHERE s.book_id = b.id AND s.status = 'finished' AND substr(s.finished_on, 1, 4) = ?)");
    params.push(String(f.readYear));
  }
  if (f.favoritesOnly) where.push('b.is_favorite = 1');
  if (f.shelfId) {
    where.push('EXISTS (SELECT 1 FROM shelf_books sb WHERE sb.book_id = b.id AND sb.shelf_id = ?)');
    params.push(f.shelfId);
  }
  const sql = `${LIBRARY_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${ORDER[f.sort ?? 'title']}`;
  const rows = await db.all<RawItem>(sql, params);
  return rows.map(toItem);
}

export async function listByStatus(db: Db, status: BookStatus, limit = 1000): Promise<LibraryItem[]> {
  const order = status === 'want_to_read' ? 'b.reading_list_pos IS NULL, b.reading_list_pos ASC, b.created_at ASC' : 'b.updated_at DESC';
  const rows = await db.all<RawItem>(`${LIBRARY_SELECT} WHERE b.status = ? ORDER BY ${order} LIMIT ?`, [status, limit]);
  return rows.map(toItem);
}

export async function recentlyFinished(db: Db, limit = 10): Promise<LibraryItem[]> {
  const rows = await db.all<RawItem>(
    `${LIBRARY_SELECT} WHERE EXISTS (SELECT 1 FROM reading_sessions s WHERE s.book_id = b.id AND s.status = 'finished' AND s.finished_on IS NOT NULL)
     ORDER BY lastFinished DESC LIMIT ?`,
    [limit],
  );
  return rows.map(toItem);
}

/** Moves a book one position up/down on the reading list. */
export async function moveInReadingList(db: Db, bookId: string, direction: -1 | 1): Promise<void> {
  const list = await db.all<{ id: string }>(
    "SELECT id FROM books WHERE status = 'want_to_read' ORDER BY reading_list_pos IS NULL, reading_list_pos ASC, created_at ASC",
  );
  const idx = list.findIndex((b) => b.id === bookId);
  const target = idx + direction;
  if (idx < 0 || target < 0 || target >= list.length) return;
  [list[idx], list[target]] = [list[target], list[idx]];
  await db.transaction(async () => {
    for (let i = 0; i < list.length; i++) await db.run('UPDATE books SET reading_list_pos = ? WHERE id = ?', [i + 1, list[i].id]);
  });
  emit(['books']);
}

export async function readYears(db: Db): Promise<number[]> {
  const rows = await db.all<{ y: string }>(
    "SELECT DISTINCT substr(finished_on, 1, 4) AS y FROM reading_sessions WHERE status = 'finished' AND finished_on IS NOT NULL ORDER BY y DESC",
  );
  return rows.map((r) => Number(r.y));
}

export async function listGenres(db: Db): Promise<{ id: string; name: string; isBuiltin: boolean }[]> {
  const rows = await db.all<{ id: string; name: string; is_builtin: number }>('SELECT id, name, is_builtin FROM genres ORDER BY is_builtin DESC, sort, name');
  return rows.map((r) => ({ id: r.id, name: r.name, isBuiltin: r.is_builtin === 1 }));
}

export async function addGenre(db: Db, name: string): Promise<string> {
  const existing = await db.get<{ id: string }>('SELECT id FROM genres WHERE lower(name) = lower(?)', [name.trim()]);
  if (existing) return existing.id;
  const id = `custom_${newId()}`;
  await db.run('INSERT INTO genres (id, name, is_builtin, sort) VALUES (?, ?, 0, 1000)', [id, name.trim()]);
  emit(['books']);
  return id;
}

export async function setBookStatusRaw(db: Db, bookId: string, status: BookStatus): Promise<void> {
  const current = await db.get<{ status: BookStatus }>('SELECT status FROM books WHERE id = ?', [bookId]);
  const pos = status === 'want_to_read' && current?.status !== 'want_to_read' ? await nextReadingListPos(db) : undefined;
  if (pos !== undefined) {
    await db.run('UPDATE books SET status = ?, reading_list_pos = ?, updated_at = ? WHERE id = ?', [status, pos, nowIso(), bookId]);
  } else {
    await db.run('UPDATE books SET status = ?, updated_at = ? WHERE id = ?', [status, nowIso(), bookId]);
  }
}
