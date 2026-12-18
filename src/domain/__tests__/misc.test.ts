import { authorSortName, likePattern, normalize, titleSortKey } from '../../lib/normalize';
import { toCsv } from '../csv';
import { findDuplicates } from '../duplicates';
import { cleanSubjects, suggestCategory, suggestGenre } from '../genres';

describe('normalize', () => {
  it('normalizes umlauts, accents and articles', () => {
    expect(normalize('Über  Straße – Café!')).toBe('uber strasse cafe');
    expect(titleSortKey('Der Zauberberg')).toBe('zauberberg');
    expect(titleSortKey('The')).toBe('the');
    expect(authorSortName('Thomas Mann')).toBe('Mann, Thomas');
    expect(authorSortName('Mann, Thomas')).toBe('Mann, Thomas');
    expect(likePattern('50%_')).toBe('%50\\%\\_%');
  });
});

describe('duplicates', () => {
  const existing = [
    { id: '1', title: 'Der Zauberberg', isbn10: '3596294312', isbn13: null, sourceWorkId: 'OL1W', firstAuthor: 'Thomas Mann' },
    { id: '2', title: 'Buddenbrooks', isbn10: null, isbn13: null, sourceWorkId: null, firstAuthor: 'Thomas Mann' },
  ];
  it('warns strongly for the same ISBN across 10/13', () => {
    expect(findDuplicates({ title: 'x', isbn13: '9783596294312' }, existing)[0]).toMatchObject({ level: 'isbn', bookId: '1' });
  });
  it('hints for same work or same title + author', () => {
    expect(findDuplicates({ title: 'Magic Mountain', sourceWorkId: 'OL1W' }, existing)[0].level).toBe('work');
    expect(findDuplicates({ title: 'buddenbrooks', firstAuthor: 'thomas mann' }, existing)[0].level).toBe('title');
    expect(findDuplicates({ title: 'Buddenbrooks', firstAuthor: 'Someone Else' }, existing)).toEqual([]);
    expect(findDuplicates({ title: 'Buddenbrooks' }, existing, '2')).toEqual([]);
  });
});

describe('genres', () => {
  it('suggests genres from subjects, specific before generic', () => {
    expect(suggestGenre(['Fiction', 'Detective and mystery stories'])).toBe('crime');
    expect(suggestGenre(['Fiction', 'Germany, fiction'])).toBe('novel');
    expect(suggestGenre(['Stoics', 'Philosophy, Ancient'])).toBe('philosophy');
    expect(suggestGenre(['Fiction', 'Philosophy', 'Sanatoriums'])).toBe('novel');
    expect(suggestGenre(['Biography', 'Fiction'])).toBe('novel');
    expect(suggestGenre(['Accessible book'])).toBeNull();
    expect(suggestGenre([])).toBeNull();
  });
  it('suggests category', () => {
    expect(suggestCategory([], 'crime')).toBe('fiction');
    expect(suggestCategory(['History'], null)).toBe('nonfiction');
    expect(suggestCategory([], null)).toBeNull();
  });
  it('cleans noisy subjects', () => {
    expect(cleanSubjects(['Accessible book', 'Japan', 'japan', 'Protected DAISY', 'New York Times reviewed', 'Fiction'])).toEqual(['Japan', 'Fiction']);
  });
});

describe('csv', () => {
  it('writes BOM, semicolons and escapes', () => {
    const csv = toCsv([
      {
        title: 'Krieg; und "Frieden"', subtitle: null, authors: ['Leo Tolstoi'], isbn13: null, isbn10: null, publisher: null,
        editionYear: null, firstPublishYear: 1869, pageCount: 1500, language: 'de', genre: 'Klassiker', category: 'Belletristik',
        status: 'Gelesen', readCount: 2, lastStarted: '2026-01-01', lastFinished: '2026-03-01', rating: 9, favorite: true,
        tags: [], shelves: [], createdAt: '2026-01-01T10:00:00Z',
      },
    ]);
    expect(csv.startsWith('\uFEFFTitel;')).toBe(true);
    expect(csv).toContain('"Krieg; und ""Frieden"""');
    expect(csv).toContain(';4,5;ja;');
  });
});

import { formatDate, parseGermanDate, toGermanInput, truncateDate } from '../../lib/dates';

describe('dates', () => {
  it('parses and formats German dates with precision', () => {
    expect(parseGermanDate('3.4.2025', 'day')).toBe('2025-04-03');
    expect(parseGermanDate('31.02.2025', 'day')).toBeNull();
    expect(parseGermanDate('04.2025', 'month')).toBe('2025-04-01');
    expect(parseGermanDate('2019', 'year')).toBe('2019-01-01');
    expect(parseGermanDate('abc', 'day')).toBeNull();
    expect(toGermanInput('2025-04-03', 'day')).toBe('03.04.2025');
    expect(toGermanInput('2025-04-01', 'month')).toBe('04.2025');
    expect(formatDate('2026-03-12', 'day')).toBe('12. März 2026');
    expect(formatDate('2019-03-01', 'month')).toBe('März 2019');
    expect(formatDate('2019-01-01', 'year')).toBe('2019');
    expect(truncateDate('2019-07-15', 'year')).toBe('2019-01-01');
  });
});
