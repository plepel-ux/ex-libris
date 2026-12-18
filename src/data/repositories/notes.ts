import { nowIso } from '../../lib/dates';
import { emit } from '../../lib/events';
import { newId } from '../../lib/id';
import type { Note } from '../../domain/types';
import { bool, n, type Db } from '../db';
import { toNote, type NoteRow } from './rows';

export async function listNotes(db: Db, bookId: string): Promise<Note[]> {
  const rows = await db.all<NoteRow>('SELECT * FROM notes WHERE book_id = ? ORDER BY created_at DESC', [bookId]);
  return rows.map(toNote);
}

export async function addNote(
  db: Db,
  bookId: string,
  note: Pick<Note, 'kind' | 'text'> & Partial<Pick<Note, 'page' | 'isFavorite' | 'sessionId'>>,
  isSample = false,
): Promise<string> {
  const id = newId();
  const ts = nowIso();
  await db.run(
    'INSERT INTO notes (id, book_id, session_id, kind, text, page, is_favorite, is_sample, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, bookId, n(note.sessionId), note.kind, note.text.trim(), n(note.page?.trim() || null), bool(note.isFavorite), bool(isSample), ts, ts],
  );
  emit(['notes']);
  return id;
}

export async function updateNote(db: Db, id: string, patch: Partial<Pick<Note, 'kind' | 'text' | 'page' | 'isFavorite'>>): Promise<void> {
  const current = await db.get<NoteRow>('SELECT * FROM notes WHERE id = ?', [id]);
  if (!current) return;
  await db.run('UPDATE notes SET kind = ?, text = ?, page = ?, is_favorite = ?, updated_at = ? WHERE id = ?', [
    patch.kind ?? current.kind,
    (patch.text ?? current.text).trim(),
    patch.page !== undefined ? n(patch.page?.trim() || null) : current.page,
    patch.isFavorite !== undefined ? bool(patch.isFavorite) : current.is_favorite,
    nowIso(),
    id,
  ]);
  emit(['notes']);
}

export async function deleteNote(db: Db, id: string): Promise<void> {
  await db.run('DELETE FROM notes WHERE id = ?', [id]);
  emit(['notes']);
}
