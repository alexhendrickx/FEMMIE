import { addDays, extractPeriodStarts, isIsoDate } from './cycle';
import { SEASON_IDS, seasonFor, type SeasonId } from './season';
import type { DailyLog } from '../types/logging';

/**
 * The yearly recap (specs/season-card.md, "Where it appears" 3, D-048). Pure: no react-native.
 * Dates are `YYYY-MM-DD` strings on the device's local calendar, never `Date` getters.
 */

/** A year needs this many logged days before a recap is offered (a thinner year says too little). */
export const RECAP_MIN_DAYS = 60;

/** The You row shows from 20 December until 31 January (month-day, local). */
export const RECAP_WINDOW = { from: '12-20', to: '01-31' } as const;

export const RECAP_COPY = {
  row: 'Your year in seasons',
  rowHint: 'Look back on your year',
  screenTitle: 'Your year',
  cardLine: 'A year of listening in.',
  private: 'This page stays on your phone.',
  share: 'Share...',
  shareNote: 'Made on your phone. No days, no counts.',
  outside: 'Once shared, the image is outside Femmie.',
  error: "Couldn't create the image. Try again.",
  report: 'Make a doctor report',
} as const;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

const pad4 = (year: number) => String(year).padStart(4, '0');

/** The year whose recap shows today, or null outside the window. 20 to 31 December: this year; January: last year. */
export function recapWindowYear(today: string): number | null {
  if (!isIsoDate(today)) return null;
  const monthDay = today.slice(5);
  const year = Number(today.slice(0, 4));
  if (monthDay >= RECAP_WINDOW.from) return year;
  if (monthDay <= RECAP_WINDOW.to) return year - 1;
  return null;
}

/** Days with a log in `year`. The one log onboarding seeds for the stated last period is a placeholder, not a logged day. */
export function loggedDaysInYear(logs: Record<string, Pick<DailyLog, 'seeded'>>, year: number): number {
  const prefix = `${pad4(year)}-`;
  let n = 0;
  for (const date of Object.keys(logs)) {
    if (date.startsWith(prefix) && isIsoDate(date) && logs[date].seeded !== true) n += 1;
  }
  return n;
}

export function yearQualifies(logs: Record<string, Pick<DailyLog, 'seeded'>>, year: number): boolean {
  return loggedDaysInYear(logs, year) >= RECAP_MIN_DAYS;
}

/** Every year with a recap to offer, newest first. */
export function qualifyingYears(logs: Record<string, Pick<DailyLog, 'seeded'>>): number[] {
  const years = new Set<number>();
  for (const date of Object.keys(logs)) {
    if (isIsoDate(date)) years.add(Number(date.slice(0, 4)));
  }
  return [...years].filter((y) => yearQualifies(logs, y)).sort((a, b) => b - a);
}

/** The year the You row opens today, or null: inside the window and only for a year that qualifies. */
export function recapYouYear(logs: Record<string, Pick<DailyLog, 'seeded'>>, today: string): number | null {
  const year = recapWindowYear(today);
  return year !== null && yearQualifies(logs, year) ? year : null;
}

/**
 * The season of each day of `year` (index 0 is 1 January), or null for a day before her first period.
 * Each day is judged as it was that day: only the period starts on or before it are known, the same
 * input the Today row had then.
 */
export function seasonsOfYear(starts: string[], year: number, cycleLengthPref: number): (SeasonId | null)[] {
  const first = `${pad4(year)}-01-01`;
  const out: (SeasonId | null)[] = [];
  let known = 0;
  for (let i = 0; i < daysInYear(year); i += 1) {
    const day = addDays(first, i);
    while (known < starts.length && starts[known] <= day) known += 1;
    out.push(seasonFor({ starts: starts.slice(0, known), today: day, cycleLengthPref }));
  }
  return out;
}

/**
 * The shared band, blurred to months (D-049): every day takes its month's most common season, so
 * the card shows no day-level timing. Ties go to the season seen first in the month; a month with
 * no season stays empty.
 */
export function blurByMonth(days: readonly (SeasonId | null)[], year: number): (SeasonId | null)[] {
  const out: (SeasonId | null)[] = [];
  let i = 0;
  for (let m = 0; m < 12; m += 1) {
    const len = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const month = days.slice(i, i + len);
    const counts = new Map<SeasonId, number>();
    month.forEach((s) => {
      if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
    });
    let best: SeasonId | null = null;
    counts.forEach((n, s) => {
      if (best === null || n > (counts.get(best) ?? 0)) best = s;
    });
    for (let d = 0; d < month.length; d += 1) out.push(best);
    i += len;
  }
  return out;
}

/**
 * The band the shared card draws (D-049, D-050): "between" days (a late or missing period) count as no
 * season, the year is blurred to months, then every empty stretch takes a neighbour's season. A gap
 * in the middle or at the end takes the season before it, a gap at the start takes the season after
 * it, so the card never shows a gap, which could only mean missed periods. A year with no season at
 * all stays empty (assumption: nothing to carry over, and the card is not offered without data).
 */
export function shareBand(days: readonly (SeasonId | null)[], year: number): (SeasonId | null)[] {
  // A month where most days have no real season (a gap, or before tracking began) is empty: otherwise a
  // few days at its end would mark exactly when the gap ended.
  const masked: (SeasonId | null)[] = [];
  let i = 0;
  for (let m = 0; m < 12; m += 1) {
    const len = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const month = days.slice(i, i + len).map((s) => (s === 'between' ? null : s));
    const covered = month.filter((s) => s !== null).length;
    month.forEach((s) => masked.push(covered * 2 >= len ? s : null));
    i += len;
  }
  const blurred = blurByMonth(masked, year);
  const firstIdx = blurred.findIndex((s) => s !== null);
  if (firstIdx === -1) return blurred;
  const out = [...blurred];
  for (let k = 0; k < firstIdx; k += 1) out[k] = blurred[firstIdx];
  for (let k = firstIdx; k < out.length; k += 1) if (out[k] === null) out[k] = out[k - 1];
  return out;
}

/** True when the shared band has at least one season. A year with none is not shared (D-050). */
export function canShareBand(days: readonly (SeasonId | null)[], year: number): boolean {
  return shareBand(days, year).some((s) => s !== null);
}

export interface BandRun {
  season: SeasonId | null;
  /** Day index of the first day, 0 = 1 January. */
  from: number;
  length: number;
}

/** The days folded into runs of the same season: what the band draws. */
export function bandRuns(days: readonly (SeasonId | null)[]): BandRun[] {
  const runs: BandRun[] = [];
  days.forEach((season, i) => {
    const last = runs[runs.length - 1];
    if (last && last.season === season) last.length += 1;
    else runs.push({ season, from: i, length: 1 });
  });
  return runs;
}

export interface RecapSummary {
  loggedDays: number;
  /** Periods that started in the year. */
  cycles: number;
  /** Days in each season. */
  seasonDays: Record<SeasonId, number>;
}

/** The counts for the private in-app recap. Never drawn on the shared card. */
export function recapSummary(logs: Record<string, DailyLog>, year: number, cycleLengthPref: number): RecapSummary {
  const starts = extractPeriodStarts(Object.values(logs));
  const prefix = `${pad4(year)}-`;
  const seasonDays = Object.fromEntries(SEASON_IDS.map((s) => [s, 0])) as Record<SeasonId, number>;
  for (const season of seasonsOfYear(starts, year, cycleLengthPref)) {
    if (season) seasonDays[season] += 1;
  }
  return {
    loggedDays: loggedDaysInYear(logs, year),
    cycles: starts.filter((s) => s.startsWith(prefix)).length,
    seasonDays,
  };
}

/** The recap's own screen reader line for the card: the year and the band, no numbers beyond the year. */
export function recapCardLabel(year: number): string {
  return `Year card: ${year}. A band of the seasons you lived. ${RECAP_COPY.cardLine}`;
}
