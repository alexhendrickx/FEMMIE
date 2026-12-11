import { ColorValue, DynamicColorIOS, Platform } from 'react-native';

/**
 * The palette, in one place (D-046). `lightColors` and `darkColors` are plain hex strings: the
 * contrast tests run on both, and a branded theme later is a value swap here.
 *
 * `colors` is what components import. On iOS each token is a `DynamicColorIOS` pair that iOS
 * resolves natively, so Light/Dark switches repaint with no React render and StyleSheet stays
 * static. Elsewhere (Android stays light) a token is the light hex.
 *
 * Never do string maths on a token (`colors.x + '20'`): use `withAlpha('x', alpha)`.
 */
export const lightColors = {
  periodConfirmed: '#D95F78',
  periodPredicted: '#D95F78',
  fertile: '#5B8FD4',
  fertileAccent: '#B8D0F5',
  /** Fertile-family text: 4.57:1 or more on the ground, white and the fertile tints. */
  fertileText: '#356AAD',
  today: '#1A1A2E',
  text: '#1A1A2E',
  textLight: '#FFFFFF',
  textMuted: '#6B6B80',
  /** Things you cannot use: disabled days, a paused switch thumb, placeholders. Exempt from text contrast (WCAG 1.4.3). */
  textDisabled: '#9A9AAF',
  textSecondary: '#5A5A72',
  background: '#F2F2F7',
  surface: '#FFFFFF',
  border: '#EBEBF2',
  danger: '#C62828',
  success: '#2C7A57',
  /** Status colour for a permission that was refused (audit log). */
  warning: '#B35900',
  /** Pink used as text and icon colour. */
  link: '#B8475F',
  /** Fill of every call-to-action button. Equals `link` in light only: white on it is 5.12:1 (D-038). */
  actionFill: '#B8475F',
  /** Icon tile fills in list rows (white glyph on each: at least 3:1, see colorContrast.test.ts). */
  tileRed: '#E0294F',
  tileBlue: '#0071E3',
  tileGrey: '#6C6C70',
  tileIndigo: '#5E5CE6',
  tileGreen: '#248A3D',
  tileOrange: '#C93400',
  noticeBackground: '#FDEEF1',
  switchTrackOn: '#34C759',
  switchTrackOff: '#E3E3EA',
  sheetHandle: '#D0D0DC',
  overlay: 'rgba(0,0,0,0.35)',
  shadow: '#000000',
} as const;

export type ColorName = keyof typeof lightColors;

/** Dark values (D-046). Ground `#000000`, surface `#1C1C1E`, as iOS grouped lists. */
export const darkColors: Record<ColorName, string> = {
  periodConfirmed: '#D95F78',
  periodPredicted: '#D95F78',
  fertile: '#5B8FD4',
  fertileAccent: '#243B5E',
  fertileText: '#8AB4F0',
  today: '#F2F2F7',
  text: '#FFFFFF',
  textLight: '#FFFFFF',
  textMuted: '#8E8E9C',
  textDisabled: '#5E5E6C',
  textSecondary: '#B4B4C0',
  background: '#000000',
  surface: '#1C1C1E',
  border: '#38383A',
  danger: '#FF6B6B',
  success: '#4CC38A',
  warning: '#FFB340',
  link: '#EE7C93',
  // The button keeps its brand fill with white text (D-046); only `link` lightens.
  actionFill: '#B8475F',
  tileRed: '#E0294F',
  tileBlue: '#0071E3',
  tileGrey: '#6C6C70',
  tileIndigo: '#5E5CE6',
  tileGreen: '#248A3D',
  tileOrange: '#C93400',
  noticeBackground: '#2E1A20',
  switchTrackOn: '#30D158',
  switchTrackOff: '#39393D',
  sheetHandle: '#48484A',
  overlay: 'rgba(0,0,0,0.55)',
  shadow: '#000000',
};

const NAMES = Object.keys(lightColors) as ColorName[];
const isIOS = Platform.OS === 'ios';

export function token(light: string, dark: string): ColorValue {
  return isIOS ? DynamicColorIOS({ light, dark }) : light;
}

export const colors = Object.fromEntries(
  NAMES.map((name) => [name, token(lightColors[name], darkColors[name])]),
) as Record<ColorName, ColorValue>;

export type Colors = typeof colors;

/** `#RRGGBB` (or `rgba(...)`, which is left alone) plus an alpha from 0 to 1. */
function hexAlpha(color: string, alpha: number): string {
  if (!color.startsWith('#') || color.length !== 7) return color;
  const byte = Math.round(Math.min(Math.max(alpha, 0), 1) * 255);
  return color + byte.toString(16).padStart(2, '0');
}

/** A palette colour at some opacity, resolved per scheme. The only way to tint a token. */
export function withAlpha(name: ColorName, alpha: number): ColorValue {
  return token(hexAlpha(lightColors[name], alpha), hexAlpha(darkColors[name], alpha));
}
