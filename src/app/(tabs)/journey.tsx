import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Route } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { loadStatSessions } from '../../data/repositories/stats';
import { buildJourney, type JourneyEntry } from '../../domain/journey';
import { useApp } from '../../features/app/AppProvider';
import { formatDateShort, monthName } from '../../lib/dates';
import { useQuery } from '../../lib/query';
import { t } from '../../strings/de';
import { space, useTheme } from '../../theme';
import { EmptyState, Highlight } from '../../ui/controls';
import { Cover } from '../../ui/Cover';
import { Screen } from '../../ui/layout';
import { Stars } from '../../ui/Rating';
import { Text } from '../../ui/Text';

type Row =
  | { type: 'year'; key: string; year: number | null; books: number; pages: number }
  | { type: 'month'; key: string; label: string }
  | { type: 'entry'; key: string; entry: JourneyEntry };

function flatten(sessions: Awaited<ReturnType<typeof loadStatSessions>>): Row[] {
  const rows: Row[] = [];
  for (const y of buildJourney(sessions)) {
    rows.push({ type: 'year', key: `y${y.year}`, year: y.year, books: y.books, pages: y.pages });
    for (const m of y.months) {
      if (y.year != null) rows.push({ type: 'month', key: `m${y.year}-${m.month}`, label: m.month ? monthName(m.month) : t.journey.noMonth });
      for (const e of m.entries) rows.push({ type: 'entry', key: e.sessionId, entry: e });
    }
  }
  return rows;
}

function EntryRow({ e }: { e: JourneyEntry }) {
  const { colors } = useTheme();
  const author = e.authors.map((a) => a.name).join(', ');
  return (
    <Pressable
      onPress={() => router.push(`/book/${e.bookId}`)}
      accessibilityRole="button"
      style={({ pressed }) => [styles.entry, { opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={[styles.line, { backgroundColor: colors.border }]} />
      <View style={[styles.dot, { backgroundColor: colors.primary, borderColor: colors.bg }]} />
      <Cover title={e.title} author={author} coverFile={e.coverFile} width={44} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" numberOfLines={2}>
          {e.title}
        </Text>
        {author ? (
          <Text variant="meta" muted numberOfLines={1}>
            {author}
          </Text>
        ) : null}
        <View style={styles.meta}>
          {e.finishedOn && e.finishedPrecision === 'day' ? (
            <Text variant="meta" muted style={{ fontSize: 13 }}>
              {formatDateShort(e.finishedOn, 'day')}
            </Text>
          ) : null}
          <Stars value={e.rating} size={11} />
          {e.readingNo > 1 ? (
            <Text variant="meta" color={colors.star} style={{ fontSize: 13 }}>
              {t.journey.reread(e.readingNo)}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export default function JourneyScreen() {
  const { db } = useApp();
  const { data } = useQuery(['books', 'sessions'], async () => flatten(await loadStatSessions(db)));

  return (
    <Screen title={t.journey.title} scroll={false}>
      <FlashList<Row>
        data={data ?? []}
        keyExtractor={(r) => r.key}
        getItemType={(r) => r.type}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListEmptyComponent={data ? <EmptyState icon={Route} title={t.journey.empty} text={t.journey.emptyText} /> : null}
        renderItem={({ item }) => {
          if (item.type === 'year') {
            return (
              <View style={styles.year}>
                <Text variant="display" accessibilityRole="header">
                  {item.year ?? t.journey.undated}
                </Text>
                <Text variant="meta" muted>
                  {[t.journey.booksInYear(item.books), item.pages ? t.journey.pagesInYear(item.pages) : null].filter(Boolean).join(' · ')}
                </Text>
              </View>
            );
          }
          if (item.type === 'month') {
            return (
              <View style={styles.month}>
                <Highlight>
                  <Text variant="title3">{item.label}</Text>
                </Highlight>
              </View>
            );
          }
          return <EntryRow e={item.entry} />;
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  year: { paddingHorizontal: space.page, paddingTop: space.xl, paddingBottom: space.sm },
  month: { paddingHorizontal: space.page, paddingTop: space.md, paddingBottom: space.sm },
  entry: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.page + 24, paddingRight: space.page, paddingVertical: space.sm },
  line: { position: 'absolute', left: space.page + 6, top: 0, bottom: 0, width: 2 },
  dot: { position: 'absolute', left: space.page + 1, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
});
