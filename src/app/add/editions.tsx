import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { editionLine } from '../../features/add/editionLine';
import { sourceErrorMessage } from '../../features/add/errors';
import { putDraft } from '../../lib/draftStore';
import { bookSource } from '../../sources/registry';
import { detailsToDraft } from '../../sources/toDraft';
import type { EditionSummary } from '../../sources/types';
import { t } from '../../strings/de';
import { space, useTheme } from '../../theme';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/controls';
import { Cover } from '../../ui/Cover';
import { Header } from '../../ui/Header';
import { Text } from '../../ui/Text';

export default function EditionsScreen() {
  const { workId, title } = useLocalSearchParams<{ workId: string; title?: string }>();
  const { colors } = useTheme();
  const [editions, setEditions] = useState<EditionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lang, setLang] = useState<'de' | 'all'>('de');
  const [opening, setOpening] = useState<string | null>(null);

  const load = useCallback(
    async (offset: number) => {
      setLoading(true);
      setError(null);
      try {
        const r = await bookSource.listEditions(workId, { offset });
        setTotal(r.total);
        setEditions((prev) => (offset === 0 ? r.editions : [...prev, ...r.editions]));
      } catch (e) {
        setError(sourceErrorMessage(e));
      } finally {
        setLoading(false);
      }
    },
    [workId],
  );

  useEffect(() => {
    load(0);
  }, [load]);

  const shown = useMemo(() => (lang === 'de' ? editions.filter((e) => e.language === 'de') : editions), [editions, lang]);

  const choose = async (e: EditionSummary) => {
    setOpening(e.editionId);
    try {
      const d = await bookSource.getEdition(e.editionId);
      router.push({ pathname: '/book/edit', params: { draft: putDraft(detailsToDraft(d)) } });
    } catch (err) {
      setError(sourceErrorMessage(err));
    } finally {
      setOpening(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={title ?? t.add.editionsTitle} />
      <View style={{ paddingHorizontal: space.page, marginBottom: space.md }}>
        <Segmented
          value={lang}
          onChange={setLang}
          options={[
            { value: 'de', label: t.add.german },
            { value: 'all', label: t.add.allLanguages },
          ]}
        />
      </View>
      {error ? (
        <Text variant="body" style={{ padding: space.page, textAlign: 'center' }}>
          {error}
        </Text>
      ) : null}
      <FlatList
        data={shown}
        keyExtractor={(e) => e.editionId}
        renderItem={({ item }) => (
          <Pressable onPress={() => choose(item)} style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]} accessibilityRole="button">
            <Cover title={item.title} uri={bookSource.coverUrl(item.coverId, 'M')} width={48} />
            <View style={{ flex: 1 }}>
              <Text variant="title3" numberOfLines={2}>
                {item.title}
                {item.subtitle ? `: ${item.subtitle}` : ''}
              </Text>
              <Text variant="meta" muted numberOfLines={1}>
                {editionLine(item) || '–'}
              </Text>
              {item.isbn13 || item.isbn10 ? (
                <Text variant="meta" muted style={{ fontSize: 12 }}>
                  {`ISBN ${item.isbn13 ?? item.isbn10}`}
                </Text>
              ) : null}
            </View>
            {opening === item.editionId ? <ActivityIndicator color={colors.primary} /> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <Text variant="body" muted style={{ padding: space.page, textAlign: 'center' }}>
              {t.add.noEditions}
            </Text>
          )
        }
        ListFooterComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} style={{ margin: space.xl }} />
          ) : editions.length < total ? (
            <View style={{ padding: space.page }}>
              <Button label={t.add.loadMore} variant="secondary" onPress={() => load(editions.length)} />
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.lg, paddingHorizontal: space.page, paddingVertical: space.md, alignItems: 'center' },
});
