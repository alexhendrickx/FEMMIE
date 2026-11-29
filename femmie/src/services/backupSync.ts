/**
 * Encrypted backup sync. One run at a time; every run pulls before it pushes.
 *
 *   1. Stop (no request) unless backup is on, libsodium and BK are available.
 *   2. Pull keyset pages of 500 ordered by id, decrypt, merge into logStore.
 *   3. Push dirty days in chunks of 100; a day counts as backed up only after the
 *      server confirmed its chunk.
 *
 * A run only continues while `enabled` is true; it re-checks before every merge and every
 * upload, so turning backup off (sign-out, deletion, replace) stops it. `whenSyncIdle()`
 * lets those flows wait until the run has really stopped.
 *
 * Everything uploaded is ciphertext from `backupCrypto`; a row is exactly
 * `{ user_id, id, payload }`. There is no plaintext fallback and nothing here logs.
 */
import { AppState } from 'react-native';
import { supabase } from './supabase';
import { requireSession } from './authService';
import {
  decryptRow,
  encryptRecord,
  forgetBackupKey,
  isBackupCryptoAvailable,
  keyId,
  loadBackupKey,
} from './backupCrypto';
import {
  PULL_PAGE,
  PUSH_CHUNK,
  applySeedRule,
  chunk,
  mergeRemote,
  newestLogDate,
  selectDirty,
} from '../lib/backupMerge';
import { classifyBackupError } from '../lib/backupStatus';
import { useBackupStore } from '../store/backupStore';
import { useLogStore } from '../store/logStore';
import type { BackupErrorKind, BackupRecord, BackupStatus } from '../types/backup';

export type SyncReason = 'setup' | 'signIn' | 'foreground' | 'change' | 'manual';

export interface SyncSummary {
  /** The run finished without an error. */
  ok: boolean;
  /** Days with a log that the pull brought from the server. */
  pulledDays: number;
}

const OVERLAP_MS = 5 * 60 * 1000;
const DEBOUNCE_MS = 3000;
const EMPTY: SyncSummary = { ok: false, pulledDays: 0 };

let inFlight: Promise<SyncSummary> | null = null;
let rerunRequested = false;
let applyingMerge = false;

/** PostgREST answers with `{ error, status }` instead of throwing; make it throwable. */
function failure(res: { error: { message: string; code?: string }; status: number }): Error {
  return Object.assign(new Error(res.error.message), { status: res.status, code: res.error.code });
}

const STATUS_FOR: Record<BackupErrorKind, BackupStatus> = {
  offline: 'offline',
  unavailable: 'unavailable',
  rateLimited: 'unavailable',
  wrongPassword: 'unavailable',
  emailTaken: 'unavailable',
  emailNotConfirmed: 'unavailable',
  badCode: 'unavailable',
  needsSignIn: 'needsSignIn',
  unknown: 'unavailable',
};

/** Runs a backup now. A second call while one is running joins it. Never throws. */
export function syncNow(reason: SyncReason): Promise<SyncSummary> {
  if (inFlight) {
    if (reason === 'change') rerunRequested = true;
    return inFlight;
  }
  inFlight = run().finally(() => {
    inFlight = null;
    if (rerunRequested) {
      rerunRequested = false;
      void syncNow('change');
    }
  });
  return inFlight;
}

/** Resolves once no run is in flight (a rerun queued by `finally` is waited for too). */
export async function whenSyncIdle(): Promise<void> {
  while (inFlight) await inFlight.catch(() => {});
}

async function run(): Promise<SyncSummary> {
  const store = useBackupStore.getState();
  if (!store.enabled) return EMPTY;

  const bk = await loadBackupKey();
  if (!bk) {
    store.patch({ status: 'locked' });
    return EMPTY;
  }
  try {
    return await runWithKey(bk);
  } finally {
    bk.fill(0);
  }
}

async function runWithKey(bk: Uint8Array): Promise<SyncSummary> {
  if (!(await isBackupCryptoAvailable())) {
    useBackupStore.getState().patch({ status: 'unavailable' });
    return EMPTY;
  }

  try {
    const session = await requireSession();
    if (!session) {
      useBackupStore.getState().patch({ status: 'needsSignIn' });
      return EMPTY;
    }
    useBackupStore.getState().patch({ status: 'syncing', progress: null });
    const serverKey = await readServerKey();
    const mine = await keyId(bk);
    // Backup may have been turned off, or the key replaced, during the awaits above.
    if (!stillEnabled()) return EMPTY;
    if (!serverKey) {
      // An empty read also happens when the session vanished mid-run (RLS then hides
      // every row). Only a still-valid session means the backup was really deleted.
      if (!(await requireSession())) {
        useBackupStore.getState().patch({ status: 'needsSignIn', progress: null });
        return EMPTY;
      }
      if (!stillEnabled()) return EMPTY;
      await handleBackupDeletedElsewhere();
      return EMPTY;
    }
    // The account now holds a different BK (the backup was replaced elsewhere). Pushing
    // would add rows nobody can read, so this phone's copy of the old key goes away.
    if (serverKey.keyId !== mine) {
      await forgetBackupKey();
      useBackupStore.getState().patch({ status: 'locked', progress: null });
      return EMPTY;
    }
    await retryPendingRewrap(mine, session.userId);
    const pulledDays = await pull(bk);
    await push(bk, session.userId);
    if (!stillEnabled()) return EMPTY;
    finish();
    return { ok: true, pulledDays };
  } catch (e) {
    useBackupStore.getState().patch({ status: STATUS_FOR[classifyBackupError(e)], progress: null });
    return EMPTY;
  }
}

/** Backup can be turned off (sign-out, deletion) while a run is in flight. */
function stillEnabled(): boolean {
  return useBackupStore.getState().enabled;
}

/** The account's key row, reduced to the BK it names. Null when there is none. */
async function readServerKey(): Promise<{ keyId: string | null } | null> {
  const res = await supabase.from('key_material').select('user_id,key_id').limit(1);
  if (res.error) throw failure(res);
  const row = ((res.data ?? []) as { key_id: string | null }[])[0];
  return row ? { keyId: row.key_id ?? null } : null;
}

/**
 * A password change set the new login secret but its key_material write did not land.
 * Writes the stored wrap now. Only for the BK it was made from; another one drops it.
 */
async function retryPendingRewrap(mine: string, userId: string): Promise<void> {
  const pending = useBackupStore.getState().pendingRewrap;
  if (!pending) return;
  if (pending.keyId !== mine) {
    useBackupStore.getState().patch({ pendingRewrap: null });
    return;
  }
  const res = await supabase
    .from('key_material')
    .update({ wrapped_dek: pending.wrappedDek, salt: pending.salt, kdf_params: pending.kdfParams })
    .eq('user_id', userId);
  // A rejected write stays pending for the next run; it must not block the logs.
  if (!res.error && stillEnabled()) useBackupStore.getState().patch({ pendingRewrap: null });
}

/** E9: the account's key row is gone while the session is valid. Backup turns off, logs stay. */
async function handleBackupDeletedElsewhere(): Promise<void> {
  await forgetBackupKey();
  useBackupStore.getState().patch({
    enabled: false,
    status: 'idle',
    progress: null,
    restorePending: false,
    synced: {},
    cursor: null,
    lastBackupAt: null,
    pendingRewrap: null,
    consent: null,
    notice: 'deletedElsewhere',
  });
}

function finish(): void {
  const { logs, tombstones } = useLogStore.getState();
  const pending = selectDirty({ logs, tombstones }, useBackupStore.getState().synced).length;
  useBackupStore.getState().patch({
    status: 'idle',
    progress: null,
    ...(pending === 0 ? { lastBackupAt: new Date().toISOString() } : {}),
  });
}

/** One synchronous read-merge-set against the live stores (no await in between). */
function mergePage(records: BackupRecord[]): void {
  applyingMerge = true;
  try {
    const logState = useLogStore.getState();
    const backup = useBackupStore.getState();
    const merged = mergeRemote(
      { logs: logState.logs, tombstones: logState.tombstones },
      records,
      backup.synced,
    );
    if (merged.changed) {
      logState.applyBackupMerge({ logs: merged.logs, tombstones: merged.tombstones });
    }
    backup.patch({ synced: merged.synced });
  } finally {
    applyingMerge = false;
  }
}

/** E14: runs once, after the first full pull since backup was enabled. */
function applySeedRuleOnce(newestServerLogDate: string | null): void {
  applyingMerge = true;
  try {
    const logState = useLogStore.getState();
    const result = applySeedRule(logState.logs, useBackupStore.getState().synced, newestServerLogDate);
    if (result.removed.length > 0) {
      logState.applyBackupMerge({ logs: result.logs, tombstones: logState.tombstones });
    }
  } finally {
    applyingMerge = false;
  }
  useBackupStore.getState().patch({ restorePending: false });
}

function laterOf(a: string | null, b: string): string {
  return a === null || Date.parse(b) > Date.parse(a) ? b : a;
}

async function pull(bk: Uint8Array): Promise<number> {
  const startCursor = useBackupStore.getState().cursor;
  const full = startCursor === null;
  let lastId: string | null = null;
  let newestUpdate: string | null = startCursor;
  let newestDate: string | null = null;
  let seen = 0;
  let unreadable = 0;
  let pulledDays = 0;

  for (;;) {
    if (!stillEnabled()) return pulledDays;
    let query = supabase
      .from('logs')
      .select('id,payload,updated_at')
      .order('id', { ascending: true })
      .limit(PULL_PAGE);
    if (lastId !== null) query = query.gt('id', lastId);
    if (startCursor !== null) {
      query = query.gte('updated_at', new Date(Date.parse(startCursor) - OVERLAP_MS).toISOString());
    }
    const res = await query;
    if (res.error) throw failure(res);
    const rows = (res.data ?? []) as { id: string; payload: string; updated_at: string }[];

    const records: BackupRecord[] = [];
    for (const row of rows) {
      const record = await decryptRow(bk, row);
      if (record) records.push(record);
      else unreadable += 1;
      newestUpdate = laterOf(newestUpdate, row.updated_at);
    }
    if (!stillEnabled()) return pulledDays;
    mergePage(records);
    pulledDays += records.filter((r) => r.log).length;
    const pageNewest = newestLogDate(records);
    if (pageNewest !== null && (newestDate === null || pageNewest > newestDate)) newestDate = pageNewest;
    seen += rows.length;
    useBackupStore.getState().patch({ progress: { done: seen, total: seen } });

    if (rows.length < PULL_PAGE) break;
    lastId = rows[rows.length - 1].id;
  }

  if (!stillEnabled()) return pulledDays;
  const backup = useBackupStore.getState();
  if (full && backup.restorePending) applySeedRuleOnce(newestDate);
  backup.patch({
    cursor: newestUpdate,
    unreadable: full ? unreadable : Math.max(backup.unreadable, unreadable),
  });
  return pulledDays;
}

async function push(bk: Uint8Array, userId: string): Promise<void> {
  const { logs, tombstones } = useLogStore.getState();
  const dirty = selectDirty({ logs, tombstones }, useBackupStore.getState().synced);
  let done = 0;
  for (const group of chunk(dirty, PUSH_CHUNK)) {
    if (!stillEnabled()) return;
    const rows = [];
    for (const record of group) {
      const { id, payload } = await encryptRecord(bk, record);
      rows.push({ user_id: userId, id, payload });
    }
    // Encrypting took awaits; backup may have been turned off meanwhile.
    if (!stillEnabled()) return;
    const res = await supabase.from('logs').upsert(rows, { onConflict: 'user_id,id' });
    if (res.error) throw failure(res);

    const backup = useBackupStore.getState();
    const confirmed = Object.fromEntries(group.map((r) => [r.date, r.savedAt]));
    done += group.length;
    backup.patch({
      synced: { ...backup.synced, ...confirmed },
      progress: { done, total: dirty.length },
    });
  }
}

// ─── Triggers ────────────────────────────────────────────────────────────────

/** Runs `callback` once the store has hydrated. Returns a function that cancels the wait. */
function whenHydrated(callback: () => void): () => void {
  if (useBackupStore.persist.hasHydrated()) {
    callback();
    return () => {};
  }
  return useBackupStore.persist.onFinishHydration(callback);
}

/**
 * Back up on foreground and 3 seconds after a log changes. No background tasks.
 * Returns a cleanup function.
 */
export function startAutoBackup(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const syncIfEnabled = (reason: SyncReason) => {
    if (useBackupStore.getState().enabled) void syncNow(reason);
  };

  const cancelHydration = whenHydrated(() => syncIfEnabled('foreground'));
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active') syncIfEnabled('foreground');
  });
  const unsubscribe = useLogStore.subscribe((state, prev) => {
    // Our own merges are not user edits.
    if (applyingMerge) return;
    if (state.logs === prev.logs && state.tombstones === prev.tombstones) return;
    clearTimeout(timer);
    timer = setTimeout(() => syncIfEnabled('change'), DEBOUNCE_MS);
  });

  return () => {
    clearTimeout(timer);
    cancelHydration();
    appState.remove();
    unsubscribe();
  };
}
