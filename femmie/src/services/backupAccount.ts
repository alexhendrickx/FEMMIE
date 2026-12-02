/**
 * Backup account flows: turn on, sign in, finish setup, sign out, recovery.
 *
 * The password never leaves the phone. It goes through Argon2id (backupCrypto) and only
 * the derived login secret reaches Supabase Auth. The single exception is `legacySignIn`,
 * which sends the typed password once, after an explicit tap, for accounts made before
 * backup existed (E12).
 *
 * Out of scope here: password reset by email (the project has no mail domain). A recovery
 * code opens a backup only for a signed-in session, because `key_material` sits behind RLS.
 */
import { supabase } from './supabase';
import { getSession, setPassword, signIn, signOut, signUp } from './authService';
import {
  KDF_MEMLIMIT,
  KDF_OPSLIMIT,
  KDF_VERSION,
  deriveCredentials,
  forgetBackupKey,
  generateBackupKey,
  generateRecoveryCode,
  keyId,
  loadBackupKey,
  recoveryKeyFromCode,
  storeBackupKey,
  unwrapKey,
  wrapKey,
  type DerivedCredentials,
} from './backupCrypto';
import { encryptedWritesSettled } from './secureStorage';
import { syncNow, whenSyncIdle } from './backupSync';
import { normalizeEmail } from '../lib/backupInput';
import { selectDirty } from '../lib/backupMerge';
import { classifyBackupError } from '../lib/backupStatus';
import { useBackupStore } from '../store/backupStore';
import { useLogStore } from '../store/logStore';
import type { BackupErrorKind, BackupFlowResult, PendingRewrap } from '../types/backup';

/** What the screens react to. `kind` is a `classifyBackupError` result. */
export class BackupError extends Error {
  constructor(public readonly kind: BackupErrorKind) {
    super(kind);
    this.name = 'BackupError';
  }
}

async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    throw e instanceof BackupError ? e : new BackupError(classifyBackupError(e));
  }
}

interface KeyRow {
  wrapped_dek: string;
  recovery_wrapped_dek: string | null;
  key_id: string | null;
}

/** A Supabase `{ error, status }` response made throwable, so it classifies. */
function failure(res: { error: { message: string; code?: string }; status: number }): Error {
  return Object.assign(new Error(res.error.message), { status: res.status, code: res.error.code });
}

function kdfParams(): Record<string, string | number> {
  return { v: KDF_VERSION, alg: 'argon2id13', opslimit: KDF_OPSLIMIT, memlimit: KDF_MEMLIMIT };
}

async function readKeyRow(userId: string): Promise<KeyRow | null> {
  const res = await supabase
    .from('key_material')
    .select('wrapped_dek,recovery_wrapped_dek,key_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (res.error) throw failure(res);
  return (res.data as KeyRow | null) ?? null;
}

/** Derives the credentials for one flow and zeroes the KEK however the flow ends. */
async function withCredentials<T>(
  email: string,
  password: string,
  use: (creds: DerivedCredentials) => Promise<T>,
): Promise<T> {
  const creds = await deriveCredentials(email, password);
  try {
    return await use(creds);
  } finally {
    creds.kek.fill(0);
  }
}

/** BK wrapped under the KEK, in the shape `key_material` stores it. */
async function prepareRewrap(bk: Uint8Array, creds: DerivedCredentials): Promise<PendingRewrap> {
  return {
    keyId: await keyId(bk),
    wrappedDek: await wrapKey(bk, creds.kek),
    salt: creds.salt,
    kdfParams: kdfParams(),
  };
}

/** Writes a password wrap of BK. `salt` and `kdf_params` are NOT NULL columns. */
async function writeRewrap(userId: string, wrap: PendingRewrap): Promise<void> {
  const res = await supabase
    .from('key_material')
    .update({ wrapped_dek: wrap.wrappedDek, salt: wrap.salt, kdf_params: wrap.kdfParams })
    .eq('user_id', userId);
  if (res.error) throw failure(res);
}

/**
 * Sets the new login secret, then writes the new wrap. The wrap is saved on the phone
 * first, so when the write fails after the password changed, the next sync writes it.
 */
async function changeLogin(userId: string, bk: Uint8Array, creds: DerivedCredentials): Promise<void> {
  const wrap = await prepareRewrap(bk, creds);
  const backup = useBackupStore.getState();
  backup.patch({ pendingRewrap: wrap });
  await encryptedWritesSettled();
  try {
    await setPassword(creds.loginSecret);
  } catch (e) {
    // A refusal changed nothing. A lost connection may have: then the wrap stays pending.
    const kind = classifyBackupError(e);
    if (kind !== 'offline' && kind !== 'unavailable') backup.patch({ pendingRewrap: null });
    throw e;
  }
  await writeRewrap(userId, wrap);
  backup.patch({ pendingRewrap: null });
}

/** BK wrapped under the key a recovery code stands for. */
async function wrapUnderRecoveryCode(bk: Uint8Array, code: string): Promise<string> {
  const recoveryKey = (await recoveryKeyFromCode(code))!;
  try {
    return await wrapKey(bk, recoveryKey);
  } finally {
    recoveryKey.fill(0);
  }
}

/** BK from the recovery wrap, or null when the code is malformed or does not open it. */
async function unwrapWithRecoveryCode(row: KeyRow | null, code: string): Promise<Uint8Array | null> {
  const recoveryKey = await recoveryKeyFromCode(code);
  if (!recoveryKey) return null;
  try {
    return row?.recovery_wrapped_dek ? await unwrapKey(row.recovery_wrapped_dek, recoveryKey) : null;
  } finally {
    recoveryKey.fill(0);
  }
}

type KeyResult = { kind: 'ready'; recoveryCode?: string } | { kind: 'needsRecoveryCode' };

/**
 * Makes sure this phone holds BK for the account.
 *   - row exists and unwraps: store BK;
 *   - row exists and does not unwrap: re-wrap from a Keychain BK with a matching key_id,
 *     else ask for the recovery code;
 *   - row missing: new BK and recovery code, insert (on a unique violation read it again).
 */
async function ensureKeyMaterial(email: string, userId: string, creds: DerivedCredentials): Promise<KeyResult> {
  const row = await readKeyRow(userId);
  return row ? adoptExisting(userId, row, creds) : createKeyMaterial(email, userId, creds);
}

async function adoptExisting(userId: string, row: KeyRow, creds: DerivedCredentials): Promise<KeyResult> {
  const bk = await unwrapKey(row.wrapped_dek, creds.kek);
  if (bk) {
    await storeBackupKey(bk);
    return { kind: 'ready' };
  }
  const local = await loadBackupKey();
  if (local && row.key_id && (await keyId(local)) === row.key_id) {
    await writeRewrap(userId, await prepareRewrap(local, creds));
    return { kind: 'ready' };
  }
  return { kind: 'needsRecoveryCode' };
}

async function createKeyMaterial(email: string, userId: string, creds: DerivedCredentials): Promise<KeyResult> {
  const bk = await generateBackupKey();
  try {
    const code = await generateRecoveryCode();
    const recoveryWrap = await wrapUnderRecoveryCode(bk, code);
    // Saved before the insert: a kill between the insert and `activate` must still prompt
    // for the recovery code the user never got to see.
    const backup = useBackupStore.getState();
    const before = { email: backup.email, recoveryConfirmed: backup.recoveryConfirmed };
    backup.patch({ email, recoveryConfirmed: false });
    await encryptedWritesSettled();
    const res = await supabase.from('key_material').insert({
      user_id: userId,
      wrapped_dek: await wrapKey(bk, creds.kek),
      recovery_wrapped_dek: recoveryWrap,
      key_id: await keyId(bk),
      salt: creds.salt,
      kdf_params: kdfParams(),
    });
    if (res.error) {
      // Another run created the row first: use it. The flag stays false.
      if (res.error.code === '23505') return adoptExisting(userId, (await readKeyRow(userId))!, creds);
      backup.patch(before);
      throw failure(res);
    }
    await storeBackupKey(bk);
    return { kind: 'ready', recoveryCode: code };
  } finally {
    bk.fill(0);
  }
}

/** Turns backup on for this phone and runs the first sync (a full reconcile). */
async function activate(email: string, recoveryCode?: string): Promise<BackupFlowResult> {
  const before = useBackupStore.getState();
  // No code was shown this time, but an earlier attempt for this email created one that
  // was never confirmed (e.g. the app was killed): keep asking for it.
  const neverConfirmed = before.email === email && !before.recoveryConfirmed;
  useBackupStore.getState().patch({
    enabled: true,
    email,
    recoveryConfirmed: recoveryCode === undefined && !neverConfirmed,
    restorePending: true,
    synced: {},
    cursor: null,
    lastBackupAt: null,
    pendingRewrap: null,
    status: 'idle',
    progress: null,
    unreadable: 0,
    notice: null,
  });
  const summary = await syncNow('setup');
  return { kind: 'ready', recoveryCode, restored: summary.pulledDays };
}

async function finishWithKeys(email: string, userId: string, creds: DerivedCredentials): Promise<BackupFlowResult> {
  const result = await ensureKeyMaterial(email, userId, creds);
  if (result.kind === 'needsRecoveryCode') {
    // The user already has a code from the phone that made this backup.
    useBackupStore.getState().patch({ email, recoveryConfirmed: true });
    return result;
  }
  return activate(email, result.recoveryCode);
}

// ─── Turn on, sign in, finish setup ──────────────────────────────────────────

/** New account, or sign in when the email already has a backup under this password (E18). */
export function enableBackup(input: { email: string; password: string }): Promise<BackupFlowResult> {
  return guarded(async () => {
    const email = normalizeEmail(input.email);
    return withCredentials(email, input.password, async (creds) => {
      let session;
      try {
        session = await signUp(email, creds.loginSecret);
      } catch (e) {
        if (classifyBackupError(e) !== 'emailTaken') throw e;
        try {
          session = await signIn(email, creds.loginSecret);
        } catch (e2) {
          throw classifyBackupError(e2) === 'wrongPassword' ? new BackupError('emailTaken') : e2;
        }
      }
      // The project requires email confirmation: this build has no code-entry step for it.
      if (!session) throw new BackupError('emailNotConfirmed');
      return finishWithKeys(email, session.userId, creds);
    });
  });
}

/** Sign in to an existing backup. Only the derived login secret is sent. */
export function signInToBackup(input: { email: string; password: string }): Promise<BackupFlowResult> {
  return guarded(async () => {
    const email = normalizeEmail(input.email);
    return withCredentials(email, input.password, async (creds) => {
      const session = await signIn(email, creds.loginSecret);
      return finishWithKeys(email, session.userId, creds);
    });
  });
}

/**
 * Signed in, but this phone holds no BK. Without a key row (an account made by an older
 * build) the typed password becomes the account password, derived. With a row it must
 * unwrap it.
 */
export function finishSetup(input: { email: string; password: string }): Promise<BackupFlowResult> {
  return guarded(async () => {
    const session = await getSession();
    if (!session) throw new BackupError('needsSignIn');
    const email = normalizeEmail(input.email);
    return withCredentials(email, input.password, async (creds) => {
      if ((await readKeyRow(session.userId)) === null) await setPassword(creds.loginSecret);
      const result = await finishWithKeys(email, session.userId, creds);
      if (result.kind === 'needsRecoveryCode') throw new BackupError('wrongPassword');
      return result;
    });
  });
}

/**
 * E12, signed out, after the derived sign-in failed and the user tapped "Sign in the old
 * way". The only function that sends the typed password: once, as the old build did. It is
 * then replaced by the derived login secret and the key material is created.
 */
export function legacySignIn(input: { email: string; password: string }): Promise<BackupFlowResult> {
  return guarded(async () => {
    const email = normalizeEmail(input.email);
    const session = await signIn(email, input.password);
    return withCredentials(email, input.password, async (creds) => {
      await setPassword(creds.loginSecret);
      return finishWithKeys(email, session.userId, creds);
    });
  });
}

// ─── Sign out ────────────────────────────────────────────────────────────────

let userInitiatedSignOut = false;

/** Removes BK and sync state, keeps the email and every log. Returns the pending day count. */
export async function signOutOfBackup(): Promise<number> {
  const { logs, tombstones } = useLogStore.getState();
  const pending = selectDirty({ logs, tombstones }, useBackupStore.getState().synced).length;
  userInitiatedSignOut = true;
  try {
    // Off first: a run in flight stops before it touches the key or the server again.
    useBackupStore.getState().patch({
      enabled: false,
      restorePending: false,
      synced: {},
      cursor: null,
      pendingRewrap: null,
      status: 'idle',
      progress: null,
      unreadable: 0,
    });
    await signOut().catch(() => {});
    await forgetBackupKey();
  } finally {
    userInitiatedSignOut = false;
  }
  return pending;
}

/**
 * A `SIGNED_OUT` the user did not start (expired or revoked session) pauses backup with
 * "Sign in again". BK and logs stay. Returns an unsubscribe function.
 */
export function startBackupWatch(): () => void {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    const backup = useBackupStore.getState();
    if (event === 'SIGNED_OUT' && !userInitiatedSignOut && backup.enabled) {
      backup.patch({ status: 'needsSignIn' });
    } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && backup.status === 'needsSignIn') {
      backup.patch({ status: 'idle' });
      // Not awaited: the callback runs inside auth-js's lock.
      setTimeout(() => void syncNow('foreground'), 0);
    }
  });
  return () => data.subscription.unsubscribe();
}

// ─── Recovery code ───────────────────────────────────────────────────────────

export function confirmRecoveryCode(): void {
  useBackupStore.getState().patch({ recoveryConfirmed: true });
}

/** A new recovery code from the BK in the Keychain. The old code stops working. */
export function createRecoveryCode(): Promise<string> {
  return guarded(async () => {
    const session = await getSession();
    const bk = await loadBackupKey();
    if (!session || !bk) throw new BackupError(session ? 'unknown' : 'needsSignIn');
    try {
      const code = await generateRecoveryCode();
      const res = await supabase
        .from('key_material')
        .update({ recovery_wrapped_dek: await wrapUnderRecoveryCode(bk, code) })
        .eq('user_id', session.userId);
      if (res.error) throw failure(res);
      useBackupStore.getState().patch({ recoveryConfirmed: false });
      return code;
    } finally {
      bk.fill(0);
    }
  });
}

/**
 * Signed in, but this phone cannot open the backup: the recovery code restores BK here.
 * With `newPassword` it also sets that password and re-wraps BK under it. Needs a session,
 * because `key_material` is behind RLS.
 */
export function unlockWithRecoveryCode(
  code: string,
  options?: { email: string; newPassword: string },
): Promise<BackupFlowResult> {
  return guarded(async () => {
    const session = await getSession();
    if (!session) throw new BackupError('needsSignIn');
    const bk = await unwrapWithRecoveryCode(await readKeyRow(session.userId), code);
    if (!bk) throw new BackupError('badCode');
    try {
      const email = normalizeEmail(options?.email ?? useBackupStore.getState().email ?? session.email ?? '');
      if (options) {
        await withCredentials(email, options.newPassword, (creds) => changeLogin(session.userId, bk, creds));
      }
      await storeBackupKey(bk);
      // Typing the code proves the user has it.
      useBackupStore.getState().patch({ recoveryConfirmed: true });
      return await activate(email);
    } finally {
      bk.fill(0);
    }
  });
}

/** Signed in with the current password: switch to a new one and re-wrap BK. */
export function changePassword(input: { email: string; currentPassword: string; newPassword: string }): Promise<void> {
  return guarded(async () => {
    const session = await getSession();
    if (!session) throw new BackupError('needsSignIn');
    const email = normalizeEmail(input.email);
    const row = await readKeyRow(session.userId);
    const bk = row
      ? await withCredentials(email, input.currentPassword, (current) => unwrapKey(row.wrapped_dek, current.kek))
      : null;
    if (!bk) throw new BackupError('wrongPassword');
    try {
      await withCredentials(email, input.newPassword, (next) => changeLogin(session.userId, bk, next));
    } finally {
      bk.fill(0);
    }
  });
}

/**
 * S8: nobody can open the old backup. Deletes the account's rows first, then writes new
 * key material under `password`, then clears sync state so every local day is uploaded.
 */
export function replaceBackup(input: { email: string; password: string }): Promise<BackupFlowResult> {
  return guarded(async () => {
    const session = await getSession();
    if (!session) throw new BackupError('needsSignIn');
    const email = normalizeEmail(input.email);

    // A run still holding the old BK must stop first: it could forget the new key or
    // upload rows nobody can read.
    const wasEnabled = useBackupStore.getState().enabled;
    useBackupStore.getState().patch({ enabled: false });
    await whenSyncIdle();
    try {
      return await withCredentials(email, input.password, async (creds) => {
        const logs = await supabase.from('logs').delete().eq('user_id', session.userId);
        if (logs.error) throw failure(logs);
        const keys = await supabase.from('key_material').delete().eq('user_id', session.userId);
        if (keys.error) throw failure(keys);

        await setPassword(creds.loginSecret);
        return finishWithKeys(email, session.userId, creds);
      });
    } catch (e) {
      if (wasEnabled) useBackupStore.getState().patch({ enabled: true, status: 'idle', progress: null });
      throw e;
    }
  });
}
