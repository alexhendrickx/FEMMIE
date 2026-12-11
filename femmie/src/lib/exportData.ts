/**
 * Data export serialisation (specs/data-export.md). Pure: no react-native, expo or store imports.
 * It takes only the fields the export may contain, so keys, tombstones, the account email and
 * the sync log can never end up in the file: they are never passed in.
 */
import type { Category, DailyLog, LogEntry } from '../types/logging';

export type ExportKind = 'json' | 'csv';

export interface ExportInput {
  logs: Record<string, DailyLog>;
  cycleLengthPref: number;
}

export const EXPORT_FORMAT = 'femmie-export';
export const EXPORT_VERSION = 1;

/** Local date as YYYY-MM-DD (the device's time zone). */
function localDate(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function exportFileName(kind: ExportKind, now: Date): string {
  return `femmie-export-${localDate(now)}.${kind}`;
}

/** Stored days, oldest first. */
function sortedDays(logs: Record<string, DailyLog>): DailyLog[] {
  return Object.values(logs).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export function hasExportableData(logs: Record<string, DailyLog>): boolean {
  return Object.keys(logs).length > 0;
}

/** The lossless, machine-readable copy (GDPR art. 20). Raw values, as stored. */
export function buildExportJson(input: ExportInput, now: Date): string {
  const days = sortedDays(input.logs).map((log) => ({
    date: log.date,
    cycleDay: log.cycleDay,
    savedAt: log.savedAt,
    ...(log.seeded ? { estimated: true } : {}),
    entries: log.entries.map((e) => ({ categoryId: e.categoryId, value: e.value })),
  }));
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: now.toISOString(),
      settings: { cycleLengthPref: input.cycleLengthPref },
      days,
    },
    null,
    2,
  );
}

const FORMULA_START = /^[=+\-@\t\r]/;

/** One CSV cell: formula-safe (a leading `'`) and quoted when it holds a comma, quote or line break. */
export function csvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Readable form of a stored value: text for flow and mood, yes/no for flags, numbers as they are. */
export function readableValue(value: LogEntry['value']): string | number {
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'string') return value.replace(/_/g, ' ');
  return value;
}

export const CSV_BOM = '﻿';

/** The days for people to read in Numbers or Excel. UTF-8 with a BOM, `\r\n` line ends. */
export function buildExportCsv(logs: Record<string, DailyLog>, categories: readonly Category[]): string {
  const days = sortedDays(logs);
  const known = new Set(categories.map((c) => c.id));
  // Ids from an older build get a column named by the id, after the known ones.
  const extra = [...new Set(days.flatMap((d) => d.entries.map((e) => e.categoryId)))]
    .filter((id) => !known.has(id))
    .sort();
  const columns = [
    ...categories.map((c) => ({ id: c.id, header: c.label })),
    ...extra.map((id) => ({ id, header: id })),
  ];

  const header = ['date', 'cycle_day', ...columns.map((c) => c.header), 'saved_at'];
  const rows = days.map((day) => {
    const byId = new Map(day.entries.map((e) => [e.categoryId, e.value]));
    return [
      day.date,
      day.cycleDay,
      ...columns.map((c) => (byId.has(c.id) ? readableValue(byId.get(c.id)!) : '')),
      day.savedAt,
    ];
  });
  return CSV_BOM + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
