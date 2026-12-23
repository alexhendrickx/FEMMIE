import type { DayData, DayState, MonthRef } from '../types/calendar';

/**
 * Month grid for the Calendar and onboarding step 2. Pure and framework-free: the caller passes
 * `today`, the day states (`calendar.buildCalendarDays`) and the logged dates, so a test can fix
 * every input. Monday first. Cells outside the month are `null`, the grid has only the rows it needs.
 */

export const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export interface GridCell {
  /** YYYY-MM-DD. */
  date: string;
  /** Day of the month. */
  day: number;
  state: DayState;
  isToday: boolean;
  /** Strictly after today. */
  isFuture: boolean;
  /** The day has a log. */
  logged: boolean;
}

function toISO(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function prevMonth(ref: MonthRef): MonthRef {
  return ref.month === 0 ? { year: ref.year - 1, month: 11 } : { year: ref.year, month: ref.month - 1 };
}

export function nextMonth(ref: MonthRef): MonthRef {
  return ref.month === 11 ? { year: ref.year + 1, month: 0 } : { year: ref.year, month: ref.month + 1 };
}

/** The month an ISO date (YYYY-MM-DD) falls in. */
export function monthOf(iso: string): MonthRef {
  return { year: Number(iso.slice(0, 4)), month: Number(iso.slice(5, 7)) - 1 };
}

export function sameMonth(a: MonthRef, b: MonthRef): boolean {
  return a.year === b.year && a.month === b.month;
}

/** "December 2026". */
export function monthLabel(ref: MonthRef): string {
  return `${MONTHS[ref.month]} ${ref.year}`;
}

/** The cells of one month: `null` for the blanks before the 1st and after the last day. */
export function buildMonthCells(
  ref: MonthRef,
  today: string,
  days: DayData[],
  loggedDates: Iterable<string>,
): (GridCell | null)[] {
  const states = new Map(days.map((d) => [d.date, d.state]));
  const logged = new Set(loggedDates);
  // Monday = 0 ... Sunday = 6.
  const offset = (new Date(Date.UTC(ref.year, ref.month, 1)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(ref.year, ref.month + 1, 0)).getUTCDate();

  const cells: (GridCell | null)[] = Array.from({ length: offset }, () => null);
  for (let day = 1; day <= count; day++) {
    const date = toISO(ref.year, ref.month, day);
    cells.push({
      date,
      day,
      state: states.get(date) ?? null,
      isToday: date === today,
      isFuture: date > today,
      logged: logged.has(date),
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** The words for a day state, in the legend and the spoken label. */
export const STATE_WORDS: Record<Exclude<DayState, null>, string> = {
  confirmed: 'Period',
  predicted: 'Expected period',
  fertile: 'Fertile window',
};

/** What a screen reader hears for a cell: the ISO date, then state, today and logged. */
export function cellLabel(cell: GridCell): string {
  const parts = [cell.date];
  if (cell.state) parts.push(STATE_WORDS[cell.state]);
  if (cell.isToday) parts.push('today');
  if (cell.logged) parts.push('logged');
  return parts.join(', ');
}
