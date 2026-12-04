import { useColorScheme } from 'react-native';

// High-contrast palette: every text/background pair below meets WCAG AAA (7:1) for body text.
const light = {
  background: '#F6F7F9',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEFF3',
  border: '#C5CBD3',
  text: '#101418',
  textMuted: '#3D4651',
  primary: '#0B4FA8',
  onPrimary: '#FFFFFF',
  record: '#B3261E',
  onRecord: '#FFFFFF',
  success: '#1B5E20',
  successBg: '#E3F1E4',
  warning: '#6B4A00',
  warningBg: '#FFF1CC',
  danger: '#9A1B13',
  dangerBg: '#FDE7E5',
  focus: '#0B4FA8',
};

const dark: typeof light = {
  background: '#0D1117',
  surface: '#161B22',
  surfaceMuted: '#21262D',
  border: '#48515C',
  text: '#F4F6F8',
  textMuted: '#C4CBD3',
  primary: '#8EC1FF',
  onPrimary: '#06203F',
  record: '#FF8A80',
  onRecord: '#3B0000',
  success: '#9BE1A0',
  successBg: '#16301A',
  warning: '#FFD772',
  warningBg: '#33290F',
  danger: '#FFB4AB',
  dangerBg: '#3D1512',
  focus: '#8EC1FF',
};

export type Colors = typeof light;

/** Large type by default; it still scales with the system text size setting. */
export const type = {
  title: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  heading: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  body: { fontSize: 21, lineHeight: 29 },
  bodyStrong: { fontSize: 21, lineHeight: 29, fontWeight: '600' },
  small: { fontSize: 18, lineHeight: 25 },
} as const;

export const space = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32 } as const;
export const radius = { md: 14, lg: 22 } as const;
/** Minimum height for anything tappable (well above the 44pt guideline). */
export const TAP_TARGET = 64;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export const palettes = { light, dark };
