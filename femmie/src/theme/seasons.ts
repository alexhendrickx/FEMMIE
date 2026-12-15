import type { ColorValue } from 'react-native';
import type { SeasonId } from '../lib/season';
import { token } from './colors';

/**
 * The season card palette (specs/season-card.md, D-048). The card is drawn into an image, so it
 * uses plain hex (never a `DynamicColorIOS` token); the sheet picks the set from the system
 * scheme, or from the "Dark card" switch. Contrast of every pair is tested in `colorContrast.test.ts`.
 *
 * `a` to `b` is the background gradient (top left to bottom right), `ring` to `ring2` the ring stroke.
 * `tile` is the fill of the Today row's icon tile: white glyph on it, at least 3:1.
 */
export interface SeasonColors {
  a: string;
  b: string;
  text: string;
  secondary: string;
  ring: string;
  ring2: string;
  tile: string;
}

export const lightSeasons: Record<SeasonId, SeasonColors> = {
  winter: {
    a: '#E8ECF8',
    b: '#C9D3F0',
    text: '#1F2A55',
    secondary: '#4A5A8A',
    ring: '#3D4FA8',
    ring2: '#9DB0FF',
    tile: '#3D4FA8',
  },
  spring: {
    a: '#E3F4E6',
    b: '#BFE3C8',
    text: '#1D4A2C',
    secondary: '#2A5538',
    ring: '#2E8A4E',
    ring2: '#8FD3A6',
    tile: '#2E8A4E',
  },
  summer: {
    a: '#FFF0CF',
    b: '#FFC9A0',
    text: '#6B2D0E',
    secondary: '#8A4A2A',
    ring: '#C2570C',
    ring2: '#FFB27A',
    tile: '#C2570C',
  },
  autumn: {
    a: '#F9E0D6',
    b: '#E9A99A',
    text: '#5A1F26',
    secondary: '#682C33',
    ring: '#A8323F',
    ring2: '#F0A09A',
    tile: '#A8323F',
  },
  between: {
    a: '#F2F2F7',
    b: '#E0DCEA',
    text: '#1A1A2E',
    secondary: '#5A5A72',
    ring: '#6B6B80',
    ring2: '#C6C2D4',
    tile: '#6B6B80',
  },
};

export const darkSeasons: Record<SeasonId, SeasonColors> = {
  winter: {
    a: '#141A33',
    b: '#2A3566',
    text: '#E6EAFF',
    secondary: '#B5BEE6',
    ring: '#9DB0FF',
    ring2: '#4A5AA8',
    tile: '#5568C4',
  },
  spring: {
    a: '#0F2A1B',
    b: '#1F5236',
    text: '#E3F8EA',
    secondary: '#B0D8BC',
    ring: '#7FDFA0',
    ring2: '#2C7A52',
    tile: '#2C8A5A',
  },
  summer: {
    a: '#3A2108',
    b: '#8A4A1A',
    text: '#FFF1DC',
    secondary: '#F0D4B0',
    ring: '#FFB566',
    ring2: '#C97A2C',
    tile: '#B8651C',
  },
  autumn: {
    a: '#3A1018',
    b: '#7A2E3A',
    text: '#FFE6E2',
    secondary: '#F0C4C4',
    ring: '#FF9AA6',
    ring2: '#B0485A',
    tile: '#C0485E',
  },
  between: {
    a: '#1C1C28',
    b: '#34324A',
    text: '#ECEBF5',
    secondary: '#BDBBD0',
    ring: '#B4B1CC',
    ring2: '#5E5B78',
    tile: '#6E6B8C',
  },
};

export type SeasonScheme = 'light' | 'dark';

export function seasonColors(season: SeasonId, scheme: SeasonScheme): SeasonColors {
  return (scheme === 'dark' ? darkSeasons : lightSeasons)[season];
}

/** The tile fill of a season, resolved per scheme by iOS (a dynamic token, as in `colors.ts`). */
export function seasonTile(season: SeasonId): ColorValue {
  return token(lightSeasons[season].tile, darkSeasons[season].tile);
}
