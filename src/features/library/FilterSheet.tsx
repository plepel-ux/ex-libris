import { Heart } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { listLibrary, readYears, type LibraryFilter, type LibrarySort } from '../../data/repositories/books';
import { BOOK_STATUSES } from '../../domain/types';
import { t } from '../../strings/de';
import { space } from '../../theme';
import { Button } from '../../ui/Button';
import { Chip } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useApp } from '../app/AppProvider';
import { useGenres } from '../book/GenrePicker';

export type Filters = Omit<LibraryFilter, 'search' | 'sort'>;

export function activeFilterCount(f: Filters): number {
  return (f.statuses?.length ?? 0) + (f.genreIds?.length ?? 0) + (f.minRating != null || f.unratedOnly ? 1 : 0) + (f.readYear ? 1 : 0) + (f.favoritesOnly ? 1 : 0);
}

const toggle = <T,>(list: T[] | undefined, v: T): T[] => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text variant="caption" muted style={{ marginBottom: space.sm }}>
        {title}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );
}

const SORTS: LibrarySort[] = ['title', 'author', 'last_read', 'rating', 'added'];

/** Filter + sort sheet. Shows the live result count before applying. */
export function FilterSheet({
  visible,
  value,
  sort,
  search,
  onClose,
  onApply,
}: {
  visible: boolean;
  value: Filters;
  sort: LibrarySort;
  search: string;
  onClose: () => void;
  onApply: (f: Filters, sort: LibrarySort) => void;
}) {
  const { db } = useApp();
  const genres = useGenres();
  const [f, setF] = useState<Filters>(value);
  const [s, setS] = useState<LibrarySort>(sort);
  const [years, setYears] = useState<number[]>([]);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!visible) return;
    setF(value);
    setS(sort);
    readYears(db).then(setYears);
  }, [visible, value, sort, db]);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    listLibrary(db, { ...f, search }).then((r) => alive && setCount(r.length));
    return () => {
      alive = false;
    };
  }, [visible, f, search, db]);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t.library.filter}
      footer={
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button label={t.library.reset} variant="ghost" onPress={() => setF({})} />
          <View style={{ flex: 1 }}>
            <Button
              label={count == null ? t.common.done : t.library.showResults(count)}
              onPress={() => {
                onApply(f, s);
                onClose();
              }}
            />
          </View>
        </View>
      }
    >
      <View style={{ paddingHorizontal: 8 }}>
        <Group title={t.library.sort}>
          {SORTS.map((x) => (
            <Chip key={x} label={t.library.sorts[x]} selected={s === x} onPress={() => setS(x)} />
          ))}
        </Group>
        <Group title={t.library.statusFilter}>
          {BOOK_STATUSES.map((x) => (
            <Chip key={x} label={t.status[x]} selected={!!f.statuses?.includes(x)} onPress={() => setF({ ...f, statuses: toggle(f.statuses, x) })} />
          ))}
        </Group>
        <Group title={t.library.ratingFilter}>
          {[4, 3].map((n) => (
            <Chip
              key={n}
              label={t.library.minStars(n)}
              selected={f.minRating === n * 2 && !f.unratedOnly}
              onPress={() => setF({ ...f, unratedOnly: false, minRating: f.minRating === n * 2 ? null : n * 2 })}
            />
          ))}
          <Chip label={t.library.unrated} selected={!!f.unratedOnly} onPress={() => setF({ ...f, minRating: null, unratedOnly: !f.unratedOnly })} />
          <Chip label={t.library.favorites} icon={Heart} selected={!!f.favoritesOnly} onPress={() => setF({ ...f, favoritesOnly: !f.favoritesOnly })} />
        </Group>
        {years.length ? (
          <Group title={t.library.yearFilter}>
            {years.map((y) => (
              <Chip key={y} label={String(y)} selected={f.readYear === y} onPress={() => setF({ ...f, readYear: f.readYear === y ? null : y })} />
            ))}
          </Group>
        ) : null}
        <Group title={t.library.genreFilter}>
          {genres.map((g) => (
            <Chip key={g.id} label={g.name} selected={!!f.genreIds?.includes(g.id)} onPress={() => setF({ ...f, genreIds: toggle(f.genreIds, g.id) })} />
          ))}
        </Group>
      </View>
    </Sheet>
  );
}
