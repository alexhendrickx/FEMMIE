import type { DailyLog } from '../types/logging';
import type { CyclePhase, Prediction } from '../types/cycle';

export const MAX_INTRA_PERIOD_GAP = 2; // days — longest gap between flow days within one period
const MIN_CYCLE_GAP = 15;       // days

/** Human-readable phase names shared by the ring and the Today's-outlook card. */
export const PHASE_LABEL: Record<CyclePhase, string> = {
  period: 'Period',
  follicular: 'Follicular',
  fertile: 'Fertile window',
  luteal: 'Luteal',
};

/** Canonical YYYY-MM-DD shape, shared across the date-aware modules. */
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function isIsoDate(s: unknown): s is string {
  return typeof s === 'string' && ISO_DATE_RE.test(s);
}

function parseUTC(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseUTC(b) - parseUTC(a)) / 86400000);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(parseUTC(iso) + days * 86400000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export function extractPeriodStarts(logs: DailyLog[]): string[] {
  const periodDays = logs
    .filter((log) => log.entries.some((e) => e.categoryId === 'menstrual_flow'))
    .map((log) => log.date)
    .sort();

  if (periodDays.length === 0) return [];

  const starts: string[] = [periodDays[0]];
  let lastPeriodDay = periodDays[0];
  let lastStart = periodDays[0];

  for (let i = 1; i < periodDays.length; i++) {
    const day = periodDays[i];
    if (daysBetween(lastPeriodDay, day) > MAX_INTRA_PERIOD_GAP) {
      if (daysBetween(lastStart, day) >= MIN_CYCLE_GAP) {
        starts.push(day);
        lastStart = day;
      }
    }
    lastPeriodDay = day;
  }
  return starts;
}

export function cycleLengths(starts: string[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < starts.length; i++) {
    out.push(daysBetween(starts[i - 1], starts[i]));
  }
  return out;
}

export function currentCycleDay(starts: string[], todayISO: string): number | null {
  if (starts.length === 0) return null;
  const lastStart = starts[starts.length - 1];
  return daysBetween(lastStart, todayISO) + 1;
}

export function cyclePhase(cycleDay: number, avgLength: number): CyclePhase {
  if (cycleDay >= 1 && cycleDay <= 5) return 'period';
  const ovulationDay = avgLength - 14;
  const fertileStart = Math.max(6, Math.round(ovulationDay - 2));
  const fertileEnd = Math.max(fertileStart, Math.round(ovulationDay + 2));
  if (cycleDay >= fertileStart && cycleDay <= fertileEnd) return 'fertile';
  if (cycleDay < fertileStart) return 'follicular';
  return 'luteal';
}

export interface CyclePosition {
  /** The period-start ISO date that opens the cycle this date belongs to. */
  cycleId: string;
  /** 1-based day within that cycle. */
  cycleDay: number;
  phase: CyclePhase;
}

/**
 * Locate which cycle a given date falls in and its phase. `starts` must be
 * ascending (as {@link extractPeriodStarts} returns it) — the early break relies on it.
 *
 * Pure date math — no device/network. Phase uses the cycle's ACTUAL length when the
 * cycle is completed (a later start exists); the open cycle falls back to `avgLength`.
 * Returns null when (a) the date predates the first recorded period start, or (b) the
 * date lands in an implausibly long OPEN cycle (an un-tracked gap — pregnancy, a break
 * in logging), where the phase is genuinely unknown rather than "luteal forever".
 */
export function cyclePositionFor(
  starts: string[],
  dateISO: string,
  avgLength: number,
): CyclePosition | null {
  if (starts.length === 0) return null;
  if (daysBetween(starts[0], dateISO) < 0) return null; // before first tracked cycle

  // Index of the last start that is on or before the date.
  let i = 0;
  for (let k = 0; k < starts.length; k++) {
    if (daysBetween(starts[k], dateISO) >= 0) i = k;
    else break;
  }

  const cycleId = starts[i];
  const cycleDay = daysBetween(cycleId, dateISO) + 1;
  const nextStart = starts[i + 1];

  if (nextStart) {
    // Completed cycle: its true length anchors the phase boundaries.
    const actualLength = daysBetween(cycleId, nextStart);
    return { cycleId, cycleDay, phase: cyclePhase(cycleDay, actualLength) };
  }

  // Open (most recent) cycle: cap at 1.5× the average before the phase is unknowable.
  if (cycleDay > Math.round(avgLength * 1.5)) return null;
  return { cycleId, cycleDay, phase: cyclePhase(cycleDay, avgLength) };
}

/** The neutral cycle length used when there is no history and none was stated. */
export const DEFAULT_CYCLE_LENGTH = 28;

/** Mean cycle length, falling back to a neutral 28 when history is too thin. */
export function averageCycleLength(starts: string[]): number {
  const lengths = cycleLengths(starts);
  if (lengths.length === 0) return DEFAULT_CYCLE_LENGTH;
  return lengths.reduce((a, b) => a + b, 0) / lengths.length;
}

/**
 * The length the ring and the season use for the open cycle: the mean of the logged cycles, else the
 * length she stated at onboarding, else 28. One definition, so the ring and the season never disagree.
 */
export function typicalCycleLength(starts: string[], statedLength: number): number {
  const lengths = cycleLengths(starts);
  if (lengths.length > 0) return lengths.reduce((a, b) => a + b, 0) / lengths.length;
  return statedLength || DEFAULT_CYCLE_LENGTH;
}

// ─── Next-period prediction (range) ──────────────────────────────────────────
// Spec: specs/range-prediction.md (D-029, D-031). The window runs from the shortest to the
// longest of the recent cycles, so irregular and long cycles still get an honest range.

/** How many recent cycle lengths the prediction looks at. */
export const RECENT_CYCLES = 12;
/** A cycle longer than this × the median is most likely a period that wasn't logged. */
export const OUTLIER_FACTOR = 1.8;
/** Shortest-to-longest spread (days) from which cycles count as irregular. Internal only. */
export const IRREGULAR_SPREAD = 8;
/** Half-width (days) of the window around the stated cycle length. */
export const ESTIMATE_RADIUS = 4;
/** A history window is never narrower than mostLikely ± this many days. */
const MIN_RADIUS = 2;

/** User-facing prediction lines, in one place for the NL and FR translations (D-029). */
export const PREDICTION_COPY = {
  empty: 'Log your period to see predictions',
  next: 'Next period ~ {date}',
  late: 'Period may be late',
  estimateBasis: 'Based on the {n}-day cycle you set',
  historyBasis: 'Based on your last {n} cycles ({min}–{max} days)',
  irregularNote: 'Your cycles vary a lot, so this window is wide.',
} as const;

export function fillCopy(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}

export function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Day-one prediction from the user's STATED cycle length (onboarding decision #16),
 * used until there are 2 usable cycles. A stated length is a guess, so the window is
 * wider (± ESTIMATE_RADIUS) and the confidence is low.
 */
export function predictFromCycleLength(
  lastStart: string,
  cycleLength: number,
  _todayISO: string,
): Prediction {
  const days = Math.round(cycleLength);
  const mostLikely = addDays(lastStart, days);
  return {
    confidence: 'low',
    kind: 'estimate',
    mostLikely,
    windowStart: addDays(mostLikely, -ESTIMATE_RADIUS),
    windowEnd: addDays(mostLikely, ESTIMATE_RADIUS),
    usedCycles: 0,
    excludedCycles: 0,
    spreadDays: 0,
    irregular: false,
    basis: fillCopy(PREDICTION_COPY.estimateBasis, { n: days }),
  };
}

/**
 * Prediction from the user's own history. Returns no window with fewer than 2 usable
 * cycles; the caller then falls back to `predictFromCycleLength`.
 */
export function predictNextPeriod(starts: string[], _todayISO: string): Prediction {
  const recent = cycleLengths(starts).slice(-RECENT_CYCLES);
  const cutoff = recent.length > 0 ? median([...recent].sort((a, b) => a - b)) * OUTLIER_FACTOR : 0;
  const kept = recent.filter((l) => l <= cutoff).sort((a, b) => a - b);
  const excludedCycles = recent.length - kept.length;

  if (kept.length < 2) {
    return {
      confidence: 'low',
      kind: 'history',
      usedCycles: kept.length,
      excludedCycles,
      spreadDays: 0,
      irregular: false,
      basis: 'Not enough cycles logged yet',
    };
  }

  const shortest = kept[0];
  const longest = kept[kept.length - 1];
  const spreadDays = longest - shortest;
  const lastStart = starts[starts.length - 1];
  const mostLikely = addDays(lastStart, Math.round(median(kept)));
  let windowStart = addDays(lastStart, shortest);
  let windowEnd = addDays(lastStart, longest);
  if (daysBetween(windowStart, windowEnd) + 1 < 2 * MIN_RADIUS + 1) {
    windowStart = addDays(mostLikely, -MIN_RADIUS);
    windowEnd = addDays(mostLikely, MIN_RADIUS);
  }

  const confidence: Prediction['confidence'] =
    kept.length >= 6 && spreadDays <= 6 ? 'high' : 'medium';
  // kept.length is at least 2 here, so the plural is always right.
  const basis = fillCopy(PREDICTION_COPY.historyBasis, { n: kept.length, min: shortest, max: longest });

  return {
    confidence,
    kind: 'history',
    mostLikely,
    windowStart,
    windowEnd,
    usedCycles: kept.length,
    excludedCycles,
    spreadDays,
    irregular: spreadDays >= IRREGULAR_SPREAD,
    basis,
  };
}

/**
 * The prediction the ring and the season share: statistical once there is enough history, else
 * bootstrapped from the stated cycle length. Without a logged period the statistical result is returned as is.
 */
export function predictionFor(starts: string[], today: string, cycleLengthPref: number): Prediction {
  const stat = predictNextPeriod(starts, today);
  if (stat.mostLikely !== undefined || starts.length === 0) return stat;
  return predictFromCycleLength(starts[starts.length - 1], cycleLengthPref || DEFAULT_CYCLE_LENGTH, today);
}
