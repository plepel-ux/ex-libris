import { emit } from '../../lib/events';
import type { Db } from '../db';

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  yearlyGoal: number;
  libraryView: 'grid' | 'list';
  librarySort: 'title' | 'author' | 'last_read' | 'rating' | 'added';
  lastBackupAt: string | null;
  lastChangeAt: string | null;
  backupReminderDismissedAt: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  yearlyGoal: 24,
  libraryView: 'grid',
  librarySort: 'title',
  lastBackupAt: null,
  lastChangeAt: null,
  backupReminderDismissedAt: null,
};

export async function loadSettings(db: Db): Promise<Settings> {
  const rows = await db.all<{ key: string; value: string }>('SELECT key, value FROM settings');
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!(r.key in DEFAULT_SETTINGS)) continue;
    try {
      out[r.key] = JSON.parse(r.value);
    } catch {
      // ignore corrupt values, keep default
    }
  }
  return out as unknown as Settings;
}

export async function saveSetting<K extends keyof Settings>(db: Db, key: K, value: Settings[K], notify = true): Promise<void> {
  await db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, JSON.stringify(value)]);
  if (notify) emit(['settings']);
}
