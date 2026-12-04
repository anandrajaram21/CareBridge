// Warm palette: cream and terracotta by day, deep warm brown by night. No React Native imports, so
// test/theme.test.ts can check every text/background pair against WCAG AA.

const light = {
  background: '#FBF5EC',
  surface: '#FFFDF9',
  surfaceMuted: '#F4EADD',
  /** Decorative card edges. Controls use `fieldBorder`, which meets 3:1. */
  border: '#E6D8C8',
  fieldBorder: '#9A8574',
  text: '#2E2622',
  textMuted: '#5E5048',
  primary: '#A84A2A',
  onPrimary: '#FFFFFF',
  primarySoft: '#F8E3D8',
  sage: '#4E6B4A',
  sageSoft: '#E3ECDD',
  record: '#8E2F1E',
  onRecord: '#FFFFFF',
  success: '#3B6636',
  successBg: '#E3EEDC',
  warning: '#7A4F00',
  warningBg: '#FBEDD0',
  danger: '#A3281A',
  dangerBg: '#FBE2DB',
  /** Illustration fills (not used for text). */
  art: {
    terracotta: '#D9774F',
    terracottaDeep: '#B5583A',
    sage: '#9DBB8E',
    sageDeep: '#6F9264',
    cream: '#FFF6EA',
    butter: '#F3C969',
    sky: '#A9C6D6',
    ink: '#4A3A31',
    blush: '#F2B8A0',
  },
};

export type Colors = typeof light;

const dark: Colors = {
  background: '#1F1814',
  surface: '#2B221D',
  surfaceMuted: '#382C25',
  border: '#4A3B32',
  fieldBorder: '#9C8676',
  text: '#F7EDE2',
  textMuted: '#D5C3B2',
  primary: '#F2A07E',
  onPrimary: '#3A1709',
  primarySoft: '#4A2C20',
  sage: '#A8C79F',
  sageSoft: '#2D3A29',
  record: '#FF9F88',
  onRecord: '#3A1709',
  success: '#A8D69C',
  successBg: '#24331F',
  warning: '#F2C76E',
  warningBg: '#3A2E15',
  danger: '#FFB3A2',
  dangerBg: '#45211A',
  art: {
    terracotta: '#E08A64',
    terracottaDeep: '#B9603F',
    sage: '#8FAF82',
    sageDeep: '#6B8B60',
    cream: '#F6E6D2',
    butter: '#E9BE5C',
    sky: '#8FB0C2',
    ink: '#2A201B',
    blush: '#E7A68C',
  },
};

export const palettes = { light, dark };

/** Text colour / background pairs the app uses, for the contrast test. */
export const TEXT_PAIRS: [keyof Colors, keyof Colors][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surfaceMuted'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceMuted'],
  ['primary', 'background'],
  ['primary', 'surface'],
  ['primary', 'primarySoft'],
  ['onPrimary', 'primary'],
  ['onRecord', 'record'],
  ['record', 'background'],
  ['sage', 'surface'],
  ['sage', 'sageSoft'],
  ['success', 'successBg'],
  ['warning', 'warningBg'],
  ['danger', 'dangerBg'],
  ['danger', 'surface'],
];

/** WCAG 2 contrast ratio of two #RRGGBB colours. */
export function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
