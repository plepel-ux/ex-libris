import { router } from 'expo-router';
import { Barcode, ChevronRight, PenLine, Search } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { editionLine } from '../../features/add/editionLine';
import { isAbortError, sourceErrorMessage } from '../../features/add/errors';
import { detectIsbn } from '../../domain/isbn';
import { putDraft } from '../../lib/draftStore';
import { bookSource } from '../../sources/registry';
import { detailsToDraft } from '../../sources/toDraft';
import type { SearchHit } from '../../sources/types';
import { t } from '../../strings/de';
import { fonts, MAX_FONT_SCALE, radius, space, useTheme } from '../../theme';
import { Button } from '../../ui/Button';
import { Cover } from '../../ui/Cover';
import { Header } from '../../ui/Header';
import { Text } from '../../ui/Text';

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'results'; hits: SearchHit[] }
  | { kind: 'error'; message: string };

export default function AddSearchScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [opening, setOpening] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const isbn = detectIsbn(query);

  const openForm = (draftKey?: string) => router.push(draftKey ? { pathname: '/book/edit', params: { draft: draftKey } } : '/book/edit');

  useEffect(() => {
    const q = query.trim();
    abortRef.current?.abort();
    if (q.length < 3) {
      setState({ kind: 'idle' });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const timer = setTimeout(async () => {
      setState({ kind: 'loading' });
      try {
        if (isbn) {
          // ISBN: go straight to the concrete edition
          const d = await bookSource.lookupIsbn(isbn, controller.signal);
          if (controller.signal.aborted) return;
          if (!d) {
            setState({ kind: 'results', hits: [] });
            return;
          }
          openForm(putDraft(detailsToDraft(d)));
          setState({ kind: 'idle' });
          return;
        }
        const hits = await bookSource.search(q, { lang: 'de', signal: controller.signal });
        if (!controller.signal.aborted) setState({ kind: 'results', hits });
      } catch (e) {
        if (!isAbortError(e) && !controller.signal.aborted) setState({ kind: 'error', message: sourceErrorMessage(e) });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const choose = async (hit: SearchHit) => {
    setOpening(hit.workId);
    try {
      const d = hit.edition ? await bookSource.getEdition(hit.edition.editionId) : await bookSource.getWork(hit);
      openForm(putDraft(detailsToDraft(d)));
    } catch (e) {
      setState({ kind: 'error', message: sourceErrorMessage(e) });
    } finally {
      setOpening(null);
    }
  };

  const renderHit = ({ item }: { item: SearchHit }) => {
    const author = item.authors.map((a) => a.name).join(', ');
    const line = editionLine(item.edition) || (item.firstPublishYear ? String(item.firstPublishYear) : '');
    return (
      <Pressable onPress={() => choose(item)} style={({ pressed }) => [styles.hit, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]} accessibilityRole="button" accessibilityLabel={`${item.title}, ${author}`}>
        <Cover title={item.title} author={author} uri={bookSource.coverUrl(item.edition?.coverId ?? item.coverId, 'M')} width={56} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="title3" numberOfLines={2}>
            {item.edition?.title || item.title}
          </Text>
          <Text variant="meta" muted numberOfLines={1}>
            {author || t.common.unknownAuthor}
          </Text>
          {line ? (
            <Text variant="meta" muted style={{ fontSize: 13 }} numberOfLines={1}>
              {line}
            </Text>
          ) : null}
          {item.editionCount > 1 ? (
            <Pressable
              onPress={() => router.push({ pathname: '/add/editions', params: { workId: item.workId, title: item.title } })}
              hitSlop={8}
              style={styles.editions}
              accessibilityRole="button"
            >
              <Text variant="meta" color={colors.primary}>
                {`${t.add.otherEditions} · ${t.add.editions(item.editionCount)}`}
              </Text>
              <ChevronRight size={14} color={colors.primary} />
            </Pressable>
          ) : null}
        </View>
        {opening === item.workId ? <ActivityIndicator color={colors.primary} /> : null}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={t.add.title} close />
      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {isbn ? <Barcode size={20} color={colors.primary} /> : <Search size={20} color={colors.textMuted} />}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t.add.placeholder}
          placeholderTextColor={colors.textMuted}
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={[styles.input, { color: colors.text }]}
          accessibilityLabel={t.add.placeholder}
        />
      </View>
      {isbn ? (
        <Text variant="meta" color={colors.primary} style={styles.note}>
          {t.add.isbnDetected}
        </Text>
      ) : null}

      <View style={{ flex: 1 }}>
        {state.kind === 'idle' ? (
          <Text variant="body" muted style={styles.message}>
            {t.add.hint}
          </Text>
        ) : state.kind === 'loading' ? (
          <View style={styles.message}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : state.kind === 'error' ? (
          <View style={styles.message}>
            <Text variant="body" style={{ textAlign: 'center' }}>
              {state.message}
            </Text>
          </View>
        ) : state.hits.length === 0 ? (
          <View style={styles.message}>
            <Text variant="title3" style={{ textAlign: 'center' }}>
              {t.add.noResults}
            </Text>
            <Text variant="body" muted style={{ textAlign: 'center', marginTop: 6 }}>
              {t.add.noResultsTips}
            </Text>
          </View>
        ) : (
          <FlatList data={state.hits} keyExtractor={(h) => h.workId} renderItem={renderHit} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }} />
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space.md, borderTopColor: colors.border, backgroundColor: colors.bg }]}>
        <Button label={t.add.manual} icon={PenLine} variant="secondary" onPress={() => openForm()} />
        <Text variant="meta" muted style={{ textAlign: 'center', marginTop: 8, fontSize: 12 }}>
          {t.add.source}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: space.page, paddingHorizontal: 14, borderRadius: radius.input, borderWidth: 1, height: 52 },
  input: { flex: 1, fontFamily: fonts.sans, fontSize: 17, height: 52 },
  note: { marginHorizontal: space.page, marginTop: 6 },
  message: { padding: space.xxl, alignItems: 'center' },
  hit: { flexDirection: 'row', gap: space.lg, paddingHorizontal: space.page, paddingVertical: space.md, alignItems: 'center' },
  editions: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4, alignSelf: 'flex-start' },
  footer: { paddingHorizontal: space.page, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
});
