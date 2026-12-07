/**
 * Layout tokens: spacing, radius, type. Colours stay in `colors.ts`.
 * Values come from what the screens already use (most common first), so
 * adopting a token never changes how a screen looks.
 * New and extracted components use these. Older screens migrate when touched.
 */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  button: 12,
  card: 14,
  cta: 16,
  panel: 20,
  /** Buttons (redesign). Grouped cards use `card`, also 14. */
  control: 14,
  /** Icon tiles in list rows. */
  tile: 7,
} as const;

export const fontSize = {
  /** Section labels, captions. */
  caption: 11,
  /** Hints, helper text, small print. */
  small: 13,
  /** Row labels, secondary buttons. */
  body: 15,
  /** Primary buttons, inputs. */
  button: 16,
  /** Sheet and card titles. */
  title: 20,
  /** Screen titles. */
  heading: 26,
  /** List row labels (inset grouped rows). */
  row: 17,
  /** Option labels in the daily log. */
  option: 18,
  /** Large title at the top of a tab. */
  largeTitle: 34,
  /** The question on a daily-log step and its done title. */
  question: 30,
} as const;

/** Icon tile in a list row, in points. */
export const TILE_SIZE = 29;

/** Left inset of a hairline between grouped rows: after the row padding, the tile and its gap. */
export const GROUPED_ROW_INSET = spacing.lg + TILE_SIZE + spacing.md;

/** Smallest comfortable tap target, in points (Apple HIG, Material uses 48dp). */
export const MIN_TAP_TARGET = 44;

/**
 * Room the scenes keep at the bottom for the system tab bar. The native bar floats over the scene
 * and adds nothing to its safe area (react-native-bottom-tabs), so without this the last rows sit
 * under the bar. Measured on iOS 26 (bar top 83 pt above the screen edge) plus a small gap.
 */
export const TAB_BAR_CLEARANCE = 88;

export type Spacing = typeof spacing;
export type Radius = typeof radius;
export type FontSize = typeof fontSize;
