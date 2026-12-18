/** Remove everything except digits and X. */
export function cleanIsbn(raw: string): string {
  return raw.replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function isValidIsbn10(s: string): boolean {
  if (!/^\d{9}[\dX]$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const c = s[i];
    const v = c === 'X' ? 10 : Number(c);
    sum += v * (10 - i);
  }
  return sum % 11 === 0;
}

export function isValidIsbn13(s: string): boolean {
  if (!/^\d{13}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 === 0 ? 1 : 3);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(s[12]);
}

export function isbn10to13(isbn10: string): string | null {
  if (!isValidIsbn10(isbn10)) return null;
  const core = `978${isbn10.slice(0, 9)}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
  return core + String((10 - (sum % 10)) % 10);
}

export function isbn13to10(isbn13: string): string | null {
  if (!isValidIsbn13(isbn13) || !isbn13.startsWith('978')) return null;
  const core = isbn13.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(core[i]) * (10 - i);
  const c = (11 - (sum % 11)) % 11;
  return core + (c === 10 ? 'X' : String(c));
}

/**
 * If the user's query is an ISBN (with or without hyphens/spaces), returns the normalized ISBN.
 * Otherwise null.
 */
export function detectIsbn(query: string): string | null {
  const trimmed = query.trim();
  if (!/^[\d\s\-Xx]+$/.test(trimmed)) return null;
  const c = cleanIsbn(trimmed);
  if (isValidIsbn13(c) || isValidIsbn10(c)) return c;
  return null;
}

/** Both representations for duplicate detection. */
export function isbnVariants(isbn: string | null | undefined): string[] {
  if (!isbn) return [];
  const c = cleanIsbn(isbn);
  const out = new Set<string>([c]);
  if (c.length === 10) {
    const v = isbn10to13(c);
    if (v) out.add(v);
  } else if (c.length === 13) {
    const v = isbn13to10(c);
    if (v) out.add(v);
  }
  return [...out];
}
