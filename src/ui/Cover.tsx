import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { coverUri } from '../storage/covers';
import { t } from '../strings/de';
import { COVER_RATIO, fonts, radius, useTheme } from '../theme';
import { Text } from './Text';

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

interface Props {
  title: string;
  author?: string | null;
  coverFile?: string | null;
  /** Remote URL (search results) – used when no local file exists */
  uri?: string | null;
  width: number;
  style?: StyleProp<ViewStyle>;
  shadow?: boolean;
}

/** Book cover: local file, remote URL or an elegant typographic placeholder (linen binding look). */
export const Cover = memo(function Cover({ title, author, coverFile, uri, width, style, shadow = true }: Props) {
  const { colors, scheme } = useTheme();
  const height = Math.round(width * COVER_RATIO);
  const source = coverFile ? coverUri(coverFile) : uri ?? null;
  const tone = colors.coverTones[hashString(title) % colors.coverTones.length];
  const small = width < 70;
  const box = [
    styles.box,
    { width, height, backgroundColor: tone },
    shadow && scheme === 'light' ? styles.shadow : { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
    style,
  ];
  return (
    <View style={box} accessible accessibilityRole="image" accessibilityLabel={t.a11y.cover(title)}>
      {source ? (
        <Image source={{ uri: source }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} recyclingKey={source} cachePolicy={coverFile ? 'none' : 'memory-disk'} />
      ) : (
        <View style={[styles.placeholder, { padding: small ? 4 : width * 0.09 }]}>
          <View style={[styles.frame, { borderColor: 'rgba(247,243,236,0.35)' }]} />
          <Text
            numberOfLines={small ? 3 : 5}
            style={{ fontFamily: fonts.serifMedium, color: '#F7F3EC', fontSize: Math.max(8, width * 0.12), lineHeight: Math.max(10, width * 0.15), textAlign: 'center' }}
          >
            {title}
          </Text>
          {!small && author ? (
            <Text
              numberOfLines={2}
              style={{ fontFamily: fonts.sans, color: 'rgba(247,243,236,0.75)', fontSize: Math.max(7, width * 0.075), marginTop: width * 0.06, textAlign: 'center' }}
            >
              {author}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { borderRadius: radius.cover, overflow: 'hidden' },
  shadow: { elevation: 3, shadowColor: '#1F1D1A', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  frame: { position: 'absolute', top: 5, left: 5, right: 5, bottom: 5, borderWidth: 1, borderRadius: 1 },
});
