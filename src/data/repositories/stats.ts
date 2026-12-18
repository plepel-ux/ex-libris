import type { StatSession } from '../../domain/stats';
import type { Db } from '../db';

/** All finished sessions with the book data needed by domain/stats. */
export async function loadStatSessions(db: Db): Promise<StatSession[]> {
  const rows = await db.all<{
    sessionId: string; bookId: string; title: string; coverFile: string | null; finishedOn: string | null;
    finishedPrecision: StatSession['finishedPrecision']; rating: number | null; pageCount: number | null; genreId: string | null;
    category: StatSession['category']; firstPublishYear: number | null; editionYear: number | null;
  }>(
    `SELECT s.id AS sessionId, b.id AS bookId, b.title, b.cover_file AS coverFile, s.finished_on AS finishedOn,
       s.finished_precision AS finishedPrecision, s.rating, b.page_count AS pageCount, b.genre_id AS genreId, b.category,
       b.first_publish_year AS firstPublishYear, b.edition_year AS editionYear
     FROM reading_sessions s JOIN books b ON b.id = s.book_id
     WHERE s.status = 'finished'`,
  );
  const authors = await db.all<{ bookId: string; id: string; name: string }>(
    `SELECT ba.book_id AS bookId, a.id, a.name FROM book_authors ba JOIN authors a ON a.id = ba.author_id
     WHERE ba.book_id IN (SELECT DISTINCT book_id FROM reading_sessions WHERE status = 'finished') ORDER BY ba.position`,
  );
  const byBook = new Map<string, { id: string; name: string }[]>();
  for (const a of authors) byBook.set(a.bookId, [...(byBook.get(a.bookId) ?? []), { id: a.id, name: a.name }]);
  return rows.map((r) => ({ ...r, authors: byBook.get(r.bookId) ?? [] }));
}
