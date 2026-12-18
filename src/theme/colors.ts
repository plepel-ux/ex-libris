export type ColorScheme = 'light' | 'dark';

export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  highlight: string;
  star: string;
  danger: string;
  success: string;
  overlay: string;
  chart: string[];
  coverTones: string[];
}

export const palettes: Record<ColorScheme, Palette> = {
  light: {
    bg: '#F7F3EC',
    surface: '#FFFDF8',
    surfaceAlt: '#EFE8DC',
    border: '#E2D9C9',
    text: '#1F1D1A',
    textMuted: '#6B645A',
    primary: '#1F4D3A',
    onPrimary: '#FFFDF8',
    primarySoft: '#DCE7DF',
    highlight: '#F1E2A6',
    star: '#B8862B',
    danger: '#A63D32',
    success: '#3F7A4F',
    overlay: 'rgba(31,29,26,0.35)',
    chart: ['#1F4D3A', '#B8862B', '#7A5C8E', '#3F6E8C', '#A65A3A', '#6F7D4F', '#9A8F7E'],
    coverTones: ['#2F4A3F', '#5B3A32', '#3B4A63', '#6A5638', '#4A3B57', '#3E5A5A', '#7A4A3A', '#45503A'],
  },
  dark: {
    bg: '#161512',
    surface: '#1E1C18',
    surfaceAlt: '#26231E',
    border: '#36322B',
    text: '#EDE6D8',
    textMuted: '#A39B8C',
    primary: '#86B89C',
    onPrimary: '#10231A',
    primarySoft: '#1F3329',
    highlight: '#5A4D22',
    star: '#D9A94A',
    danger: '#E08A7E',
    success: '#8CC79B',
    overlay: 'rgba(0,0,0,0.55)',
    chart: ['#86B89C', '#D9A94A', '#B49AC7', '#83AFCB', '#D99678', '#A9B884', '#7D7568'],
    coverTones: ['#2F4A3F', '#5B3A32', '#3B4A63', '#6A5638', '#4A3B57', '#3E5A5A', '#7A4A3A', '#45503A'],
  },
};
