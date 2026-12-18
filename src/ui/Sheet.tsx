import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, space, TOUCH, useTheme } from '../theme';
import { Text } from './Text';

/** Bottom sheet – reachable with one hand, closes with the back gesture or a tap outside. */
export function Sheet({ visible, onClose, title, children, footer }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <Pressable style={[styles.flex, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel="Schließen" accessibilityRole="button" />
        <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + space.lg }]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          {title ? (
            <Text variant="title3" style={styles.title} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          <ScrollView style={{ maxHeight: 520 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function SheetItem({
  label,
  icon: Icon,
  onPress,
  selected,
  danger,
  detail,
}: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  selected?: boolean;
  danger?: boolean;
  detail?: string;
}) {
  const { colors } = useTheme();
  const color = danger ? colors.danger : selected ? colors.primary : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [styles.item, { backgroundColor: selected ? colors.primarySoft : pressed ? colors.surfaceAlt : 'transparent' }]}
    >
      {Icon ? <Icon size={20} color={color} strokeWidth={1.75} /> : null}
      <View style={styles.flex}>
        <Text variant="label" color={color}>
          {label}
        </Text>
        {detail ? (
          <Text variant="meta" muted>
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: { borderTopLeftRadius: radius.card + 4, borderTopRightRadius: radius.card + 4, paddingTop: space.sm },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: space.md },
  title: { paddingHorizontal: space.page, marginBottom: space.md },
  content: { paddingHorizontal: space.md, paddingBottom: space.sm },
  footer: { paddingHorizontal: space.page, paddingTop: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: TOUCH + 4, paddingHorizontal: space.md, borderRadius: radius.input },
});
