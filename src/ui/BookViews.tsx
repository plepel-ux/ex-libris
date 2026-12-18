import { Heart } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { LibraryItem } from '../data/repositories/books';
import { progressRatio } from '../domain/status';
import { t } from '../strings/de';
import { space, useTheme } from '../theme';
import { ProgressBar } from './controls';
import { Cover } from './Cover';
import { Stars } from './Rating';
import { Text } from './Text';

export const BookTile = memo(function BookTile({ item, width, onPress, showTitle = true }: { item: LibraryItem; width: number; onPress: () => void; showTitle?: boolean }) {
  const { colors } = useTheme();
  const open = item.status === 'reading' || item.status === 'paused';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ width, opacity: pressed ? 0.8 : 1 }]} accessibilityRole="button" accessibilityLabel={`${item.title}, ${item.authors ?? ''}`}>
      <Cover title={item.title} author={item.authors} coverFile={item.coverFile} width={width} />
      {item.isFavorite ? (
        <View style={[styles.fav, { backgroundColor: colors.surface }]}>
          <Heart size={12} color={colors.danger} fill={colors.danger} />
        </View>
      ) : null}
      {open ? <ProgressBar ratio={progressRatio(item, item.pageCount)} style={{ marginTop: 6 }} /> : null}
      {showTitle ? (
        <View style={{ marginTop: 6 }}>
          <Text variant="meta" numberOfLines={2} style={{ lineHeight: 18 }}>
            {item.title}
          </Text>
          {item.rating != null ? <Stars value={item.rating} size={11} /> : null}
        </View>
      ) : null}
    </Pressable>
  );
});

export const BookRow = memo(function BookRow({ item, onPress, right }: { item: LibraryItem; onPress: () => void; right?: React.ReactNode }) {
  const { colors } = useTheme();
  const meta = [t.status[item.status], item.firstPublishYear ?? item.editionYear].filter((x) => x && x !== t.status.none).join(' · ');
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]} accessibilityRole="button">
      <Cover title={item.title} author={item.authors} coverFile={item.coverFile} width={48} />
      <View style={styles.rowText}>
        <Text variant="title3" numberOfLines={2}>
          {item.title}
        </Text>
        <Text variant="meta" muted numberOfLines={1}>
          {item.authors ?? t.common.unknownAuthor}
        </Text>
        <View style={styles.metaRow}>
          {item.rating != null ? <Stars value={item.rating} size={12} /> : null}
          {meta ? (
            <Text variant="meta" muted style={{ fontSize: 13 }} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
          {item.isFavorite ? <Heart size={12} color={colors.danger} fill={colors.danger} /> : null}
        </View>
      </View>
      {right}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  fav: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.page, paddingVertical: space.md },
  rowText: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
});
