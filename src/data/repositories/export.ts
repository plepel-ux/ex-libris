import type { CsvBookRow } from '../../domain/csv';
import { t } from '../../strings/de';
import type { BookStatus } from '../../domain/types';
import type { Db } from '../db';

/** Rows for the CSV export (one line per book, SPEC 10.3). */
export async function csvRows(db: Db): Promise<CsvBookRow[]> {
  const books = await db.all<{
    id: string; title: string; subtitle: string | null; isbn13: string | null; isbn10: string | null; publisher: string | null;
    edition_year: number | null; first_publish_year: number | null; page_count: number | null; language: string | null;
    genre: string | null; category: string | null; status: BookStatus; is_favorite: number; created_at: string;
  }>(
    `SELECT b.id, b.title, b.subtitle, b.isbn13, b.isbn10, b.publisher, b.edition_year, b.first_publish_year, b.page_count,
            b.language, g.name AS genre, b.category, b.status, b.is_favorite, b.created_at
     FROM books b LEFT JOIN genres g ON g.id = b.genre_id ORDER BY b.title_sort`,
  );
  const group = async (sql: string) => {
    const map = new Map<string, string[]>();
    for (const r of await db.all<{ bookId: string; v: string }>(sql)) map.set(r.bookId, [...(map.get(r.bookId) ?? []), r.v]);
    return map;
  };
  const authors = await group('SELECT ba.book_id AS bookId, a.name AS v FROM book_authors ba JOIN authors a ON a.id = ba.author_id ORDER BY ba.position');
  const tags = await group('SELECT bt.book_id AS bookId, t.name AS v FROM book_tags bt JOIN tags t ON t.id = bt.tag_id ORDER BY t.name');
  const shelves = await group('SELECT sb.book_id AS bookId, s.name AS v FROM shelf_books sb JOIN shelves s ON s.id = sb.shelf_id ORDER BY s.sort');
  const sessions = await db.all<{ book_id: string; status: string; started_on: string | null; finished_on: string | null; rating: number | null }>(
    `SELECT book_id, status, started_on, finished_on, rating FROM reading_sessions
     ORDER BY COALESCE(finished_on, started_on, substr(created_at, 1, 10)) ASC, created_at ASC`,
  );
  const per = new Map<string, typeof sessions>();
  for (const s of sessions) per.set(s.book_id, [...(per.get(s.book_id) ?? []), s]);

  return books.map((b) => {
    const ss = per.get(b.id) ?? [];
    const finished = ss.filter((s) => s.status === 'finished');
    const lastRated = [...finished].reverse().find((s) => s.rating != null);
    const last = ss[ss.length - 1];
    return {
      title: b.title, subtitle: b.subtitle, authors: authors.get(b.id) ?? [], isbn13: b.isbn13, isbn10: b.isbn10, publisher: b.publisher,
      editionYear: b.edition_year, firstPublishYear: b.first_publish_year, pageCount: b.page_count, language: b.language, genre: b.genre,
      category: b.category === 'fiction' ? t.form.fiction : b.category === 'nonfiction' ? t.form.nonfiction : null,
      status: t.status[b.status], readCount: finished.length, lastStarted: last?.started_on ?? null,
      lastFinished: finished[finished.length - 1]?.finished_on ?? null, rating: lastRated?.rating ?? null,
      favorite: b.is_favorite === 1, tags: tags.get(b.id) ?? [], shelves: shelves.get(b.id) ?? [], createdAt: b.created_at,
    };
  });
}
