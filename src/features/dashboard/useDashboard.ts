import { getBookCount, listByStatus, recentlyFinished } from '../../data/repositories/books';
import { loadStatSessions } from '../../data/repositories/stats';
import { computeStats, goalProgress } from '../../domain/stats';
import { useQuery } from '../../lib/query';
import { useApp } from '../app/AppProvider';

export function useDashboard() {
  const { db, settings } = useApp();
  return useQuery(
    ['books', 'sessions', 'settings'],
    async () => {
      const [reading, paused, finished, upNext, count, sessions] = await Promise.all([
        listByStatus(db, 'reading', 20),
        listByStatus(db, 'paused', 20),
        recentlyFinished(db, 10),
        listByStatus(db, 'want_to_read', 6),
        getBookCount(db),
        loadStatSessions(db),
      ]);
      const now = new Date();
      const year = now.getFullYear();
      return {
        current: [...reading, ...paused],
        finished,
        upNext,
        count,
        stats: computeStats(sessions, { kind: 'year', year }),
        goal: goalProgress(sessions, settings.yearlyGoal, now),
        year,
      };
    },
    [settings.yearlyGoal],
  );
}
