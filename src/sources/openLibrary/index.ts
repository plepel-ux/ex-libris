import type { BookSource, CoverSize, EditionDetails, EditionSummary, SearchHit, SourceAuthor } from '../types';
import { SourceError } from '../types';
import { getJson } from './client';
import { authorKeysOf, mapEditionSummary, mapSearchDocs, mergeEditionWork, olId, workToDetails } from './mapper';
import { authorSchema, editionSchema, editionsResponseSchema, searchResponseSchema, workSchema, type OlEdition, type OlWork } from './schemas';

const BASE = 'https://openlibrary.org';
const COVERS = 'https://covers.openlibrary.org';
const SEARCH_FIELDS = [
  'key', 'title', 'subtitle', 'author_name', 'author_key', 'first_publish_year', 'cover_i', 'edition_count', 'subject',
  'editions', 'editions.key', 'editions.title', 'editions.subtitle', 'editions.language', 'editions.publisher',
  'editions.publish_date', 'editions.isbn', 'editions.cover_i',
].join(',');

async function fetchWork(workId: string | null, signal?: AbortSignal): Promise<OlWork | null> {
  if (!workId) return null;
  const raw = await getJson(`${BASE}/works/${workId}.json`, signal);
  const p = workSchema.safeParse(raw);
  return p.success ? p.data : null;
}

async function fetchAuthors(keys: string[], signal?: AbortSignal): Promise<SourceAuthor[]> {
  const out: SourceAuthor[] = [];
  for (const key of keys.slice(0, 5)) {
    const raw = await getJson(`${BASE}/authors/${key}.json`, signal);
    const p = authorSchema.safeParse(raw);
    const name = p.success ? p.data.name ?? p.data.personal_name : undefined;
    if (name) out.push({ name, sourceAuthorId: key });
  }
  return out;
}

async function details(edition: OlEdition, known?: { authors?: SourceAuthor[]; firstPublishYear?: number | null }, signal?: AbortSignal) {
  const work = await fetchWork(olId(edition.works?.[0]?.key), signal);
  let authors = known?.authors ?? [];
  if (authors.length === 0) authors = await fetchAuthors(authorKeysOf(edition, work), signal);
  return mergeEditionWork(edition, work, authors, known?.firstPublishYear ?? null);
}

function parseEdition(raw: unknown): OlEdition {
  const p = editionSchema.safeParse(raw);
  if (!p.success) throw new SourceError('invalid');
  return p.data;
}

/** Remembers author names/first year from search hits, so loading an edition needs fewer requests. */
const hitContext = new Map<string, { authors: SourceAuthor[]; firstPublishYear: number | null }>();

export const openLibrary: BookSource = {
  id: 'openlibrary',

  async search(query, opts = {}) {
    const params = new URLSearchParams({ q: query.trim(), limit: '20', fields: SEARCH_FIELDS, page: String(opts.page ?? 1) });
    if (opts.lang) params.set('lang', opts.lang);
    const raw = await getJson(`${BASE}/search.json?${params.toString()}`, opts.signal);
    const p = searchResponseSchema.safeParse(raw);
    if (!p.success) throw new SourceError('invalid');
    const hits: SearchHit[] = mapSearchDocs(p.data.docs);
    for (const h of hits) hitContext.set(h.workId, { authors: h.authors, firstPublishYear: h.firstPublishYear });
    return hits;
  },

  async lookupIsbn(isbn, signal) {
    const raw = await getJson(`${BASE}/isbn/${isbn}.json`, signal);
    if (raw == null) return null;
    return details(parseEdition(raw), undefined, signal);
  },

  async listEditions(workId, opts = {}) {
    const raw = await getJson(`${BASE}/works/${workId}/editions.json?limit=50&offset=${opts.offset ?? 0}`, opts.signal);
    const p = editionsResponseSchema.safeParse(raw);
    if (!p.success) throw new SourceError('invalid');
    const editions = p.data.entries.map(mapEditionSummary).filter((e): e is EditionSummary => e != null);
    return { total: p.data.size ?? editions.length, editions };
  },

  async getEdition(editionId, signal) {
    const raw = await getJson(`${BASE}/books/${editionId}.json`, signal);
    if (raw == null) throw new SourceError('not_found');
    const edition = parseEdition(raw);
    const ctx = hitContext.get(olId(edition.works?.[0]?.key) ?? '');
    return details(edition, ctx, signal);
  },

  async getWork(hit, signal): Promise<EditionDetails> {
    return workToDetails(hit, await fetchWork(hit.workId, signal));
  },

  coverUrl(coverId, size: CoverSize, isbn) {
    if (coverId && coverId > 0) return `${COVERS}/b/id/${coverId}-${size}.jpg?default=false`;
    if (isbn) return `${COVERS}/b/isbn/${isbn}-${size}.jpg?default=false`;
    return null;
  },
};
