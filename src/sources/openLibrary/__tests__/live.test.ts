/**
 * Live test against the real Open Library API. Not part of `npm test`.
 * Run manually with: npm run test:live
 */
import { openLibrary } from '../index';

const live = process.env.LIVE ? describe : describe.skip;

live('open library (live)', () => {
  jest.setTimeout(30000);
  it('finds a book by title', async () => {
    const hits = await openLibrary.search('Der Zauberberg Thomas Mann', { lang: 'de' });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].authors[0].name).toMatch(/Mann/);
  });
  it('finds an edition by ISBN', async () => {
    const d = await openLibrary.lookupIsbn('9783596294312');
    expect(d?.title).toBe('Buddenbrooks');
    expect(d?.pageCount).toBeGreaterThan(0);
  });
});
