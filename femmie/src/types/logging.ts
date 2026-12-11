import type { IconName } from './icons';

export type FlowValue = 'spotting' | 'light' | 'medium' | 'heavy' | 'very_heavy';
export type ScaleValue = 1 | 2 | 3 | 4 | 5;
export type MoodValue = 'great' | 'good' | 'okay' | 'low' | 'bad';
export type HoursValue = number;
export type BooleanValue = boolean;

export type EntryValue = FlowValue | ScaleValue | MoodValue | HoursValue | BooleanValue;

export type InputType = 'flow' | 'scale' | 'mood' | 'boolean' | 'hours' | 'number';
export type CategoryGroup = 'flow' | 'symptoms' | 'mood' | 'lifestyle' | 'fertility';

export interface Category {
  id: string;
  label: string;
  group: CategoryGroup;
  inputType: InputType;
  icon: IconName;
}

export interface LogEntry {
  categoryId: string;
  value: EntryValue;
}

export interface DailyLog {
  date: string;       // YYYY-MM-DD
  cycleDay: number;
  entries: LogEntry[];
  savedAt: string;    // ISO timestamp
  /** Set only on the log onboarding writes for the stated last period. Loses to any backup record. */
  seeded?: true;
}
