/**
 * The data model of the doctor report (specs/doctor-report.md, D-029, D-031, D-032, D-034).
 * Pure: no react-native, expo or store imports. It describes what she logged and nothing else.
 * Period starts, cycle lengths and the expected range come from `lib/cycle`; this file adds no
 * second implementation of them.
 */
import type { Prediction } from '../types/cycle';
import type { Category, DailyLog, EntryValue } from '../types/logging';
import {
  MAX_INTRA_PERIOD_GAP,
  OUTLIER_FACTOR,
  RECENT_CYCLES,
  addDays,
  cycleLengths,
  daysBetween,
  extractPeriodStarts,
  median,
  predictionFor,
} from './cycle';

export type RangeKind = '3m' | '6m' | '12m' | 'all';

export const DEFAULT_RANGE: RangeKind = '6m';

export const RANGE_OPTIONS: readonly { kind: RangeKind; label: string }[] = [
  { kind: '3m', label: 'Last 3 months' },
  { kind: '6m', label: 'Last 6 months' },
  { kind: '12m', label: 'Last 12 months' },
  { kind: 'all', label: 'All time' },
];

export interface ReportRange {
  /** First day included, or null for all time. */
  from: string | null;
  /** Last day included: today. */
  to: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** `2026-06-01` as `1 Jun 2026`. Reads the stored string, so no time zone can shift it. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

function monthsBack(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const index = y * 12 + (m - 1) - months;
  const year = Math.floor(index / 12);
  const month = index % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${pad(month + 1)}-${pad(Math.min(d, lastDay))}`;
}

/** The range ends today and starts the same day of the month, 3, 6 or 12 months earlier (clamped to the month's length). */
export function reportRange(kind: RangeKind, todayISO: string): ReportRange {
  if (kind === 'all') return { from: null, to: todayISO };
  const months = kind === '3m' ? 3 : kind === '6m' ? 6 : 12;
  return { from: monthsBack(todayISO, months), to: todayISO };
}

/** The device's local date, as YYYY-MM-DD. */
export function localDate(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export const REPORT_FILE_PREFIX = 'femmie-report-';

/** `femmie-report-YYYY-MM-DD.pdf` in the device's local date. */
export function reportFileName(now: Date): string {
  return `${REPORT_FILE_PREFIX}${localDate(now)}.pdf`;
}

export const FLOW_ORDER = ['spotting', 'light', 'medium', 'heavy', 'very_heavy'] as const;
export type FlowLevel = (typeof FLOW_ORDER)[number];
export const MOOD_ORDER = ['great', 'good', 'okay', 'low', 'bad'] as const;

/** A scale entry counts as "rated 4 or 5" from this value. */
export const HIGH_RATING = 4;

export interface ReportPeriod {
  start: string;
  /** Days from the first to the last flow day of the period; null when every day is the stated estimate. */
  lengthDays: number | null;
  /** Days from this start to the next one, or null for the latest period. */
  cycleDays: number | null;
  /** Longer than OUTLIER_FACTOR times the median: kept in the table with a footnote. */
  longCycle: boolean;
  /** The start comes from the stated last period at onboarding, not from a daily log. */
  estimated: boolean;
}

export interface ReportSummary {
  cycles: number;
  shortest: number;
  longest: number;
  median: number;
  /** Null when no period has a logged day. */
  averagePeriodDays: number | null;
}

export interface ReportFlow {
  start: string;
  heaviest: FlowLevel | null;
  /** Days per flow level, in FLOW_ORDER, only levels she logged. */
  days: { level: FlowLevel; count: number }[];
  /** Clots entries in the period: null when she never logged clots in it. */
  clots: { yes: number; no: number } | null;
}

export type SymptomLine =
  | { kind: 'scale'; label: string; days: number; high: number }
  | { kind: 'boolean'; label: string; days: number; yes: number }
  | { kind: 'mood'; label: string; days: number; levels: { level: string; count: number }[] }
  | { kind: 'count'; label: string; days: number };

export interface ReportModel {
  range: ReportRange;
  /** The first day shown in the header: the range start, or her first logged day for all time. */
  rangeFrom: string | null;
  madeOn: string;
  periods: ReportPeriod[];
  /** Complete cycles among the periods in range. */
  cycles: number;
  summary: ReportSummary | null;
  /** The D-031 range, or null with no logged period at all. */
  prediction: Prediction | null;
  flow: ReportFlow[];
  symptoms: SymptomLine[];
  flags: {
    /** No logs in range at all. */
    empty: boolean;
    /** At least one period carries the long-cycle footnote. */
    hasLongCycle: boolean;
    /** At least one period start is the stated estimate. */
    hasEstimated: boolean;
  };
}

const inRange = (date: string, range: ReportRange) => (range.from === null || date >= range.from) && date <= range.to;

function isFlowLevel(v: unknown): v is FlowLevel {
  return typeof v === 'string' && (FLOW_ORDER as readonly string[]).includes(v);
}

/**
 * Flow days of one period: from its start while the gap to the next flow day stays within MAX_INTRA_PERIOD_GAP.
 * Unlike `extractPeriodStarts`, which also needs MIN_CYCLE_GAP between starts, it just stops at the first larger gap.
 */
function periodDays(start: string, flowDays: string[]): string[] {
  const out = [start];
  let last = start;
  for (const day of flowDays) {
    if (day <= start) continue;
    if (daysBetween(last, day) > MAX_INTRA_PERIOD_GAP) break;
    out.push(day);
    last = day;
  }
  return out;
}

function buildFlow(start: string, days: string[], logs: Record<string, DailyLog>): ReportFlow {
  const counts = new Map<FlowLevel, number>();
  let yes = 0;
  let no = 0;
  let clotsLogged = false;
  const lastDay = days[days.length - 1];
  for (let d = start; d <= lastDay; d = addDays(d, 1)) {
    // The stated last period from onboarding carries a placeholder flow: it is an estimate, not something she logged.
    if (logs[d]?.seeded) continue;
    for (const e of logs[d]?.entries ?? []) {
      if (e.categoryId === 'menstrual_flow' && isFlowLevel(e.value))
        counts.set(e.value, (counts.get(e.value) ?? 0) + 1);
      if (e.categoryId === 'clots' && typeof e.value === 'boolean') {
        clotsLogged = true;
        if (e.value) yes++;
        else no++;
      }
    }
  }
  const levels = FLOW_ORDER.filter((l) => counts.has(l)).map((level) => ({ level, count: counts.get(level)! }));
  return {
    start,
    heaviest: levels.length ? levels[levels.length - 1].level : null,
    days: levels,
    clots: clotsLogged ? { yes, no } : null,
  };
}

/** Flow and clots are reported per period; everything else is a symptom line. */
const PERIOD_CATEGORIES = new Set(['menstrual_flow', 'clots']);

function buildSymptoms(logs: DailyLog[], categories: readonly Category[]): SymptomLine[] {
  const lines: SymptomLine[] = [];
  for (const category of categories) {
    if (PERIOD_CATEGORIES.has(category.id)) continue;
    const values = logs.flatMap((log) => log.entries.filter((e) => e.categoryId === category.id).map((e) => e.value));
    if (values.length === 0) continue;
    const { label } = category;
    if (category.inputType === 'scale') {
      const ratings = values.filter((v): v is number => typeof v === 'number');
      if (ratings.length)
        lines.push({
          kind: 'scale',
          label,
          days: ratings.length,
          high: ratings.filter((v) => v >= HIGH_RATING).length,
        });
    } else if (category.inputType === 'boolean') {
      const flags = values.filter((v): v is boolean => typeof v === 'boolean');
      if (flags.length) lines.push({ kind: 'boolean', label, days: flags.length, yes: flags.filter(Boolean).length });
    } else if (category.inputType === 'mood') {
      const moods = values.filter((v): v is Extract<EntryValue, string> => typeof v === 'string');
      const levels = MOOD_ORDER.map((level) => ({
        level: level as string,
        count: moods.filter((m) => m === level).length,
      })).filter((l) => l.count > 0);
      if (levels.length) lines.push({ kind: 'mood', label, days: moods.length, levels });
    } else {
      lines.push({ kind: 'count', label, days: values.length });
    }
  }
  return lines;
}

function averagePeriod(periods: ReportPeriod[]): number | null {
  const lengths = periods.map((p) => p.lengthDays).filter((n): n is number => n !== null);
  return lengths.length ? Math.round((lengths.reduce((a, b) => a + b, 0) / lengths.length) * 10) / 10 : null;
}

/**
 * Everything the report says, from the decrypted logs. `logs` is the store's map; days outside the
 * range, flow-less days and entries with an unknown category id are skipped, never guessed.
 * A period belongs to the range when it starts inside it. The long-cycle footnote uses the same
 * median of the last RECENT_CYCLES cycles (all of her history, not just the range) as the expected range, so the
 * footnote marks exactly the cycles the range leaves out.
 */
export function buildReportModel(
  logs: Record<string, DailyLog>,
  categories: readonly Category[],
  range: ReportRange,
  todayISO: string,
  cycleLengthPref: number,
): ReportModel {
  const all = Object.values(logs);
  const starts = extractPeriodStarts(all);
  const lengths = cycleLengths(starts);
  const recent = lengths.slice(-RECENT_CYCLES);
  const cutoff = recent.length ? median([...recent].sort((a, b) => a - b)) * OUTLIER_FACTOR : Infinity;
  const flowDays = all
    .filter((l) => l.entries.some((e) => e.categoryId === 'menstrual_flow'))
    .map((l) => l.date)
    .sort();

  const periods: ReportPeriod[] = [];
  const flow: ReportFlow[] = [];
  starts.forEach((start, i) => {
    if (!inRange(start, range)) return;
    const days = periodDays(start, flowDays);
    const cycleDays = i < lengths.length ? lengths[i] : null;
    periods.push({
      start,
      lengthDays: days.every((d) => logs[d]?.seeded === true) ? null : daysBetween(start, days[days.length - 1]) + 1,
      cycleDays,
      longCycle: cycleDays !== null && cycleDays > cutoff,
      estimated: days.some((d) => logs[d]?.seeded === true),
    });
    flow.push(buildFlow(start, days, logs));
  });

  const inRangeLogs = all.filter((l) => inRange(l.date, range));
  const complete = periods.filter((p) => p.cycleDays !== null).map((p) => p.cycleDays as number);
  const sorted = [...complete].sort((a, b) => a - b);
  const summary: ReportSummary | null =
    complete.length >= 2
      ? {
          cycles: complete.length,
          shortest: sorted[0],
          longest: sorted[sorted.length - 1],
          median: median(sorted),
          averagePeriodDays: averagePeriod(periods),
        }
      : null;

  const prediction = starts.length ? predictionFor(starts, todayISO, cycleLengthPref) : null;
  const firstLogged = all.map((l) => l.date).sort()[0] ?? null;

  return {
    range,
    rangeFrom: range.from ?? firstLogged,
    madeOn: todayISO,
    periods,
    cycles: complete.length,
    summary,
    prediction: prediction?.mostLikely !== undefined ? prediction : null,
    flow,
    symptoms: buildSymptoms(inRangeLogs, categories),
    flags: {
      empty: inRangeLogs.length === 0,
      hasLongCycle: periods.some((p) => p.longCycle),
      hasEstimated: periods.some((p) => p.estimated),
    },
  };
}

/** The one line the sheet shows under the range chips. */
export function reportPreview(model: ReportModel, hasAnyLogs: boolean): string {
  if (!hasAnyLogs) return 'Nothing to report yet.';
  const n = model.periods.length;
  if (n === 0) return 'No periods in this range.';
  if (n === 1 || model.cycles === 0) return `${n} period${n === 1 ? '' : 's'}, no full cycle yet`;
  return `${n} periods, ${model.cycles} cycles`;
}
