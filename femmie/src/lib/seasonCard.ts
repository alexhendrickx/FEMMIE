/**
 * Geometry of the season card image (specs/season-card.md, "The card"). A 1080 x 1920 px picture
 * (9:16, the Stories size) drawn as one SVG; the preview scales the same drawing down. Numbers live
 * here, not in the component, so the component holds no layout literal. Pure.
 */
export const CARD_W = 1080;
export const CARD_H = 1920;

export const CARD_RING = {
  cx: 540,
  cy: 800,
  r: 260,
  stroke: 44,
  glowR: 420,
  /** Always the same arc, so the ring never shows which day she is on. */
  path: 'M 540 540 A 260 260 0 1 1 330 695',
} as const;

export const CARD_TEXT = {
  brandY: 150,
  brandSize: 44,
  brandSpacing: 10,
  nameSize: 150,
  /** "Between seasons" is longer than the four season names; it gets a smaller size to stay inside the card. */
  longNameSize: 112,
  longNameFrom: 11,
  moodSize: 64,
  endorsementY: 1790,
  endorsementSize: 38,
} as const;

export interface CardLayout {
  nameY: number;
  nameSize: number;
  moodY: number;
}

/** Where the name and the mood line sit. With one of them off the other takes the middle of the slot. */
export function cardLayout(name: string, opts: { showName: boolean; showMood: boolean }): CardLayout {
  const nameSize = name.length >= CARD_TEXT.longNameFrom ? CARD_TEXT.longNameSize : CARD_TEXT.nameSize;
  const both = opts.showName && opts.showMood;
  return {
    nameY: both ? 1250 : 1290,
    nameSize,
    moodY: both ? 1360 : 1290,
  };
}

export interface GrainDot {
  x: number;
  y: number;
  r: number;
  o: number;
}

/** A seeded generator, so the grain is the same in every render. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

/** Fine speckle in place of a noise filter (react-native-svg has no `feTurbulence`). */
export function grainDots(count: number, seed = 1337): GrainDot[] {
  const rnd = seeded(seed);
  return Array.from({ length: count }, () => ({
    x: Math.round(rnd() * CARD_W),
    y: Math.round(rnd() * CARD_H),
    r: Math.round((0.8 + rnd() * 1.6) * 10) / 10,
    o: Math.round((0.05 + rnd() * 0.12) * 100) / 100,
  }));
}

export const GRAIN_COUNT = 800;
export const GRAIN = grainDots(GRAIN_COUNT);

/** The file name of the shared image: fixed, with no date in it. */
export const CARD_FILE_NAME = 'femmie-season.png';

/** Both off: nothing but the look would remain, so the share button is off. */
export function canShareCard(opts: { showName: boolean; showMood: boolean }): boolean {
  return opts.showName || opts.showMood;
}
