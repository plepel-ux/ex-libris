import { router } from 'expo-router';
import { ArrowLeft, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../strings/de';
import { space, useTheme } from '../theme';
import { IconButton } from './Button';
import { Text } from './Text';

/** Compact header for sub-screens. */
export function Header({ title, right, close, onBack, transparent }: { title?: string; right?: ReactNode; close?: boolean; onBack?: () => void; transparent?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 4, backgroundColor: transparent ? 'transparent' : colors.bg }]}>
      <IconButton icon={close ? X : ArrowLeft} label={close ? t.common.close : t.common.back} onPress={back} />
      <Text variant="title3" numberOfLines={1} style={styles.title} accessibilityRole="header">
        {title ?? ''}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, paddingBottom: 4 },
  title: { flex: 1, marginLeft: 4 },
  right: { flexDirection: 'row', alignItems: 'center', minWidth: 48, justifyContent: 'flex-end' },
});
