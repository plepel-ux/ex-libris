export type DatePrecision = 'day' | 'month' | 'year';

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Local calendar date as YYYY-MM-DD. */
export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): string {
  return toIsoDate(new Date());
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function yearOf(isoDate: string | null | undefined): number | null {
  if (!isoDate) return null;
  const y = Number(isoDate.slice(0, 4));
  return Number.isFinite(y) ? y : null;
}

/** 1-12, or null when unknown. */
export function monthOf(isoDate: string | null | undefined): number | null {
  if (!isoDate || isoDate.length < 7) return null;
  const m = Number(isoDate.slice(5, 7));
  return m >= 1 && m <= 12 ? m : null;
}

/** Normalizes a date to the first day of its month/year according to precision. */
export function truncateDate(isoDate: string, precision: DatePrecision): string {
  if (precision === 'year') return `${isoDate.slice(0, 4)}-01-01`;
  if (precision === 'month') return `${isoDate.slice(0, 7)}-01`;
  return isoDate.slice(0, 10);
}

export function formatDate(isoDate: string | null | undefined, precision: DatePrecision | null = 'day'): string {
  if (!isoDate) return '';
  const y = isoDate.slice(0, 4);
  const m = Number(isoDate.slice(5, 7));
  const d = Number(isoDate.slice(8, 10));
  if (precision === 'year') return y;
  if (precision === 'month') return `${MONTHS[m - 1]} ${y}`;
  return `${d}. ${MONTHS[m - 1]} ${y}`;
}

export function formatDateShort(isoDate: string | null | undefined, precision: DatePrecision | null = 'day'): string {
  if (!isoDate) return '';
  const y = isoDate.slice(0, 4);
  const m = Number(isoDate.slice(5, 7));
  const d = Number(isoDate.slice(8, 10));
  if (precision === 'year') return y;
  if (precision === 'month') return `${MONTHS_SHORT[m - 1]} ${y}`;
  return `${d}. ${MONTHS_SHORT[m - 1]} ${y}`;
}

export function monthName(month: number): string {
  return MONTHS[month - 1] ?? '';
}

export function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Share of the current year that has passed (0..1). */
export function yearProgress(now = new Date()): number {
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const end = new Date(now.getFullYear() + 1, 0, 1).getTime();
  return (now.getTime() - start) / (end - start);
}

/** Parses German input: "12.03.2026" (day), "03.2026" (month), "2026" (year). Returns ISO date or null. */
export function parseGermanDate(input: string, precision: DatePrecision): string | null {
  const s = input.trim();
  let iso: string | null = null;
  if (precision === 'year') {
    const m = s.match(/^(\d{4})$/);
    if (m) iso = `${m[1]}-01-01`;
  } else if (precision === 'month') {
    const m = s.match(/^(\d{1,2})[./-](\d{4})$/);
    if (m) iso = `${m[2]}-${m[1].padStart(2, '0')}-01`;
  } else {
    const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (m) iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  return iso && isValidIsoDate(iso) ? iso : null;
}

export function toGermanInput(iso: string | null | undefined, precision: DatePrecision | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (precision === 'year') return y;
  if (precision === 'month') return `${m}.${y}`;
  return `${d}.${m}.${y}`;
}
