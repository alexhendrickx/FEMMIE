/**
 * Single configured Supabase client for the whole app.
 *
 * URL + anon key are public by design (the anon key only grants what RLS allows —
 * see femmie/supabase/schema.sql). Session tokens are persisted via SecureStore,
 * which is backed by the iOS Keychain / Android Keystore, so a stolen device
 * backup never yields a readable session (mirrors the posture in
 * services/encryption.ts's SecureStore use for the DEK).
 *
 * Only authService, backupAccount, backupSync, accountDeletion and AuthContext may
 * import this module, and it is the only place in `src/` that calls `fetch`.
 */
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { SESSION_ITEM, ensureFreshInstallChecked } from './freshInstall';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY as string;

/** Same value supabase-js computes by default, so a session saved by an older build survives. */
export const AUTH_STORAGE_KEY = SESSION_ITEM;

export const REQUEST_TIMEOUT_MS = 30_000;

/**
 * auth-js treats only these as an outage when a token refresh fails; any other
 * status drops the session. Every other 5xx is rewritten to 503 below so a paused
 * or failing project never signs the user out (E2).
 */
function isKnownOutageStatus(status: number): boolean {
  return (status >= 500 && status <= 504) || (status >= 520 && status <= 530);
}

/** fetch with a 30-second timeout and the 5xx -> 503 mapping. */
export async function outageSafeFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const controller = new AbortController();
  init?.signal?.addEventListener('abort', () => controller.abort());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      const err = new Error('Request timed out');
      err.name = 'AbortError';
      reject(err);
    }, REQUEST_TIMEOUT_MS);
  });
  try {
    const response = await Promise.race([
      fetch(input, { ...init, signal: controller.signal }),
      timeout,
    ]);
    if (response.status >= 500 && !isKnownOutageStatus(response.status)) {
      return new Response(response.body, {
        status: 503,
        statusText: 'Service Unavailable',
        headers: response.headers,
      });
    }
    return response;
  } finally {
    clearTimeout(timer);
  }
}

const SecureStoreAdapter = {
  getItem: async (key: string) => {
    // A reinstalled app must not read the previous install's session.
    await ensureFreshInstallChecked();
    return SecureStore.getItemAsync(key);
  },
  setItem: (key: string, value: string) =>
    SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: SecureStoreAdapter,
    storageKey: AUTH_STORAGE_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: outageSafeFetch },
});
