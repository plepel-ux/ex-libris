import { router } from 'expo-router';
import { BarChart3 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { listGenres } from '../../data/repositories/books';
import { loadStatSessions } from '../../data/repositories/stats';
import { computeStats, type Period, type RankedBook } from '../../domain/stats';
import { useApp } from '../../features/app/AppProvider';
import { monthName, today } from '../../lib/dates';
import { formatDecimal, formatInt } from '../../lib/format';
import { useQuery } from '../../lib/query';
import { t } from '../../strings/de';
import { space, useTheme } from '../../theme';
import { BarChart, ChartEmpty } from '../../ui/charts/BarChart';
import { DonutChart, RankBars } from '../../ui/charts/DonutChart';
import { Chip, EmptyState, Segmented, StatCard } from '../../ui/controls';
import { Cover } from '../../ui/Cover';
import { Card, Screen, Section } from '../../ui/layout';
import { Stars } from '../../ui/Rating';
import { Text } from '../../ui/Text';

type Mode = 'year' | 'last12' | 'all';

function MissingNote({ items }: { items: (string | null)[] }) {
  const list = items.filter(Boolean);
  if (!list.length) return null;
  return (
    <Text variant="meta" muted style={{ marginTop: space.sm, fontSize: 13 }}>
      {list.join(' · ')}
    </Text>
  );
}

function BookMini({ b, caption }: { b: RankedBook; caption: string }) {
  return (
    <Pressable onPress={() => router.push(`/book/${b.bookId}`)} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
      <Cover title={b.title} coverFile={b.coverFile} width={40} />
      <View style={{ flex: 1 }}>
        <Text variant="caption" muted>
          {caption}
        </Text>
        <Text variant="label" numberOfLines={2}>
          {b.title}
        </Text>
        <Text variant="meta" muted>
          {t.stats.pagesUnit(b.value)}
        </Text>
      </View>
    </Pressable>
  );
}

export default function StatsScreen() {
  const { db } = useApp();
  const { colors } = useTheme();
  const thisYear = new Date().getFullYear();
  const [mode, setMode] = useState<Mode>('year');
  const [year, setYear] = useState(thisYear);
  const { data } = useQuery(['books', 'sessions'], async () => {
    const [sessions, genres] = await Promise.all([loadStatSessions(db), listGenres(db)]);
    return { sessions, genreNames: new Map(genres.map((g) => [g.id, g.name])) };
  });

  const years = useMemo(() => {
    const ys = new Set<number>([thisYear]);
    for (const s of data?.sessions ?? []) if (s.finishedOn) ys.add(Number(s.finishedOn.slice(0, 4)));
    return [...ys].sort((a, b) => b - a);
  }, [data, thisYear]);

  const period: Period = mode === 'year' ? { kind: 'year', year } : mode === 'last12' ? { kind: 'last12', today: today() } : { kind: 'all' };
  const stats = useMemo(() => (data ? computeStats(data.sessions, period) : null), [data, mode, year]); // eslint-disable-line react-hooks/exhaustive-deps

  if (data && data.sessions.length === 0) {
    return (
      <Screen title={t.stats.title}>
        <EmptyState icon={BarChart3} title={t.stats.empty} />
      </Screen>
    );
  }
  if (!stats || !data) return <Screen title={t.stats.title}>{null}</Screen>;

  const genreSlices = (() => {
    const top = stats.genres.slice(0, 6).map((g) => ({ label: data.genreNames.get(g.genreId) ?? t.stats.unknown, value: g.count }));
    const rest = stats.genres.slice(6).reduce((a, g) => a + g.count, 0);
    return rest ? [...top, { label: t.stats.other, value: rest }] : top;
  })();
  const strongest = mode !== 'all' ? stats.timeline.reduce((a, b) => (b.value > a.value ? b : a), { key: '', label: '', value: 0 }) : null;
  const strongestLabel = strongest && strongest.value > 0 ? `${monthName(Number(strongest.key.slice(5, 7)))} ${strongest.key.slice(0, 4)}` : null;

  return (
    <Screen title={t.stats.title}>
      <View style={{ paddingHorizontal: space.page, gap: space.md }}>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'year', label: t.stats.year },
            { value: 'last12', label: t.stats.last12 },
            { value: 'all', label: t.stats.all },
          ]}
        />
      </View>
      {mode === 'year' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.page, gap: 8, paddingTop: space.md }}>
          {years.map((y) => (
            <Chip key={y} label={String(y)} selected={y === year} onPress={() => setYear(y)} />
          ))}
        </ScrollView>
      ) : null}

      {stats.booksRead === 0 ? (
        <View style={{ padding: space.page }}>
          <ChartEmpty text={t.stats.empty} />
          <MissingNote items={[stats.noMonth ? t.stats.withoutMonth(stats.noMonth) : null]} />
        </View>
      ) : (
        <>
          <Section>
            <View style={styles.cards}>
              <StatCard value={formatInt(stats.booksRead)} label={t.stats.booksRead} />
              <StatCard value={formatInt(stats.pagesRead)} label={t.stats.pagesRead} note={stats.missingPages ? t.stats.missing(stats.missingPages, t.stats.withoutPages) : null} />
            </View>
            <View style={[styles.cards, { marginTop: space.md }]}>
              <StatCard value={stats.avgPages != null ? formatInt(Math.round(stats.avgPages)) : '–'} label={t.stats.avgPages} />
              <StatCard value={stats.avgRating != null ? formatDecimal(stats.avgRating / 2) : '–'} label={t.stats.avgRating} note={stats.ratedBooks ? t.stats.ofBooks(stats.ratedBooks) : null} />
            </View>
          </Section>

          <Section title={mode === 'all' ? t.stats.timelineYears : t.stats.timelineMonths}>
            <View style={{ paddingHorizontal: space.page }}>
              <BarChart data={stats.timeline} summary={stats.timeline.map((b) => `${b.label}: ${b.value}`).join(', ')} />
              {strongestLabel ? (
                <Text variant="meta" muted style={{ marginTop: space.sm }}>
                  {t.stats.strongestMonth(strongestLabel, strongest!.value)}
                </Text>
              ) : null}
              <MissingNote items={[stats.noMonth ? t.stats.withoutMonth(stats.noMonth) : null]} />
            </View>
          </Section>

          {genreSlices.length ? (
            <Section title={t.stats.genres}>
              <View style={{ paddingHorizontal: space.page }}>
                <DonutChart data={genreSlices} centerValue={String(stats.distinctBooks)} centerLabel={t.home.books} />
                <MissingNote items={[stats.missingGenre ? t.stats.missing(stats.missingGenre, t.stats.withoutGenre) : null]} />
              </View>
            </Section>
          ) : null}

          {stats.fiction + stats.nonfiction > 0 ? (
            <Section title={t.stats.fictionRatio}>
              <View style={{ paddingHorizontal: space.page }}>
                <RankBars
                  data={[
                    { label: t.stats.fiction, value: stats.fiction },
                    { label: t.stats.nonfiction, value: stats.nonfiction },
                  ]}
                />
              </View>
            </Section>
          ) : null}

          {stats.topAuthors.length ? (
            <Section title={t.stats.authors}>
              <View style={{ paddingHorizontal: space.page }}>
                <RankBars data={stats.topAuthors.slice(0, 5).map((a) => ({ label: a.name, value: a.count }))} />
                {stats.newAuthors.length && mode !== 'all' ? (
                  <Text variant="meta" muted style={{ marginTop: space.md }}>
                    {`${t.stats.newAuthors}: ${stats.newAuthors.map((a) => a.name).join(', ')}`}
                  </Text>
                ) : null}
              </View>
            </Section>
          ) : null}

          {stats.topRated.length ? (
            <Section title={t.stats.topRated}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.page, gap: space.lg }}>
                {stats.topRated.map((b) => (
                  <Pressable key={b.bookId} onPress={() => router.push(`/book/${b.bookId}`)} accessibilityRole="button" style={{ width: 92, gap: 6 }}>
                    <Cover title={b.title} coverFile={b.coverFile} width={92} />
                    <Stars value={b.value} size={12} />
                  </Pressable>
                ))}
              </ScrollView>
            </Section>
          ) : null}

          {stats.longest && stats.shortest && stats.longest.bookId !== stats.shortest.bookId ? (
            <Section>
              <View style={{ paddingHorizontal: space.page }}>
                <Card style={{ flexDirection: 'row', gap: space.lg }}>
                  <BookMini b={stats.longest} caption={t.stats.longest} />
                  <BookMini b={stats.shortest} caption={t.stats.shortest} />
                </Card>
              </View>
            </Section>
          ) : null}

          {stats.decades.length ? (
            <Section title={t.stats.decades}>
              <View style={{ paddingHorizontal: space.page }}>
                <BarChart data={stats.decades} height={120} summary={stats.decades.map((b) => `${b.label}: ${b.value}`).join(', ')} />
                <MissingNote items={[stats.missingYear ? t.stats.missing(stats.missingYear, t.stats.withoutYear) : null]} />
              </View>
            </Section>
          ) : null}

          <Text variant="meta" muted style={{ paddingHorizontal: space.page, marginTop: space.xl, fontSize: 13, color: colors.textMuted }}>
            {t.stats.rules}
          </Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.page },
});
