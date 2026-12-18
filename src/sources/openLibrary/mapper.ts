import { cleanIsbn, isValidIsbn10, isValidIsbn13 } from '../../domain/isbn';
import type { EditionDetails, EditionSummary, SearchHit, SourceAuthor } from '../types';
import { editionSchema, searchDocSchema, type OlEdition, type OlWork, type SearchEdition } from './schemas';

const MARC_TO_ISO: Record<string, string> = {
  ger: 'de', eng: 'en', fre: 'fr', spa: 'es', ita: 'it', dut: 'nl', por: 'pt', rus: 'ru', jpn: 'ja', swe: 'sv',
  dan: 'da', nor: 'no', pol: 'pl', lat: 'la', gre: 'el', chi: 'zh', tur: 'tr', cze: 'cs', fin: 'fi', hun: 'hu',
  ara: 'ar', heb: 'he', kor: 'ko', cat: 'ca', ice: 'is', rum: 'ro', ukr: 'uk', hin: 'hi', per: 'fa', grc: 'grc',
};

export function marcToIso(code: string | undefined | null): string | null {
  if (!code) return null;
  const c = code.replace('/languages/', '').trim().toLowerCase();
  return MARC_TO_ISO[c] ?? (c.length === 2 ? c : null);
}

/** Last path segment of an Open Library key: "/works/OL1W" -> "OL1W". */
export function olId(key: string | undefined | null): string | null {
  if (!key) return null;
  const parts = key.split('/');
  return parts[parts.length - 1] || null;
}

/** Extracts a plausible 4-digit year from free text like "March 1995" or "c1967". */
export function extractYear(s: string | undefined | null): number | null {
  if (!s) return null;
  const m = s.match(/(1[0-9]{3}|20[0-9]{2})/);
  if (!m) return null;
  const y = Number(m[1]);
  return y <= new Date().getFullYear() + 1 ? y : null;
}

function splitIsbns(list: string[] | undefined): { isbn10: string | null; isbn13: string | null } {
  let isbn10: string | null = null;
  let isbn13: string | null = null;
  for (const raw of list ?? []) {
    const c = cleanIsbn(raw);
    if (!isbn13 && isValidIsbn13(c)) isbn13 = c;
    else if (!isbn10 && isValidIsbn10(c)) isbn10 = c;
  }
  return { isbn10, isbn13 };
}

function textValue(t: string | { value: string } | undefined): string | null {
  if (!t) return null;
  const v = typeof t === 'string' ? t : t.value;
  const trimmed = v.trim();
  return trimmed ? trimmed : null;
}

function searchEditionToSummary(e: SearchEdition, workId: string): EditionSummary {
  const { isbn10, isbn13 } = splitIsbns(e.isbn);
  return {
    editionId: olId(e.key)!,
    workId,
    title: e.title ?? '',
    subtitle: e.subtitle ?? null,
    publisher: e.publisher?.[0] ?? null,
    year: extractYear(e.publish_date?.[0]),
    language: marcToIso(e.language?.[0]),
    pageCount: null,
    isbn10,
    isbn13,
    coverId: e.cover_i ?? null,
  };
}

/** Maps search.json docs; invalid docs are skipped instead of failing the whole search. */
export function mapSearchDocs(docs: unknown[]): SearchHit[] {
  const hits: SearchHit[] = [];
  for (const raw of docs) {
    const parsed = searchDocSchema.safeParse(raw);
    if (!parsed.success) continue;
    const d = parsed.data;
    const workId = olId(d.key);
    if (!workId) continue;
    const names = d.author_name ?? [];
    const keys = d.author_key ?? [];
    const ed = d.editions?.docs?.[0];
    hits.push({
      workId,
      title: d.title,
      subtitle: d.subtitle ?? null,
      authors: names.map((name, i) => ({ name, sourceAuthorId: keys[i] ?? null })),
      firstPublishYear: d.first_publish_year ?? null,
      coverId: d.cover_i ?? null,
      editionCount: d.edition_count ?? 0,
      subjects: d.subject ?? [],
      edition: ed ? searchEditionToSummary(ed, workId) : null,
    });
  }
  return hits;
}

export function mapEditionSummary(raw: unknown): EditionSummary | null {
  const p = editionSchema.safeParse(raw);
  if (!p.success) return null;
  return editionToSummary(p.data);
}

function editionToSummary(e: OlEdition): EditionSummary {
  const { isbn10: i10a, isbn13: i13a } = splitIsbns(e.isbn_13);
  const { isbn10: i10b, isbn13: i13b } = splitIsbns(e.isbn_10);
  return {
    editionId: olId(e.key)!,
    workId: olId(e.works?.[0]?.key),
    title: e.title,
    subtitle: e.subtitle ?? null,
    publisher: e.publishers?.[0] ?? null,
    year: extractYear(e.publish_date),
    language: marcToIso(e.languages?.[0]?.key),
    pageCount: e.number_of_pages && e.number_of_pages > 0 ? e.number_of_pages : null,
    isbn10: i10b ?? i10a,
    isbn13: i13a ?? i13b,
    coverId: e.covers?.find((c) => c > 0) ?? null,
  };
}

/** "Fischer Taschenbücher ; 9431" -> name + index. */
export function parseSeries(s: string | undefined): { seriesName: string | null; seriesIndex: string | null } {
  if (!s) return { seriesName: null, seriesIndex: null };
  const m = s.match(/^(.*?)[\s;,]+(?:no\.?|nr\.?|bd\.?|band|vol\.?|#)?\s*(\d+[a-z]?)\s*\)?$/i);
  if (m && m[1].trim()) return { seriesName: m[1].replace(/[(;,\s]+$/, '').trim(), seriesIndex: m[2] };
  return { seriesName: s.trim() || null, seriesIndex: null };
}

/**
 * Combines edition + work data (R-6.2): edition fields win, the work fills description,
 * subjects and first publication year.
 */
export function mergeEditionWork(
  edition: OlEdition,
  work: OlWork | null,
  authors: SourceAuthor[],
  firstPublishYear: number | null,
): EditionDetails {
  const summary = editionToSummary(edition);
  const series = parseSeries(edition.series?.[0]);
  const subjects = [...(work?.subjects ?? []), ...(work?.subject_places ?? []), ...(edition.subjects ?? [])];
  return {
    ...summary,
    workId: summary.workId ?? olId(work?.key),
    authors,
    description: textValue(edition.description) ?? textValue(work?.description),
    subjects,
    firstPublishYear: firstPublishYear ?? extractYear(work?.first_publish_date) ?? null,
    seriesName: series.seriesName,
    seriesIndex: series.seriesIndex,
  };
}

/** Details from a work only (no edition available). */
export function workToDetails(hit: SearchHit, work: OlWork | null): EditionDetails {
  return {
    editionId: '',
    workId: hit.workId,
    title: hit.title,
    subtitle: hit.subtitle,
    publisher: null,
    year: null,
    language: null,
    pageCount: null,
    isbn10: null,
    isbn13: null,
    coverId: hit.coverId,
    authors: hit.authors,
    description: textValue(work?.description),
    subjects: [...(work?.subjects ?? hit.subjects), ...(work?.subject_places ?? [])],
    firstPublishYear: hit.firstPublishYear,
    seriesName: null,
    seriesIndex: null,
  };
}

export function authorKeysOf(edition: OlEdition, work: OlWork | null): string[] {
  const fromEdition = (edition.authors ?? []).map((a) => olId(a.key)).filter(Boolean) as string[];
  if (fromEdition.length) return fromEdition;
  return (work?.authors ?? []).map((a) => olId(a.author?.key)).filter(Boolean) as string[];
}
