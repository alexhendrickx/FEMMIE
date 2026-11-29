/**
 * Fresh-install guard (E13). iOS keeps Keychain items after the app is deleted, so a
 * reinstalled app could find the previous install's device key, backup key and session.
 * On the first launch of a fresh install those three items are removed.
 *
 * A false positive deletes a user's key, so this only deletes when AsyncStorage answered
 * and holds no `femmie-` key at all. Any AsyncStorage failure does nothing.
 * Imports neither `encryption` nor `supabase`: both import this.
 */
import type AsyncStorageType from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export const DEVICE_KEY_ITEM = 'femmie_dek_v1';
export const BACKUP_KEY_ITEM = 'femmie_backup_key_v1';
export const INSTALL_MARKER = 'femmie-installed';

/**
 * The Keychain item supabase-js stores the session under: `sb-<project ref>-auth-token`,
 * the same value it computes by default, so an existing session survives.
 */
export function authStorageKey(supabaseUrl: string | undefined): string {
  // A regex, not `new URL`: React Native's built-in URL has no `hostname`, and this module
  // can load before the URL polyfill does.
  const ref = /^https?:\/\/([^/.:?#]+)/i.exec(supabaseUrl ?? '')?.[1] ?? '';
  return `sb-${ref.toLowerCase()}-auth-token`;
}

export const SESSION_ITEM = authStorageKey(process.env.EXPO_PUBLIC_SUPABASE_URL);

let checked: Promise<void> | null = null;

async function runCheck(): Promise<void> {
  try {
    // Required here, inside the try, so a missing native module counts as "AsyncStorage
    // did not answer" instead of breaking every module that imports this one.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const AsyncStorage = require('@react-native-async-storage/async-storage')
      .default as typeof AsyncStorageType;
    const keys = await AsyncStorage.getAllKeys();
    if (keys.includes(INSTALL_MARKER)) return;
    if (!keys.some((k) => k.startsWith('femmie-'))) {
      for (const item of [DEVICE_KEY_ITEM, BACKUP_KEY_ITEM, SESSION_ITEM]) {
        await SecureStore.deleteItemAsync(item);
      }
    }
    await AsyncStorage.setItem(INSTALL_MARKER, '1');
  } catch {
    // AsyncStorage (or the Keychain) is not answering. Never delete on a guess.
  }
}

/** Resolves once the check has run. Memoized: every caller shares one run. */
export function ensureFreshInstallChecked(): Promise<void> {
  if (!checked) checked = runCheck();
  return checked;
}

/** Test hook: forget the memoized result. */
export function resetFreshInstallCheck(): void {
  checked = null;
}
