import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { LayoutGrid, Library, List, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { getBookCount, listLibrary, type LibraryItem } from '../../data/repositories/books';
import { useApp } from '../../features/app/AppProvider';
import { activeFilterCount, FilterSheet, type Filters } from '../../features/library/FilterSheet';
import { useQuery } from '../../lib/query';
import { t } from '../../strings/de';
import { MAX_FONT_SCALE, radius, space, useTheme } from '../../theme';
import { BookRow, BookTile } from '../../ui/BookViews';
import { IconButton } from '../../ui/Button';
import { EmptyState } from '../../ui/controls';
import { Screen } from '../../ui/layout';
import { Text } from '../../ui/Text';

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const h = setTimeout(() => setV(value), ms);
    return () => clearTimeout(h);
  }, [value, ms]);
  return v;
}

export default function LibraryScreen() {
  const { db, settings, setSetting } = useApp();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const { width } = useWindowDimensions();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const term = useDebounced(search, 200);
  const view = settings.libraryView;
  const sort = settings.librarySort;

  useEffect(() => {
    if (params.q) setSearch(params.q);
  }, [params.q]);

  const { data } = useQuery(
    ['books', 'sessions', 'tags'],
    async () => {
      const [items, total] = await Promise.all([listLibrary(db, { ...filters, search: term, sort }), getBookCount(db)]);
      return { items, total };
    },
    [term, filters, sort],
  );

  const columns = width >= 600 ? 5 : 3;
  const gap = space.md;
  const tileW = Math.floor((width - space.page * 2 - gap * (columns - 1)) / columns);
  const nFilters = activeFilterCount(filters);
  const open = (id: string) => router.push(`/book/${id}`);

  const header = (
    <View style={{ paddingHorizontal: space.page, paddingBottom: space.md, gap: space.sm }}>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Search size={18} color={colors.textMuted} strokeWidth={1.75} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t.library.search}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.text }]}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          returnKeyType="search"
          accessibilityLabel={t.library.search}
        />
        {search ? <IconButton icon={X} label={t.common.close} size={18} onPress={() => setSearch('')} /> : null}
      </View>
      <View style={styles.bar}>
        <Text variant="meta" muted>
          {data ? t.library.count(data.items.length, data.total) : ' '}
        </Text>
        <Pressable onPress={() => setFilterOpen(true)} accessibilityRole="button" hitSlop={10} style={styles.filterBtn}>
          <SlidersHorizontal size={16} color={nFilters ? colors.primary : colors.textMuted} />
          <Text variant="label" color={nFilters ? colors.primary : colors.text}>
            {`${t.library.sorts[sort]}${nFilters ? ` · ${t.library.filter} (${nFilters})` : ` · ${t.library.filter}`}`}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  const empty =
    data && data.total === 0 ? (
      <EmptyState icon={Library} title={t.library.emptyTitle} text={t.library.emptyText} />
    ) : data ? (
      <EmptyState icon={Search} title={t.library.noResults} text={t.library.noResultsText} />
    ) : null;

  return (
    <Screen
      title={t.library.title}
      scroll={false}
      actions={
        <IconButton
          icon={view === 'grid' ? List : LayoutGrid}
          label={view === 'grid' ? t.library.list : t.library.grid}
          onPress={() => setSetting('libraryView', view === 'grid' ? 'list' : 'grid')}
        />
      }
    >
      <FlashList<LibraryItem>
        key={view + columns}
        data={data?.items ?? []}
        numColumns={view === 'grid' ? columns : 1}
        keyExtractor={(i) => i.id}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 120 }}
        renderItem={({ item, index }) =>
          view === 'grid' ? (
            <View style={{ paddingLeft: index % columns === 0 ? space.page : gap / 2, paddingRight: index % columns === columns - 1 ? space.page : gap / 2, marginBottom: space.lg }}>
              <BookTile item={item} width={tileW} onPress={() => open(item.id)} />
            </View>
          ) : (
            <BookRow item={item} onPress={() => open(item.id)} />
          )
        }
      />
      <FilterSheet
        visible={filterOpen}
        value={filters}
        sort={sort}
        search={term}
        onClose={() => setFilterOpen(false)}
        onApply={(f, s) => {
          setFilters(f);
          if (s !== sort) setSetting('librarySort', s);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: radius.pill, paddingLeft: 16, height: 48 },
  input: { flex: 1, fontSize: 16, height: 48 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  filterBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
