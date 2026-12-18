import { Text as RNText, type TextProps } from 'react-native';
import { MAX_FONT_SCALE, type TypeVariant, type as typeStyles, useTheme } from '../theme';

interface Props extends TextProps {
  variant?: TypeVariant;
  muted?: boolean;
  color?: string;
}

export function Text({ variant = 'body', muted, color, style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      {...rest}
      style={[typeStyles[variant], { color: color ?? (muted ? colors.textMuted : colors.text) }, style]}
    />
  );
}
