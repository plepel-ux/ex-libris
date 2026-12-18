import { clearCache, configureClient, resetThrottle } from '../client';
import { openLibrary } from '../index';
import { extractYear, marcToIso, parseSeries } from '../mapper';
import { detailsToDraft } from '../../toDraft';
import { SourceError } from '../../types';

const fx = (name: string) => require(`../__fixtures__/${name}.json`);

const ROUTES: Record<string, unknown> = {
  '/isbn/9783596294312.json': fx('edition_buddenbrooks'),
  '/books/OL9066690M.json': fx('edition_buddenbrooks'),
  '/works/OL9079452W.json': fx('work_buddenbrooks'),
  '/authors/OL3183504A.json': fx('author_tmann'),
  '/works/OL14866824W.json': fx('work_zauberberg'),
  '/works/OL14866824W/editions.json': fx('editions_zauberberg'),
  '/books/OL63372731M.json': fx('editions_zauberberg').entries[0],
};

let calls: string[] = [];
function mockFetch(status?: number) {
  return jest.fn(async (url: string) => {
    calls.push(url);
    const u = new URL(url);
    if (status) return { status, ok: status < 400, json: async () => ({}) } as Response;
    if (u.pathname === '/search.json') return { status: 200, ok: true, json: async () => fx('search_zauberberg') } as Response;
    const body = ROUTES[u.pathname];
    if (body === undefined) return { status: 404, ok: false, json: async () => ({}) } as Response;
    return { status: 200, ok: true, json: async () => body } as Response;
  });
}

beforeEach(() => {
  calls = [];
  clearCache();
  resetThrottle();
  configureClient({ fetchImpl: mockFetch() as unknown as typeof fetch, sleep: async () => undefined });
});

describe('open library mapping', () => {
  it('maps search results with preferred edition', async () => {
    const hits = await openLibrary.search('der zauberberg', { lang: 'de' });
    expect(hits).toHaveLength(5);
    expect(hits[0]).toMatchObject({
      workId: 'OL14866824W', title: 'Der Zauberberg', firstPublishYear: 1924, coverId: 2056242, editionCount: 191,
      authors: [{ name: 'Thomas Mann', sourceAuthorId: 'OL22973A' }],
    });
    expect(hits[0].edition).toMatchObject({ editionId: 'OL24949364M', language: 'de', publisher: 'Fischer', year: 1967, isbn13: '9783436007911', isbn10: '3436007919' });
    expect(hits[4].coverId).toBeNull();
    expect(calls[0]).toContain('lang=de');
  });

  it('looks up an ISBN and merges edition, work and author', async () => {
    const d = await openLibrary.lookupIsbn('9783596294312');
    expect(d).toMatchObject({
      editionId: 'OL9066690M', workId: 'OL9079452W', title: 'Buddenbrooks', publisher: 'Fischer Taschenbuch Verlag GmbH',
      year: 1995, language: 'de', pageCount: 758, isbn13: '9783596294312', isbn10: '3596294312', coverId: 1022932,
      authors: [{ name: 'T. Mann', sourceAuthorId: 'OL3183504A' }], description: null,
    });
    const draft = detailsToDraft(d!);
    expect(draft.genreId).toBe('novel'); // "Modern fiction" -> Roman
    expect(draft.subtitle).toBeNull();
  });

  it('returns null for an unknown ISBN', async () => {
    expect(await openLibrary.lookupIsbn('9780000000002')).toBeNull();
  });

  it('uses author names and first year from the search hit when loading an edition', async () => {
    await openLibrary.search('der zauberberg');
    const d = await openLibrary.getEdition('OL63372731M');
    expect(d.authors).toEqual([{ name: 'Thomas Mann', sourceAuthorId: 'OL22973A' }]);
    expect(d.firstPublishYear).toBe(1924);
    expect(d.description).toBe('Kurzbeschreibung (im Test gekürzt).');
    expect(d.subjects).toContain('Davos');
    expect(calls.some((c) => c.includes('/authors/'))).toBe(false);
    const draft = detailsToDraft(d);
    expect(draft.genreId).toBe('novel');
    expect(draft.category).toBe('fiction');
    expect(draft.subjects).not.toContain('Literature');
  });

  it('lists editions with languages and pages', async () => {
    const r = await openLibrary.listEditions('OL14866824W');
    expect(r.total).toBe(191);
    expect(r.editions[0]).toMatchObject({ editionId: 'OL63372731M', language: 'de', pageCount: 938, year: 1924, subtitle: 'Roman' });
    expect(r.editions[1]).toMatchObject({ isbn13: '9781774640449', language: null, year: null });
  });

  it('caches repeated requests', async () => {
    await openLibrary.search('der zauberberg');
    await openLibrary.search('der zauberberg');
    expect(calls).toHaveLength(1);
  });

  it('maps HTTP errors to friendly error kinds', async () => {
    configureClient({ fetchImpl: mockFetch(429) as unknown as typeof fetch });
    await expect(openLibrary.search('x')).rejects.toMatchObject({ kind: 'rate_limit' });
    clearCache();
    configureClient({ fetchImpl: mockFetch(503) as unknown as typeof fetch });
    await expect(openLibrary.search('y')).rejects.toMatchObject({ kind: 'server' });
  });

  it('reports offline after one retry', async () => {
    const f = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    configureClient({ fetchImpl: f as unknown as typeof fetch });
    await expect(openLibrary.search('z')).rejects.toBeInstanceOf(SourceError);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('throttles requests to one per second', async () => {
    let t = 0;
    const waits: number[] = [];
    configureClient({ now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
    await openLibrary.search('a');
    await openLibrary.search('b');
    await openLibrary.search('c');
    expect(waits).toEqual([1000, 1000]);
    configureClient({ now: () => Date.now(), sleep: async () => undefined });
  });

  it('builds cover URLs', () => {
    expect(openLibrary.coverUrl(123, 'M')).toBe('https://covers.openlibrary.org/b/id/123-M.jpg?default=false');
    expect(openLibrary.coverUrl(null, 'L', '9783596294312')).toBe('https://covers.openlibrary.org/b/isbn/9783596294312-L.jpg?default=false');
    expect(openLibrary.coverUrl(null, 'L')).toBeNull();
  });

  it('parses helpers', () => {
    expect(marcToIso('/languages/ger')).toBe('de');
    expect(marcToIso('xyz')).toBeNull();
    expect(extractYear('March 1995')).toBe(1995);
    expect(extractYear('n.d.')).toBeNull();
    expect(parseSeries('Fischer Taschenbücher ; 9431')).toEqual({ seriesName: 'Fischer Taschenbücher', seriesIndex: '9431' });
    expect(parseSeries('Harry Potter #3')).toEqual({ seriesName: 'Harry Potter', seriesIndex: '3' });
    expect(parseSeries('Die Scheibenwelt')).toEqual({ seriesName: 'Die Scheibenwelt', seriesIndex: null });
  });
});
