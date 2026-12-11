import type { Category } from '../types/logging';

/**
 * The ritual's fixed category set: flow + core symptoms shown as chips, plus
 * mood / energy / sleep_quality which have dedicated steps in the daily flow.
 * Old logs may contain ids beyond this list; renderers fall back to the raw id
 * (see lib/history.summarizeDay).
 */
export const CATEGORIES: Category[] = [
  { id: 'menstrual_flow', label: 'Flow',          group: 'flow',      inputType: 'flow',    icon: 'drop' },
  { id: 'spotting',       label: 'Spotting',      group: 'flow',      inputType: 'boolean', icon: 'spotting' },
  { id: 'clots',          label: 'Clots',         group: 'flow',      inputType: 'boolean', icon: 'clots' },
  { id: 'cramps',         label: 'Cramps',        group: 'symptoms',  inputType: 'scale',   icon: 'cramps' },
  { id: 'headache',       label: 'Headache',      group: 'symptoms',  inputType: 'boolean', icon: 'headache' },
  { id: 'bloating',       label: 'Bloating',      group: 'symptoms',  inputType: 'scale',   icon: 'bloating' },
  { id: 'fatigue',        label: 'Fatigue',       group: 'symptoms',  inputType: 'scale',   icon: 'fatigue' },
  { id: 'mood',           label: 'Mood',          group: 'mood',      inputType: 'mood',    icon: 'moodGood' },
  { id: 'sleep_quality',  label: 'Sleep quality', group: 'lifestyle', inputType: 'scale',   icon: 'sleep' },
  { id: 'energy',         label: 'Energy',        group: 'lifestyle', inputType: 'scale',   icon: 'energyGood' },
];

export const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.id, c]));
