import type { EditionSummary } from '../../sources/types';

const LANG: Record<string, string> = {
  de: 'Deutsch', en: 'Englisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch', nl: 'Niederländisch', pt: 'Portugiesisch',
  ru: 'Russisch', ja: 'Japanisch', sv: 'Schwedisch', da: 'Dänisch', no: 'Norwegisch', pl: 'Polnisch', la: 'Latein', el: 'Griechisch',
  zh: 'Chinesisch', tr: 'Türkisch', cs: 'Tschechisch', fi: 'Finnisch', hu: 'Ungarisch',
};

export function languageName(code: string | null | undefined): string | null {
  if (!code) return null;
  return LANG[code] ?? code.toUpperCase();
}

/** "Deutsch · Fischer · 1967 · 1008 S." */
export function editionLine(e: Pick<EditionSummary, 'language' | 'publisher' | 'year' | 'pageCount'> | null): string {
  if (!e) return '';
  return [languageName(e.language), e.publisher, e.year, e.pageCount ? `${e.pageCount} S.` : null].filter(Boolean).join(' · ');
}
