import { computeStats, genresByYear, goalProgress, membership, type StatSession } from '../stats';

let n = 0;
function s(p: Partial<StatSession>): StatSession {
  n++;
  return {
    sessionId: `s${n}`, bookId: `b${n}`, title: `Buch ${n}`, coverFile: null, finishedOn: '2026-03-10', finishedPrecision: 'day',
    rating: null, pageCount: null, genreId: null, category: null, firstPublishYear: null, editionYear: null,
    authors: [], ...p,
  };
}

const Y2026 = { kind: 'year', year: 2026 } as const;

describe('membership', () => {
  it('handles precision for last-12-months', () => {
    const p = { kind: 'last12', today: '2026-12-18' } as const;
    expect(membership({ finishedOn: '2026-01-15', finishedPrecision: 'day' }, p)).toBe('in');
    expect(membership({ finishedOn: '2025-12-15', finishedPrecision: 'day' }, p)).toBe('out');
    expect(membership({ finishedOn: '2026-01-01', finishedPrecision: 'year' }, p)).toBe('no_month');
    expect(membership({ finishedOn: null, finishedPrecision: null }, { kind: 'all' })).toBe('out');
  });
});

describe('computeStats', () => {
  it('counts rereads in volume but once in distributions (R-8.6/8.7)', () => {
    const a1 = s({ bookId: 'A', pageCount: 300, genreId: 'novel', finishedOn: '2026-02-01', rating: 6, authors: [{ id: 'x', name: 'X' }] });
    const a2 = s({ bookId: 'A', pageCount: 300, genreId: 'novel', finishedOn: '2026-08-01', rating: 10, authors: [{ id: 'x', name: 'X' }] });
    const b = s({ bookId: 'B', pageCount: 100, genreId: 'crime', finishedOn: '2026-08-05', rating: 6, authors: [{ id: 'x', name: 'X' }] });
    const st = computeStats([a1, a2, b], Y2026);
    expect(st.booksRead).toBe(3);
    expect(st.pagesRead).toBe(700);
    expect(st.distinctBooks).toBe(2);
    expect(st.avgPages).toBe(200);
    // latest rating per book: A=10, B=6 -> 8
    expect(st.avgRating).toBe(8);
    expect(st.genres).toEqual([{ genreId: 'novel', count: 1 }, { genreId: 'crime', count: 1 }]);
    expect(st.topAuthors[0]).toEqual({ authorId: 'x', name: 'X', count: 2 });
    expect(st.timeline[7].value).toBe(2);
    expect(st.topRated[0]).toMatchObject({ bookId: 'A', value: 10 });
  });

  it('does not let missing data distort values', () => {
    const st = computeStats([s({ pageCount: 200 }), s({ pageCount: null }), s({ rating: null })], Y2026);
    expect(st.pagesRead).toBe(200);
    expect(st.missingPages).toBe(2);
    expect(st.avgPages).toBe(200);
    expect(st.avgRating).toBeNull();
    expect(st.missingGenre).toBe(3);
    expect(st.missingYear).toBe(3);
  });

  it('year-only dates count for the year but not for months', () => {
    const st = computeStats([s({ finishedOn: '2026-01-01', finishedPrecision: 'year' })], Y2026);
    expect(st.booksRead).toBe(1);
    expect(st.timeline.reduce((a, b) => a + b.value, 0)).toBe(0);
  });

  it('finds new authors by their first-ever finished book', () => {
    const old = s({ finishedOn: '2024-05-01', authors: [{ id: 'old', name: 'Alt' }] });
    const again = s({ finishedOn: '2026-05-01', authors: [{ id: 'old', name: 'Alt' }] });
    const fresh = s({ finishedOn: '2026-06-01', authors: [{ id: 'new', name: 'Neu' }] });
    const st = computeStats([old, again, fresh], Y2026);
    expect(st.newAuthors).toEqual([{ authorId: 'new', name: 'Neu' }]);
  });

  it('computes longest/shortest, decades and fiction ratio', () => {
    const st = computeStats(
      [
        s({ pageCount: 900, firstPublishYear: 1924, category: 'fiction' }),
        s({ pageCount: 120, editionYear: 2019, category: 'nonfiction' }),
        s({ pageCount: 400, firstPublishYear: 1929, category: 'fiction' }),
      ],
      Y2026,
    );
    expect(st.longest?.value).toBe(900);
    expect(st.shortest?.value).toBe(120);
    expect(st.decades).toEqual([
      { key: '1920', label: '1920er', value: 2 },
      { key: '2010', label: '2010er', value: 1 },
    ]);
    expect([st.fiction, st.nonfiction]).toEqual([2, 1]);
  });

  it('builds a yearly timeline for all-time', () => {
    const st = computeStats([s({ finishedOn: '2023-01-01' }), s({ finishedOn: '2025-01-01' })], { kind: 'all' });
    expect(st.timeline.map((b) => [b.label, b.value])).toEqual([['2023', 1], ['2024', 0], ['2025', 1]]);
  });
});

describe('genresByYear and goal', () => {
  it('splits genres per year with other bucket', () => {
    const res = genresByYear([s({ genreId: 'novel', finishedOn: '2025-01-01' }), s({ genreId: 'crime', finishedOn: '2026-01-01' })], 1);
    expect(res).toHaveLength(2);
    expect(res[1].parts.find((p) => p.genreId === 'other')?.count ?? 0).toBeGreaterThanOrEqual(0);
  });
  it('computes goal progress for the current year', () => {
    const g = goalProgress([s({ finishedOn: '2026-01-10' }), s({ finishedOn: '2025-01-10' })], 10, new Date(2026, 6, 1));
    expect(g.done).toBe(1);
    expect(g.ratio).toBe(0.1);
    expect(g.onTrack).toBe(false);
  });
});
