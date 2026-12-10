/**
 * "Delete everything": removes the account and every trace of the user's data.
 *
 * Order matters. The server goes first, and nothing local is touched unless the
 * server confirms, so a failed request never leaves ciphertext behind while the
 * app claims it is gone. The user can simply try again, or wipe only this phone
 * (`deleteFromPhoneOnly`, D-008).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { wipeLocal } from './encryption';
import { cancelBedtimeReminder } from '../utils/notifications';
import { encryptedWritesSettled } from './secureStorage';
import { useLogStore, LEGACY_STORE_KEYS } from '../store/logStore';
import { useHealthStore } from '../store/healthStore';
import { useBackupStore } from '../store/backupStore';
import { useAppLockStore } from '../store/appLockStore';
import { useSeasonStore } from '../store/seasonStore';
import { whenSyncIdle } from './backupSync';
import { deleteExportLeftovers } from './exportCleanup';

/** The server refused or was unreachable. Nothing was deleted anywhere. */
export class AccountDeletionError extends Error {
  constructor() {
    super('Account deletion failed on the server; nothing was deleted');
    this.name = 'AccountDeletionError';
  }
}

/** The account is gone, but part of the on-device cleanup failed. */
export class LocalWipeError extends Error {
  constructor(public readonly result: DeletionResult) {
    super('Account deleted, but some on-device data could not be removed');
    this.name = 'LocalWipeError';
  }
}

/**
 * `deleted`: the backup and the login are gone. `login_kept`: the backup is gone, but the
 * sign-in is shared with another app, so that login still exists. `local_only`: only this
 * phone was wiped (no account, or the user chose to keep the server backup).
 */
export type DeletionResult = 'deleted' | 'login_kept' | 'local_only';

/** A backup run in flight could merge server rows back in after the wipe, or push rows
 * after the account is gone. Switch it off and wait until it has really stopped. */
async function stopBackup(): Promise<boolean> {
  const wasEnabled = useBackupStore.getState().enabled;
  useBackupStore.getState().patch({ enabled: false });
  await whenSyncIdle();
  return wasEnabled;
}

/**
 * @param signedIn whether there is a server account to delete. Without one,
 *   only the device is wiped.
 * @throws AccountDeletionError when the server delete fails. Local data is intact.
 * @throws LocalWipeError when the account is gone but a device step failed (it carries
 *   the server result).
 *   Every remaining step still runs, and the session is always dropped.
 */
export async function deleteAccountAndData(signedIn: boolean): Promise<DeletionResult> {
  let result: DeletionResult = 'local_only';
  const wasEnabled = await stopBackup();

  if (signedIn) {
    // Deletes the caller's logs and key_material, then the login unless another app
    // still references it. See supabase/migrations/20261129120000_encrypted_backup.sql.
    let data: unknown;
    let failed = false;
    try {
      const res = await supabase.rpc('delete_femmie_account');
      data = res.data;
      failed = Boolean(res.error);
    } catch {
      failed = true;
    }
    if (failed) {
      // Nothing was deleted: backup carries on as before.
      if (wasEnabled) useBackupStore.getState().patch({ enabled: true, status: 'idle', progress: null });
      throw new AccountDeletionError();
    }
    result = data === 'login_kept' ? 'login_kept' : 'deleted';
  }

  await wipeDevice(signedIn, result);
  return result;
}

/**
 * D-008: the server is unreachable, but the user wants this phone clean now. Wipes every
 * log, setting and key here and drops the local session. The encrypted backup stays on
 * the server until the user signs in again and deletes it. Never calls the server.
 * @throws LocalWipeError when a device step failed (every other step still ran).
 */
export async function deleteFromPhoneOnly(): Promise<void> {
  await stopBackup();
  await wipeDevice(true, 'local_only');
}

/**
 * Past this point the data must go, so every step runs even if an earlier one fails.
 * @param signOut drop the local session tokens too.
 */
async function wipeDevice(signOut: boolean, result: DeletionResult): Promise<void> {
  let failed = false;
  const step = async (run: () => Promise<unknown>): Promise<void> => {
    try {
      await run();
    } catch {
      failed = true;
    }
  };

  await step(cancelBedtimeReminder);

  // Reset the encrypted stores and let their re-writes land BEFORE the key is
  // destroyed: a write still in flight would call initLocalDEK() afterwards
  // and mint a fresh key in the keychain.
  await step(async () => {
    useLogStore.getState().clearAll();
    useHealthStore.setState(useHealthStore.getInitialState());
    await encryptedWritesSettled();
    await useLogStore.persist.clearStorage();
    await useHealthStore.persist.clearStorage();
  });
  await step(async () => {
    useSeasonStore.getState().reset();
    await encryptedWritesSettled();
    await useSeasonStore.persist.clearStorage();
  });
  await step(async () => {
    useBackupStore.getState().reset();
    await encryptedWritesSettled();
    await useBackupStore.persist.clearStorage();
  });
  // The lock setting belongs to this phone's data: a wiped phone starts with the lock off.
  await step(async () => {
    useAppLockStore.getState().setEnabled(false);
    await useAppLockStore.persist.clearStorage();
  });
  await step(() => Promise.all(LEGACY_STORE_KEYS.map((k) => AsyncStorage.removeItem(k))));

  // Also removes the backup key from the Keychain (see encryption.wipeLocal).
  // A readable export file from an interrupted share must not outlive the data it came from.
  await step(async () => deleteExportLeftovers());

  await step(wipeLocal);

  if (signOut) {
    // Local only: drops this phone's tokens without a network call.
    await step(async () => {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    });
  }

  if (failed) throw new LocalWipeError(result);
}
