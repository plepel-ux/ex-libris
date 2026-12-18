import { nowIso } from '../../lib/dates';
import { emit } from '../../lib/events';
import { newId } from '../../lib/id';
import { deriveBookStatus, planReread, planStatusChange, type StatusPlan } from '../../domain/status';
import type { BookStatus, ReadingSession } from '../../domain/types';
import { n, type Db } from '../db';
import { setBookStatusRaw } from './books';
import { toSession, type SessionRow } from './rows';

export async function listSessions(db: Db, bookId: string): Promise<ReadingSession[]> {
  const rows = await db.all<SessionRow>('SELECT * FROM reading_sessions WHERE book_id = ?', [bookId]);
  return rows.map(toSession);
}

async function insertSession(db: Db, bookId: string, s: Partial<ReadingSession> & Pick<ReadingSession, 'status'>, isSample = false): Promise<string> {
  const id = newId();
  const ts = nowIso();
  await db.run(
    `INSERT INTO reading_sessions (id, book_id, status, started_on, started_precision, finished_on, finished_precision,
       progress_pages, progress_percent, rating, review, is_sample, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, bookId, s.status, n(s.startedOn), n(s.startedPrecision), n(s.finishedOn), n(s.finishedPrecision),
      n(s.progressPages), n(s.progressPercent), n(s.rating), n(s.review), isSample ? 1 : 0, ts, ts,
    ],
  );
  return id;
}

const COLS: Record<string, string> = {
  status: 'status', startedOn: 'started_on', startedPrecision: 'started_precision', finishedOn: 'finished_on',
  finishedPrecision: 'finished_precision', progressPages: 'progress_pages', progressPercent: 'progress_percent',
  rating: 'rating', review: 'review',
};

async function patchSession(db: Db, id: string, patch: Partial<ReadingSession>): Promise<void> {
  const keys = Object.keys(patch).filter((k) => k in COLS) as (keyof ReadingSession)[];
  if (keys.length === 0) return;
  await db.run(
    `UPDATE reading_sessions SET ${keys.map((k) => `${COLS[k]} = ?`).join(', ')}, updated_at = ? WHERE id = ?`,
    [...keys.map((k) => n(patch[k] as string | number | null | undefined)), nowIso(), id],
  );
}

async function applyPlan(db: Db, bookId: string, plan: StatusPlan): Promise<string | null> {
  let createdId: string | null = null;
  await db.transaction(async () => {
    if (plan.remove) await db.run('DELETE FROM reading_sessions WHERE id = ?', [plan.remove]);
    if (plan.update) await patchSession(db, plan.update.id, plan.update.patch);
    if (plan.create) createdId = await insertSession(db, bookId, plan.create);
    await setBookStatusRaw(db, bookId, plan.bookStatus);
  });
  emit(['books', 'sessions']);
  return createdId;
}

/** Changes the reading status of a book according to SPEC 4.2. Returns the plan that was applied. */
export async function changeStatus(db: Db, bookId: string, target: BookStatus, today: string): Promise<StatusPlan> {
  const plan = planStatusChange(await listSessions(db, bookId), target, today);
  await applyPlan(db, bookId, plan);
  return plan;
}

export async function startReread(db: Db, bookId: string, today: string): Promise<boolean> {
  const plan = planReread(await listSessions(db, bookId), today);
  if (!plan) return false;
  await applyPlan(db, bookId, plan);
  return true;
}

async function syncBookStatus(db: Db, bookId: string): Promise<void> {
  const book = await db.get<{ status: BookStatus }>('SELECT status FROM books WHERE id = ?', [bookId]);
  if (!book) return;
  const next = deriveBookStatus(await listSessions(db, bookId), book.status);
  if (next !== book.status) await setBookStatusRaw(db, bookId, next);
}

export async function updateSession(db: Db, id: string, patch: Partial<ReadingSession>): Promise<void> {
  const row = await db.get<{ book_id: string }>('SELECT book_id FROM reading_sessions WHERE id = ?', [id]);
  if (!row) return;
  await db.transaction(async () => {
    await patchSession(db, id, patch);
    await syncBookStatus(db, row.book_id);
  });
  emit(['books', 'sessions']);
}

export async function deleteSession(db: Db, id: string): Promise<void> {
  const row = await db.get<{ book_id: string }>('SELECT book_id FROM reading_sessions WHERE id = ?', [id]);
  if (!row) return;
  await db.transaction(async () => {
    await db.run('DELETE FROM reading_sessions WHERE id = ?', [id]);
    await syncBookStatus(db, row.book_id);
  });
  emit(['books', 'sessions']);
}

/** Adds a past or current session manually (e.g. nachgetragene Lektüre). */
export async function addSession(db: Db, bookId: string, s: Partial<ReadingSession> & Pick<ReadingSession, 'status'>, isSample = false, notify = true): Promise<string> {
  let id = '';
  const run = async () => {
    id = await insertSession(db, bookId, s, isSample);
    await syncBookStatus(db, bookId);
  };
  if (notify) {
    await db.transaction(run);
    emit(['books', 'sessions']);
  } else await run();
  return id;
}
