import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { expoDb } from '../../data/expoDb';
import type { Db } from '../../data/db';
import { DEFAULT_SETTINGS, loadSettings, saveSetting, type Settings } from '../../data/repositories/settings';
import { subscribe } from '../../lib/events';
import { cleanupOrphanCovers } from '../../storage/covers';
import { ThemeProvider, useTheme } from '../../theme';
import { Text } from '../../ui/Text';

interface AppValue {
  db: Db;
  settings: Settings;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
  toast: (message: string) => void;
}

const AppContext = createContext<AppValue | null>(null);

export function useApp(): AppValue {
  const v = useContext(AppContext);
  if (!v) throw new Error('useApp outside AppProvider');
  return v;
}

export function useDb(): Db {
  return useApp().db;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const sqlite = useSQLiteContext();
  const db = useMemo(() => expoDb(sqlite), [sqlite]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const reload = useCallback(() => loadSettings(db).then(setSettings), [db]);
  useEffect(() => {
    reload();
    return subscribe((topics) => {
      if (topics.includes('settings') || topics.includes('all')) reload();
    });
  }, [reload]);

  // Once per start: remove cover files that no book references anymore (e.g. after a crash mid-save)
  useEffect(() => {
    db.all<{ f: string }>('SELECT cover_file AS f FROM books WHERE cover_file IS NOT NULL')
      .then((rows) => cleanupOrphanCovers(new Set(rows.map((r) => r.f))))
      .catch(() => undefined);
  }, [db]);

  // Remember when user data last changed (for the backup reminder)
  useEffect(
    () =>
      subscribe((topics) => {
        if (topics.some((x) => x !== 'settings')) saveSetting(db, 'lastChangeAt', new Date().toISOString(), false).catch(() => undefined);
      }),
    [db],
  );

  const setSetting = useCallback(
    async <K extends keyof Settings>(key: K, value: Settings[K]) => {
      setSettings((s) => ({ ...s, [key]: value }));
      await saveSetting(db, key, value);
    },
    [db],
  );

  const value = useMemo(() => ({ db, settings, setSetting, toast: setToastMsg }), [db, settings, setSetting]);

  return (
    <AppContext.Provider value={value}>
      <ThemeProvider preference={settings.theme}>
        {children}
        <Toast message={toastMsg} onDone={() => setToastMsg(null)} />
      </ThemeProvider>
    </AppContext.Provider>
  );
}

function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!message) return;
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => onDone());
    }, 2600);
    return () => clearTimeout(timer);
  }, [message, onDone, opacity]);
  if (!message) return null;
  return (
    <View pointerEvents="none" style={[styles.toastWrap, { bottom: insets.bottom + 96 }]}>
      <Animated.View style={[styles.toast, { backgroundColor: colors.text, opacity }]} accessibilityLiveRegion="polite">
        <Text variant="label" style={{ color: colors.bg }}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toastWrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  toast: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, maxWidth: 480 },
});
