/** Today's week for the Today screen: Monday first, with a flag for the days that have a log. Pure. */
export interface WeekDay {
  date: string;
  /** Single letter: M T W T F S S. */
  letter: string;
  /** Day of the month. */
  day: number;
  isToday: boolean;
  logged: boolean;
}

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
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

const DAY_MS = 86400000;
const parseUTC = (iso: string) => new Date(`${iso}T00:00:00Z`);
const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** 0 = Monday ... 6 = Sunday. */
const mondayIndex = (iso: string) => (parseUTC(iso).getUTCDay() + 6) % 7;

export function buildWeek(todayISO: string, loggedDates: Iterable<string>): WeekDay[] {
  const logged = new Set(loggedDates);
  const monday = parseUTC(todayISO).getTime() - mondayIndex(todayISO) * DAY_MS;
  return LETTERS.map((letter, i) => {
    const date = isoOf(monday + i * DAY_MS);
    return { date, letter, day: Number(date.slice(8, 10)), isToday: date === todayISO, logged: logged.has(date) };
  });
}

/** "Sunday 6 December": the eyebrow above the Today title and the spoken day names. */
export function longDate(iso: string): string {
  const d = parseUTC(iso);
  return `${WEEKDAYS[mondayIndex(iso)]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
