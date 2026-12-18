import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { useTheme } from '../../theme';
import { Text } from '../Text';

export interface Slice {
  label: string;
  value: number;
}

/** Donut with legend; small slices beyond the palette are merged into the last color. */
export function DonutChart({ data, size = 132, centerLabel, centerValue }: { data: Slice[]; size?: number; centerLabel?: string; centerValue?: string }) {
  const { colors } = useTheme();
  const total = data.reduce((a, b) => a + b.value, 0);
  const stroke = 18;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const summary = data.map((d) => `${d.label}: ${d.value}`).join(', ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }} accessible accessibilityLabel={summary}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={{ position: 'absolute' }}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceAlt} strokeWidth={stroke} fill="none" />
          <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {total > 0 &&
              data.map((d, i) => {
                const len = (d.value / total) * c;
                const el = (
                  <Circle
                    key={d.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    stroke={colors.chart[Math.min(i, colors.chart.length - 1)]}
                    strokeWidth={stroke}
                    fill="none"
                    strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                    strokeDashoffset={-offset}
                  />
                );
                offset += len;
                return el;
              })}
          </G>
        </Svg>
        {centerValue ? <Text variant="title2">{centerValue}</Text> : null}
        {centerLabel ? (
          <Text variant="caption" muted>
            {centerLabel}
          </Text>
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        {data.map((d, i) => (
          <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.chart[Math.min(i, colors.chart.length - 1)] }} />
            <Text variant="meta" style={{ flex: 1 }} numberOfLines={1}>
              {d.label}
            </Text>
            <Text variant="meta" muted style={{ fontVariant: ['tabular-nums'] }}>
              {d.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Horizontal bars for rankings (authors etc.). */
export function RankBars({ data }: { data: Slice[] }) {
  const { colors } = useTheme();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <View style={{ gap: 10 }}>
      {data.map((d) => (
        <View key={d.label} accessible accessibilityLabel={`${d.label}: ${d.value}`}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
            <Text variant="meta" numberOfLines={1} style={{ flex: 1 }}>
              {d.label}
            </Text>
            <Text variant="meta" muted style={{ fontVariant: ['tabular-nums'] }}>
              {d.value}
            </Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt }}>
            <View style={{ width: `${(d.value / max) * 100}%`, height: 6, borderRadius: 3, backgroundColor: colors.primary }} />
          </View>
        </View>
      ))}
    </View>
  );
}
