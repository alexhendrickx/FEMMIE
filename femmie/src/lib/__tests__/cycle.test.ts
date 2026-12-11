/*
 * HUMAN-VERIFY (criterion 9, device-only):
 * - Open the app on a simulator/device → Home tab shows the cycle ring above the calendar,
 *   above the existing 'Log today' FAB.
 * - Tap the ring → the daily-log sheet opens (same sheet the FAB opens).
 * - With no logs, the ring shows '—' and 'No data yet' is the phase label fallback
 *   and the prediction line reads 'Log your period to see predictions'.
 * - Log a single period → prediction line shows a window from the stated cycle length
 *   ('Based on the N-day cycle you set').
 * - Log 2+ regular cycles via the daily-log sheet (or inspect via useLogStore in dev tools)
 *   → prediction line shows 'Next period ~ <date>' with a sub-range and basis line.
 */

import {
  extractPeriodStarts,
  cycleLengths,
  currentCycleDay,
  cyclePhase,
  predictNextPeriod,
  predictFromCycleLength,
  cyclePositionFor,
  averageCycleLength,
  predictionFor,
  addDays,
  DEFAULT_CYCLE_LENGTH,
} from '../cycle';
import type { DailyLog } from '../../types/logging';

function makeLog(date: string, flow = true): DailyLog {
  return {
    date,
    cycleDay: 1,
    entries: flow ? [{ categoryId: 'menstrual_flow', value: 'medium' }] : [],
    savedAt: `${date}T00:00:00.000Z`,
  };
}

test('extractPeriodStarts returns one start per cycle, sorted ascending', () => {
  const logs = [
    makeLog('2026-01-01'),
    makeLog('2026-01-02'),
    makeLog('2026-01-03'),
    makeLog('2026-01-04'),
    makeLog('2026-01-29'),
    makeLog('2026-01-30'),
    makeLog('2026-01-31'),
    makeLog('2026-02-01'),
  ];

  const starts = extractPeriodStarts(logs);
  expect(starts).toEqual(['2026-01-01', '2026-01-29']);
});

test('a single 1-day gap inside a period does not create a second start', () => {
  const logs = [
    makeLog('2026-01-01'),
    makeLog('2026-01-02'),
    // Gap on 2026-01-03 (not in logs)
    makeLog('2026-01-04'),
    makeLog('2026-01-05'),
  ];

  const starts = extractPeriodStarts(logs);
  expect(starts.length).toBe(1);
  expect(starts[0]).toBe('2026-01-01');
});

test('currentCycleDay returns null with no starts', () => {
  expect(currentCycleDay([], '2026-01-10')).toBeNull();
});

test('currentCycleDay returns daysSinceLastStart + 1', () => {
  expect(currentCycleDay(['2026-01-01'], '2026-01-05')).toBe(5);
});

test('predictNextPeriod with fewer than 2 cycles returns low confidence with no window', () => {
  const result = predictNextPeriod(['2026-01-01'], '2026-01-10');
  expect(result.confidence).toBe('low');
  expect('windowStart' in result).toBe(false);
  expect('windowEnd' in result).toBe(false);
  expect('mostLikely' in result).toBe(false);
});

test('predictNextPeriod with >= 2 regular cycles sets mostLikely and a window', () => {
  const starts = ['2026-01-01', '2026-01-29', '2026-02-26'];
  const result = predictNextPeriod(starts, '2026-02-27');
  expect(result.mostLikely).toBeDefined();
  expect(result.windowStart).toBeDefined();
  expect(result.windowEnd).toBeDefined();
});

test('highly irregular cycles still get a window, marked irregular (D-031)', () => {
  // Cycle lengths: 20, 40, 22, 38, 21, 39 days
  const starts = [
    '2026-01-01',
    '2026-01-21',
    '2026-03-02',
    '2026-03-24',
    '2026-05-01',
    '2026-05-22',
    '2026-07-01',
  ];
  const result = predictNextPeriod(starts, '2026-07-05');
  expect(result.windowStart).toBe('2026-07-21'); // +20
  expect(result.windowEnd).toBe('2026-08-10'); // +40
  expect(result.irregular).toBe(true);
  expect(result.spreadDays).toBe(20);
});

test('day math is timezone-safe regardless of process TZ', () => {
  const originalTZ = process.env.TZ;
  try {
    process.env.TZ = 'Pacific/Kiritimati';
    const result1 = currentCycleDay(['2026-01-01'], '2026-01-10');
    expect(result1).toBe(10);

    process.env.TZ = 'UTC';
    const result2 = currentCycleDay(['2026-01-01'], '2026-01-10');
    expect(result2).toBe(10);
  } finally {
    process.env.TZ = originalTZ;
  }
});

test("cyclePhase maps day 1-5 to 'period' and the ovulation window to 'fertile'", () => {
  const avgLength = 28;
  expect(cyclePhase(1, avgLength)).toBe('period');
  expect(cyclePhase(5, avgLength)).toBe('period');
  expect(cyclePhase(14, avgLength)).toBe('fertile');
});

describe('predictFromCycleLength', () => {
  test('projects the next period one stated cycle-length ahead, low confidence', () => {
    const p = predictFromCycleLength('2026-01-01', 30, '2026-01-10');
    expect(p.mostLikely).toBe('2026-01-31'); // +30 days
    expect(p.windowStart).toBe('2026-01-27'); // ± 4 (D-031)
    expect(p.windowEnd).toBe('2026-02-04');
    expect(p.confidence).toBe('low');
    expect(p.kind).toBe('estimate');
    expect(p.basis).toBe('Based on the 30-day cycle you set');
  });
});

describe('averageCycleLength', () => {
  test('falls back to 28 with too little history', () => {
    expect(averageCycleLength([])).toBe(28);
    expect(averageCycleLength(['2026-01-01'])).toBe(28);
  });
  test('averages the gaps between starts', () => {
    // gaps: 28 then 30 → mean 29
    expect(averageCycleLength(['2026-01-01', '2026-01-29', '2026-02-28'])).toBe(29);
  });
});

describe('cyclePositionFor', () => {
  const starts = ['2026-01-01', '2026-01-29', '2026-02-26']; // 28-day cycles

  test('returns null with no starts or for dates before the first start', () => {
    expect(cyclePositionFor([], '2026-01-10', 28)).toBeNull();
    expect(cyclePositionFor(starts, '2025-12-20', 28)).toBeNull();
  });

  test('a start date is cycleDay 1 in the period phase', () => {
    expect(cyclePositionFor(starts, '2026-01-29', 28)).toEqual({
      cycleId: '2026-01-29',
      cycleDay: 1,
      phase: 'period',
    });
  });

  test('the day before the next start is the last day of the current cycle', () => {
    const pos = cyclePositionFor(starts, '2026-01-28', 28)!; // day before 2nd start
    expect(pos.cycleId).toBe('2026-01-01');
    expect(pos.cycleDay).toBe(28);
    expect(pos.phase).toBe('luteal');
  });

  test('uses the completed cycle actual length for phase boundaries', () => {
    // A short 24-day cycle: ovulation window shifts earlier than the 28-day default.
    const shortStarts = ['2026-01-01', '2026-01-25']; // 24-day completed cycle
    // day 12 in a 24-day cycle: ovulationDay = 24-14 = 10, fertile window 8–12
    expect(cyclePositionFor(shortStarts, '2026-01-12', 28)!.phase).toBe('fertile');
  });

  test('returns null for an implausibly long OPEN cycle (untracked gap)', () => {
    // 100 days after the only start, no later start → phase unknowable, not "luteal".
    expect(cyclePositionFor(['2026-01-01'], '2026-04-11', 28)).toBeNull();
  });
});

// ─── Range prediction (specs/range-prediction.md, D-031) ───────────────────

/** Period starts from a first start and a list of cycle lengths. */
function startsFrom(first: string, lengths: number[]): string[] {
  const out = [first];
  for (const l of lengths) {
    const d = new Date(`${out[out.length - 1]}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + l);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function plus(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('predictNextPeriod range', () => {
  test('window runs from the shortest to the longest recent cycle', () => {
    const starts = startsFrom('2026-01-01', [31, 44, 35, 38]);
    const last = starts[starts.length - 1];
    const p = predictNextPeriod(starts, last);
    expect(p.windowStart).toBe(plus(last, 31));
    expect(p.windowEnd).toBe(plus(last, 44));
    expect(p.mostLikely).toBe(plus(last, 37)); // median 36.5 rounds to 37
    expect(p.irregular).toBe(true);
    expect(p.kind).toBe('history');
    expect(p.basis).toBe('Based on your last 4 cycles (31–44 days)');
  });

  test('a narrow window widens to mostLikely ± 2 and regular history is high confidence', () => {
    const starts = startsFrom('2026-01-01', [28, 29, 28, 30, 28, 29]);
    const last = starts[starts.length - 1];
    const p = predictNextPeriod(starts, last);
    expect(p.mostLikely).toBe(plus(last, 29)); // median 28.5 rounds to 29
    expect(p.windowStart).toBe(plus(last, 27));
    expect(p.windowEnd).toBe(plus(last, 31));
    expect(p.confidence).toBe('high');
    expect(p.irregular).toBe(false);
  });

  test('two equal cycles give a 5-day window, not a single day', () => {
    const starts = startsFrom('2026-01-01', [30, 30]);
    const last = starts[starts.length - 1];
    const p = predictNextPeriod(starts, last);
    expect(p.windowStart).toBe(plus(last, 28));
    expect(p.windowEnd).toBe(plus(last, 32));
  });

  test('a cycle over 1.8 × the median is left out as a likely missed log', () => {
    const starts = startsFrom('2026-01-01', [28, 58, 29, 30]);
    const last = starts[starts.length - 1];
    const p = predictNextPeriod(starts, last);
    expect(p.excludedCycles).toBe(1);
    expect(p.usedCycles).toBe(3);
    expect(p.windowEnd).toBe(plus(last, 31)); // 28..30 widened around 29
  });

  test('only the last 12 cycles count', () => {
    const recent = [30, 31, 30, 32, 30, 31, 30, 32, 30, 31, 30, 32];
    const withOld = startsFrom('2025-01-01', [45, ...recent]);
    const withoutOld = startsFrom('2025-02-15', recent);
    const a = predictNextPeriod(withOld, '2026-01-01');
    const b = predictNextPeriod(withoutOld, '2026-01-01');
    expect(a.usedCycles).toBe(12);
    expect(daysSpan(a)).toBe(daysSpan(b));
    expect(a.spreadDays).toBe(2);
  });

  test('a spread of 7 days is regular, 8 is irregular', () => {
    expect(predictNextPeriod(startsFrom('2026-01-01', [28, 35]), '2026-03-15').irregular).toBe(false);
    expect(predictNextPeriod(startsFrom('2026-01-01', [28, 36]), '2026-03-15').irregular).toBe(true);
  });

  test('fewer than 2 usable cycles returns no window, so the caller uses the stated length', () => {
    const p = predictNextPeriod(startsFrom('2026-01-01', [28]), '2026-02-10');
    expect(p.windowStart).toBeUndefined();
    expect(p.usedCycles).toBe(1);
  });
});

function daysSpan(p: { windowStart?: string; windowEnd?: string }): number {
  const a = Date.parse(`${p.windowStart}T00:00:00Z`);
  const b = Date.parse(`${p.windowEnd}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

describe('predictionFor', () => {
  it('falls back to the stated length with one logged period', () => {
    const p = predictionFor(['2026-12-01'], '2026-12-10', 30);
    expect(p.kind).toBe('estimate');
    expect(p.mostLikely).toBe('2026-12-31');
  });
  it('uses DEFAULT_CYCLE_LENGTH when none is stated', () => {
    expect(predictionFor(['2026-12-01'], '2026-12-10', 0).mostLikely).toBe(addDays('2026-12-01', DEFAULT_CYCLE_LENGTH));
  });
  it('returns the empty prediction with no period logged', () => {
    expect(predictionFor([], '2026-12-10', 28).mostLikely).toBeUndefined();
  });
});
