import type { CyclePhase } from '../types/cycle';
import {
  OUTLIER_FACTOR,
  currentCycleDay,
  cycleLengths,
  cyclePhase,
  median,
  predictFromCycleLength,
  predictNextPeriod,
  typicalCycleLength,
} from './cycle';

/**
 * The season card (specs/season-card.md, D-047, D-048). A season is a mood label for where she is in
 * her cycle: it never says "period", "fertile" or "ovulation" (D-029). Pure: no react-native.
 */
export type SeasonId = 'winter' | 'spring' | 'summer' | 'autumn' | 'between';

export const SEASON_IDS: readonly SeasonId[] = ['winter', 'spring', 'summer', 'autumn', 'between'];

export const SEASON_OF_PHASE: Record<CyclePhase, Exclude<SeasonId, 'between'>> = {
  period: 'winter',
  follicular: 'spring',
  fertile: 'summer',
  luteal: 'autumn',
};

/** A cycle day past this is a gap, not a cycle: no season is forced onto it (proposed in the spec). */
export const MAX_GAP_DAYS = 60;

/** The words on the card. English now; Dutch and French follow with the rest of the app (D-029). */
export const SEASON_COPY: Record<SeasonId, { name: string; mood: string }> = {
  winter: { name: 'Winter', mood: 'Slow and quiet.' },
  spring: { name: 'Spring', mood: 'Light and fresh.' },
  summer: { name: 'Summer', mood: 'Bright and warm.' },
  autumn: { name: 'Autumn', mood: 'Winding down, soft edges.' },
  between: { name: 'Between seasons', mood: 'No season fits right now.' },
};

/** Short form of the studio endorsement line. On every card, never a toggle. */
export const ENDORSEMENT = 'Femmie, made by Officina Studios';

export const SEASON_SHEET_COPY = {
  title: 'Share your season',
  showName: 'Show season name',
  showMood: 'Show mood line',
  darkCard: 'Dark card',
  share: 'Share...',
  cancel: 'Cancel',
  note: 'Made on your phone. No dates, no numbers.',
  outside: 'Once shared, the image is outside Femmie.',
  chooseOne: 'Choose at least one',
  error: "Couldn't create the image. Try again.",
  rowHint: 'Tap to preview and share',
} as const;

export function seasonRowLabel(season: SeasonId): string {
  return `Your season: ${SEASON_COPY[season].name}`;
}

export interface SeasonInput {
  /** Ascending period starts from `extractPeriodStarts`. */
  starts: string[];
  /** Today, YYYY-MM-DD. */
  today: string;
  /** The cycle length she stated at onboarding. */
  cycleLengthPref: number;
}

/**
 * The season for today, or null when there is nothing to show (no period logged yet).
 * "Between seasons" covers a cycle that does not fit: past the end of the predicted range, over 1.8
 * times her median cycle (a missed log, D-031), or a gap over 60 days.
 */
export function seasonFor({ starts, today, cycleLengthPref }: SeasonInput): SeasonId | null {
  const cycleDay = currentCycleDay(starts, today);
  if (cycleDay === null || cycleDay < 1) return null;

  if (cycleDay > MAX_GAP_DAYS) return 'between';
  const lengths = cycleLengths(starts);
  if (lengths.length > 0 && cycleDay > OUTLIER_FACTOR * median([...lengths].sort((a, b) => a - b))) return 'between';

  const avgLength = typicalCycleLength(starts, cycleLengthPref);
  const stat = predictNextPeriod(starts, today);
  const prediction =
    stat.mostLikely === undefined
      ? predictFromCycleLength(starts[starts.length - 1], cycleLengthPref || 28, today)
      : stat;
  if (prediction.windowEnd !== undefined && today > prediction.windowEnd) return 'between';

  return SEASON_OF_PHASE[cyclePhase(cycleDay, avgLength)];
}

/**
 * The dot on the Today row: a season she has not seen on the card yet. Never seen at all counts as
 * new (assumption: the first card is the one to discover). No notification goes with it.
 */
export function showSeasonDot(current: SeasonId | null, seen: SeasonId | null): boolean {
  return current !== null && current !== seen;
}
