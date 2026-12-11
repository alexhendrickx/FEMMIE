import { cyclePhase, daysBetween } from './cycle';

/**
 * The arcs of the Today ring, as fractions of the circle (0 = 12 o'clock, 1 = a full turn).
 * Pure and framework-free. The model takes the cycle length and the prediction window that
 * `CycleSummary` already derived, so the ring never disagrees with the line under it.
 */
export type RingArcKind = 'period' | 'fertile' | 'expected';

export interface RingArc {
  kind: RingArcKind;
  start: number;
  end: number;
}

export interface RingModel {
  /** Days the full circle stands for. Grows past the cycle length when the window or today lies beyond it. */
  totalDays: number;
  arcs: RingArc[];
  /** Where today sits on the circle, or null with no period start or a start in the future. */
  marker: number | null;
}

export interface RingInput {
  /** Latest period start, YYYY-MM-DD; null with no data. */
  lastStart: string | null;
  cycleDay: number | null;
  avgLength: number;
  windowStart?: string;
  windowEnd?: string;
}

const EMPTY: RingModel = { totalDays: 1, arcs: [], marker: null };

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/** Contiguous runs of one phase over cycle days 1..length, as [firstDay, lastDay]. */
function phaseRuns(length: number, avgLength: number, phase: 'period' | 'fertile'): Array<[number, number]> {
  const runs: Array<[number, number]> = [];
  let open: number | null = null;
  for (let day = 1; day <= length + 1; day++) {
    const inPhase = day <= length && cyclePhase(day, avgLength) === phase;
    if (inPhase && open === null) open = day;
    if (!inPhase && open !== null) {
      runs.push([open, day - 1]);
      open = null;
    }
  }
  return runs;
}

export function buildRing(input: RingInput): RingModel {
  const { lastStart, cycleDay, avgLength, windowStart, windowEnd } = input;
  if (lastStart === null || cycleDay === null) return EMPTY;

  const length = Math.max(1, Math.round(avgLength));
  const windowFrom = windowStart !== undefined ? Math.max(0, daysBetween(lastStart, windowStart)) : null;
  const windowTo = windowEnd !== undefined ? daysBetween(lastStart, windowEnd) + 1 : null;
  // The dial stretches so an expected window that runs past the cycle length, or an overdue
  // day, never wraps onto the period arc at 12 o'clock.
  const totalDays = Math.max(length, windowTo ?? 0, cycleDay, 1);
  const frac = (day: number) => clamp01(day / totalDays);

  const arcs: RingArc[] = [];
  for (const [first, last] of phaseRuns(length, avgLength, 'period')) {
    arcs.push({ kind: 'period', start: frac(first - 1), end: frac(last) });
  }
  for (const [first, last] of phaseRuns(length, avgLength, 'fertile')) {
    arcs.push({ kind: 'fertile', start: frac(first - 1), end: frac(last) });
  }
  if (windowFrom !== null && windowTo !== null && windowTo > windowFrom) {
    arcs.push({ kind: 'expected', start: frac(windowFrom), end: frac(windowTo) });
  }

  const marker = cycleDay >= 1 ? clamp01((cycleDay - 0.5) / totalDays) : null;
  return { totalDays, arcs, marker };
}

/** SVG path of an arc on a circle, fractions as in {@link RingArc}. Starts at 12 o'clock, clockwise. */
export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const point = (f: number) => {
    const angle = (f * 360 - 90) * (Math.PI / 180);
    return `${(cx + r * Math.cos(angle)).toFixed(2)} ${(cy + r * Math.sin(angle)).toFixed(2)}`;
  };
  const span = Math.min(Math.max(end - start, 0), 0.9999);
  const large = span > 0.5 ? 1 : 0;
  return `M ${point(start)} A ${r} ${r} 0 ${large} 1 ${point(start + span)}`;
}

/** Screen-reader text for the ring: where she is in the cycle, in one sentence. */
export function ringDescription(cycleDay: number | null, avgLength: number, phaseLabel: string | null): string {
  if (cycleDay === null) return 'No cycle data yet';
  const base = `Cycle day ${cycleDay} of about ${Math.round(avgLength)}`;
  return phaseLabel ? `${base}, ${phaseLabel.toLowerCase()}` : base;
}
