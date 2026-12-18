import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { BarChart3, Bookmark, Home, Library, Plus, Route } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../../strings/de';
import { fonts, useTheme } from '../../theme';

export default function TabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const icon = (Icon: typeof Home) =>
    function TabIcon({ color }: { color: import("react-native").ColorValue }) {
      return <Icon size={22} color={String(color)} strokeWidth={1.75} />;
    };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border, height: 64 + insets.bottom, paddingTop: 6 },
          tabBarLabelStyle: { fontFamily: fonts.sansMedium, fontSize: 11 },
          sceneStyle: { backgroundColor: colors.bg },
          animation: 'fade',
        }}
      >
        <Tabs.Screen name="index" options={{ title: t.tabs.home, tabBarIcon: icon(Home) }} />
        <Tabs.Screen name="library" options={{ title: t.tabs.library, tabBarIcon: icon(Library) }} />
        <Tabs.Screen name="reading-list" options={{ title: t.tabs.readingList, tabBarIcon: icon(Bookmark) }} />
        <Tabs.Screen name="journey" options={{ title: t.tabs.journey, tabBarIcon: icon(Route) }} />
        <Tabs.Screen name="stats" options={{ title: t.tabs.stats, tabBarIcon: icon(BarChart3) }} />
      </Tabs>
      <Pressable
        onPress={() => router.push('/add')}
        accessibilityRole="button"
        accessibilityLabel={t.a11y.add}
        style={({ pressed }) => [styles.fab, { backgroundColor: colors.primary, bottom: insets.bottom + 64 + 16, opacity: pressed ? 0.85 : 1 }]}
      >
        <Plus size={26} color={colors.onPrimary} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});
