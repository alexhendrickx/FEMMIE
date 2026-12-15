import type { BandRun } from './recap';
import { CARD_H, CARD_W } from './seasonCard';

/**
 * Geometry of the yearly recap card (specs/season-card.md, "Where it appears" 3, D-048): the same
 * 1080 x 1920 picture as the season card, with the year, a band of the seasons she lived and one
 * line. No count and no date but the year. Pure; numbers live here so the component holds no layout literal.
 */
export { CARD_W as RECAP_W, CARD_H as RECAP_H };

export const RECAP_CARD = {
  yearY: 700,
  yearSize: 250,
  bandX: 90,
  bandW: 900,
  bandY: 860,
  bandH: 260,
  bandRadius: 48,
  lineY: 1300,
  lineSize: 64,
} as const;

/** The file name of the shared recap: fixed, with no year or date in it. */
export const RECAP_FILE_NAME = 'femmie-recap.png';

export interface BandRect {
  x: number;
  width: number;
  /** Null: a day before her first period, drawn as the empty track. */
  season: BandRun['season'];
}

/** The runs of the year as rectangles across the band, in order, edge to edge. */
export function bandRects(
  runs: readonly BandRun[],
  totalDays: number,
  left = RECAP_CARD.bandX,
  width = RECAP_CARD.bandW,
): BandRect[] {
  const unit = width / totalDays;
  const round = (n: number) => Math.round(n * 100) / 100;
  return runs.map((r) => ({
    x: round(left + r.from * unit),
    // A hair wider than its slot, so no seam shows between two runs.
    width: round(r.length * unit + (r.from + r.length < totalDays ? 0.5 : 0)),
    season: r.season,
  }));
}
