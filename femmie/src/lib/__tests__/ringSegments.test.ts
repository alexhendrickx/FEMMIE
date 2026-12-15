import { arcPath, buildRing, ringDescription } from '../ringSegments';

const LAST = '2026-11-24';
const at = (n: number) => new Date(Date.parse(`${LAST}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

const inUnit = (n: number) => n >= 0 && n <= 1;

test('no data gives an empty ring: no arcs, no marker', () => {
  expect(buildRing({ lastStart: null, cycleDay: null, avgLength: 28 })).toEqual({
    totalDays: 1,
    arcs: [],
    marker: null,
  });
});

test('a 28-day cycle gets a period arc, a fertile arc and an expected arc, in that order of position', () => {
  // Day 13 of a 28-day cycle. Window: cycle days 25 to 33 (offsets 24..32).
  const ring = buildRing({ lastStart: LAST, cycleDay: 13, avgLength: 28, windowStart: at(24), windowEnd: at(32) });
  const kinds = ring.arcs.map((a) => a.kind);
  expect(kinds).toEqual(['period', 'fertile', 'expected']);
  const [period, fertile, expected] = ring.arcs;
  expect(period.start).toBe(0);
  expect(period.end).toBeCloseTo(5 / ring.totalDays);
  expect(fertile.start).toBeGreaterThan(period.end);
  expect(expected.start).toBeGreaterThan(fertile.end);
  expect(ring.marker).toBeCloseTo(12.5 / ring.totalDays);
});

test('an expected window that runs past the cycle length stretches the dial instead of wrapping', () => {
  const ring = buildRing({ lastStart: LAST, cycleDay: 20, avgLength: 28, windowStart: at(24), windowEnd: at(32) });
  expect(ring.totalDays).toBe(33);
  const expected = ring.arcs.find((a) => a.kind === 'expected')!;
  expect(expected.end).toBe(1);
  expect(expected.start).toBeGreaterThan(ring.arcs[0].end);
});

test('overdue: today past the window puts the marker at the end of the dial', () => {
  const ring = buildRing({ lastStart: LAST, cycleDay: 40, avgLength: 28, windowStart: at(24), windowEnd: at(32) });
  expect(ring.totalDays).toBe(40);
  expect(ring.marker).toBeCloseTo(39.5 / 40);
});

test('a wide irregular window stays inside the circle', () => {
  const ring = buildRing({ lastStart: LAST, cycleDay: 10, avgLength: 37, windowStart: at(30), windowEnd: at(43) });
  expect(ring.totalDays).toBe(44);
  for (const a of ring.arcs) {
    expect(inUnit(a.start)).toBe(true);
    expect(inUnit(a.end)).toBe(true);
    expect(a.end).toBeGreaterThan(a.start);
  }
});

test('a period start in the future gives no marker and no NaN', () => {
  const ring = buildRing({ lastStart: LAST, cycleDay: -3, avgLength: 28, windowStart: at(24), windowEnd: at(32) });
  expect(ring.marker).toBeNull();
  for (const a of ring.arcs) {
    expect(Number.isNaN(a.start) || Number.isNaN(a.end)).toBe(false);
    expect(inUnit(a.start) && inUnit(a.end)).toBe(true);
  }
});

test('without a window there is no expected arc', () => {
  const ring = buildRing({ lastStart: LAST, cycleDay: 3, avgLength: 28 });
  expect(ring.arcs.some((a) => a.kind === 'expected')).toBe(false);
});

test('a window that starts before the period start is clamped to 0', () => {
  const ring = buildRing({ lastStart: LAST, cycleDay: 3, avgLength: 28, windowStart: at(-5), windowEnd: at(2) });
  expect(ring.arcs.find((a) => a.kind === 'expected')!.start).toBe(0);
});

test("arcPath starts at 12 o'clock and sweeps clockwise", () => {
  expect(arcPath(100, 100, 50, 0, 0.25)).toBe('M 100.00 50.00 A 50 50 0 0 1 150.00 100.00');
  expect(arcPath(100, 100, 50, 0.25, 0.9)).toContain(' 0 1 1 ');
});

test('ringDescription reads as one sentence', () => {
  expect(ringDescription(14, 29.2, 'Fertile window')).toBe('Cycle day 14 of about 29, fertile window');
  expect(ringDescription(3, 28, null)).toBe('Cycle day 3 of about 28');
  expect(ringDescription(null, 28, null)).toBe('No cycle data yet');
});
