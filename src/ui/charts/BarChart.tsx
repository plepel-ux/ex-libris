import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import type { Bucket } from '../../domain/stats';
import { fonts, useTheme } from '../../theme';
import { Text } from '../Text';

/** Simple vertical bar chart. The highlighted bar (e.g. current month) uses the primary color. */
export function BarChart({ data, height = 140, highlightKey, summary }: { data: Bucket[]; height?: number; highlightKey?: string; summary: string }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const max = Math.max(1, ...data.map((d) => d.value));
  const labelH = 18;
  const topPad = 16;
  const chartH = height - labelH - topPad;
  const gap = data.length > 16 ? 2 : 6;
  const barW = width > 0 && data.length ? (width - gap * (data.length - 1)) / data.length : 0;
  const showEvery = data.length > 16 ? Math.ceil(data.length / 8) : 1;
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityLabel={summary}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Line x1={0} x2={width} y1={topPad + chartH} y2={topPad + chartH} stroke={colors.border} strokeWidth={1} />
          {data.map((d, i) => {
            const h = d.value === 0 ? 0 : Math.max(3, (d.value / max) * chartH);
            const x = i * (barW + gap);
            const hl = highlightKey ? d.key === highlightKey : false;
            return (
              <Rect
                key={d.key}
                x={x}
                y={topPad + chartH - h}
                width={barW}
                height={h}
                rx={Math.min(4, barW / 3)}
                fill={hl || !highlightKey ? colors.primary : colors.primarySoft}
                opacity={hl || !highlightKey ? 1 : 0.95}
              />
            );
          })}
          {data.map((d, i) =>
            d.value > 0 && barW >= 14 ? (
              <SvgText key={`v${d.key}`} x={i * (barW + gap) + barW / 2} y={topPad + chartH - Math.max(3, (d.value / max) * chartH) - 4} fontSize={10} fontFamily={fonts.sansMedium} fill={colors.textMuted} textAnchor="middle">
                {d.value}
              </SvgText>
            ) : null,
          )}
          {data.map((d, i) =>
            i % showEvery === 0 ? (
              <SvgText key={`l${d.key}`} x={i * (barW + gap) + barW / 2} y={height - 4} fontSize={10} fontFamily={fonts.sans} fill={colors.textMuted} textAnchor="middle">
                {d.label}
              </SvgText>
            ) : null,
          )}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
    </View>
  );
}

export function ChartEmpty({ text }: { text: string }) {
  return (
    <Text variant="meta" muted style={{ paddingVertical: 24, textAlign: 'center' }}>
      {text}
    </Text>
  );
}
