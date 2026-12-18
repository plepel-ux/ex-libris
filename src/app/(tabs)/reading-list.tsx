import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { Bookmark, BookOpen, ChevronDown, ChevronUp } from 'lucide-react-native';
import { View } from 'react-native';
import { listByStatus, moveInReadingList, type LibraryItem } from '../../data/repositories/books';
import { changeStatus } from '../../data/repositories/sessions';
import { useApp } from '../../features/app/AppProvider';
import { today } from '../../lib/dates';
import { useQuery } from '../../lib/query';
import { t } from '../../strings/de';
import { useTheme } from '../../theme';
import { BookRow } from '../../ui/BookViews';
import { IconButton } from '../../ui/Button';
import { EmptyState } from '../../ui/controls';
import { Screen } from '../../ui/layout';
import { Text } from '../../ui/Text';

export default function ReadingListScreen() {
  const { db } = useApp();
  const { colors } = useTheme();
  const { data } = useQuery(['books', 'sessions'], () => listByStatus(db, 'want_to_read'));
  const items = data ?? [];

  return (
    <Screen title={t.readingList.title} subtitle={data?.length ? t.readingList.subtitle(data.length) : undefined} scroll={false}>
      <FlashList<LibraryItem>
        data={items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListEmptyComponent={data ? <EmptyState icon={Bookmark} title={t.readingList.empty} text={t.readingList.emptyText} /> : null}
        renderItem={({ item, index }) => (
          <BookRow
            item={item}
            onPress={() => router.push(`/book/${item.id}`)}
            right={
              <View style={{ alignItems: 'center' }}>
                <Text variant="caption" muted accessibilityLabel={`Platz ${index + 1}`}>
                  {String(index + 1)}
                </Text>
                <View style={{ flexDirection: 'row', marginRight: -12 }}>
                  <View>
                    {index > 0 ? <IconButton icon={ChevronUp} label={t.readingList.moveUp} size={20} onPress={() => moveInReadingList(db, item.id, -1)} /> : <View style={{ width: 48, height: 48 }} />}
                  </View>
                  {index < items.length - 1 ? <IconButton icon={ChevronDown} label={t.readingList.moveDown} size={20} onPress={() => moveInReadingList(db, item.id, 1)} /> : <View style={{ width: 48, height: 48 }} />}
                  <IconButton
                    icon={BookOpen}
                    label={`${t.readingList.start}: ${item.title}`}
                    color={colors.primary}
                    size={20}
                    onPress={async () => {
                      await changeStatus(db, item.id, 'reading', today());
                      router.push(`/book/${item.id}`);
                    }}
                  />
                </View>
              </View>
            }
          />
        )}
      />
    </Screen>
  );
}
