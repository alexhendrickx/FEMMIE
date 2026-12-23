/**
 * react-native-libsodium converts every Uint8Array argument with `toArrayBuffer`
 * (node_modules/react-native-libsodium/src/lib.native.ts): a view that does not cover its
 * whole buffer becomes `input.slice().buffer`, which for a Buffer view is the WHOLE
 * underlying buffer. The WASM build accepts views, so this wrapper makes the WASM build
 * behave like the native one. If a Buffer or subarray reaches libsodium, these fail.
 */
import { ready } from 'libsodium-wrappers-sumo';
import {
  decryptRow,
  deriveCredentials,
  encryptRecord,
  generateBackupKey,
  generateRecoveryCode,
  loadBackupKey,
  recoveryKeyFromCode,
  storeBackupKey,
  unwrapKey,
  wrapKey,
  dropBackupKeyFromMemory,
} from '../backupCrypto';
const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async (k: string) => mockKeychain.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKeychain.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKeychain.delete(k)),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getAllKeys: jest.fn(async () => ['femmie-installed']), setItem: jest.fn() },
}));
jest.mock('react-native-libsodium', () => {
  const sumo = jest.requireActual('libsodium-wrappers-sumo');
  // The same conversion lib.native.ts applies to every byte argument.
  const toArrayBuffer = (input: Uint8Array): ArrayBuffer => {
    const buffer = input.buffer;
    if (buffer instanceof ArrayBuffer && input.byteOffset === 0 && input.byteLength === buffer.byteLength) {
      return buffer;
    }
    return input.slice().buffer as ArrayBuffer;
  };
  return new Proxy(
    {},
    {
      get: (_t, prop) => {
        const value = sumo[prop];
        if (typeof value !== 'function') return value;
        return (...args: unknown[]) =>
          value.apply(
            sumo,
            args.map((a) => (a instanceof Uint8Array ? new Uint8Array(toArrayBuffer(a)) : a)),
          );
      },
    },
  );
});

beforeAll(async () => {
  await ready;
});

it('wrap and unwrap round-trip when byte arguments go through the native conversion', async () => {
  const bk = await generateBackupKey();
  const { kek } = await deriveCredentials('a@b.co', 'a long enough password');
  const wrapped = await wrapKey(bk, kek);
  expect(Array.from((await unwrapKey(wrapped, kek))!)).toEqual(Array.from(bk));

  const recoveryKey = (await recoveryKeyFromCode(await generateRecoveryCode()))!;
  const second = await wrapKey(bk, recoveryKey);
  expect(Array.from((await unwrapKey(second, recoveryKey))!)).toEqual(Array.from(bk));
}, 30000);

it('rows decrypt, and the Keychain copy of BK loads, under the native conversion', async () => {
  const bk = await generateBackupKey();
  const record = {
    date: '2026-11-03',
    savedAt: '2026-11-03T10:00:00.000Z',
    log: { date: '2026-11-03', cycleDay: 1, entries: [], savedAt: '2026-11-03T10:00:00.000Z' },
  };
  const row = await encryptRecord(bk, record);
  expect(await decryptRow(bk, row)).toEqual(record);

  await storeBackupKey(bk);
  dropBackupKeyFromMemory();
  expect(Array.from((await loadBackupKey())!)).toEqual(Array.from(bk));
});
