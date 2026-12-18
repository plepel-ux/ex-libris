import type { StatSession } from './stats';

export interface JourneyEntry extends StatSession {
  /** 1 for the first finished reading of a book, 2 for the second, … */
  readingNo: number;
}

export interface JourneyMonth {
  /** 1–12, or null when only the year is known */
  month: number | null;
  entries: JourneyEntry[];
}

export interface JourneyYear {
  /** null = finished without any date */
  year: number | null;
  books: number;
  pages: number;
  months: JourneyMonth[];
}

const dateKey = (s: StatSession) => s.finishedOn ?? '';

/**
 * Groups finished readings chronologically (newest first): year → month.
 * Readings with year precision go to a "without month" group at the end of their year;
 * readings without a date form a separate group at the very end.
 */
export function buildJourney(sessions: StatSession[]): JourneyYear[] {
  // Number repeated readings per book in chronological order (undated count as earliest).
  const chrono = [...sessions].sort((a, b) => dateKey(a).localeCompare(dateKey(b)) || a.sessionId.localeCompare(b.sessionId));
  const seen = new Map<string, number>();
  const entries: JourneyEntry[] = chrono.map((s) => {
    const n = (seen.get(s.bookId) ?? 0) + 1;
    seen.set(s.bookId, n);
    return { ...s, readingNo: n };
  });

  const years = new Map<number | null, JourneyYear>();
  for (const e of entries) {
    const y = e.finishedOn ? Number(e.finishedOn.slice(0, 4)) : null;
    const m = e.finishedOn && e.finishedPrecision !== 'year' ? Number(e.finishedOn.slice(5, 7)) : null;
    let year = years.get(y);
    if (!year) {
      year = { year: y, books: 0, pages: 0, months: [] };
      years.set(y, year);
    }
    year.books += 1;
    year.pages += e.pageCount ?? 0;
    let month = year.months.find((x) => x.month === m);
    if (!month) {
      month = { month: m, entries: [] };
      year.months.push(month);
    }
    month.entries.push(e);
  }

  const out = [...years.values()];
  for (const y of out) {
    y.months.sort((a, b) => (b.month ?? 0) - (a.month ?? 0));
    for (const m of y.months) m.entries.sort((a, b) => dateKey(b).localeCompare(dateKey(a)) || b.readingNo - a.readingNo);
  }
  return out.sort((a, b) => (b.year ?? -1) - (a.year ?? -1));
}
