/**
 * E13: iOS keeps Keychain items after an app is deleted. On the first launch of a fresh
 * install the three leftovers are removed, and never on a guess.
 */
const mockStore = new Map<string, string>();
let mockGetAllKeys: () => Promise<string[]>;

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getAllKeys: () => mockGetAllKeys(),
    setItem: jest.fn(async (k: string, v: string) => void mockStore.set(k, v)),
  },
}));
const mockDelete = jest.fn(async (_item: string) => {})
jest.mock('expo-secure-store', () => ({
  deleteItemAsync: (k: string) => mockDelete(k),
}));

import {
  authStorageKey,
  ensureFreshInstallChecked,
  resetFreshInstallCheck,
  INSTALL_MARKER,
  SESSION_ITEM,
} from '../freshInstall';

beforeEach(() => {
  mockStore.clear();
  mockDelete.mockClear();
  resetFreshInstallCheck();
  mockGetAllKeys = async () => [...mockStore.keys()];
});

it('empty AsyncStorage: deletes the device key, backup key and session, then sets the marker', async () => {
  await ensureFreshInstallChecked();
  expect(mockDelete.mock.calls.map((c) => (c as unknown[])[0]).sort()).toEqual(
    ['femmie_backup_key_v1', 'femmie_dek_v1', SESSION_ITEM].sort(),
  );
  expect(mockStore.has(INSTALL_MARKER)).toBe(true);
});

it('an upgrade (a femmie- key, no marker): deletes nothing and sets the marker', async () => {
  mockStore.set('femmie-logs', 'x');
  await ensureFreshInstallChecked();
  expect(mockDelete).not.toHaveBeenCalled();
  expect(mockStore.has(INSTALL_MARKER)).toBe(true);
});

it('an AsyncStorage error: deletes nothing', async () => {
  mockGetAllKeys = async () => {
    throw new Error('disk');
  };
  await ensureFreshInstallChecked();
  expect(mockDelete).not.toHaveBeenCalled();
  expect(mockStore.has(INSTALL_MARKER)).toBe(false);
});

it('with the marker set, deleteItemAsync is never called', async () => {
  mockStore.set(INSTALL_MARKER, '1');
  await ensureFreshInstallChecked();
  expect(mockDelete).not.toHaveBeenCalled();
});

it('is memoized: concurrent callers share one run', async () => {
  await Promise.all([ensureFreshInstallChecked(), ensureFreshInstallChecked()]);
  expect(mockDelete).toHaveBeenCalledTimes(3);
});

it('computes the same session item name as supabase-js', () => {
  expect(authStorageKey('https://AbCdEf.supabase.co')).toBe('sb-abcdef-auth-token');
  expect(authStorageKey('http://localhost:54321')).toBe('sb-localhost-auth-token');
});
