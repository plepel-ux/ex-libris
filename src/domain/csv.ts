import { formatRating } from '../lib/format';

export interface CsvBookRow {
  title: string;
  subtitle: string | null;
  authors: string[];
  isbn13: string | null;
  isbn10: string | null;
  publisher: string | null;
  editionYear: number | null;
  firstPublishYear: number | null;
  pageCount: number | null;
  language: string | null;
  genre: string | null;
  category: string | null;
  status: string;
  readCount: number;
  lastStarted: string | null;
  lastFinished: string | null;
  rating: number | null;
  favorite: boolean;
  tags: string[];
  shelves: string[];
  createdAt: string;
}

const HEADERS = [
  'Titel', 'Untertitel', 'Autoren', 'ISBN-13', 'ISBN-10', 'Verlag', 'Ausgabejahr', 'Ersterscheinung', 'Seiten',
  'Sprache', 'Genre', 'Belletristik/Sachbuch', 'Status', 'Anzahl Lektüren', 'Letzter Beginn', 'Letztes Ende',
  'Bewertung', 'Favorit', 'Tags', 'Regale', 'Hinzugefügt am',
];

function cell(v: string | number | null | undefined): string {
  if (v == null) return '';
  const s = String(v);
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Semicolon separated, UTF-8 BOM, CRLF – opens correctly in German Excel (SPEC 10.3). */
export function toCsv(rows: CsvBookRow[]): string {
  const lines = [HEADERS.join(';')];
  for (const r of rows) {
    lines.push(
      [
        r.title, r.subtitle, r.authors.join('; '), r.isbn13, r.isbn10, r.publisher, r.editionYear, r.firstPublishYear,
        r.pageCount, r.language, r.genre, r.category, r.status, r.readCount, r.lastStarted, r.lastFinished,
        formatRating(r.rating), r.favorite ? 'ja' : 'nein', r.tags.join('; '), r.shelves.join('; '), r.createdAt.slice(0, 10),
      ]
        .map(cell)
        .join(';'),
    );
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
