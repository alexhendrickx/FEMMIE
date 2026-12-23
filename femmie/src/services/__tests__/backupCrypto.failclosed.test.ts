/**
 * E20: with libsodium unavailable (as in this runner, where the native module cannot
 * load) the backup path throws. It never falls back to readable data, whatever the
 * device-key fallback setting says.
 */
import * as fs from 'fs';
import * as path from 'path';
import { configureEncryption } from '../encryption';
import { deriveCredentials, encryptRecord, isBackupCryptoAvailable } from '../backupCrypto';
import type { BackupRecord } from '../../types/backup';
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getAllKeys: jest.fn(async () => ['femmie-installed']), setItem: jest.fn() },
}));


const record: BackupRecord = {
  date: '2026-11-03',
  savedAt: '2026-11-03T10:00:00.000Z',
  log: { date: '2026-11-03', cycleDay: 1, entries: [], savedAt: '2026-11-03T10:00:00.000Z' },
};
const BK = new Uint8Array(32).fill(7);

afterEach(() => configureEncryption({ allowPlaintextFallback: true }));

it.each([true, false])('encryptRecord throws without libsodium (allowPlaintextFallback %s)', async (allow) => {
  configureEncryption({ allowPlaintextFallback: allow });

  let result: unknown;
  await expect(
    encryptRecord(BK, record).then((r) => {
      result = r;
    }),
  ).rejects.toThrow();

  expect(JSON.stringify(result ?? '')).not.toContain('PLAINTEXT_FALLBACK');
});

it('reports itself unavailable and refuses to derive keys', async () => {
  expect(await isBackupCryptoAvailable()).toBe(false);
  await expect(deriveCredentials('a@b.co', 'a long enough password')).rejects.toThrow();
});

it('has no code path that mentions the plaintext fallback marker', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const src = fs.readFileSync(path.join(__dirname, '../backupCrypto.ts'), 'utf8') as string;
  expect(src).not.toContain('PLAINTEXT_FALLBACK');
  expect(src).not.toContain('allowPlaintextFallback');
});
