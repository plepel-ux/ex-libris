import type { LucideIcon } from 'lucide-react-native';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { fonts, MAX_FONT_SCALE, radius, space, useTheme } from '../theme';
import { Text } from './Text';

export function Chip({
  label,
  selected,
  onPress,
  icon: Icon,
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? colors.primarySoft : colors.surface, borderColor: selected ? colors.primary : colors.border, opacity: pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {Icon ? <Icon size={15} color={selected ? colors.primary : colors.textMuted} strokeWidth={1.9} /> : null}
      <Text variant="meta" color={selected ? colors.primary : colors.text} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && { backgroundColor: colors.surface }]}
          >
            <Text variant="meta" color={active ? colors.text : colors.textMuted} numberOfLines={1} style={active ? { fontFamily: fonts.sansMedium } : undefined}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressBar({ ratio, height = 4, style }: { ratio: number; height?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ height, borderRadius: height, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }, style]}>
      <View style={{ width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%`, height, backgroundColor: colors.primary, borderRadius: height }} />
    </View>
  );
}

export function ProgressRing({ ratio, size = 72, stroke = 7, children }: { ratio: number; size?: number; stroke?: number; children?: ReactNode }) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(1, Math.max(0, ratio));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.primary}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - clamped)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function TextField({
  label,
  error,
  hint,
  style,
  multiline,
  ...rest
}: ComponentProps<typeof TextInput> & { label?: string; error?: string | null; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      {label ? (
        <Text variant="meta" muted style={{ marginBottom: 6 }}>
          {label}
        </Text>
      ) : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        multiline={multiline}
        accessibilityLabel={label}
        {...rest}
        style={[
          styles.input,
          { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border, color: colors.text },
          multiline && { minHeight: 110, textAlignVertical: 'top', paddingTop: 12 },
          style,
        ]}
      />
      {error ? (
        <Text variant="meta" color={colors.danger} style={{ marginTop: 4 }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="meta" muted style={{ marginTop: 4 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function Highlight({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <View style={[styles.marker, { backgroundColor: colors.highlight }]} />
      {children}
    </View>
  );
}

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text?: string; action?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
        <Icon size={30} color={colors.primary} strokeWidth={1.4} />
      </View>
      <Text variant="title3" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {text ? (
        <Text variant="body" muted style={{ textAlign: 'center', marginTop: 6 }}>
          {text}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: space.xl, alignSelf: 'stretch', gap: space.md }}>{action}</View> : null}
    </View>
  );
}

export function StatCard({ value, label, note }: { value: string; label: string; note?: string | null }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="display" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="caption" muted numberOfLines={1}>
        {label}
      </Text>
      {note ? (
        <Text variant="meta" muted style={{ fontSize: 12, marginTop: 2 }} numberOfLines={2}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: radius.pill, borderWidth: 1 },
  segmented: { flexDirection: 'row', borderRadius: radius.input, padding: 3 },
  segment: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.input - 2, paddingHorizontal: 8 },
  field: { marginBottom: space.lg },
  input: { borderWidth: 1, borderRadius: radius.input, paddingHorizontal: 14, minHeight: 48, fontFamily: fonts.sans, fontSize: 16 },
  marker: { position: 'absolute', left: -3, right: -3, bottom: 2, height: '45%', borderRadius: 2 },
  empty: { alignItems: 'center', paddingHorizontal: 36, paddingVertical: 48 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
  stat: { flex: 1, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 14, paddingHorizontal: 14, minWidth: 96 },
});
