import { useColorScheme } from 'react-native';

import { type Colors, palettes } from './palette';

export { type Colors, palettes } from './palette';

/** Nunito, loaded in the root layout. Custom fonts need one family per weight on iOS. */
export const fonts = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
} as const;

/** Large type by default; it still scales with the system text size setting. */
export const type = {
  display: { fontSize: 38, lineHeight: 46, fontFamily: fonts.extrabold },
  title: { fontSize: 32, lineHeight: 40, fontFamily: fonts.extrabold },
  heading: { fontSize: 26, lineHeight: 33, fontFamily: fonts.bold },
  body: { fontSize: 21, lineHeight: 30, fontFamily: fonts.regular },
  bodyStrong: { fontSize: 21, lineHeight: 30, fontFamily: fonts.bold },
  small: { fontSize: 18, lineHeight: 25, fontFamily: fonts.semibold },
} as const;

export const space = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32, xxl: 48 } as const;
export const radius = { md: 20, lg: 28, pill: 999 } as const;
/** Minimum height for anything tappable (well above the 44pt guideline). */
export const TAP_TARGET = 64;

export function useScheme(): 'light' | 'dark' {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

export function useColors(): Colors {
  return palettes[useScheme()];
}

/** Soft warm shadow for cards (iOS); Android uses elevation. */
export function cardShadow(scheme: 'light' | 'dark') {
  return {
    shadowColor: scheme === 'dark' ? '#000000' : '#7A4A2E',
    shadowOpacity: scheme === 'dark' ? 0.35 : 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  } as const;
}
