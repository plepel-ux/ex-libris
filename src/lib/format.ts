const intFmt = new Intl.NumberFormat('de-DE');
const oneDecimal = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function formatInt(n: number): string {
  return intFmt.format(Math.round(n));
}

export function formatDecimal(n: number): string {
  return oneDecimal.format(n);
}

/** Rating in half stars (0-10) -> "4,5". */
export function formatRating(halfStars: number | null | undefined): string {
  if (halfStars == null) return '';
  return oneDecimal.format(halfStars / 2).replace(',0', '');
}

export function plural(n: number, one: string, many: string): string {
  return `${formatInt(n)} ${n === 1 ? one : many}`;
}
