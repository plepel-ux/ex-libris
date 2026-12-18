import { createBook } from './repositories/books';
import { addNote } from './repositories/notes';
import { addSession } from './repositories/sessions';
import { emit } from '../lib/events';
import type { BookStatus, Category } from '../domain/types';
import type { Db } from './db';

/**
 * Optional sample data (SPEC 11): public-domain classics with an invented reading history.
 * Everything is flagged is_sample = 1 and can be removed without touching real data.
 */
interface SampleBook {
  title: string;
  author: string;
  year: number | null;
  pages: number;
  genre: string;
  category: Category;
  /** [years ago, month, rating(half stars) | null, status] – sessions, oldest first */
  reads?: [number, number, number | null, 'finished' | 'abandoned'][];
  status?: BookStatus;
  progress?: number;
  fav?: boolean;
  notes?: { kind: 'note' | 'quote'; text: string; page?: string }[];
}

const BOOKS: SampleBook[] = [
  { title: 'Die Verwandlung', author: 'Franz Kafka', year: 1915, pages: 96, genre: 'classics', category: 'fiction', reads: [[2, 3, 9, 'finished']], fav: true,
    notes: [{ kind: 'quote', text: 'Als Gregor Samsa eines Morgens aus unruhigen Träumen erwachte, fand er sich in seinem Bett zu einem ungeheueren Ungeziefer verwandelt.', page: '5' }] },
  { title: 'Der Process', author: 'Franz Kafka', year: 1925, pages: 288, genre: 'classics', category: 'fiction', reads: [[1, 9, 7, 'finished']] },
  { title: 'Effi Briest', author: 'Theodor Fontane', year: 1895, pages: 352, genre: 'classics', category: 'fiction', reads: [[2, 6, 8, 'finished']] },
  { title: 'Buddenbrooks', author: 'Thomas Mann', year: 1901, pages: 768, genre: 'novel', category: 'fiction', reads: [[1, 2, 10, 'finished']], fav: true,
    notes: [{ kind: 'note', text: 'Der Verfall einer Familie über vier Generationen – erstaunlich modern erzählt.' }] },
  { title: 'Faust. Eine Tragödie', author: 'Johann Wolfgang von Goethe', year: 1808, pages: 200, genre: 'drama', category: 'fiction', reads: [[2, 11, 8, 'finished']],
    notes: [{ kind: 'quote', text: 'Da steh ich nun, ich armer Tor! Und bin so klug als wie zuvor.', page: '13' }] },
  { title: 'Die Leiden des jungen Werthers', author: 'Johann Wolfgang von Goethe', year: 1774, pages: 160, genre: 'classics', category: 'fiction', reads: [[1, 5, 6, 'finished']] },
  { title: 'Siddhartha', author: 'Hermann Hesse', year: 1922, pages: 128, genre: 'novel', category: 'fiction', reads: [[2, 1, 8, 'finished'], [0, 2, 10, 'finished']], fav: true },
  { title: 'Der Steppenwolf', author: 'Hermann Hesse', year: 1927, pages: 288, genre: 'novel', category: 'fiction', status: 'reading', progress: 120 },
  { title: 'Stolz und Vorurteil', author: 'Jane Austen', year: 1813, pages: 432, genre: 'classics', category: 'fiction', reads: [[1, 7, 9, 'finished']] },
  { title: 'Anna Karenina', author: 'Leo Tolstoi', year: 1878, pages: 1024, genre: 'classics', category: 'fiction', reads: [[0, 4, 9, 'finished']],
    notes: [{ kind: 'quote', text: 'Alle glücklichen Familien gleichen einander, jede unglückliche Familie ist auf ihre eigene Weise unglücklich.', page: '7' }] },
  { title: 'Schuld und Sühne', author: 'Fjodor Dostojewski', year: 1866, pages: 704, genre: 'classics', category: 'fiction', reads: [[0, 7, 8, 'finished']] },
  { title: 'Moby Dick', author: 'Herman Melville', year: 1851, pages: 720, genre: 'classics', category: 'fiction', reads: [[1, 11, null, 'abandoned']], status: 'abandoned' },
  { title: 'Madame Bovary', author: 'Gustave Flaubert', year: 1857, pages: 400, genre: 'classics', category: 'fiction', status: 'paused', progress: 150 },
  { title: 'Der Sandmann', author: 'E. T. A. Hoffmann', year: 1816, pages: 64, genre: 'short_stories', category: 'fiction', reads: [[0, 10, 7, 'finished']] },
  { title: 'Woyzeck', author: 'Georg Büchner', year: 1879, pages: 80, genre: 'drama', category: 'fiction', reads: [[2, 9, 7, 'finished']] },
  { title: 'Selbstbetrachtungen', author: 'Marc Aurel', year: null, pages: 240, genre: 'philosophy', category: 'nonfiction', reads: [[0, 1, 9, 'finished']],
    notes: [{ kind: 'note', text: 'Jeden Abend ein Kapitel. Ruhige Lektüre für unruhige Zeiten.' }] },
  { title: 'Also sprach Zarathustra', author: 'Friedrich Nietzsche', year: 1883, pages: 400, genre: 'philosophy', category: 'nonfiction', status: 'want_to_read' },
  { title: 'Über die Entstehung der Arten', author: 'Charles Darwin', year: 1859, pages: 600, genre: 'science', category: 'nonfiction', reads: [[1, 4, 8, 'finished']] },
  { title: 'Walden', author: 'Henry David Thoreau', year: 1854, pages: 352, genre: 'nature', category: 'nonfiction', reads: [[0, 6, 7, 'finished']] },
  { title: 'Die Schatzinsel', author: 'Robert Louis Stevenson', year: 1883, pages: 288, genre: 'children', category: 'fiction', status: 'want_to_read' },
  { title: 'Dracula', author: 'Bram Stoker', year: 1897, pages: 480, genre: 'novel', category: 'fiction', reads: [[0, 10, 8, 'finished']] },
  { title: 'Der Hund der Baskervilles', author: 'Arthur Conan Doyle', year: 1902, pages: 256, genre: 'crime', category: 'fiction', reads: [[1, 8, 8, 'finished']] },
  { title: 'Die Zeitmaschine', author: 'H. G. Wells', year: 1895, pages: 128, genre: 'scifi', category: 'fiction', status: 'want_to_read' },
  { title: 'Frankenstein', author: 'Mary Shelley', year: 1818, pages: 288, genre: 'scifi', category: 'fiction', reads: [[0, 3, 9, 'finished']] },
  { title: 'Neue Gedichte', author: 'Rainer Maria Rilke', year: 1907, pages: 180, genre: 'poetry', category: 'fiction', status: 'want_to_read' },
];

function dateFor(today: string, yearsAgo: number, month: number, day: number): string | null {
  const year = Number(today.slice(0, 4)) - yearsAgo;
  const d = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return d > today ? null : d;
}

export async function loadSampleData(db: Db, today: string): Promise<number> {
  let count = 0;
  await db.transaction(async () => {
    for (const b of BOOKS) {
      const base: BookStatus = b.status === 'want_to_read' ? 'want_to_read' : 'none';
      const id = await createBook(
        db,
        { title: b.title, authors: [{ name: b.author }], firstPublishYear: b.year, pageCount: b.pages, genreId: b.genre, category: b.category, language: 'de', source: 'manual' },
        { status: base, isFavorite: b.fav, isSample: true },
        false,
      );
      for (const [ago, month, rating, status] of b.reads ?? []) {
        const end = dateFor(today, ago, month, 20);
        if (!end) continue; // would be in the future
        const start = dateFor(today, ago, month, 2);
        await addSession(db, id, { status, startedOn: start, startedPrecision: 'day', finishedOn: end, finishedPrecision: 'day', rating, progressPercent: status === 'finished' ? 100 : 30 }, true, false);
      }
      if (b.status === 'reading' || b.status === 'paused') {
        const start = dateFor(today, 0, Math.max(1, Number(today.slice(5, 7)) - 1), 5) ?? today;
        await addSession(db, id, { status: b.status, startedOn: start, startedPrecision: 'day', progressPages: b.progress ?? null }, true, false);
      }
      for (const note of b.notes ?? []) await addNote(db, id, { kind: note.kind, text: note.text, page: note.page, isFavorite: note.kind === 'quote' }, true);
      count++;
    }
  });
  emit(['all']);
  return count;
}
