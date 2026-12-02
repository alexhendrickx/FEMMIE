/**
 * Cryptography for the encrypted backup. Separate from `encryption.ts` on purpose:
 *   - the device key (DEK) encrypts local blobs and never leaves the phone;
 *   - the backup key (BK) encrypts what is uploaded, and only a copy wrapped under the
 *     password-derived KEK and under the recovery code ever leaves the phone.
 *
 * There is NO plaintext fallback here, in dev builds too: if libsodium or a key is
 * missing, every function that would encrypt throws and the sync makes no request.
 * This module ignores `configureEncryption`.
 *
 * Derivation (spec "Keys and derivation"):
 *   salt        = BLAKE2b-16("femmie-kdf-salt-v2:" + email')
 *   master      = Argon2id(password NFC, salt, ops 3, mem 64 MiB) -> 32 bytes
 *   loginSecret = base64url(KDF(master, 1, "fem-auth"))   sent to Supabase Auth
 *   KEK         = KDF(master, 2, "fem-wrap")              stays on the phone
 */
import * as SecureStore from 'expo-secure-store';
import type { BackupRecord } from '../types/backup';
import type { EncryptedPayload } from '../types/encryption';
import { buildEnvelope, parseEnvelope } from '../lib/backupMerge';
import { normalizeEmail } from '../lib/backupInput';
import { RECOVERY_CODE_BYTES, decodeRecoveryCode, encodeRecoveryCode } from '../lib/recoveryCode';
import { BACKUP_KEY_ITEM, ensureFreshInstallChecked } from './freshInstall';

export const KDF_VERSION = 2;
export const KDF_OPSLIMIT = 3;
export const KDF_MEMLIMIT = 67108864; // 64 MiB

const SALT_PREFIX = 'femmie-kdf-salt-v2:';
const RECOVERY_PREFIX = 'femmie-recovery-v1:';
const KEY_ID_MESSAGE = 'femmie-key-id-v1';
const KEY_BYTES = 32;

/** The subset of libsodium this module calls. All of it is exported by react-native-libsodium. */
interface Sodium {
  ready: Promise<void>;
  crypto_pwhash_ALG_ARGON2ID13: number;
  crypto_secretbox_NONCEBYTES: number;
  crypto_pwhash(len: number, pw: Uint8Array, salt: Uint8Array, ops: number, mem: number, alg: number): Uint8Array;
  crypto_generichash(len: number, msg: Uint8Array, key?: Uint8Array | null): Uint8Array;
  crypto_kdf_derive_from_key(len: number, id: number, ctx: string, key: Uint8Array): Uint8Array;
  crypto_secretbox_keygen(): Uint8Array;
  crypto_secretbox_easy(msg: Uint8Array, nonce: Uint8Array, key: Uint8Array): Uint8Array;
  crypto_secretbox_open_easy(box: Uint8Array, nonce: Uint8Array, key: Uint8Array): Uint8Array | null;
  randombytes_buf(n: number): Uint8Array;
}

export class BackupCryptoUnavailableError extends Error {
  constructor() {
    super('Backup encryption is unavailable: libsodium is not loaded');
    this.name = 'BackupCryptoUnavailableError';
  }
}

async function loadSodium(): Promise<Sodium> {
  let lib: Sodium | undefined;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('react-native-libsodium');
    lib = mod.default ?? mod;
    if (!lib || typeof lib.crypto_secretbox_easy !== 'function') throw new Error('missing');
    await lib.ready;
    // The module can import fine and still have no native layer behind it (Expo Go, the
    // Node test runner). Calling a primitive is the only honest availability check.
    lib.crypto_generichash(16, new Uint8Array(1));
  } catch {
    throw new BackupCryptoUnavailableError();
  }
  return lib;
}

/** True when libsodium loads. Used by the sync to stop before it makes a request. */
export async function isBackupCryptoAvailable(): Promise<boolean> {
  try {
    await loadSodium();
    return true;
  } catch {
    return false;
  }
}

const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text);

/**
 * A plain Uint8Array that owns its memory. react-native-libsodium turns a view into an
 * ArrayBuffer with `slice().buffer`, which for a Buffer view is the WHOLE underlying
 * buffer, so every Buffer or `subarray` must be copied before it reaches libsodium.
 */
const own = (bytes: Uint8Array): Uint8Array => new Uint8Array(bytes);

const isAllZero = (bytes: Uint8Array): boolean => bytes.every((b) => b === 0);

function b64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concat(a: Uint8Array, b: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

// ─── Password-derived keys ───────────────────────────────────────────────────

export interface DerivedCredentials {
  /** base64url, 43 characters. The only thing about the password the server ever sees. */
  loginSecret: string;
  /** Wraps BK. Never leaves the phone. */
  kek: Uint8Array;
  /** base64 of the KDF salt, stored in key_material.salt for the record. */
  salt: string;
}

export async function deriveCredentials(email: string, password: string): Promise<DerivedCredentials> {
  const s = await loadSodium();
  const salt = s.crypto_generichash(16, utf8(SALT_PREFIX + normalizeEmail(email)));
  const master = s.crypto_pwhash(
    KEY_BYTES,
    utf8(password.normalize('NFC')),
    salt,
    KDF_OPSLIMIT,
    KDF_MEMLIMIT,
    s.crypto_pwhash_ALG_ARGON2ID13,
  );
  const login = s.crypto_kdf_derive_from_key(KEY_BYTES, 1, 'fem-auth', master);
  const kek = s.crypto_kdf_derive_from_key(KEY_BYTES, 2, 'fem-wrap', master);
  const loginSecret = b64url(login);
  master.fill(0);
  login.fill(0);
  return { loginSecret, kek, salt: Buffer.from(salt).toString('base64') };
}

// ─── Backup key and its wraps ────────────────────────────────────────────────

export async function generateBackupKey(): Promise<Uint8Array> {
  return (await loadSodium()).crypto_secretbox_keygen();
}

/** base64(nonce || secretbox(key, nonce, wrappingKey)) */
export async function wrapKey(key: Uint8Array, wrappingKey: Uint8Array): Promise<string> {
  const s = await loadSodium();
  const nonce = s.randombytes_buf(s.crypto_secretbox_NONCEBYTES);
  const box = s.crypto_secretbox_easy(key, nonce, wrappingKey);
  return Buffer.concat([Buffer.from(nonce), Buffer.from(box)]).toString('base64');
}

/** Returns null for a wrong key, a flipped byte or a malformed blob. */
export async function unwrapKey(wrapped: string, wrappingKey: Uint8Array): Promise<Uint8Array | null> {
  const s = await loadSodium();
  try {
    const combined = Buffer.from(wrapped, 'base64');
    const n = s.crypto_secretbox_NONCEBYTES;
    const key = s.crypto_secretbox_open_easy(own(combined.subarray(n)), own(combined.subarray(0, n)), wrappingKey);
    return key && key.length === KEY_BYTES ? key : null;
  } catch {
    return null;
  }
}

/** A fresh recovery code, shown to the user once. */
export async function generateRecoveryCode(): Promise<string> {
  const s = await loadSodium();
  return encodeRecoveryCode(s.randombytes_buf(RECOVERY_CODE_BYTES));
}

/** The key a recovery code wraps BK under. Null when the code is not 24 valid characters. */
export async function recoveryKeyFromCode(code: string): Promise<Uint8Array | null> {
  const bytes = decodeRecoveryCode(code);
  if (!bytes) return null;
  const s = await loadSodium();
  return s.crypto_generichash(KEY_BYTES, concat(utf8(RECOVERY_PREFIX), bytes));
}

/** Names a BK without revealing it: base64url(BLAKE2b-16(message, key = BK)). */
export async function keyId(bk: Uint8Array): Promise<string> {
  const s = await loadSodium();
  return b64url(s.crypto_generichash(16, utf8(KEY_ID_MESSAGE), bk));
}

/** The server-visible row id: a keyed hash of the date, so the day stays hidden. */
export async function rowId(bk: Uint8Array, date: string): Promise<string> {
  const s = await loadSodium();
  const rowKey = s.crypto_kdf_derive_from_key(KEY_BYTES, 1, 'fem-rows', bk);
  const id = b64url(s.crypto_generichash(16, utf8(date), rowKey));
  rowKey.fill(0);
  return id;
}

// ─── Rows ────────────────────────────────────────────────────────────────────

export interface EncryptedRow {
  id: string;
  /** JSON-serialized EncryptedPayload */
  payload: string;
}

/** Throws when libsodium or a valid BK is missing. There is no fallback. */
export async function encryptRecord(bk: Uint8Array, record: BackupRecord): Promise<EncryptedRow> {
  const s = await loadSodium();
  if (bk.length !== KEY_BYTES || isAllZero(bk)) throw new Error('Backup key missing: refusing to encrypt');
  const nonce = s.randombytes_buf(s.crypto_secretbox_NONCEBYTES);
  const box = s.crypto_secretbox_easy(utf8(buildEnvelope(record)), nonce, bk);
  const payload: EncryptedPayload = {
    ciphertext: Buffer.from(box).toString('base64'),
    nonce: Buffer.from(nonce).toString('base64'),
    v: 1,
  };
  return { id: await rowId(bk, record.date), payload: JSON.stringify(payload) };
}

/**
 * Returns null for a row that fails authentication, does not parse, or whose inner
 * date does not hash to its row id (a payload copied from another day).
 */
export async function decryptRow(bk: Uint8Array, row: EncryptedRow): Promise<BackupRecord | null> {
  const s = await loadSodium();
  try {
    const payload = JSON.parse(row.payload) as EncryptedPayload;
    if (payload.v !== 1 || typeof payload.ciphertext !== 'string' || typeof payload.nonce !== 'string') {
      return null;
    }
    const plain = s.crypto_secretbox_open_easy(
      own(Buffer.from(payload.ciphertext, 'base64')),
      own(Buffer.from(payload.nonce, 'base64')),
      bk,
    );
    if (!plain) return null;
    const record = parseEnvelope(new TextDecoder().decode(plain));
    if (!record || (await rowId(bk, record.date)) !== row.id) return null;
    return record;
  } catch {
    return null;
  }
}

// ─── BK on the phone ─────────────────────────────────────────────────────────

let memoryKey: Uint8Array | null = null;

/**
 * BK from memory, else the Keychain. Null when this phone holds none. Returns a copy:
 * a caller (a sync run) keeps a key of its own, and `forgetBackupKey` zeroes only ours.
 */
export async function loadBackupKey(): Promise<Uint8Array | null> {
  if (memoryKey) return own(memoryKey);
  await ensureFreshInstallChecked();
  const stored = await SecureStore.getItemAsync(BACKUP_KEY_ITEM);
  if (!stored) return null;
  const key = own(Buffer.from(stored, 'base64'));
  if (key.length !== KEY_BYTES || isAllZero(key)) return null;
  memoryKey = key;
  return own(key);
}

export async function storeBackupKey(bk: Uint8Array): Promise<void> {
  await ensureFreshInstallChecked();
  await SecureStore.setItemAsync(BACKUP_KEY_ITEM, Buffer.from(bk).toString('base64'), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  memoryKey = own(bk);
}

/** Test hook: drop the in-memory copy without touching the Keychain (simulates a restart). */
export function dropBackupKeyFromMemory(): void {
  memoryKey = null;
}

export async function forgetBackupKey(): Promise<void> {
  if (memoryKey) {
    memoryKey.fill(0);
    memoryKey = null;
  }
  await SecureStore.deleteItemAsync(BACKUP_KEY_ITEM).catch(() => {});
}
