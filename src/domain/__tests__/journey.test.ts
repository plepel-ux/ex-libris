import { buildJourney } from '../journey';
import type { StatSession } from '../stats';

const s = (id: string, bookId: string, finishedOn: string | null, precision: StatSession['finishedPrecision'] = 'day', pageCount: number | null = 100): StatSession => ({
  sessionId: id, bookId, title: bookId, coverFile: null, finishedOn, finishedPrecision: finishedOn ? precision : null,
  rating: null, pageCount, genreId: null, category: null, firstPublishYear: null, editionYear: null, authors: [],
});

describe('buildJourney', () => {
  it('groups by year and month, newest first, with undated last', () => {
    const j = buildJourney([
      s('1', 'a', '2025-03-10'),
      s('2', 'b', '2026-07-01'),
      s('3', 'c', '2026-01-01', 'year', null),
      s('4', 'd', null),
      s('5', 'e', '2026-07-20'),
    ]);
    expect(j.map((y) => y.year)).toEqual([2026, 2025, null]);
    expect(j[0].books).toBe(3);
    expect(j[0].pages).toBe(200);
    expect(j[0].months.map((m) => m.month)).toEqual([7, null]);
    expect(j[0].months[0].entries.map((e) => e.sessionId)).toEqual(['5', '2']);
  });

  it('numbers rereads chronologically', () => {
    const j = buildJourney([s('2', 'a', '2026-05-01'), s('1', 'a', '2020-05-01')]);
    expect(j[0].months[0].entries[0].readingNo).toBe(2);
    expect(j[1].months[0].entries[0].readingNo).toBe(1);
  });

  it('handles empty input', () => {
    expect(buildJourney([])).toEqual([]);
  });
});
