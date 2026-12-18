import { useSQLiteContext } from 'expo-sqlite';
import { Database, Minus, Plus, Sparkles, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copyDatabaseFile, pruneSafetyCopies, safetyDir } from '../data/init';
import { ensureReferenceData } from '../data/migrate';
import { loadSampleData } from '../data/sample';
import { useApp } from '../features/app/AppProvider';
import { APP_VERSION } from '../features/app/config';
import { BackupSection } from '../features/backup/BackupSection';
import { today } from '../lib/dates';
import { emit } from '../lib/events';
import { useQuery } from '../lib/query';
import { removeSampleData, wipeDatabase } from '../storage/backup/dump';
import { cleanupOrphanCovers } from '../storage/covers';
import { t } from '../strings/de';
import { space, useTheme } from '../theme';
import { Button, IconButton } from '../ui/Button';
import { Segmented, TextField } from '../ui/controls';
import { Header } from '../ui/Header';
import { Screen, Section } from '../ui/layout';
import { Sheet, SheetItem } from '../ui/Sheet';
import { Text } from '../ui/Text';

export default function SettingsScreen() {
  const sqlite = useSQLiteContext();
  const { db, settings, setSetting, toast } = useApp();
  const { colors } = useTheme();
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeText, setWipeText] = useState('');
  const sampleCount = useQuery(['books', 'all'], async () => (await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM books WHERE is_sample = 1'))?.c ?? 0).data ?? 0;

  const goal = settings.yearlyGoal;
  const setGoal = (n: number) => setSetting('yearlyGoal', Math.max(1, Math.min(999, n)));

  const wipe = async () => {
    setWipeOpen(false);
    setWipeText('');
    await copyDatabaseFile(sqlite, `pre-wipe-${Date.now()}.db`);
    pruneSafetyCopies(safetyDir(), 'pre-wipe-', 1);
    await wipeDatabase(db);
    await ensureReferenceData(db);
    cleanupOrphanCovers(new Set());
    emit(['all']);
    toast(t.settings.wipeDone);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={t.settings.title} />
      <Screen bottomInset={48} contentStyle={{ paddingTop: 0 }}>
        <Section title={t.settings.goal}>
          <View style={styles.goal}>
            <IconButton icon={Minus} label={t.settings.decrease} onPress={() => setGoal(goal - 1)} />
            <Text variant="title2" style={{ minWidth: 160, textAlign: 'center' }} accessibilityLiveRegion="polite">
              {t.settings.goalBooks(goal)}
            </Text>
            <IconButton icon={Plus} label={t.settings.increase} onPress={() => setGoal(goal + 1)} />
          </View>
          <Text variant="meta" muted style={styles.pad}>
            {t.settings.goalHint}
          </Text>
        </Section>

        <Section title={t.settings.appearance}>
          <View style={styles.pad}>
            <Segmented
              value={settings.theme}
              onChange={(v) => setSetting('theme', v)}
              options={[
                { value: 'system', label: t.settings.themeSystem },
                { value: 'light', label: t.settings.themeLight },
                { value: 'dark', label: t.settings.themeDark },
              ]}
            />
          </View>
        </Section>

        <Section title={t.settings.backup}>
          <BackupSection />
        </Section>

        <Section title={t.settings.data}>
          {sampleCount > 0 ? (
            <SheetItem
              label={t.settings.removeSample}
              icon={Sparkles}
              detail={t.settings.sampleCount(sampleCount)}
              onPress={async () => toast(t.settings.sampleRemoved(await removeSampleData(db).then((n) => (emit(['all']), n))))}
            />
          ) : (
            <SheetItem label={t.settings.loadSample} icon={Sparkles} onPress={async () => toast(t.settings.sampleLoaded(await loadSampleData(db, today())))} />
          )}
          <SheetItem label={t.settings.wipe} icon={Trash2} danger onPress={() => setWipeOpen(true)} />
        </Section>

        <Section title={t.settings.about}>
          <View style={[styles.pad, { gap: space.sm }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Database size={16} color={colors.textMuted} />
              <Text variant="label">{`${t.appName} · ${t.settings.version(APP_VERSION)}`}</Text>
            </View>
            <Text variant="meta" muted>
              {t.settings.privacy}
            </Text>
            <Text variant="meta" muted>
              {t.settings.offline}
            </Text>
            <Text variant="meta" muted>
              {t.settings.dataSource}
            </Text>
            <Text variant="meta" muted>
              {t.settings.fonts}
            </Text>
          </View>
        </Section>
      </Screen>

      <Sheet
        visible={wipeOpen}
        onClose={() => {
          setWipeOpen(false);
          setWipeText('');
        }}
        title={t.settings.wipeTitle}
        footer={<Button label={t.settings.wipeConfirm} variant="danger" disabled={wipeText.trim().toUpperCase() !== t.settings.wipeWord} onPress={wipe} />}
      >
        <View style={{ paddingHorizontal: 8 }}>
          <Text variant="body" style={{ marginBottom: space.md }}>
            {t.settings.wipeText}
          </Text>
          <TextField value={wipeText} onChangeText={setWipeText} autoCapitalize="characters" placeholder={t.settings.wipeWord} accessibilityLabel={t.settings.wipeWord} />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.page },
  goal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
});
