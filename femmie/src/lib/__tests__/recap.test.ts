import { addDays } from '../cycle';
import {
  canShareBand,
  shareBand,
  blurByMonth,
  RECAP_MIN_DAYS,
  bandRuns,
  daysInYear,
  isLeapYear,
  loggedDaysInYear,
  qualifyingYears,
  recapSummary,
  recapWindowYear,
  recapYouYear,
  seasonsOfYear,
  yearQualifies,
} from '../recap';
import { seasonFor } from '../season';
import type { DailyLog } from '../../types/logging';

const log = (date: string, flow = false, seeded = false): DailyLog => ({
  date,
  cycleDay: 1,
  entries: flow ? [{ categoryId: 'menstrual_flow', value: 'medium' }] : [{ categoryId: 'mood', value: 'good' }],
  savedAt: `${date}T08:00:00.000Z`,
  ...(seeded ? { seeded: true as const } : {}),
});

/** `n` logged days from `from`, one per day. */
const run = (from: string, n: number): Record<string, DailyLog> =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(from, i), log(addDays(from, i))]));

describe('leap years and year length', () => {
  it.each([
    [2024, true],
    [2025, false],
    [2026, false],
    [2000, true],
    [1900, false],
    [2100, false],
  ])('%i leap: %s', (y, leap) => {
    expect(isLeapYear(y)).toBe(leap);
    expect(daysInYear(y)).toBe(leap ? 366 : 365);
  });
});

describe('recapWindowYear: 20 December to 31 January, local dates', () => {
  it('opens on 20 December with this year', () => {
    expect(recapWindowYear('2026-12-19')).toBeNull();
    expect(recapWindowYear('2026-12-20')).toBe(2026);
    expect(recapWindowYear('2026-12-31')).toBe(2026);
  });
  it('January belongs to last year, up to and including the 31st', () => {
    expect(recapWindowYear('2027-01-01')).toBe(2026);
    expect(recapWindowYear('2027-01-31')).toBe(2026);
    expect(recapWindowYear('2027-02-01')).toBeNull();
  });
  it('is closed in the rest of the year and for bad input', () => {
    expect(recapWindowYear('2026-07-04')).toBeNull();
    expect(recapWindowYear('2026-12-11')).toBeNull();
    expect(recapWindowYear('not a date')).toBeNull();
    expect(recapWindowYear('')).toBeNull();
  });
  it('handles 29 February of a leap year as outside', () => {
    expect(recapWindowYear('2024-02-29')).toBeNull();
  });
});

describe('year qualification: 60 logged days', () => {
  it('an empty year does not qualify', () => {
    expect(loggedDaysInYear({}, 2026)).toBe(0);
    expect(yearQualifies({}, 2026)).toBe(false);
    expect(qualifyingYears({})).toEqual([]);
  });
  it('59 days do not, exactly 60 do', () => {
    expect(RECAP_MIN_DAYS).toBe(60);
    expect(yearQualifies(run('2026-03-01', 59), 2026)).toBe(false);
    expect(yearQualifies(run('2026-03-01', 60), 2026)).toBe(true);
    expect(yearQualifies(run('2026-03-01', 61), 2026)).toBe(true);
  });
  it('counts only the days of that year, across the boundary', () => {
    // 2026-12-02 .. 2027-01-30 is 30 days of 2026 and 30 of 2027.
    const logs = run('2026-12-02', 60);
    expect(loggedDaysInYear(logs, 2026)).toBe(30);
    expect(loggedDaysInYear(logs, 2027)).toBe(30);
    expect(qualifyingYears(logs)).toEqual([]);
  });
  it('lists qualifying years newest first', () => {
    const logs = { ...run('2025-01-01', 60), ...run('2026-01-01', 70), ...run('2024-06-01', 10) };
    expect(qualifyingYears(logs)).toEqual([2026, 2025]);
  });
  it('does not count the onboarding placeholder as a logged day', () => {
    const logs = { ...run('2026-03-02', 59), '2026-03-01': log('2026-03-01', true, true) };
    expect(loggedDaysInYear(logs, 2026)).toBe(59);
    expect(yearQualifies(logs, 2026)).toBe(false);
  });
  it('the You year needs the window and a qualifying year', () => {
    const logs = run('2026-03-01', 60);
    expect(recapYouYear(logs, '2026-12-19')).toBeNull();
    expect(recapYouYear(logs, '2026-12-20')).toBe(2026);
    expect(recapYouYear(logs, '2027-01-31')).toBe(2026);
    expect(recapYouYear(logs, '2027-02-01')).toBeNull();
    expect(recapYouYear(run('2026-03-01', 59), '2026-12-25')).toBeNull();
  });
});

describe('seasonsOfYear', () => {
  const pref = 28;
  it('has one entry per day: 365 or 366 in a leap year', () => {
    expect(seasonsOfYear([], 2025, pref)).toHaveLength(365);
    expect(seasonsOfYear([], 2024, pref)).toHaveLength(366);
  });
  it('is all null with no period logged', () => {
    expect(seasonsOfYear([], 2026, pref).every((s) => s === null)).toBe(true);
  });
  it('stays null before the first start and runs on from it', () => {
    const days = seasonsOfYear(['2026-01-10'], 2026, pref);
    expect(days.slice(0, 9).every((s) => s === null)).toBe(true);
    expect(days[9]).toBe('winter');
    expect(days[14]).toBe('spring');
  });
  it('judges each day as it was that day, the same as seasonFor with the starts known then', () => {
    const starts = ['2026-01-05', '2026-02-02', '2026-03-02'];
    const days = seasonsOfYear(starts, 2026, pref);
    for (const [i, expected] of [
      [4, 'winter'],
      [31, 'autumn'],
      [32, 'winter'],
      [60, 'winter'],
    ] as const) {
      expect(days[i]).toBe(expected);
    }
    const idx = 70;
    const day = addDays('2026-01-01', idx);
    expect(days[idx]).toBe(seasonFor({ starts, today: day, cycleLengthPref: pref }));
  });
  it('a long gap after the last start becomes Between seasons', () => {
    const days = seasonsOfYear(['2026-01-01'], 2026, pref);
    expect(days[0]).toBe('winter');
    expect(days[200]).toBe('between');
  });
  it('a cycle that started in the year before carries over into January', () => {
    const days = seasonsOfYear(['2025-12-30'], 2026, pref);
    expect(days[0]).toBe('winter');
  });
  it('covers the year boundary: 31 December is the last index, 1 January of the next year is not in it', () => {
    const days = seasonsOfYear(['2026-12-28'], 2026, pref);
    expect(days).toHaveLength(365);
    expect(days[364]).toBe('winter');
  });
  it('covers 29 February in a leap year', () => {
    const days = seasonsOfYear(['2024-02-27'], 2024, pref);
    expect(days[31 + 28]).toBe('winter'); // index 59 is 29 February
    expect(days[365]).not.toBeUndefined();
  });
});

describe('bandRuns', () => {
  it('folds equal neighbours and keeps the gaps', () => {
    expect(bandRuns([null, null, 'winter', 'winter', 'spring', null])).toEqual([
      { season: null, from: 0, length: 2 },
      { season: 'winter', from: 2, length: 2 },
      { season: 'spring', from: 4, length: 1 },
      { season: null, from: 5, length: 1 },
    ]);
  });
  it('is empty for no days and the runs add up to the year', () => {
    expect(bandRuns([])).toEqual([]);
    const days = seasonsOfYear(['2026-01-05', '2026-02-02'], 2026, 28);
    expect(bandRuns(days).reduce((n, r) => n + r.length, 0)).toBe(365);
  });
});

describe('recapSummary (private, in-app only)', () => {
  it('counts logged days, periods that started in the year and days per season', () => {
    const logs: Record<string, DailyLog> = {
      '2025-12-29': log('2025-12-29', true),
      '2026-01-26': log('2026-01-26', true),
      '2026-02-23': log('2026-02-23', true),
    };
    const s = recapSummary(logs, 2026, 28);
    expect(s.loggedDays).toBe(2);
    expect(s.cycles).toBe(2);
    const total = Object.values(s.seasonDays).reduce((a, b) => a + b, 0);
    expect(total).toBe(365);
    expect(s.seasonDays.winter).toBeGreaterThan(0);
  });
  it('an empty year has zeros', () => {
    const s = recapSummary({}, 2026, 28);
    expect(s).toEqual({
      loggedDays: 0,
      cycles: 0,
      seasonDays: { winter: 0, spring: 0, summer: 0, autumn: 0, between: 0 },
    });
  });
});

describe('shareBand', () => {
  const year = 2026;
  const run = <T extends string | null>(n: number, v: T) => Array<T>(n).fill(v);
  it('never draws "between": a gap at the end takes the season before it', () => {
    const out = shareBand([...run(31, 'winter'), ...run(28, 'spring'), ...run(365 - 59, 'between')], year);
    expect(out).toHaveLength(365);
    expect(out).not.toContain('between');
    expect(out).not.toContain(null);
    expect(new Set(out.slice(0, 31))).toEqual(new Set(['winter']));
    expect(new Set(out.slice(31))).toEqual(new Set(['spring']));
  });
  it('a mid-year gap takes the season before it', () => {
    const out = shareBand([...run(31, 'winter'), ...run(59, 'between'), ...run(275, 'summer')], year);
    expect(out).not.toContain(null);
    expect(new Set(out.slice(31, 90))).toEqual(new Set(['winter']));
    expect(new Set(out.slice(90))).toEqual(new Set(['summer']));
  });
  it('a gap at the start takes the season after it', () => {
    const out = shareBand([...run(59, null), ...run(306, 'autumn')], year);
    expect(new Set(out)).toEqual(new Set(['autumn']));
  });
  it('two gaps each take the season before them; a leading one the season after', () => {
    const d = [
      ...run(31, null),
      ...run(28, 'spring'),
      ...run(31, 'between'),
      ...run(30, 'summer'),
      ...run(31, null),
      ...run(214, 'between'),
    ];
    const out = shareBand(d, year);
    expect(out).not.toContain(null);
    expect(new Set(out.slice(0, 59))).toEqual(new Set(['spring']));
    expect(new Set(out.slice(59, 90))).toEqual(new Set(['spring']));
    expect(new Set(out.slice(90, 120))).toEqual(new Set(['summer']));
    expect(new Set(out.slice(120))).toEqual(new Set(['summer']));
  });
  it('a year with no season at all stays empty', () => {
    expect(new Set(shareBand([...run(365, null)], year))).toEqual(new Set([null]));
    expect(new Set(shareBand([...run(365, 'between')], year))).toEqual(new Set([null]));
  });
  it('a month with only a few real-season days after a gap is empty, so it cannot mark where the gap ended', () => {
    const d = [
      ...run(31, 'winter'),
      ...run(28, 'spring'),
      ...run(25, 'between'),
      ...run(6, 'summer'),
      ...run(275, 'between'),
    ];
    const out = shareBand(d.slice(0, 365), year);
    expect(new Set(out.slice(59))).toEqual(new Set(['spring']));
  });
  it('same at the start: a late-month first season does not paint the months before it', () => {
    const d = [...run(59, null), ...run(25, 'between'), ...run(6, 'winter'), ...run(275, 'spring')];
    const out = shareBand(d.slice(0, 365), year);
    expect(new Set(out.slice(0, 90))).toEqual(new Set(['spring']));
  });
  it('a leap year keeps February and March apart', () => {
    const d = [...run(60, 'winter'), ...run(306, 'summer')];
    const out = shareBand(d, 2028);
    expect(out).toHaveLength(366);
    expect(new Set(out.slice(0, 60))).toEqual(new Set(['winter']));
    expect(new Set(out.slice(60))).toEqual(new Set(['summer']));
  });
  it('canShareBand is false for a year with no real season', () => {
    expect(canShareBand([...run(365, 'between')], year)).toBe(false);
    expect(canShareBand([...run(365, null)], year)).toBe(false);
    expect(canShareBand([...run(100, 'winter'), ...run(265, 'between')], year)).toBe(true);
  });
  it('still blurs to months', () => {
    const a = [
      ...Array<'winter'>(5).fill('winter'),
      ...Array<'spring'>(26).fill('spring'),
      ...Array<null>(334).fill(null),
    ];
    const b = [
      ...Array<'spring'>(20).fill('spring'),
      ...Array<'winter'>(4).fill('winter'),
      ...Array<'spring'>(7).fill('spring'),
      ...Array<null>(334).fill(null),
    ];
    expect(shareBand(a, year)).toEqual(shareBand(b, year));
  });
});

describe('blurByMonth', () => {
  const year = 2026;
  const days = (n: number, season: 'winter' | 'spring' | null) => Array<typeof season>(n).fill(season);
  it('gives every day of a month its most common season', () => {
    const jan = [...days(10, 'winter'), ...days(21, 'spring')];
    const rest = days(365 - 31, null);
    const out = blurByMonth([...jan, ...rest], year);
    expect(out).toHaveLength(365);
    expect(new Set(out.slice(0, 31))).toEqual(new Set(['spring']));
    expect(new Set(out.slice(31))).toEqual(new Set([null]));
  });
  it('handles a leap year February', () => {
    const out = blurByMonth(days(366, 'winter'), 2028);
    expect(out).toHaveLength(366);
    expect(out.every((s) => s === 'winter')).toBe(true);
  });
  it('hides day-level timing: two years with different days in a month look the same', () => {
    const a = [...days(5, 'winter'), ...days(26, 'spring'), ...days(334, null)];
    const b = [...days(20, 'spring'), ...days(4, 'winter'), ...days(7, 'spring'), ...days(334, null)];
    expect(blurByMonth(a, year)).toEqual(blurByMonth(b, year));
  });
});
