import { strToU8, unzipSync, zipSync } from 'fflate';
import { nodeDb } from '../../../../test/nodeDb';
import { migrate } from '../../../data/migrate';
import { LATEST_SCHEMA_VERSION } from '../../../data/migrations';
import { createBook, listLibrary, setCover } from '../../../data/repositories/books';
import { loadSampleData } from '../../../data/sample';
import { computeStats } from '../../../domain/stats';
import { loadStatSessions } from '../../../data/repositories/stats';
import { dumpDatabase, removeSampleData, replaceDatabase, wipeDatabase } from '../dump';
import { BackupError, buildBackupZip, FORMAT_VERSION, parseBackupZip } from '../format';

const META = { appVersion: '0.1.0', schemaVersion: LATEST_SCHEMA_VERSION, createdAt: '2026-12-18T10:00:00Z' };
const JPEG = new Uint8Array(2048).fill(7);
JPEG[0] = 0xff;
JPEG[1] = 0xd8;

async function db() {
  const d = nodeDb();
  await d.exec('PRAGMA foreign_keys = ON');
  await migrate(d);
  return d;
}

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(BackupError);
    expect((e as BackupError).code).toBe(code);
    return;
  }
  throw new Error('expected BackupError');
}

describe('backup round trip', () => {
  it('exports and restores everything incl. covers into a fresh installation', async () => {
    const src = await db();
    await loadSampleData(src, '2026-12-18');
    const real = await createBook(src, { title: 'Echtes Buch', authors: [{ name: 'Jemand' }] }, { tags: ['wichtig'] });
    await setCover(src, real, 'cover-1.jpg', 'user');
    const data = await dumpDatabase(src);
    const zip = buildBackupZip(data, [{ name: 'cover-1.jpg', bytes: JPEG }], META);

    const parsed = parseBackupZip(zip, LATEST_SCHEMA_VERSION);
    expect(parsed.manifest.formatVersion).toBe(FORMAT_VERSION);
    expect(parsed.covers.get('cover-1.jpg')).toEqual(JPEG);
    expect(parsed.warnings).toEqual([]);

    const dst = await db(); // simulates reinstall
    await replaceDatabase(dst, parsed.data);
    expect(await dumpDatabase(dst)).toEqual(data);
    // statistics identical after restore
    expect(computeStats(await loadStatSessions(dst), { kind: 'all' })).toEqual(computeStats(await loadStatSessions(src), { kind: 'all' }));
  });

  it('replaces existing data completely and atomically', async () => {
    const a = await db();
    await createBook(a, { title: 'Alt', authors: [] });
    const b = await db();
    await createBook(b, { title: 'Neu', authors: [] });
    await replaceDatabase(a, await dumpDatabase(b));
    expect((await listLibrary(a)).map((x) => x.title)).toEqual(['Neu']);

    // failing restore leaves old data untouched
    const broken = await dumpDatabase(b);
    broken.books.push({ ...broken.books[0], id: 'x', status: 'invalid_status' });
    await expect(replaceDatabase(a, broken)).rejects.toThrow();
    expect((await listLibrary(a)).map((x) => x.title)).toEqual(['Neu']);
  });

  it('removes only sample data and wipes everything on request', async () => {
    const d = await db();
    await loadSampleData(d, '2026-12-18');
    await createBook(d, { title: 'Mein Buch', authors: [{ name: 'Ich' }] });
    expect(await removeSampleData(d)).toBe(25);
    expect((await listLibrary(d)).map((x) => x.title)).toEqual(['Mein Buch']);
    expect((await d.all('SELECT * FROM reading_sessions')).length).toBe(0);
    expect((await d.all('SELECT * FROM authors')).length).toBe(1);
    await wipeDatabase(d);
    expect((await listLibrary(d)).length).toBe(0);
  });
});

describe('backup validation', () => {
  async function validZip() {
    const d = await db();
    await loadSampleData(d, '2026-12-18');
    return { data: await dumpDatabase(d) };
  }

  it('rejects files that are not a zip or not ours', () => {
    expectCode(() => parseBackupZip(strToU8('hello'), LATEST_SCHEMA_VERSION), 'not_zip');
    expectCode(() => parseBackupZip(zipSync({ 'x.txt': strToU8('x') }), LATEST_SCHEMA_VERSION), 'no_manifest');
    expectCode(() => parseBackupZip(zipSync({ 'manifest.json': strToU8('{"app":"other"}') }), LATEST_SCHEMA_VERSION), 'foreign_file');
  });

  it('rejects newer formats and schemas', async () => {
    const { data } = await validZip();
    const zip = buildBackupZip(data, [], { ...META, schemaVersion: LATEST_SCHEMA_VERSION + 1 });
    expectCode(() => parseBackupZip(zip, LATEST_SCHEMA_VERSION), 'newer_schema');
    const files = unzipSync(buildBackupZip(data, [], META));
    const m = JSON.parse(new TextDecoder().decode(files['manifest.json']));
    m.formatVersion = FORMAT_VERSION + 1;
    files['manifest.json'] = strToU8(JSON.stringify(m));
    expectCode(() => parseBackupZip(zipSync(files), LATEST_SCHEMA_VERSION), 'newer_format');
  });

  it('detects edited or truncated data and broken references', async () => {
    const { data } = await validZip();
    const files = unzipSync(buildBackupZip(data, [], META));
    files['data.json'] = strToU8(new TextDecoder().decode(files['data.json']).replace('Kafka', 'Kafkaa'));
    expectCode(() => parseBackupZip(zipSync(files), LATEST_SCHEMA_VERSION), 'hash_mismatch');

    const bad = structuredClone(data);
    bad.reading_sessions[0].book_id = 'missing';
    expectCode(() => parseBackupZip(buildBackupZip(bad, [], META), LATEST_SCHEMA_VERSION), 'broken_reference');

    const noTitle = structuredClone(data);
    noTitle.books[0].title = null;
    expectCode(() => parseBackupZip(buildBackupZip(noTitle, [], META), LATEST_SCHEMA_VERSION), 'corrupt_data');
  });

  it('turns missing cover files into a warning and a placeholder', async () => {
    const { data } = await validZip();
    data.books[0].cover_file = 'lost.jpg';
    const parsed = parseBackupZip(buildBackupZip(data, [], META), LATEST_SCHEMA_VERSION);
    expect(parsed.warnings).toEqual([{ code: 'missing_cover', count: 1 }]);
    expect(parsed.data.books[0].cover_file).toBeNull();
  });
});

describe('sample data', () => {
  it('produces plausible statistics', async () => {
    const d = await db();
    expect(await loadSampleData(d, '2026-12-18')).toBe(25);
    const st = computeStats(await loadStatSessions(d), { kind: 'year', year: 2026 });
    expect(st.booksRead).toBeGreaterThan(5);
    expect(st.avgRating).not.toBeNull();
    const reading = await listLibrary(d, { statuses: ['reading'] });
    expect(reading.map((r) => r.title)).toEqual(['Der Steppenwolf']);
    expect(reading[0].progressPages).toBe(120);
  });
});
