import {
  buildMonthCells,
  cellLabel,
  monthLabel,
  monthOf,
  nextMonth,
  prevMonth,
  sameMonth,
  type GridCell,
} from '../monthGrid';

const DEC_2026 = { year: 2026, month: 11 };

describe('months', () => {
  it('steps over a year end in both directions', () => {
    expect(nextMonth({ year: 2026, month: 11 })).toEqual({ year: 2027, month: 0 });
    expect(prevMonth({ year: 2027, month: 0 })).toEqual({ year: 2026, month: 11 });
    expect(nextMonth({ year: 2026, month: 3 })).toEqual({ year: 2026, month: 4 });
  });
  it('reads the month of an ISO date and compares months', () => {
    expect(monthOf('2026-12-06')).toEqual(DEC_2026);
    expect(sameMonth(monthOf('2026-12-31'), DEC_2026)).toBe(true);
    expect(sameMonth(monthOf('2027-12-01'), DEC_2026)).toBe(false);
  });
  it('spells the month in English', () => {
    expect(monthLabel(DEC_2026)).toBe('December 2026');
  });
});

describe('buildMonthCells', () => {
  const cells = buildMonthCells(DEC_2026, '2026-12-06', [], []);

  it('starts on the Monday column: 1 December 2026 is a Tuesday', () => {
    expect(cells[0]).toBeNull();
    expect(cells[1]?.date).toBe('2026-12-01');
  });
  it('pads to whole weeks and holds every day once', () => {
    expect(cells.length % 7).toBe(0);
    expect(cells.length).toBe(35);
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect((cells.filter(Boolean) as GridCell[]).map((c) => c.day)[30]).toBe(31);
  });
  it('needs six rows when the month starts late: August 2026 starts on a Saturday, May on a Friday', () => {
    expect(buildMonthCells({ year: 2026, month: 4 }, '2026-12-06', [], [])).toHaveLength(35);
    expect(buildMonthCells({ year: 2026, month: 7 }, '2026-12-06', [], [])).toHaveLength(42);
  });
  it('a month that starts on Monday has no leading blank', () => {
    expect(buildMonthCells({ year: 2026, month: 5 }, '2026-12-06', [], [])[0]?.date).toBe('2026-06-01');
  });
  it('knows a leap February', () => {
    const feb = buildMonthCells({ year: 2028, month: 1 }, '2028-03-01', [], []).filter(Boolean);
    expect(feb).toHaveLength(29);
  });
  it('flags today, future days, states and logged days', () => {
    const grid = buildMonthCells(
      DEC_2026,
      '2026-12-06',
      [
        { date: '2026-12-03', state: 'confirmed' },
        { date: '2026-12-20', state: 'predicted' },
      ],
      ['2026-12-03', '2026-12-06'],
    ).filter(Boolean) as GridCell[];
    const by = (d: string) => grid.find((c) => c.date === d)!;
    expect(by('2026-12-06')).toMatchObject({ isToday: true, isFuture: false, logged: true, state: null });
    expect(by('2026-12-07')).toMatchObject({ isToday: false, isFuture: true, logged: false });
    expect(by('2026-12-03')).toMatchObject({ state: 'confirmed', logged: true });
    expect(by('2026-12-20').state).toBe('predicted');
    expect(grid.filter((c) => c.isToday)).toHaveLength(1);
  });
  it('shows no today in another month', () => {
    expect(
      (buildMonthCells({ year: 2026, month: 10 }, '2026-12-06', [], []).filter(Boolean) as GridCell[]).some(
        (c) => c.isToday,
      ),
    ).toBe(false);
  });
});

describe('cellLabel', () => {
  const base: GridCell = { date: '2026-12-06', day: 6, state: null, isToday: false, isFuture: false, logged: false };
  it('is the plain ISO date for an ordinary day', () => {
    expect(cellLabel(base)).toBe('2026-12-06');
  });
  it('adds the state, today and logged, so a today that is a period day still says Period', () => {
    expect(cellLabel({ ...base, state: 'confirmed', isToday: true, logged: true })).toBe(
      '2026-12-06, Period, today, logged',
    );
    expect(cellLabel({ ...base, state: 'predicted' })).toBe('2026-12-06, Expected period');
    expect(cellLabel({ ...base, state: 'fertile' })).toBe('2026-12-06, Fertile window');
  });
});
