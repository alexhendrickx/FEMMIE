/**
 * Real crypto for the backup, run against the WASM libsodium (sumo build, which has
 * crypto_pwhash). react-native-libsodium exports the same functions natively.
 */
import fs from 'fs';
import path from 'path';

import sodium, { ready, from_base64, base64_variants } from 'libsodium-wrappers-sumo';
import {
  decryptRow,
  deriveCredentials,
  dropBackupKeyFromMemory,
  encryptRecord,
  forgetBackupKey,
  generateBackupKey,
  generateRecoveryCode,
  keyId,
  loadBackupKey,
  recoveryKeyFromCode,
  rowId,
  storeBackupKey,
  unwrapKey,
  wrapKey,
} from '../backupCrypto';
import { PAD_BLOCK } from '../../lib/backupMerge';
import { decodeRecoveryCode } from '../../lib/recoveryCode';
import type { BackupRecord } from '../../types/backup';
jest.mock('react-native-libsodium', () => jest.requireActual('libsodium-wrappers-sumo'));

const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async (k: string) => mockKeychain.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKeychain.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKeychain.delete(k)),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getAllKeys: jest.fn(async () => ['femmie-installed']),
    setItem: jest.fn(async () => {}),
  },
}));

const b64url = (b: Uint8Array) =>
  Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const EMAIL = ' Test@Example.com ';
const PASSWORD = 'correct horse battery staple';
const BK = new Uint8Array(32).fill(7);

beforeAll(async () => {
  await ready;
});
beforeEach(() => mockKeychain.clear());

describe('known-answer vector', () => {
  it('derives the pinned login secret and KEK', async () => {
    const c = await deriveCredentials(EMAIL, PASSWORD);
    expect(c.salt).toBe(
      Buffer.from(from_base64('hdU-QuwyInc5r8Q7P6hbUA', base64_variants.URLSAFE_NO_PADDING)).toString('base64'),
    );
    expect(c.loginSecret).toBe('KW78YpD2hbUA_dzlhmc5yeI8Z31mL-Mju82Ez6RHlxA');
    expect(c.loginSecret).toHaveLength(43);
    expect(b64url(c.kek)).toBe('I0ebhJ_oL0ZvXpN0-qmscD1_VyKLF3wS64faBZ-5SPE');
    expect(b64url(c.kek)).not.toBe(c.loginSecret);
  }, 30000);

  it('derives the pinned row id and key id', async () => {
    expect(await rowId(BK, '2026-11-03')).toBe('TI9e3VdrXgrLyT6jUGGO_A');
    expect(await keyId(BK)).toBe('ar5TwNLwhzt5UkmaUIdXPg');
    expect(await rowId(BK, '2026-11-04')).not.toBe('TI9e3VdrXgrLyT6jUGGO_A');
    expect(await rowId(new Uint8Array(32).fill(8), '2026-11-03')).not.toBe('TI9e3VdrXgrLyT6jUGGO_A');
  });

  it('treats the email case and whitespace the same and the password differently', async () => {
    const a = await deriveCredentials('test@example.com', PASSWORD);
    const b = await deriveCredentials(EMAIL, PASSWORD);
    const c = await deriveCredentials(EMAIL, PASSWORD + 'x');
    expect(a.loginSecret).toBe(b.loginSecret);
    expect(c.loginSecret).not.toBe(b.loginSecret);
  }, 30000);
});

describe('wrapping', () => {
  it('unwraps with the same KEK, not with another, and not after a flipped byte', async () => {
    const c = await deriveCredentials(EMAIL, PASSWORD);
    const other = await deriveCredentials(EMAIL, 'another password entirely');
    const wrapped = await wrapKey(BK, c.kek);

    expect(Array.from((await unwrapKey(wrapped, c.kek))!)).toEqual(Array.from(BK));
    expect(await unwrapKey(wrapped, other.kek)).toBeNull();

    const bytes = Buffer.from(wrapped, 'base64');
    bytes[bytes.length - 1] ^= 1;
    expect(await unwrapKey(bytes.toString('base64'), c.kek)).toBeNull();
    expect(await unwrapKey('not base64 at all', c.kek)).toBeNull();
  }, 30000);

  it('does the same for the recovery wrap, and a new code makes the old one useless', async () => {
    const code = await generateRecoveryCode();
    const rk = (await recoveryKeyFromCode(code))!;
    const wrapped = await wrapKey(BK, rk);
    expect(Array.from((await unwrapKey(wrapped, rk))!)).toEqual(Array.from(BK));

    const newKey = (await recoveryKeyFromCode(await generateRecoveryCode()))!;
    expect(await unwrapKey(wrapped, newKey)).toBeNull();

    expect(await recoveryKeyFromCode(code.toLowerCase().replace(/-/g, ''))).toEqual(rk);
    expect(await recoveryKeyFromCode('too short')).toBeNull();
  });

  it('the recovery key for the pinned code bytes is stable', async () => {
    const bytes = decodeRecoveryCode('000G-40R4-0M30-E209-185G-R38E')!;
    const expected = sodium.crypto_generichash(
      32,
      Buffer.concat([Buffer.from('femmie-recovery-v1:'), Buffer.from(bytes)]),
      null,
    );
    expect(Array.from((await recoveryKeyFromCode('000G-40R4-0M30-E209-185G-R38E'))!)).toEqual(Array.from(expected));
  });
});

describe('rows', () => {
  const record = (n: number): BackupRecord => ({
    date: '2026-11-03',
    savedAt: '2026-11-03T10:00:00.000Z',
    log: {
      date: '2026-11-03',
      cycleDay: 2,
      entries: Array.from({ length: n }, (_, i) => ({ categoryId: `symptom_${i}`, value: true })),
      savedAt: '2026-11-03T10:00:00.000Z',
    },
  });

  it('round-trips and shows the server nothing readable', async () => {
    const row = await encryptRecord(BK, record(3));
    expect(row.id).toBe('TI9e3VdrXgrLyT6jUGGO_A');
    expect(Object.keys(JSON.parse(row.payload)).sort()).toEqual(['ciphertext', 'nonce', 'v']);
    for (const secret of ['2026-11-03', 'symptom_', 'categoryId', 'savedAt']) {
      expect(row.id + row.payload).not.toContain(secret);
    }
    expect(JSON.parse(row.payload).nonce).not.toBe('PLAINTEXT_FALLBACK');
    expect(await decryptRow(BK, row)).toEqual(record(3));
  });

  it('pads the plaintext to a multiple of 512 bytes', async () => {
    const row = await encryptRecord(BK, record(1));
    const { ciphertext } = JSON.parse(row.payload);
    const boxBytes = Buffer.from(ciphertext, 'base64').length - 16;
    expect(boxBytes % PAD_BLOCK).toBe(0);
  });

  it('a log with 40 entries stays under the 16 KiB and 64-character limits', async () => {
    const row = await encryptRecord(BK, record(40));
    expect(Buffer.byteLength(row.payload)).toBeLessThan(16384);
    expect(row.id.length).toBeLessThan(64);
  });

  it('skips a flipped byte, a wrong key and a payload copied to another day', async () => {
    const row = await encryptRecord(BK, record(2));
    const p = JSON.parse(row.payload);
    const bytes = Buffer.from(p.ciphertext, 'base64');
    bytes[5] ^= 1;
    const flipped = { ...row, payload: JSON.stringify({ ...p, ciphertext: bytes.toString('base64') }) };
    expect(await decryptRow(BK, flipped)).toBeNull();
    expect(await decryptRow(new Uint8Array(32).fill(9), row)).toBeNull();
    expect(await decryptRow(BK, { ...row, id: await rowId(BK, '2026-11-04') })).toBeNull();
    expect(await decryptRow(BK, { ...row, payload: '{not json' })).toBeNull();
  });

  it('refuses a key of the wrong size', async () => {
    await expect(encryptRecord(new Uint8Array(0), record(1))).rejects.toThrow();
  });
});

describe('BK on the phone', () => {
  it('stores in the Keychain, survives a restart, and is forgotten on request', async () => {
    const bk = await generateBackupKey();
    await storeBackupKey(bk);
    expect(mockKeychain.has('femmie_backup_key_v1')).toBe(true);
    dropBackupKeyFromMemory();
    expect(Array.from((await loadBackupKey())!)).toEqual(Array.from(bk));
    await forgetBackupKey();
    expect(mockKeychain.has('femmie_backup_key_v1')).toBe(false);
    expect(await loadBackupKey()).toBeNull();
  });
});

describe('source guards', () => {
  it('backupCrypto uses no MODERATE limits and no legacy wrap functions', () => {
    const files = ['../backupCrypto.ts', '../encryption.ts'].map((f) =>
      fs.readFileSync(path.join(__dirname, f), 'utf8'),
    );
    for (const src of files) {
      for (const banned of [
        'OPSLIMIT_MODERATE',
        'MEMLIMIT_MODERATE',
        'wrapDekWithPassphrase',
        'unwrapDekWithPassphrase',
      ]) {
        expect(src).not.toContain(banned);
      }
    }
  });
});
