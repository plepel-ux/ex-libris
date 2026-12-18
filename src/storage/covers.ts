import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { newId } from '../lib/id';

/**
 * Covers live in the app's persistent document directory (never in the cache, CLAUDE.md 7).
 * The database stores only the file NAME; the absolute path is resolved at runtime.
 */
export function coversDir(): Directory {
  const dir = new Directory(Paths.document, 'covers');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

function tempDir(): Directory {
  const dir = new Directory(Paths.cache, 'tmp-covers');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function coverUri(file: string | null | undefined): string | null {
  if (!file) return null;
  return new File(coversDir(), file).uri;
}

function newCoverName(bookId: string, ext = 'jpg'): string {
  return `${bookId}-${newId().slice(0, 8)}.${ext}`;
}

function looksLikeImage(bytes: Uint8Array): boolean {
  if (bytes.length < 1024) return false;
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const gif = bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46;
  return jpeg || png || gif;
}

/**
 * Downloads a cover: first into the cache, validate, then move into covers/.
 * Returns the file name or null (no cover / invalid image). Network errors are thrown.
 */
export async function downloadCover(url: string, bookId: string, userAgent: string): Promise<string | null> {
  const tmp = new File(tempDir(), `${newId()}.img`);
  try {
    const downloaded = await File.downloadFileAsync(url, tmp, { idempotent: true, headers: { 'User-Agent': userAgent } });
    const bytes = await downloaded.bytes();
    if (!looksLikeImage(bytes)) return null;
    const name = newCoverName(bookId, bytes[0] === 0x89 ? 'png' : 'jpg');
    await downloaded.move(new File(coversDir(), name));
    return name;
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    if (/404|not found/i.test(msg)) return null;
    throw e;
  } finally {
    if (tmp.exists) tmp.delete();
  }
}

/** Imports an image chosen from the gallery: resized to max. 800 px width, JPEG 85 %. */
export async function importUserCover(sourceUri: string, bookId: string): Promise<string> {
  const ctx = ImageManipulator.manipulate(sourceUri);
  ctx.resize({ width: 800 });
  const ref = await ctx.renderAsync();
  const result = await ref.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  const name = newCoverName(bookId);
  const src = new File(result.uri);
  await src.copy(new File(coversDir(), name));
  if (src.exists) src.delete();
  return name;
}

export function deleteCover(file: string | null | undefined): void {
  if (!file) return;
  const f = new File(coversDir(), file);
  if (f.exists) f.delete();
}

export function listCoverFiles(): string[] {
  return coversDir()
    .list()
    .filter((e): e is File => e instanceof File)
    .map((f) => f.name);
}

/** Deletes cover files that no book references anymore (only files, never DB rows). */
export function cleanupOrphanCovers(referenced: Set<string>): number {
  let removed = 0;
  for (const name of listCoverFiles()) {
    if (!referenced.has(name)) {
      new File(coversDir(), name).delete();
      removed++;
    }
  }
  return removed;
}

export function writeCoverBytes(name: string, bytes: Uint8Array): void {
  const f = new File(coversDir(), name);
  if (f.exists) f.delete();
  f.create();
  f.writeSync(bytes);
}

export function readCoverBytes(name: string): Uint8Array | null {
  const f = new File(coversDir(), name);
  return f.exists ? f.bytesSync() : null;
}
