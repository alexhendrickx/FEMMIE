/**
 * Client-side encryption service using libsodium.
 *
 * Uses crypto_secretbox_easy (XSalsa20-Poly1305):
 *   - 256-bit key
 *   - 192-bit random nonce per message
 *   - authenticated encryption — tampering is detected
 *
 * Key lifecycle:
 *   1. Generate the DEK (data encryption key) on first launch
 *   2. Keep it in the Keychain (SecureStore), this device only, and in memory
 *   3. Never upload it, wrapped or not, and never persist it to disk or logs
 *
 * The backup uses a separate key: see services/backupCrypto.ts.
 *
 * Install: npx expo install react-native-libsodium expo-secure-store
 * Requires expo-dev-client (not compatible with Expo Go).
 */
import * as SecureStore from 'expo-secure-store';
import { fromBase64, toBase64, utf8Decode, utf8Encode } from '../lib/bytes';
import type { EncryptedPayload } from '../types/encryption';
import { ensureFreshInstallChecked } from './freshInstall';
import { forgetBackupKey } from './backupCrypto';

// Lazy-require so the module degrades gracefully when not installed
function getSodium() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const lib = require('react-native-libsodium');
    return lib.default ?? lib;
  } catch {
    return null;
  }
}

const SECURE_STORE_KEY = 'femmie_dek_v1';

// In-memory key — never written to AsyncStorage or logs
let _plaintextDek: Uint8Array | null = null;

// When false, the service refuses to emit (or read) the readable dev fallback.
// A missing key or an unavailable libsodium then becomes a hard error instead
// of a silent plaintext write — the fail-closed posture a production build must
// run with. Defaults to true so Expo Go / tests keep working without libsodium.
let _allowPlaintextFallback = true;

/**
 * Configure runtime encryption safety.
 * Production builds MUST call `configureEncryption({ allowPlaintextFallback: false })`
 * at startup: that way any failure to load libsodium or unwrap the DEK throws
 * loudly instead of silently storing/sending readable plaintext.
 */
export function configureEncryption(opts: { allowPlaintextFallback: boolean }): void {
  _allowPlaintextFallback = opts.allowPlaintextFallback;
}

// ─── Key management ───────────────────────────────────────────────────────────

/** Generate a fresh DEK. Call once on account creation. */
export async function generateDEK(): Promise<Uint8Array> {
  const sodium = getSodium();
  if (!sodium) return _fallbackKey();

  await sodium.ready;
  const key = sodium.crypto_secretbox_keygen();
  _plaintextDek = key;
  return key;
}

let _initInFlight: Promise<boolean> | null = null;

/**
 * Local-only DEK lifecycle (offline-first, no backend required).
 *
 * The DEK is stored in SecureStore, which is backed by the iOS Keychain /
 * Android Keystore. Unlike AsyncStorage, Keychain items are hardware-protected
 * and are NOT included in unencrypted iCloud/iTunes device backups, so health
 * data encrypted with this key never leaves the device in readable form.
 *
 * Returns true once `_plaintextDek` is held in memory. Generates and persists a
 * fresh DEK on first launch. The DEK itself never leaves the phone.
 */
export function initLocalDEK(): Promise<boolean> {
  if (_plaintextDek) return Promise.resolve(true);
  // Several encrypted stores hydrate at once on launch. Share one attempt so a fresh
  // install can't mint two keys and keep a different one in memory than in the keychain.
  if (!_initInFlight) {
    _initInFlight = _initLocalDEKOnce().finally(() => {
      _initInFlight = null;
    });
  }
  return _initInFlight;
}

async function _initLocalDEKOnce(): Promise<boolean> {
  const sodium = getSodium();
  if (!sodium) {
    // No libsodium (Expo Go / tests). Honour the fail-closed posture.
    return _allowPlaintextFallback;
  }

  try {
    await sodium.ready;
    // A reinstalled app must not pick up the previous install's Keychain items.
    await ensureFreshInstallChecked();

    const existing = await SecureStore.getItemAsync(SECURE_STORE_KEY);
    if (existing) {
      _plaintextDek = fromBase64(existing);
      return true;
    }

    const key = sodium.crypto_secretbox_keygen();
    await SecureStore.setItemAsync(SECURE_STORE_KEY, toBase64(key), {
      // Never roam to another device or survive in a restored backup.
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    _plaintextDek = key;
    return true;
  } catch {
    // libsodium present but its native (JSI) layer isn't callable — e.g. the
    // Node test runner, or a misconfigured build. Don't crash persistence:
    // leave the DEK unset so encrypt/decrypt apply their own fail-closed guard
    // (hard error in production, dev fallback otherwise).
    return _allowPlaintextFallback;
  }
}

/** True once a DEK is loaded in memory and real encryption is available. */
export function isEncryptionReady(): boolean {
  return _plaintextDek !== null && getSodium() !== null;
}

// ─── Encrypt / Decrypt ────────────────────────────────────────────────────────

/**
 * Encrypt any JSON-serialisable value.
 * Returns an EncryptedPayload safe to store in SQLite or send to the API.
 */
export function encrypt(value: unknown): EncryptedPayload {
  const sodium = getSodium();
  if (!sodium || !_plaintextDek) {
    if (!_allowPlaintextFallback) {
      // Fail closed: never emit readable plaintext in a production build.
      throw new Error(
        'Encryption unavailable (libsodium or DEK missing) and plaintext fallback is disabled',
      );
    }
    // Dev fallback: base64-only, clearly labeled — never use in production
    const raw = JSON.stringify(value);
    return {
      ciphertext: toBase64(utf8Encode(raw)),
      nonce: 'PLAINTEXT_FALLBACK',
      v: 1,
    };
  }

  const message = utf8Encode(JSON.stringify(value));
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ciphertext = sodium.crypto_secretbox_easy(message, nonce, _plaintextDek);

  return {
    ciphertext: toBase64(ciphertext),
    nonce: toBase64(nonce),
    v: 1,
  };
}

/** Decrypt an EncryptedPayload back to the original value. Returns null on failure. */
export function decrypt<T>(payload: EncryptedPayload): T | null {
  if (payload.nonce === 'PLAINTEXT_FALLBACK') {
    // In fail-closed mode we refuse to interpret unencrypted payloads.
    if (!_allowPlaintextFallback) return null;
    try {
      return JSON.parse(utf8Decode(fromBase64(payload.ciphertext))) as T;
    } catch {
      return null;
    }
  }

  const sodium = getSodium();
  if (!sodium || !_plaintextDek) return null;

  try {
    const ciphertext = fromBase64(payload.ciphertext);
    const nonce = fromBase64(payload.nonce);
    const message = sodium.crypto_secretbox_open_easy(ciphertext, nonce, _plaintextDek);
    return JSON.parse(utf8Decode(message)) as T;
  } catch {
    // Decryption failure — wrong key or tampered data
    return null;
  }
}

// ─── Wipe ─────────────────────────────────────────────────────────────────────

/**
 * Panic wipe — destroys all local key material and data.
 * Cloud deletion is triggered separately via Supabase row deletion.
 */
export async function wipeLocal(): Promise<void> {
  // Let a key load that is already running finish first, so it can't restore the
  // key into memory or save a fresh one after we delete it.
  if (_initInFlight) await _initInFlight.catch(() => false);
  // Zero out in-memory key
  if (_plaintextDek) {
    _plaintextDek.fill(0);
    _plaintextDek = null;
  }

  // Delete from SecureStore
  await SecureStore.deleteItemAsync(SECURE_STORE_KEY).catch(() => {});
  // The backup key goes with it: after a wipe nothing on this phone can open a backup.
  await forgetBackupKey();
}

// ─── Private ──────────────────────────────────────────────────────────────────

function _fallbackKey(): Uint8Array {
  // Deterministic dev key — NEVER used in production (sodium not available)
  return new Uint8Array(32).fill(0xde);
}
