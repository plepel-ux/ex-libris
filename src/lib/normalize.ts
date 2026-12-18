/** Lowercase, strip diacritics and collapse whitespace – used for search and de-duplication. */
export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const LEADING_ARTICLES = new Set([
  'der', 'die', 'das', 'ein', 'eine', 'the', 'a', 'an', 'le', 'la', 'les', 'el', 'il', 'lo', 'los', 'las',
]);

/** Sort key for titles: normalized, without a leading article ("Der Zauberberg" -> "zauberberg"). */
export function titleSortKey(title: string): string {
  const n = normalize(title);
  const [first, ...rest] = n.split(' ');
  if (rest.length > 0 && first && LEADING_ARTICLES.has(first)) return rest.join(' ');
  return n;
}

/** "Thomas Mann" -> "Mann, Thomas". Names that already contain a comma are kept. */
export function authorSortName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (trimmed.includes(',')) return trimmed;
  const parts = trimmed.split(' ');
  if (parts.length < 2) return trimmed;
  const last = parts.pop()!;
  return `${last}, ${parts.join(' ')}`;
}

/** Escape % and _ for SQL LIKE with ESCAPE '\'. */
export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
