import { localTodayISO } from '../../lib/timezone';

/** The device's local day; one source with the log store (`lib/timezone`). */
export function todayISO(): string {
  return localTodayISO();
}
