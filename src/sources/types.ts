/** Neutral types shared by all book sources (Open Library now, Google Books later). */

export interface SourceAuthor {
  name: string;
  sourceAuthorId: string | null;
}

export interface EditionSummary {
  editionId: string;
  workId: string | null;
  title: string;
  subtitle: string | null;
  publisher: string | null;
  year: number | null;
  language: string | null; // ISO 639-1
  pageCount: number | null;
  isbn10: string | null;
  isbn13: string | null;
  coverId: number | null;
}

export interface SearchHit {
  workId: string;
  title: string;
  subtitle: string | null;
  authors: SourceAuthor[];
  firstPublishYear: number | null;
  coverId: number | null;
  editionCount: number;
  subjects: string[];
  /** Best-matching edition according to the source (prefers the user's language). */
  edition: EditionSummary | null;
}

export interface EditionDetails extends EditionSummary {
  authors: SourceAuthor[];
  description: string | null;
  subjects: string[];
  firstPublishYear: number | null;
  seriesName: string | null;
  seriesIndex: string | null;
}

export type CoverSize = 'S' | 'M' | 'L';

export type SourceErrorKind = 'offline' | 'timeout' | 'rate_limit' | 'server' | 'not_found' | 'invalid';

export class SourceError extends Error {
  constructor(public kind: SourceErrorKind, message?: string) {
    super(message ?? kind);
    this.name = 'SourceError';
  }
}

export interface BookSource {
  id: 'openlibrary' | 'googlebooks';
  search(query: string, opts?: { lang?: string; page?: number; signal?: AbortSignal }): Promise<SearchHit[]>;
  lookupIsbn(isbn: string, signal?: AbortSignal): Promise<EditionDetails | null>;
  listEditions(workId: string, opts?: { offset?: number; signal?: AbortSignal }): Promise<{ total: number; editions: EditionSummary[] }>;
  getEdition(editionId: string, signal?: AbortSignal): Promise<EditionDetails>;
  /** Details for a work without a concrete edition (fallback when the source lists none). */
  getWork(hit: SearchHit, signal?: AbortSignal): Promise<EditionDetails>;
  coverUrl(coverId: number | null, size: CoverSize, isbn?: string | null): string | null;
}
