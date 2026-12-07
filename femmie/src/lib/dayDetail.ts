import type { DailyLog } from '../types/logging';
import type { DayState } from '../types/calendar';
import { averageCycleLength, cyclePositionFor, extractPeriodStarts } from './cycle';
import { summarizeDay } from './history';
import { STATE_WORDS } from './monthGrid';
import { longDate } from './weekStrip';

/** The selected day under the Calendar grid: its caption and the rows of what was logged. Pure. */

export interface DayRow {
  /** Stable key within the list. */
  key: string;
  label: string;
  /** Right-hand value in secondary grey, or null. */
  value: string | null;
}

/** 1-based day within the day's own cycle, or null when it predates the first period or is unknown. */
export function cycleDayOn(logs: DailyLog[], date: string): number | null {
  const starts = extractPeriodStarts(logs);
  const pos = cyclePositionFor(starts, date, averageCycleLength(starts));
  return pos ? pos.cycleDay : null;
}

/** "Sunday 6 December · Cycle day 14": the caption over the list (the label block upper-cases it). */
export function dayCaption(date: string, cycleDay: number | null): string {
  return cycleDay === null ? longDate(date) : `${longDate(date)} · Cycle day ${cycleDay}`;
}

/**
 * The rows for one day: the cycle state first when the day has no flow entry of its own to say it
 * (expected period, fertile window), then each logged entry. A day with neither reads "Nothing logged".
 */
/** A list-row value starts with a capital, like iOS Settings values: "good" -> "Good". */
function sentenceCase(value: string | null | undefined): string | null {
  if (!value) return value ?? null;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function dayRows(state: DayState, log: DailyLog | undefined): DayRow[] {
  const entries = log ? summarizeDay(log) : [];
  const rows: DayRow[] = [];
  const hasFlow = entries.some((e) => e.categoryId === 'menstrual_flow');
  if (state && !(state === 'confirmed' && hasFlow)) {
    rows.push({ key: 'state', label: STATE_WORDS[state], value: null });
  }
  for (const e of entries) {
    rows.push({ key: e.categoryId, label: e.label, value: sentenceCase(e.valueLabel) });
  }
  return rows.length > 0 ? rows : [{ key: 'none', label: 'Nothing logged', value: null }];
}
