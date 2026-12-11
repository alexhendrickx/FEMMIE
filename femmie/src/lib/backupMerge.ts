/**
 * Pure rules for the encrypted backup: the plaintext envelope, last-write-wins merge,
 * the onboarding-seed rule and the dirty-day selection. No crypto, no network, no store.
 */
import { utf8Encode } from './bytes';
import type { DailyLog } from '../types/logging';
import type { BackupRecord } from '../types/backup';

/** Plaintext is padded with spaces to a multiple of this many bytes. */
export const PAD_BLOCK = 512;
/** Days per upsert request. */
export const PUSH_CHUNK = 100;
/** Rows per select request (the API caps a response at 1,000 by default). */
export const PULL_PAGE = 500;

export interface LocalBackupState {
  logs: Record<string, DailyLog>;
  /** date -> deletion time (ISO). Never mixed into `logs`. */
  tombstones: Record<string, string>;
}

const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

function utf8Length(text: string): number {
  return utf8Encode(text).length;
}

/** The JSON that gets encrypted, padded so its length does not show how much was logged. */
export function buildEnvelope(record: BackupRecord): string {
  const json = JSON.stringify({
    v: 1,
    date: record.date,
    savedAt: record.savedAt,
    log: record.log,
  });
  const bytes = utf8Length(json);
  const target = Math.max(1, Math.ceil(bytes / PAD_BLOCK)) * PAD_BLOCK;
  return json + ' '.repeat(target - bytes);
}

/** Parses and validates decrypted text. Returns null for anything that is not a v1 record. */
export function parseEnvelope(text: string): BackupRecord | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1) return null;
  if (typeof r.date !== 'string' || !DATE_SHAPE.test(r.date)) return null;
  if (typeof r.savedAt !== 'string') return null;
  if (r.log === null) return { date: r.date, savedAt: r.savedAt, log: null };

  const log = r.log as Partial<DailyLog> | undefined;
  if (typeof log !== 'object' || log === null) return null;
  if (log.date !== r.date || !Array.isArray(log.entries) || typeof log.cycleDay !== 'number') {
    return null;
  }
  return { date: r.date, savedAt: r.savedAt, log: log as DailyLog };
}

/** An unparseable timestamp counts as the oldest possible (E19). */
function timeOf(iso: string | undefined): number {
  if (iso === undefined) return Number.NEGATIVE_INFINITY;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
}

export interface MergeResult extends LocalBackupState {
  synced: Record<string, string>;
  changed: boolean;
}

/**
 * Merges server records into the local state, one day at a time.
 *   - no local version, or the local log is the onboarding seed: the server record wins;
 *   - otherwise the newer timestamp wins and a tie goes to the server.
 * `synced[date]` always becomes the server record's `savedAt`, so a local winner
 * differs from `synced` and gets pushed.
 */
export function mergeRemote(
  local: LocalBackupState,
  remote: BackupRecord[],
  synced: Record<string, string>,
): MergeResult {
  const logs = { ...local.logs };
  const tombstones = { ...local.tombstones };
  const nextSynced = { ...synced };
  let changed = false;

  for (const rec of remote) {
    const existing = logs[rec.date];
    const deletedAt = tombstones[rec.date];
    const localTime = existing ? timeOf(existing.savedAt) : timeOf(deletedAt);
    const hasLocal = existing !== undefined || deletedAt !== undefined;
    const takeRemote =
      !hasLocal || existing?.seeded === true || timeOf(rec.savedAt) >= localTime;

    nextSynced[rec.date] = rec.savedAt;
    if (!takeRemote) continue;

    if (rec.log) {
      if (JSON.stringify(existing) !== JSON.stringify(rec.log) || deletedAt !== undefined) {
        logs[rec.date] = rec.log;
        delete tombstones[rec.date];
        changed = true;
      }
    } else if (existing !== undefined || deletedAt !== rec.savedAt) {
      delete logs[rec.date];
      tombstones[rec.date] = rec.savedAt;
      changed = true;
    }
  }
  return { logs, tombstones, synced: nextSynced, changed };
}

/**
 * E14: once, after the first full pull of a sign-in, drop each local log that is still the
 * onboarding seed, has no server record (no `synced` entry) and is dated on or before the
 * newest log the backup returned. The backup already covers that stretch of time.
 * No tombstone is written. Returns the dates removed.
 */
export function applySeedRule(
  logs: Record<string, DailyLog>,
  synced: Record<string, string>,
  newestServerLogDate: string | null,
): { logs: Record<string, DailyLog>; removed: string[] } {
  if (newestServerLogDate === null) return { logs, removed: [] };
  const removed = Object.keys(logs).filter(
    (date) =>
      logs[date].seeded === true && synced[date] === undefined && date <= newestServerLogDate,
  );
  if (removed.length === 0) return { logs, removed };
  const next = { ...logs };
  for (const date of removed) delete next[date];
  return { logs: next, removed };
}

/** Days whose local version differs from what the server last confirmed, newest first. */
export function selectDirty(local: LocalBackupState, synced: Record<string, string>): BackupRecord[] {
  const dirty: BackupRecord[] = [];
  for (const [date, log] of Object.entries(local.logs)) {
    if (synced[date] !== log.savedAt) dirty.push({ date, savedAt: log.savedAt, log });
  }
  for (const [date, savedAt] of Object.entries(local.tombstones)) {
    if (synced[date] !== savedAt) dirty.push({ date, savedAt, log: null });
  }
  return dirty.sort((a, b) => timeOf(b.savedAt) - timeOf(a.savedAt) || (a.date < b.date ? 1 : -1));
}

/** Newest date among records that carry a log (tombstones do not count). */
export function newestLogDate(records: BackupRecord[]): string | null {
  let newest: string | null = null;
  for (const r of records) {
    if (r.log && (newest === null || r.date > newest)) newest = r.date;
  }
  return newest;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
