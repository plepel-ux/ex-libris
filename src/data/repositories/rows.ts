import type { DatePrecision } from '../../lib/dates';
import type { Book, BookStatus, Category, Note, ReadingSession, SessionStatus } from '../../domain/types';

export interface BookRow {
  id: string;
  title: string;
  subtitle: string | null;
  isbn10: string | null;
  isbn13: string | null;
  publisher: string | null;
  edition_year: number | null;
  first_publish_year: number | null;
  page_count: number | null;
  language: string | null;
  description: string | null;
  genre_id: string | null;
  category: Category | null;
  series_name: string | null;
  series_index: string | null;
  cover_file: string | null;
  cover_source: 'openlibrary' | 'user' | null;
  source: string | null;
  source_work_id: string | null;
  source_edition_id: string | null;
  source_cover_id: number | null;
  status: BookStatus;
  reading_list_pos: number | null;
  is_favorite: number;
  rank: number | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
}

export function toBook(r: BookRow, authors: Book['authors'] = []): Book {
  return {
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    isbn10: r.isbn10,
    isbn13: r.isbn13,
    publisher: r.publisher,
    editionYear: r.edition_year,
    firstPublishYear: r.first_publish_year,
    pageCount: r.page_count,
    language: r.language,
    description: r.description,
    genreId: r.genre_id,
    category: r.category,
    seriesName: r.series_name,
    seriesIndex: r.series_index,
    coverFile: r.cover_file,
    coverSource: r.cover_source,
    source: r.source,
    sourceWorkId: r.source_work_id,
    sourceEditionId: r.source_edition_id,
    sourceCoverId: r.source_cover_id,
    status: r.status,
    readingListPos: r.reading_list_pos,
    isFavorite: r.is_favorite === 1,
    rank: r.rank,
    isSample: r.is_sample === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    authors,
  };
}

export interface SessionRow {
  id: string;
  book_id: string;
  status: SessionStatus;
  started_on: string | null;
  started_precision: DatePrecision | null;
  finished_on: string | null;
  finished_precision: DatePrecision | null;
  progress_pages: number | null;
  progress_percent: number | null;
  rating: number | null;
  review: string | null;
  created_at: string;
  updated_at: string;
}

export function toSession(r: SessionRow): ReadingSession {
  return {
    id: r.id,
    bookId: r.book_id,
    status: r.status,
    startedOn: r.started_on,
    startedPrecision: r.started_precision,
    finishedOn: r.finished_on,
    finishedPrecision: r.finished_precision,
    progressPages: r.progress_pages,
    progressPercent: r.progress_percent,
    rating: r.rating,
    review: r.review,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export interface NoteRow {
  id: string;
  book_id: string;
  session_id: string | null;
  kind: 'note' | 'quote';
  text: string;
  page: string | null;
  is_favorite: number;
  created_at: string;
  updated_at: string;
}

export function toNote(r: NoteRow): Note {
  return {
    id: r.id,
    bookId: r.book_id,
    sessionId: r.session_id,
    kind: r.kind,
    text: r.text,
    page: r.page,
    isFavorite: r.is_favorite === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}
