import type { TextStyle } from 'react-native';

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, page: 20 } as const;

export const radius = { cover: 3, input: 10, card: 16, pill: 999 } as const;

export const fonts = {
  serifMedium: 'Newsreader-Medium',
  serifSemiBold: 'Newsreader-SemiBold',
  serifItalic: 'Newsreader-Italic',
  sans: 'Inter-Regular',
  sansMedium: 'Inter-Medium',
  sansSemiBold: 'Inter-SemiBold',
} as const;

export type TypeVariant =
  | 'display'
  | 'title1'
  | 'title2'
  | 'title3'
  | 'quote'
  | 'body'
  | 'label'
  | 'meta'
  | 'caption';

export const type: Record<TypeVariant, TextStyle> = {
  display: { fontFamily: fonts.serifSemiBold, fontSize: 34, lineHeight: 40 },
  title1: { fontFamily: fonts.serifSemiBold, fontSize: 28, lineHeight: 34 },
  title2: { fontFamily: fonts.serifMedium, fontSize: 22, lineHeight: 28 },
  title3: { fontFamily: fonts.serifMedium, fontSize: 18, lineHeight: 24 },
  quote: { fontFamily: fonts.serifItalic, fontSize: 18, lineHeight: 28 },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 20 },
  meta: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.6, textTransform: 'uppercase' },
};

export const COVER_RATIO = 1.5; // height = width * 1.5 (2:3)
export const MAX_FONT_SCALE = 1.4;
export const TOUCH = 48;
