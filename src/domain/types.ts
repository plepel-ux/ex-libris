import type { DatePrecision } from '../lib/dates';

export type BookStatus = 'none' | 'want_to_read' | 'reading' | 'paused' | 'finished' | 'abandoned';
export type SessionStatus = 'reading' | 'paused' | 'finished' | 'abandoned';
export type Category = 'fiction' | 'nonfiction';

export const BOOK_STATUSES: BookStatus[] = ['want_to_read', 'reading', 'finished', 'paused', 'abandoned', 'none'];

export interface Author {
  id: string;
  name: string;
  sourceAuthorId?: string | null;
}

export interface Book {
  id: string;
  title: string;
  subtitle: string | null;
  isbn10: string | null;
  isbn13: string | null;
  publisher: string | null;
  editionYear: number | null;
  firstPublishYear: number | null;
  pageCount: number | null;
  language: string | null;
  description: string | null;
  genreId: string | null;
  category: Category | null;
  seriesName: string | null;
  seriesIndex: string | null;
  coverFile: string | null;
  coverSource: 'openlibrary' | 'user' | null;
  source: string | null;
  sourceWorkId: string | null;
  sourceEditionId: string | null;
  sourceCoverId: number | null;
  status: BookStatus;
  readingListPos: number | null;
  isFavorite: boolean;
  rank: number | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  authors: Author[];
}

export interface ReadingSession {
  id: string;
  bookId: string;
  status: SessionStatus;
  startedOn: string | null;
  startedPrecision: DatePrecision | null;
  finishedOn: string | null;
  finishedPrecision: DatePrecision | null;
  progressPages: number | null;
  progressPercent: number | null;
  rating: number | null; // half stars 0..10
  review: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  bookId: string;
  sessionId: string | null;
  kind: 'note' | 'quote';
  text: string;
  page: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Editable bibliographic fields (form + import from a source). */
export interface BookDraft {
  title: string;
  subtitle?: string | null;
  authors: { name: string; sourceAuthorId?: string | null }[];
  isbn10?: string | null;
  isbn13?: string | null;
  publisher?: string | null;
  editionYear?: number | null;
  firstPublishYear?: number | null;
  pageCount?: number | null;
  language?: string | null;
  description?: string | null;
  genreId?: string | null;
  category?: Category | null;
  seriesName?: string | null;
  seriesIndex?: string | null;
  subjects?: string[];
  source?: string | null;
  sourceWorkId?: string | null;
  sourceEditionId?: string | null;
  sourceCoverId?: number | null;
}
