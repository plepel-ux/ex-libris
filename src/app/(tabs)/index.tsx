import { router } from 'expo-router';
import { BookOpen, CloudOff, Settings as SettingsIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { loadSampleData } from '../../data/sample';
import { useApp } from '../../features/app/AppProvider';
import { ProgressSheet } from '../../features/book/ProgressSheet';
import { useDashboard } from '../../features/dashboard/useDashboard';
import type { LibraryItem } from '../../data/repositories/books';
import { progressRatio } from '../../domain/status';
import { today } from '../../lib/dates';
import { formatDecimal, formatInt } from '../../lib/format';
import { t } from '../../strings/de';
import { space, useTheme } from '../../theme';
import { BookTile } from '../../ui/BookViews';
import { Button, IconButton } from '../../ui/Button';
import { BarChart } from '../../ui/charts/BarChart';
import { EmptyState, Highlight, ProgressBar, ProgressRing, StatCard } from '../../ui/controls';
import { Cover } from '../../ui/Cover';
import { Card, Screen, Section } from '../../ui/layout';
import { Text } from '../../ui/Text';

function greeting(): string {
  const h = new Date().getHours();
  return h < 11 ? t.home.greetingMorning : h < 18 ? t.home.greetingDay : t.home.greetingEvening;
}

function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const { db, settings, toast } = useApp();
  const { data } = useDashboard();
  const [progressFor, setProgressFor] = useState<LibraryItem | null>(null);
  const open = (id: string) => router.push(`/book/${id}`);

  const settingsBtn = <IconButton icon={SettingsIcon} label={t.a11y.settings} onPress={() => router.push('/settings')} />;

  if (data && data.count === 0) {
    return (
      <Screen title={greeting()} actions={settingsBtn}>
        <EmptyState
          icon={BookOpen}
          title={t.home.emptyTitle}
          text={t.home.emptyText}
          action={
            <>
              <Button label={t.home.addFirst} onPress={() => router.push('/add')} />
              <Button
                label={t.home.loadSample}
                variant="ghost"
                onPress={async () => toast(t.settings.sampleLoaded(await loadSampleData(db, today())))}
              />
            </>
          }
        />
      </Screen>
    );
  }
  if (!data) return <Screen title={greeting()} actions={settingsBtn}>{null}</Screen>;

  const { goal, stats } = data;
  const behind = Math.max(0, Math.ceil(goal.expected) - goal.done);
  const backupAge = daysSince(settings.lastBackupAt);
  const needsBackup =
    (backupAge == null || backupAge > 30) &&
    (!settings.lastBackupAt || (settings.lastChangeAt ?? '') > settings.lastBackupAt) &&
    data.count > 0;
  const currentMonthKey = `${data.year}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  return (
    <Screen title={greeting()} actions={settingsBtn}>
      {/* Yearly goal */}
      <View style={{ paddingHorizontal: space.page }}>
        <Card style={styles.goal} onPress={() => router.push('/settings')}>
          <ProgressRing ratio={goal.ratio} size={76}>
            <Text variant="title3">{`${Math.round(goal.ratio * 100)}%`}</Text>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Text variant="caption" muted>
              {String(data.year)}
            </Text>
            <Text variant="title3">{t.home.goal(goal.done, goal.goal, data.year)}</Text>
            <Text variant="meta" muted>
              {goal.done >= goal.goal ? t.home.goalReached : goal.onTrack ? t.home.goalOnTrack : t.home.goalBehind(behind)}
            </Text>
          </View>
        </Card>
      </View>

      {needsBackup ? (
        <View style={{ paddingHorizontal: space.page, marginTop: space.md }}>
          <Card style={styles.hint} onPress={() => router.push('/settings')}>
            <CloudOff size={20} color={colors.textMuted} strokeWidth={1.75} />
            <Text variant="meta" style={{ flex: 1 }}>
              {t.home.backupHint(backupAge)}
            </Text>
            <Text variant="label" color={colors.primary}>
              {t.home.backupNow}
            </Text>
          </Card>
        </View>
      ) : null}

      {/* Currently reading */}
      <Section title={t.home.current}>
        {data.current.length === 0 ? (
          <Text variant="body" muted style={{ paddingHorizontal: space.page }}>
            {t.home.noCurrent}
          </Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {data.current.map((b) => (
              <Pressable key={b.id} onPress={() => open(b.id)} onLongPress={() => setProgressFor(b)} style={{ width: 132 }} accessibilityRole="button" accessibilityLabel={b.title}>
                <Cover title={b.title} author={b.authors} coverFile={b.coverFile} width={132} />
                <Pressable onPress={() => setProgressFor(b)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t.book.setProgress}>
                  <ProgressBar ratio={progressRatio(b, b.pageCount)} style={{ marginTop: 10 }} />
                  <Text variant="meta" muted style={{ fontSize: 12, marginTop: 4 }}>
                    {b.status === 'paused' ? t.status.paused : `${Math.round(progressRatio(b, b.pageCount) * 100)} %`}
                  </Text>
                </Pressable>
                <Text variant="meta" numberOfLines={2} style={{ marginTop: 2 }}>
                  {b.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </Section>

      {/* Year in numbers */}
      <Section title={String(data.year)}>
        <View style={styles.stats}>
          <StatCard value={formatInt(stats.booksRead)} label={t.home.books} />
          <StatCard value={formatInt(stats.pagesRead)} label={t.home.pages} />
          <StatCard value={stats.avgRating != null ? formatDecimal(stats.avgRating / 2) : '–'} label={t.home.avgRating} />
        </View>
      </Section>

      <Section title={t.home.activity}>
        <View style={{ paddingHorizontal: space.page }}>
          <BarChart
            data={stats.timeline}
            highlightKey={currentMonthKey}
            summary={stats.timeline.map((b) => `${b.label}: ${b.value}`).join(', ')}
          />
        </View>
      </Section>

      {data.finished.length > 0 ? (
        <Section title={t.home.recentlyFinished} action={t.common.all} onAction={() => router.push('/journey')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {data.finished.map((b) => (
              <BookTile key={b.id} item={b} width={96} onPress={() => open(b.id)} />
            ))}
          </ScrollView>
        </Section>
      ) : null}

      {data.upNext.length > 0 ? (
        <Section title={t.home.upNext} action={t.common.all} onAction={() => router.push('/reading-list')}>
          <View style={{ paddingHorizontal: space.page, gap: space.md }}>
            {data.upNext.slice(0, 3).map((b, i) => (
              <Pressable key={b.id} onPress={() => open(b.id)} style={styles.next} accessibilityRole="button">
                <Text variant="title2" muted style={{ width: 24 }}>
                  {i + 1}
                </Text>
                <Cover title={b.title} author={b.authors} coverFile={b.coverFile} width={40} />
                <View style={{ flex: 1 }}>
                  <Highlight>
                    <Text variant="title3" numberOfLines={1}>
                      {b.title}
                    </Text>
                  </Highlight>
                  <Text variant="meta" muted numberOfLines={1}>
                    {b.authors ?? t.common.unknownAuthor}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}

      <ProgressSheet item={progressFor} onClose={() => setProgressFor(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  goal: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  hint: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  carousel: { paddingHorizontal: space.page, gap: space.lg },
  stats: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.page },
  next: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
