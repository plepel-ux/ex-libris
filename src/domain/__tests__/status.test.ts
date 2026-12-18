import { currentRating, deriveBookStatus, planReread, planStatusChange, progressRatio, sortSessions, validateSession } from '../status';
import type { ReadingSession } from '../types';

const T = '2026-12-18';
let n = 0;
function s(p: Partial<ReadingSession>): ReadingSession {
  n++;
  return {
    id: `s${n}`, bookId: 'b1', status: 'finished', startedOn: null, startedPrecision: null, finishedOn: null,
    finishedPrecision: null, progressPages: null, progressPercent: null, rating: null, review: null,
    createdAt: `2026-01-0${(n % 9) + 1}T00:00:00Z`, updatedAt: '', ...p,
  };
}

describe('planStatusChange', () => {
  it('starts a new session when reading without an open one', () => {
    const plan = planStatusChange([], 'reading', T);
    expect(plan.bookStatus).toBe('reading');
    expect(plan.create).toMatchObject({ status: 'reading', startedOn: T, startedPrecision: 'day' });
  });
  it('resumes a paused session instead of creating one', () => {
    const p = s({ status: 'paused', startedOn: '2026-11-01' });
    const plan = planStatusChange([p], 'reading', T);
    expect(plan.create).toBeUndefined();
    expect(plan.update).toEqual({ id: p.id, patch: { status: 'reading' } });
  });
  it('finishing closes the open session and asks for rating', () => {
    const r = s({ status: 'reading', startedOn: '2026-12-01' });
    const plan = planStatusChange([r], 'finished', T);
    expect(plan.update?.patch).toMatchObject({ status: 'finished', finishedOn: T, progressPercent: 100 });
    expect(plan.askForRating).toBe(true);
  });
  it('finishing without open session creates a finished session with empty start', () => {
    const plan = planStatusChange([], 'finished', T);
    expect(plan.create).toMatchObject({ status: 'finished', startedOn: null, finishedOn: T });
  });
  it('abandoning closes the open session', () => {
    const r = s({ status: 'reading' });
    expect(planStatusChange([r], 'abandoned', T).update?.patch).toMatchObject({ status: 'abandoned', finishedOn: T });
  });
  it('back to want-to-read removes an empty open session', () => {
    const r = s({ status: 'reading' });
    expect(planStatusChange([r], 'want_to_read', T)).toEqual({ bookStatus: 'want_to_read', remove: r.id });
  });
  it('back to want-to-read keeps a session with progress as abandoned', () => {
    const r = s({ status: 'reading', progressPages: 40 });
    const plan = planStatusChange([r], 'want_to_read', T);
    expect(plan.remove).toBeUndefined();
    expect(plan.update?.patch.status).toBe('abandoned');
  });
  it('never touches finished sessions', () => {
    const f = s({ status: 'finished', finishedOn: '2025-03-01', rating: 8 });
    const plan = planStatusChange([f], 'reading', T);
    expect(plan.update).toBeUndefined();
    expect(plan.create?.status).toBe('reading');
  });
});

describe('reread and derived values', () => {
  it('reread creates a new session and keeps the old one', () => {
    const f = s({ status: 'finished', finishedOn: '2024-01-01', rating: 9, review: 'gut' });
    const plan = planReread([f], T);
    expect(plan?.create?.status).toBe('reading');
    expect(plan?.update).toBeUndefined();
  });
  it('reread is not possible while a session is open', () => {
    expect(planReread([s({ status: 'reading' })], T)).toBeNull();
  });
  it('derives status from the latest session, open sessions first', () => {
    const f = s({ status: 'finished', finishedOn: '2026-05-01' });
    const r = s({ status: 'reading', startedOn: '2026-01-01' });
    expect(deriveBookStatus([f, r], 'none')).toBe('reading');
    expect(deriveBookStatus([f], 'none')).toBe('finished');
    expect(deriveBookStatus([], 'want_to_read')).toBe('want_to_read');
    expect(deriveBookStatus([], 'finished')).toBe('none');
  });
  it('current rating is the most recent rated finished session', () => {
    const a = s({ status: 'finished', finishedOn: '2020-01-01', rating: 6 });
    const b = s({ status: 'finished', finishedOn: '2024-01-01', rating: 9 });
    const c = s({ status: 'reading' });
    expect(currentRating([a, b, c])).toBe(9);
    expect(sortSessions([a, b, c])[0].id).toBe(c.id);
  });
  it('rating 0 is a real rating', () => {
    expect(currentRating([s({ status: 'finished', finishedOn: '2024-01-01', rating: 0 })])).toBe(0);
  });
});

describe('validateSession', () => {
  it('rejects start after end and future end', () => {
    expect(validateSession({ startedOn: '2026-05-02', finishedOn: '2026-05-01', rating: null, progressPages: null }, null, T).error).toBe('start_after_end');
    expect(validateSession({ startedOn: null, finishedOn: '2027-01-01', rating: null, progressPages: null }, null, T).error).toBe('end_in_future');
    expect(validateSession({ startedOn: null, finishedOn: null, rating: 11, progressPages: null }, null, T).error).toBe('rating_range');
    expect(validateSession({ startedOn: null, finishedOn: null, rating: null, progressPages: 500 }, 300, T).error).toBe('progress_range');
    expect(validateSession({ startedOn: '2026-01-01', finishedOn: T, rating: 7, progressPages: 100 }, 300, T).ok).toBe(true);
  });
  it('computes progress from pages or percent', () => {
    expect(progressRatio({ progressPages: 150, progressPercent: null }, 300)).toBe(0.5);
    expect(progressRatio({ progressPages: null, progressPercent: 25 }, null)).toBe(0.25);
    expect(progressRatio({ progressPages: null, progressPercent: null }, 300)).toBe(0);
  });
});
