/**
 * "Delete everything" must be honest: the server delete runs first, and a
 * failure leaves every local byte in place so the user can retry.
 */
const mockMem = new Map<string, string>();
const mockCalls: string[] = [];
const mockRpc = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockMem.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void mockMem.set(k, v)),
    removeItem: jest.fn(async (k: string) => void mockMem.delete(k)),
  },
}));
jest.mock('../secureStorage', () => ({
  encryptedStorage: {
    getItem: async (k: string) => mockMem.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockMem.set(k, v),
    removeItem: async (k: string) => void mockMem.delete(k),
  },
  encryptedWritesSettled: async () => {},
}));
jest.mock('../supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    auth: {
      signOut: jest.fn(async () => {
        mockCalls.push('signOut');
        return { error: null };
      }),
    },
  },
}));
jest.mock('../encryption', () => ({
  wipeLocal: jest.fn(async () => void mockCalls.push('wipeLocal')),
}));
jest.mock('../../utils/notifications', () => ({
  cancelBedtimeReminder: jest.fn(async () => void mockCalls.push('cancelReminder')),
}));

import { deleteAccountAndData, AccountDeletionError, LocalWipeError } from '../accountDeletion';
import { wipeLocal } from '../encryption';
import { useLogStore } from '../../store/logStore';
import { useHealthStore } from '../../store/healthStore';
import { useBackupStore } from '../../store/backupStore';

function seed(): void {
  useLogStore.getState().saveLog({ date: '2026-11-01', cycleDay: 1, entries: [] });
  useLogStore.getState().completeOnboarding();
  useHealthStore.getState().setPermissionStatus('granted');
  useBackupStore.getState().patch({ enabled: true, email: 'a@b.co', synced: { '2026-11-01': 'x' } });
  useLogStore.getState().deleteLog('2026-11-09');
  mockMem.set('femmie-backup', 'x');
  mockMem.set('femmie-mood', 'x');
}

beforeEach(() => {
  mockCalls.length = 0;
  mockRpc.mockReset();
  mockMem.clear();
  seed();
});

it('server failure: throws and leaves all local data untouched', async () => {
  mockRpc.mockResolvedValue({ error: { message: 'network' } });

  await expect(deleteAccountAndData(true)).rejects.toBeInstanceOf(AccountDeletionError);

  expect(mockCalls).toEqual([]);
  expect(Object.keys(useLogStore.getState().logs)).toEqual(['2026-11-01']);
  expect(useHealthStore.getState().permissionStatus).toBe('granted');
  expect(mockMem.has('femmie-mood')).toBe(true);
});

it('success: deletes the account first, then wipes every local store and key', async () => {
  mockRpc.mockImplementation(async (fn: string) => {
    mockCalls.push(`rpc:${fn}`);
    return { data: 'deleted', error: null };
  });

  await expect(deleteAccountAndData(true)).resolves.toBe('deleted');

  expect(mockCalls).toEqual([
    'rpc:delete_femmie_account',
    'cancelReminder',
    'wipeLocal',
    'signOut',
  ]);
  expect(useLogStore.getState().logs).toEqual({});
  expect(useLogStore.getState().onboardingDone).toBe(false);
  expect(useHealthStore.getState().permissionStatus).toBe('not_determined');
  expect(useBackupStore.getState()).toMatchObject({ enabled: false, email: null, synced: {} });
  expect(useLogStore.getState().tombstones).toEqual({});
  for (const key of ['femmie-logs', 'femmie-health', 'femmie-backup', 'femmie-encryption', 'femmie-mood']) {
    expect(mockMem.has(key)).toBe(false);
  }
});

it('a failing device step after the server delete: still finishes and signs out', async () => {
  mockRpc.mockResolvedValue({ error: null });
  (wipeLocal as jest.Mock).mockRejectedValueOnce(new Error('keychain'));

  const result = deleteAccountAndData(true);

  await expect(result).rejects.toBeInstanceOf(LocalWipeError);
  await expect(result).rejects.not.toBeInstanceOf(AccountDeletionError);
  expect(mockCalls).toEqual(['cancelReminder', 'signOut']);
  expect(useLogStore.getState().logs).toEqual({});
});

it('not signed in: wipes the device without calling the server', async () => {
  await deleteAccountAndData(false);

  expect(mockRpc).not.toHaveBeenCalled();
  expect(mockCalls).toEqual(['cancelReminder', 'wipeLocal']);
  expect(useHealthStore.getState().permissionStatus).toBe('not_determined');
  for (const key of ['femmie-logs', 'femmie-health', 'femmie-backup', 'femmie-encryption', 'femmie-mood']) {
    expect(mockMem.has(key)).toBe(false);
  }
  expect(useLogStore.getState().logs).toEqual({});
});

it("'login_kept' is reported to the caller and the phone is still fully wiped", async () => {
  mockRpc.mockResolvedValue({ data: 'login_kept', error: null });

  await expect(deleteAccountAndData(true)).resolves.toBe('login_kept');

  expect(mockCalls).toContain('wipeLocal');
  expect(useLogStore.getState().logs).toEqual({});
  expect(useBackupStore.getState().enabled).toBe(false);
});

it('not signed in: reports local_only', async () => {
  await expect(deleteAccountAndData(false)).resolves.toBe('local_only');
});

it('a failing device step still reports what the server did', async () => {
  mockRpc.mockResolvedValue({ data: 'login_kept', error: null });
  (wipeLocal as jest.Mock).mockRejectedValueOnce(new Error('keychain'));

  await expect(deleteAccountAndData(true)).rejects.toMatchObject({ result: 'login_kept' });
});
