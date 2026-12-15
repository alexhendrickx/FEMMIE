import { buildWeek, longDate } from '../weekStrip';

test('Sunday 6 December 2026 is the last day of a week that starts on Monday 30 November', () => {
  const week = buildWeek('2026-12-06', []);
  expect(week.map((d) => d.date)).toEqual([
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
  ]);
  expect(week.map((d) => d.letter).join('')).toBe('MTWTFSS');
  expect(week.map((d) => d.day)).toEqual([30, 1, 2, 3, 4, 5, 6]);
});

test('a Monday starts its own week', () => {
  expect(buildWeek('2026-11-30', []).map((d) => d.date)[0]).toBe('2026-11-30');
  expect(buildWeek('2026-11-30', []).map((d) => d.isToday)).toEqual([true, false, false, false, false, false, false]);
});

test('only today is marked, only logged days get a dot', () => {
  const week = buildWeek('2026-12-03', ['2026-12-01', '2026-12-03', '2026-11-20']);
  expect(week.filter((d) => d.isToday).map((d) => d.date)).toEqual(['2026-12-03']);
  expect(week.filter((d) => d.logged).map((d) => d.date)).toEqual(['2026-12-01', '2026-12-03']);
});

test('a week across a year end and a leap day stays seven real dates', () => {
  expect(buildWeek('2027-01-01', []).map((d) => d.date)).toEqual([
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ]);
  expect(buildWeek('2028-03-01', []).map((d) => d.date)).toContain('2028-02-29');
});

test('longDate spells the weekday and month', () => {
  expect(longDate('2026-12-06')).toBe('Sunday 6 December');
  expect(longDate('2026-11-30')).toBe('Monday 30 November');
});
