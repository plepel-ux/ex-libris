import type { Db } from '../../data/db';
import { createBook, deleteBook, setCover } from '../../data/repositories/books';
import { changeStatus } from '../../data/repositories/sessions';
import type { BookDraft, BookStatus } from '../../domain/types';
import { today } from '../../lib/dates';
import { bookSource } from '../../sources/registry';
import { deleteCover, downloadCover, importUserCover } from '../../storage/covers';
import { USER_AGENT } from '../app/config';

export async function saveNewBook(
  db: Db,
  draft: BookDraft,
  opts: { status: BookStatus; tags: string[]; isFavorite?: boolean },
): Promise<string> {
  const simple = opts.status === 'want_to_read' || opts.status === 'none';
  const id = await createBook(db, draft, { status: simple ? opts.status : 'none', tags: opts.tags, isFavorite: opts.isFavorite });
  if (!simple) await changeStatus(db, id, opts.status, today());
  return id;
}

/** Downloads the cover once and stores it permanently. Returns false if no cover is available. */
export async function fetchCover(db: Db, bookId: string, draft: Pick<BookDraft, 'sourceCoverId' | 'isbn13' | 'isbn10'>): Promise<boolean> {
  const url = bookSource.coverUrl(draft.sourceCoverId ?? null, 'L', draft.isbn13 ?? draft.isbn10 ?? null);
  if (!url) return false;
  const file = await downloadCover(url, bookId, USER_AGENT);
  if (!file) return false;
  await setCover(db, bookId, file, 'openlibrary');
  return true;
}

export async function replaceCoverFromGallery(db: Db, bookId: string, oldFile: string | null, uri: string): Promise<void> {
  const file = await importUserCover(uri, bookId);
  await setCover(db, bookId, file, 'user');
  deleteCover(oldFile);
}

export async function removeCover(db: Db, bookId: string, oldFile: string | null): Promise<void> {
  await setCover(db, bookId, null, null);
  deleteCover(oldFile);
}

export async function removeBook(db: Db, bookId: string): Promise<void> {
  const { coverFile } = await deleteBook(db, bookId);
  deleteCover(coverFile);
}
