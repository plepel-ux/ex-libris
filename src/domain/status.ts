import type { BookStatus, ReadingSession, SessionStatus } from './types';

/** Pure description of what to change in the database for a status change (see SPEC 4.2). */
export interface StatusPlan {
  bookStatus: BookStatus;
  create?: Pick<ReadingSession, 'status' | 'startedOn' | 'startedPrecision' | 'finishedOn' | 'finishedPrecision' | 'progressPercent'>;
  update?: { id: string; patch: Partial<ReadingSession> };
  remove?: string;
  /** true when the UI should offer to rate the book afterwards */
  askForRating?: boolean;
}

const OPEN: SessionStatus[] = ['reading', 'paused'];

export function isOpen(s: Pick<ReadingSession, 'status'>): boolean {
  return OPEN.includes(s.status);
}

function sortKey(s: ReadingSession): string {
  // open sessions are always "latest"
  const date = s.finishedOn ?? s.startedOn ?? s.createdAt.slice(0, 10);
  return `${isOpen(s) ? '1' : '0'}|${date}|${s.createdAt}`;
}

/** Sessions newest first. */
export function sortSessions(sessions: ReadingSession[]): ReadingSession[] {
  return [...sessions].sort((a, b) => (sortKey(a) < sortKey(b) ? 1 : sortKey(a) > sortKey(b) ? -1 : 0));
}

export function openSession(sessions: ReadingSession[]): ReadingSession | undefined {
  return sortSessions(sessions).find(isOpen);
}

function isEmptySession(s: ReadingSession): boolean {
  return !s.progressPages && !s.progressPercent && s.rating == null && !s.review?.trim();
}

/** Status of a book derived from its sessions (R-4.1). `base` is used when there are no sessions. */
export function deriveBookStatus(sessions: ReadingSession[], base: BookStatus): BookStatus {
  const latest = sortSessions(sessions)[0];
  if (!latest) return base === 'want_to_read' ? 'want_to_read' : 'none';
  return latest.status;
}

export function planStatusChange(sessions: ReadingSession[], target: BookStatus, today: string): StatusPlan {
  const open = openSession(sessions);

  switch (target) {
    case 'reading':
    case 'paused':
      if (open) {
        return open.status === target
          ? { bookStatus: target }
          : { bookStatus: target, update: { id: open.id, patch: { status: target } } };
      }
      return {
        bookStatus: target,
        create: { status: target, startedOn: today, startedPrecision: 'day', finishedOn: null, finishedPrecision: null, progressPercent: null },
      };

    case 'finished':
      if (open) {
        return {
          bookStatus: 'finished',
          askForRating: open.rating == null,
          update: {
            id: open.id,
            patch: { status: 'finished', finishedOn: today, finishedPrecision: 'day', progressPercent: 100 },
          },
        };
      }
      return {
        bookStatus: 'finished',
        askForRating: true,
        create: { status: 'finished', startedOn: null, startedPrecision: null, finishedOn: today, finishedPrecision: 'day', progressPercent: 100 },
      };

    case 'abandoned':
      if (open) {
        return {
          bookStatus: 'abandoned',
          update: { id: open.id, patch: { status: 'abandoned', finishedOn: today, finishedPrecision: 'day' } },
        };
      }
      return {
        bookStatus: 'abandoned',
        create: { status: 'abandoned', startedOn: null, startedPrecision: null, finishedOn: today, finishedPrecision: 'day', progressPercent: null },
      };

    case 'want_to_read':
    case 'none':
      if (!open) return { bookStatus: target };
      if (isEmptySession(open)) return { bookStatus: target, remove: open.id };
      return {
        bookStatus: target,
        update: { id: open.id, patch: { status: 'abandoned', finishedOn: today, finishedPrecision: 'day' } },
      };
  }
}

/** "Erneut lesen": a new session, previous ones stay untouched. */
export function planReread(sessions: ReadingSession[], today: string): StatusPlan | null {
  if (openSession(sessions)) return null;
  return {
    bookStatus: 'reading',
    create: { status: 'reading', startedOn: today, startedPrecision: 'day', finishedOn: null, finishedPrecision: null, progressPercent: null },
  };
}

/** The rating that represents the book: most recent rated finished session (R-5.2). */
export function currentRating(sessions: ReadingSession[]): number | null {
  const s = sortSessions(sessions).find((x) => x.status === 'finished' && x.rating != null);
  return s?.rating ?? null;
}

export interface SessionValidation {
  ok: boolean;
  error?: 'start_after_end' | 'end_in_future' | 'rating_range' | 'progress_range';
}

export function validateSession(
  s: Pick<ReadingSession, 'startedOn' | 'finishedOn' | 'rating' | 'progressPages'>,
  pageCount: number | null,
  today: string,
): SessionValidation {
  if (s.startedOn && s.finishedOn && s.startedOn > s.finishedOn) return { ok: false, error: 'start_after_end' };
  if (s.finishedOn && s.finishedOn > today) return { ok: false, error: 'end_in_future' };
  if (s.rating != null && (s.rating < 0 || s.rating > 10 || !Number.isInteger(s.rating))) return { ok: false, error: 'rating_range' };
  if (s.progressPages != null && (s.progressPages < 0 || (pageCount != null && s.progressPages > pageCount))) {
    return { ok: false, error: 'progress_range' };
  }
  return { ok: true };
}

/** Progress 0..1 of an open session. */
export function progressRatio(s: Pick<ReadingSession, 'progressPages' | 'progressPercent'>, pageCount: number | null): number {
  if (s.progressPages != null && pageCount) return Math.min(1, Math.max(0, s.progressPages / pageCount));
  if (s.progressPercent != null) return Math.min(1, Math.max(0, s.progressPercent / 100));
  return 0;
}
