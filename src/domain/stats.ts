import type { DatePrecision } from '../lib/dates';
import { MONTHS_SHORT, yearProgress } from '../lib/dates';
import type { Category } from './types';

/** One finished reading session joined with the book data needed for statistics. */
export interface StatSession {
  sessionId: string;
  bookId: string;
  title: string;
  coverFile: string | null;
  finishedOn: string | null;
  finishedPrecision: DatePrecision | null;
  rating: number | null;
  pageCount: number | null;
  genreId: string | null;
  category: Category | null;
  firstPublishYear: number | null;
  editionYear: number | null;
  authors: { id: string; name: string }[];
}

export type Period = { kind: 'year'; year: number } | { kind: 'last12'; today: string } | { kind: 'all' };

type Membership = 'in' | 'out' | 'no_month';

function monthIndex(iso: string): number {
  return Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
}

/** R-8.2–8.4: which sessions belong to a period. */
export function membership(s: Pick<StatSession, 'finishedOn' | 'finishedPrecision'>, p: Period): Membership {
  if (!s.finishedOn) return 'out';
  if (p.kind === 'all') return 'in';
  if (p.kind === 'year') return Number(s.finishedOn.slice(0, 4)) === p.year ? 'in' : 'out';
  const end = monthIndex(p.today);
  const start = end - 11;
  if (s.finishedPrecision === 'year') {
    const y = Number(s.finishedOn.slice(0, 4));
    const touches = y * 12 + 11 >= start && y * 12 <= end;
    return touches ? 'no_month' : 'out';
  }
  const m = monthIndex(s.finishedOn);
  return m >= start && m <= end ? 'in' : 'out';
}

export interface Bucket {
  key: string;
  label: string;
  value: number;
}

export interface RankedBook {
  bookId: string;
  title: string;
  coverFile: string | null;
  value: number;
}

export interface Stats {
  booksRead: number;
  pagesRead: number;
  missingPages: number;
  avgPages: number | null;
  avgRating: number | null; // half stars
  ratedBooks: number;
  noMonth: number;
  timeline: Bucket[];
  genres: { genreId: string; count: number }[];
  missingGenre: number;
  fiction: number;
  nonfiction: number;
  missingCategory: number;
  topAuthors: { authorId: string; name: string; count: number }[];
  newAuthors: { authorId: string; name: string }[];
  longest: RankedBook | null;
  shortest: RankedBook | null;
  topRated: RankedBook[];
  decades: Bucket[];
  missingYear: number;
  distinctBooks: number;
}

/** Latest session per book within a list (newest finish date wins). */
function latestPerBook(sessions: StatSession[]): StatSession[] {
  const map = new Map<string, StatSession>();
  for (const s of sessions) {
    const prev = map.get(s.bookId);
    if (!prev || (s.finishedOn ?? '') > (prev.finishedOn ?? '')) map.set(s.bookId, s);
  }
  return [...map.values()];
}

function timelineBuckets(sessions: StatSession[], p: Period): Bucket[] {
  if (p.kind === 'year') {
    const counts = new Array(12).fill(0);
    for (const s of sessions) {
      if (s.finishedPrecision === 'year' || !s.finishedOn) continue;
      counts[Number(s.finishedOn.slice(5, 7)) - 1]++;
    }
    return counts.map((v, i) => ({ key: `${p.year}-${String(i + 1).padStart(2, '0')}`, label: MONTHS_SHORT[i], value: v }));
  }
  if (p.kind === 'last12') {
    const end = monthIndex(p.today);
    const buckets: Bucket[] = [];
    for (let m = end - 11; m <= end; m++) {
      const y = Math.floor(m / 12);
      const mo = (m % 12) + 1;
      buckets.push({ key: `${y}-${String(mo).padStart(2, '0')}`, label: MONTHS_SHORT[mo - 1], value: 0 });
    }
    for (const s of sessions) {
      if (s.finishedPrecision === 'year' || !s.finishedOn) continue;
      const idx = monthIndex(s.finishedOn) - (end - 11);
      if (idx >= 0 && idx < 12) buckets[idx].value++;
    }
    return buckets;
  }
  // all: one bucket per year, contiguous from the first to the last year
  const years = sessions.filter((s) => s.finishedOn).map((s) => Number(s.finishedOn!.slice(0, 4)));
  if (years.length === 0) return [];
  const min = Math.min(...years);
  const max = Math.max(...years);
  const buckets: Bucket[] = [];
  for (let y = min; y <= max; y++) buckets.push({ key: String(y), label: String(y), value: 0 });
  for (const y of years) buckets[y - min].value++;
  return buckets;
}

export function computeStats(all: StatSession[], p: Period): Stats {
  const inPeriod: StatSession[] = [];
  let noMonth = 0;
  for (const s of all) {
    const m = membership(s, p);
    if (m === 'in') inPeriod.push(s);
    else if (m === 'no_month') noMonth++;
  }

  // Volume values count every session (R-8.6)
  let pagesRead = 0;
  let missingPages = 0;
  for (const s of inPeriod) {
    if (s.pageCount && s.pageCount > 0) pagesRead += s.pageCount;
    else missingPages++;
  }

  // Distribution values count each book once (R-8.7), using its latest session in the period
  const books = latestPerBook(inPeriod);
  const withPages = books.filter((b) => b.pageCount && b.pageCount > 0);
  const avgPages = withPages.length ? withPages.reduce((a, b) => a + b.pageCount!, 0) / withPages.length : null;

  // R-8.8: latest rating per book in the period
  const ratedLatest = latestPerBook(inPeriod.filter((s) => s.rating != null));
  const avgRating = ratedLatest.length ? ratedLatest.reduce((a, b) => a + b.rating!, 0) / ratedLatest.length : null;

  const genreCounts = new Map<string, number>();
  let missingGenre = 0;
  let fiction = 0;
  let nonfiction = 0;
  let missingCategory = 0;
  const decadeCounts = new Map<number, number>();
  let missingYear = 0;
  const authorCounts = new Map<string, { name: string; books: Set<string> }>();

  for (const b of books) {
    if (b.genreId) genreCounts.set(b.genreId, (genreCounts.get(b.genreId) ?? 0) + 1);
    else missingGenre++;
    if (b.category === 'fiction') fiction++;
    else if (b.category === 'nonfiction') nonfiction++;
    else missingCategory++;
    const year = b.firstPublishYear ?? b.editionYear;
    if (year) {
      const d = Math.floor(year / 10) * 10;
      decadeCounts.set(d, (decadeCounts.get(d) ?? 0) + 1);
    } else missingYear++;
    for (const a of b.authors) {
      const e = authorCounts.get(a.id) ?? { name: a.name, books: new Set<string>() };
      e.books.add(b.bookId);
      authorCounts.set(a.id, e);
    }
  }

  // New authors: first-ever finished session (across all data) lies inside the period
  const firstByAuthor = new Map<string, { name: string; s: StatSession }>();
  for (const s of all) {
    if (!s.finishedOn) continue;
    for (const a of s.authors) {
      const prev = firstByAuthor.get(a.id);
      if (!prev || s.finishedOn < prev.s.finishedOn!) firstByAuthor.set(a.id, { name: a.name, s });
    }
  }
  const newAuthors = [...firstByAuthor.entries()]
    .filter(([, v]) => membership(v.s, p) === 'in')
    .map(([authorId, v]) => ({ authorId, name: v.name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  const toRanked = (s: StatSession, value: number): RankedBook => ({ bookId: s.bookId, title: s.title, coverFile: s.coverFile, value });
  const sortedByPages = [...withPages].sort((a, b) => b.pageCount! - a.pageCount!);

  const topRated = [...ratedLatest]
    .sort((a, b) => b.rating! - a.rating! || (b.finishedOn ?? '').localeCompare(a.finishedOn ?? ''))
    .slice(0, 10)
    .map((s) => toRanked(s, s.rating!));

  return {
    booksRead: inPeriod.length,
    pagesRead,
    missingPages,
    avgPages,
    avgRating,
    ratedBooks: ratedLatest.length,
    noMonth,
    timeline: timelineBuckets(inPeriod, p),
    genres: [...genreCounts.entries()].map(([genreId, count]) => ({ genreId, count })).sort((a, b) => b.count - a.count),
    missingGenre,
    fiction,
    nonfiction,
    missingCategory,
    topAuthors: [...authorCounts.entries()]
      .map(([authorId, v]) => ({ authorId, name: v.name, count: v.books.size }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'de'))
      .slice(0, 10),
    newAuthors,
    longest: sortedByPages[0] ? toRanked(sortedByPages[0], sortedByPages[0].pageCount!) : null,
    shortest: sortedByPages.length ? toRanked(sortedByPages[sortedByPages.length - 1], sortedByPages[sortedByPages.length - 1].pageCount!) : null,
    topRated,
    decades: [...decadeCounts.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([d, v]) => ({ key: String(d), label: `${d}er`, value: v })),
    missingYear,
    distinctBooks: books.length,
  };
}

/** Genre shares per year (distinct books per year), top genres + "other". */
export function genresByYear(all: StatSession[], top = 6): { year: number; parts: { genreId: string; count: number }[] }[] {
  const byYear = new Map<number, StatSession[]>();
  for (const s of all) {
    if (!s.finishedOn) continue;
    const y = Number(s.finishedOn.slice(0, 4));
    byYear.set(y, [...(byYear.get(y) ?? []), s]);
  }
  const total = new Map<string, number>();
  const perYear = [...byYear.entries()].map(([year, list]) => {
    const counts = new Map<string, number>();
    for (const b of latestPerBook(list)) {
      const g = b.genreId ?? 'unknown';
      counts.set(g, (counts.get(g) ?? 0) + 1);
      total.set(g, (total.get(g) ?? 0) + 1);
    }
    return { year, counts };
  });
  const topIds = [...total.entries()].filter(([g]) => g !== 'unknown').sort((a, b) => b[1] - a[1]).slice(0, top).map(([g]) => g);
  return perYear
    .sort((a, b) => a.year - b.year)
    .map(({ year, counts }) => {
      const parts = topIds.map((g) => ({ genreId: g, count: counts.get(g) ?? 0 }));
      const other = [...counts.entries()].filter(([g]) => !topIds.includes(g)).reduce((a, [, c]) => a + c, 0);
      if (other) parts.push({ genreId: 'other', count: other });
      return { year, parts };
    });
}

export interface GoalProgress {
  goal: number;
  done: number;
  ratio: number;
  expected: number;
  onTrack: boolean;
}

/** Yearly goal: finished sessions in the current calendar year (SPEC 8.4). */
export function goalProgress(all: StatSession[], goal: number, now = new Date()): GoalProgress {
  const year = now.getFullYear();
  const done = all.filter((s) => s.finishedOn && Number(s.finishedOn.slice(0, 4)) === year).length;
  const expected = goal * yearProgress(now);
  return { goal, done, ratio: goal > 0 ? Math.min(1, done / goal) : 0, expected, onTrack: done >= Math.floor(expected) };
}
