import { normalize } from '../lib/normalize';
import type { Category } from './types';

export interface GenreDef {
  id: string;
  name: string;
  category: Category | null;
}

/** Built-in genres. IDs are stable (stored in the DB and in backups) – never rename an id. */
export const BUILTIN_GENRES: GenreDef[] = [
  { id: 'novel', name: 'Roman', category: 'fiction' },
  { id: 'crime', name: 'Krimi & Thriller', category: 'fiction' },
  { id: 'fantasy', name: 'Fantasy', category: 'fiction' },
  { id: 'scifi', name: 'Science-Fiction', category: 'fiction' },
  { id: 'historical_fiction', name: 'Historischer Roman', category: 'fiction' },
  { id: 'classics', name: 'Klassiker', category: 'fiction' },
  { id: 'short_stories', name: 'Erzählungen', category: 'fiction' },
  { id: 'poetry', name: 'Lyrik', category: 'fiction' },
  { id: 'drama', name: 'Drama', category: 'fiction' },
  { id: 'comics', name: 'Comic & Graphic Novel', category: 'fiction' },
  { id: 'children', name: 'Kinder- & Jugendbuch', category: null },
  { id: 'biography', name: 'Biografie & Memoiren', category: 'nonfiction' },
  { id: 'history', name: 'Geschichte', category: 'nonfiction' },
  { id: 'philosophy', name: 'Philosophie', category: 'nonfiction' },
  { id: 'psychology', name: 'Psychologie', category: 'nonfiction' },
  { id: 'science', name: 'Wissenschaft', category: 'nonfiction' },
  { id: 'business', name: 'Wirtschaft', category: 'nonfiction' },
  { id: 'politics', name: 'Politik & Gesellschaft', category: 'nonfiction' },
  { id: 'travel', name: 'Reise', category: 'nonfiction' },
  { id: 'self_help', name: 'Ratgeber', category: 'nonfiction' },
  { id: 'arts', name: 'Kunst & Kultur', category: 'nonfiction' },
  { id: 'religion', name: 'Religion & Spiritualität', category: 'nonfiction' },
  { id: 'cooking', name: 'Kochen & Essen', category: 'nonfiction' },
  { id: 'nature', name: 'Natur & Umwelt', category: 'nonfiction' },
];

/**
 * Subject keyword -> genre. Order matters: the first rule matching any subject wins,
 * so specific genres come before generic ones ("fiction" -> novel last).
 * Keywords are matched against normalized subject names as whole words.
 */
const RULES: [string, string[]][] = [
  ['comics', ['comic books strips', 'comics', 'graphic novels', 'manga']],
  ['children', ['juvenile fiction', 'juvenile literature', 'children s fiction', 'children s stories', 'kinderbuch', 'jugendbuch', 'young adult fiction']],
  ['crime', ['detective and mystery stories', 'mystery', 'crime', 'thriller', 'thrillers', 'suspense', 'krimi', 'kriminalroman', 'police procedural']],
  ['fantasy', ['fantasy', 'fantasy fiction', 'magic', 'dragons']],
  ['scifi', ['science fiction', 'dystopias', 'space opera', 'utopias']],
  ['historical_fiction', ['historical fiction', 'historischer roman']],
  ['poetry', ['poetry', 'poems', 'lyrik', 'gedichte']],
  ['drama', ['drama', 'plays', 'theater']],
  ['short_stories', ['short stories', 'erzahlungen', 'novellen']],
  ['biography', ['biography', 'autobiography', 'memoirs', 'biographie', 'biografie']],
  ['philosophy', ['philosophy', 'philosophie', 'ethics', 'stoics']],
  ['psychology', ['psychology', 'psychologie', 'cognitive science']],
  ['history', ['history', 'geschichte', 'world war 1939 1945', 'historiography']],
  ['business', ['economics', 'business', 'management', 'finance', 'wirtschaft']],
  ['politics', ['political science', 'politics and government', 'sociology', 'social sciences', 'politik']],
  ['science', ['science', 'physics', 'biology', 'mathematics', 'astronomy', 'chemistry', 'evolution', 'neuroscience']],
  ['travel', ['travel', 'description and travel', 'reise']],
  ['self_help', ['self help', 'self actualization psychology', 'personal development', 'ratgeber', 'success']],
  ['religion', ['religion', 'spirituality', 'buddhism', 'christianity', 'theology']],
  ['cooking', ['cooking', 'cookbooks', 'kochen']],
  ['nature', ['nature', 'ecology', 'environment', 'climate']],
  ['arts', ['art', 'music', 'architecture', 'photography', 'film']],
  ['classics', ['classic literature', 'classics']],
  ['novel', ['fiction', 'novel', 'roman', 'literary fiction', 'fiction general']],
];

const FICTION_HINTS = ['fiction', 'novel', 'roman', 'poetry', 'drama', 'short stories'];
const NONFICTION_HINTS = ['nonfiction', 'non fiction', 'sachbuch', 'biography', 'history', 'philosophy', 'science', 'psychology'];

function matches(subject: string, keyword: string): boolean {
  return subject === keyword || ` ${subject} `.includes(` ${keyword} `);
}

/** Suggests a genre from Open Library subjects. Returns null when nothing matches clearly (R-6.9). */
export function suggestGenre(subjects: string[]): string | null {
  const norm = subjects.map(normalize).filter(Boolean);
  if (norm.length === 0) return null;
  // A novel about philosophy is still a novel: when subjects mark the book as fiction,
  // only fiction genres (and audience genres without category) are considered.
  const isFiction = norm.some((s) => matches(s, 'fiction') && !s.includes('nonfiction'));
  for (const [genre, keywords] of RULES) {
    if (isFiction && BUILTIN_GENRES.find((g) => g.id === genre)?.category === 'nonfiction') continue;
    if (norm.some((s) => keywords.some((k) => matches(s, k)))) return genre;
  }
  return null;
}

export function suggestCategory(subjects: string[], genreId: string | null): Category | null {
  const g = BUILTIN_GENRES.find((x) => x.id === genreId);
  if (g?.category) return g.category;
  const norm = subjects.map(normalize);
  const fiction = norm.some((s) => FICTION_HINTS.some((k) => matches(s, k)) && !s.includes('nonfiction'));
  const nonfiction = norm.some((s) => NONFICTION_HINTS.some((k) => matches(s, k)));
  if (fiction && !nonfiction) return 'fiction';
  if (nonfiction && !fiction) return 'nonfiction';
  return null;
}

const NOISE = [
  'accessible book', 'protected daisy', 'in library', 'lending library', 'large type books', 'open library staff picks',
  'internet archive wishlist', 'reading level', 'nyt', 'new york times', 'overdrive', 'long now manual', 'translations into',
  'english language', 'german language', 'fiction general', 'literature', 'readers',
];

/** Filters obviously technical/noisy subjects and limits the list (CLAUDE.md 8.3). */
export function cleanSubjects(subjects: string[], max = 15): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of subjects) {
    const s = raw.trim();
    const n = normalize(s);
    if (!n || n.length > 60 || seen.has(n)) continue;
    if (NOISE.some((x) => n.includes(x))) continue;
    if (/^\d/.test(n) || n.includes('award') || n.includes('=')) continue;
    seen.add(n);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}
