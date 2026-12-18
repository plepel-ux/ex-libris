import { nodeDb } from '../../../test/nodeDb';
import { computeStats } from '../../domain/stats';
import { migrate } from '../migrate';
import { createBook, listLibrary } from '../repositories/books';
import { addSession } from '../repositories/sessions';
import { loadStatSessions } from '../repositories/stats';

/** CLAUDE.md 10: 5,000 books – library query and statistics must stay fast (measured in Node, not on a device). */
describe('performance with 5,000 books', () => {
  it('lists, searches and computes statistics quickly', async () => {
    const db = nodeDb();
    await db.exec('PRAGMA foreign_keys = ON');
    await migrate(db);
    await db.transaction(async () => {
      for (let i = 0; i < 5000; i++) {
        const id = await createBook(
          db,
          { title: `Buch ${i}`, authors: [{ name: `Autor ${i % 700}` }], pageCount: 100 + (i % 600), genreId: i % 3 ? 'novel' : null },
          {},
          false,
        );
        if (i % 2 === 0) {
          const y = 2000 + (i % 26);
          await addSession(db, id, { status: 'finished', startedOn: `${y}-01-01`, finishedOn: `${y}-0${1 + (i % 9)}-15`, rating: i % 11 }, false, false);
        }
      }
    });

    let t0 = Date.now();
    const all = await listLibrary(db, { sort: 'title' });
    const listMs = Date.now() - t0;
    expect(all).toHaveLength(5000);

    t0 = Date.now();
    const hits = await listLibrary(db, { search: 'autor 12', sort: 'rating' });
    const searchMs = Date.now() - t0;
    expect(hits.length).toBeGreaterThan(0);

    t0 = Date.now();
    const sessions = await loadStatSessions(db);
    const stats = computeStats(sessions, { kind: 'all' });
    const statsMs = Date.now() - t0;
    expect(stats.booksRead).toBe(2500);

    console.log(`5,000 books: list ${listMs} ms, search ${searchMs} ms, stats ${statsMs} ms`);
    expect(statsMs).toBeLessThan(500);
    expect(listMs).toBeLessThan(1500);
  }, 60000);
});
