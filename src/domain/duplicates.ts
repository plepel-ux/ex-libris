import { normalize, titleSortKey } from '../lib/normalize';
import { isbnVariants } from './isbn';

export interface DuplicateCandidate {
  id: string;
  title: string;
  isbn10: string | null;
  isbn13: string | null;
  sourceWorkId: string | null;
  firstAuthor: string | null;
}

export type DuplicateLevel = 'isbn' | 'work' | 'title';

export interface DuplicateHit {
  level: DuplicateLevel;
  bookId: string;
  title: string;
}

/** R-6.5/6.6: strong warning for same ISBN, soft hint for same work or same title + first author. */
export function findDuplicates(
  draft: { title: string; isbn10?: string | null; isbn13?: string | null; sourceWorkId?: string | null; firstAuthor?: string | null },
  existing: DuplicateCandidate[],
  ignoreId?: string,
): DuplicateHit[] {
  const draftIsbns = new Set([...isbnVariants(draft.isbn10), ...isbnVariants(draft.isbn13)]);
  const titleKey = titleSortKey(draft.title);
  const authorKey = draft.firstAuthor ? normalize(draft.firstAuthor) : null;
  const hits: DuplicateHit[] = [];

  for (const b of existing) {
    if (b.id === ignoreId) continue;
    const bookIsbns = [...isbnVariants(b.isbn10), ...isbnVariants(b.isbn13)];
    if (draftIsbns.size > 0 && bookIsbns.some((i) => draftIsbns.has(i))) {
      hits.push({ level: 'isbn', bookId: b.id, title: b.title });
    } else if (draft.sourceWorkId && b.sourceWorkId === draft.sourceWorkId) {
      hits.push({ level: 'work', bookId: b.id, title: b.title });
    } else if (
      titleKey &&
      titleSortKey(b.title) === titleKey &&
      (authorKey == null || b.firstAuthor == null || normalize(b.firstAuthor) === authorKey)
    ) {
      hits.push({ level: 'title', bookId: b.id, title: b.title });
    }
  }
  const order: Record<DuplicateLevel, number> = { isbn: 0, work: 1, title: 2 };
  return hits.sort((a, b) => order[a.level] - order[b.level]);
}
