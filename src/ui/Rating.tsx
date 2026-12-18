import * as Haptics from 'expo-haptics';
import { Star, StarHalf } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../strings/de';
import { useTheme } from '../theme';

/** Read-only stars. value in half stars (0..10). */
export function Stars({ value, size = 14 }: { value: number | null; size?: number }) {
  const { colors } = useTheme();
  if (value == null) return null;
  return (
    <View style={styles.row} accessible accessibilityLabel={t.a11y.rating(value / 2)}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = value - i * 2;
        return (
          <View key={i} style={{ width: size, height: size }}>
            <Star size={size} color={colors.star} strokeWidth={1.5} fill="transparent" style={StyleSheet.absoluteFill} />
            {fill >= 2 ? <Star size={size} color={colors.star} fill={colors.star} strokeWidth={1.5} style={StyleSheet.absoluteFill} /> : null}
            {fill === 1 ? <StarHalf size={size} color={colors.star} fill={colors.star} strokeWidth={1.5} style={StyleSheet.absoluteFill} /> : null}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Interactive rating: tap the left half of a star for a half star, the right half for a full star.
 * Tapping the current value again clears the rating. Accessible as an adjustable control.
 */
export function RatingInput({ value, onChange, size = 34 }: { value: number | null; onChange: (v: number | null) => void; size?: number }) {
  const { colors } = useTheme();
  const set = (v: number) => {
    Haptics.selectionAsync().catch(() => undefined);
    onChange(v === value ? null : v);
  };
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={value == null ? t.a11y.noRating : t.a11y.rating(value / 2)}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const cur = value ?? 0;
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(10, cur + 1));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(0, cur - 1));
      }}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = (value ?? -1) - i * 2;
        return (
          <View key={i} style={{ width: size + 8, height: size + 8, alignItems: 'center', justifyContent: 'center' }}>
            <Star size={size} color={colors.star} strokeWidth={1.4} style={styles.abs} />
            {fill >= 2 ? <Star size={size} color={colors.star} fill={colors.star} strokeWidth={1.4} style={styles.abs} /> : null}
            {fill === 1 ? <StarHalf size={size} color={colors.star} fill={colors.star} strokeWidth={1.4} style={styles.abs} /> : null}
            <View style={StyleSheet.absoluteFill}>
              <View style={styles.halves}>
                <Pressable style={styles.half} onPress={() => set(i * 2 + 1)} />
                <Pressable style={styles.half} onPress={() => set(i * 2 + 2)} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  abs: { position: 'absolute' },
  halves: { flex: 1, flexDirection: 'row' },
  half: { flex: 1 },
});
