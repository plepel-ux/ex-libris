import { cleanSubjects, suggestCategory, suggestGenre } from '../domain/genres';
import type { BookDraft } from '../domain/types';
import type { EditionDetails } from './types';

/** Converts source data into an editable draft. Missing values stay empty (R-6.1). */
export function detailsToDraft(d: EditionDetails, source: BookDraft['source'] = 'openlibrary'): BookDraft {
  const subjects = cleanSubjects(d.subjects);
  const genreId = suggestGenre(d.subjects);
  return {
    title: d.title,
    subtitle: d.subtitle,
    authors: d.authors.map((a) => ({ name: a.name, sourceAuthorId: a.sourceAuthorId })),
    isbn10: d.isbn10,
    isbn13: d.isbn13,
    publisher: d.publisher,
    editionYear: d.year,
    firstPublishYear: d.firstPublishYear,
    pageCount: d.pageCount,
    language: d.language,
    description: d.description,
    genreId,
    category: suggestCategory(d.subjects, genreId),
    seriesName: d.seriesName,
    seriesIndex: d.seriesIndex,
    subjects,
    source,
    sourceWorkId: d.workId,
    sourceEditionId: d.editionId || null,
    sourceCoverId: d.coverId,
  };
}
