/**
 * "Delete everything" must be honest: the server delete runs first, and a
 * failure leaves every local byte in place so the user can retry.
 */
import { ready } from 'libsodium-wrappers-sumo';
import { server } from '../../testing/fakeBackend';
import { syncNow } from '../backupSync';
import { encryptRecord, keyId, storeBackupKey } from '../backupCrypto';
import { deleteAccountAndData, deleteFromPhoneOnly, AccountDeletionError, LocalWipeError } from '../accountDeletion';
import { wipeLocal } from '../encryption';
import { useLogStore } from '../../store/logStore';
import { useHealthStore } from '../../store/healthStore';
import { useBackupStore } from '../../store/backupStore';
import { useAppLockStore } from '../../store/appLockStore';
import { useSeasonStore } from '../../store/seasonStore';
import { File } from 'expo-file-system';
const mockMem = new Map<string, string>();
const mockCalls: string[] = [];
const mockRpc = jest.fn();
const mockKeychain = new Map<string, string>();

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
// Tables and auth come from the in-memory Supabase so a backup run can really be in flight.
jest.mock('../supabase', () => {
  const fake = jest.requireActual('../../testing/fakeBackend').fakeSupabase;
  return {
    supabase: {
      from: fake.from,
      rpc: (...args: unknown[]) => mockRpc(...args),
      auth: {
        ...fake.auth,
        signOut: jest.fn(async () => {
          mockCalls.push('signOut');
          return { error: null };
        }),
      },
    },
  };
});
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async (k: string) => mockKeychain.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKeychain.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKeychain.delete(k)),
}));
jest.mock('react-native-libsodium', () => jest.requireActual('libsodium-wrappers-sumo'));
jest.mock('../encryption', () => ({
  wipeLocal: jest.fn(async () => void mockCalls.push('wipeLocal')),
}));
const mockCache: { name: string }[] = [];
let mockDeleteFails = false;
let mockPrintDir = false;
jest.mock('expo-file-system', () => {
  class File {
    name: string;
    constructor(n: string) {
      this.name = n;
    }
    delete() {
      if (mockDeleteFails) throw new Error('busy');
      const i = mockCache.indexOf(this as never);
      if (i >= 0) mockCache.splice(i, 1);
    }
  }
  class Directory {
    get exists() {
      return mockPrintDir;
    }
    delete() {
      if (mockDeleteFails) throw new Error('busy');
      mockPrintDir = false;
    }
  }
  return { File, Directory, Paths: { cache: { list: () => [...mockCache] } } };
});
jest.mock('../../utils/notifications', () => ({
  cancelBedtimeReminder: jest.fn(async () => void mockCalls.push('cancelReminder')),
}));

function seed(): void {
  useLogStore.getState().saveLog({ date: '2026-11-01', cycleDay: 1, entries: [] });
  useLogStore.getState().completeOnboarding();
  useHealthStore.getState().setPermissionStatus('granted');
  useBackupStore.getState().patch({
    enabled: true,
    email: 'a@b.co',
    synced: { '2026-11-01': 'x' },
    consent: { givenAt: '2026-11-29T10:00:00.000Z', policyVersion: '2026-11-29' },
  });
  useLogStore.getState().deleteLog('2026-11-09');
  mockMem.set('femmie-backup', 'x');
  mockMem.set('femmie-mood', 'x');
}

beforeAll(async () => {
  await ready;
});

beforeEach(() => {
  mockDeleteFails = false;
  mockCache.length = 0;
  mockPrintDir = false;
  server.reset();
  mockKeychain.clear();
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
  expect(useBackupStore.getState().enabled).toBe(true);
});

it('a server call that throws is the same failure, and backup stays on', async () => {
  mockRpc.mockRejectedValue(new TypeError('Network request failed'));

  await expect(deleteAccountAndData(true)).rejects.toBeInstanceOf(AccountDeletionError);

  expect(useBackupStore.getState()).toMatchObject({ enabled: true, status: 'idle' });
  expect(Object.keys(useLogStore.getState().logs)).toEqual(['2026-11-01']);
});

it('success: deletes the account first, then wipes every local store and key', async () => {
  mockRpc.mockImplementation(async (fn: string) => {
    mockCalls.push(`rpc:${fn}`);
    return { data: 'deleted', error: null };
  });

  await expect(deleteAccountAndData(true)).resolves.toBe('deleted');

  expect(mockCalls).toEqual(['rpc:delete_femmie_account', 'cancelReminder', 'wipeLocal', 'signOut']);
  expect(useLogStore.getState().logs).toEqual({});
  expect(useLogStore.getState().onboardingDone).toBe(false);
  expect(useHealthStore.getState().permissionStatus).toBe('not_determined');
  expect(useBackupStore.getState()).toMatchObject({ enabled: false, email: null, synced: {}, consent: null });
  expect(useLogStore.getState().tombstones).toEqual({});
  for (const key of ['femmie-logs', 'femmie-health', 'femmie-backup', 'femmie-encryption', 'femmie-mood']) {
    expect(mockMem.has(key)).toBe(false);
  }
});

it('turns the app lock off and clears its stored setting (account deletion)', async () => {
  useAppLockStore.getState().setEnabled(true);
  mockRpc.mockResolvedValue({ data: 'deleted', error: null });
  await deleteAccountAndData(true);
  expect(useAppLockStore.getState().enabled).toBe(false);
  expect(mockMem.has('femmie-app-lock')).toBe(false);
});

it('turns the app lock off and clears its stored setting (this phone only)', async () => {
  useAppLockStore.getState().setEnabled(true);
  await deleteFromPhoneOnly();
  expect(useAppLockStore.getState().enabled).toBe(false);
  expect(mockMem.has('femmie-app-lock')).toBe(false);
});

it('forgets the last seen season and clears its stored value (the dot state is derived from her cycle)', async () => {
  useSeasonStore.getState().markSeen('winter');
  mockMem.set('femmie-season', '{"state":{"seen":"winter"}}');
  await deleteFromPhoneOnly();
  expect(useSeasonStore.getState().seen).toBeNull();
  expect(mockMem.has('femmie-season')).toBe(false);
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

describe('a backup run in flight while the account is deleted', () => {
  const BK = new Uint8Array(32).fill(7);
  const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

  async function arrangeRunMidPull(): Promise<{ run: Promise<unknown>; release: () => void }> {
    server.users.set('a@b.co', { id: 'u1', email: 'a@b.co', secret: 's' });
    server.session = { userId: 'u1', email: 'a@b.co' };
    server.tables.key_material.set('u1', {
      user_id: 'u1',
      wrapped_dek: 'x',
      salt: 'x',
      kdf_params: {},
      key_id: await keyId(BK),
    });
    await storeBackupKey(BK);
    // A day only the server has: a pull that finishes after the wipe would bring it back.
    const { id, payload } = await encryptRecord(BK, {
      date: '2026-10-01',
      savedAt: '2026-10-01T10:00:00.000Z',
      log: { date: '2026-10-01', cycleDay: 1, entries: [], savedAt: '2026-10-01T10:00:00.000Z' },
    });
    server.tables.logs.set(`u1|${id}`, { user_id: 'u1', id, payload, updated_at: '2026-11-01T00:00:00.000Z' });

    const hold = server.pauseNext('logs', 'select');
    const run = syncNow('manual');
    await hold.reached;
    server.ops.length = 0;
    return { run, release: hold.release };
  }

  it('deletion waits for the run, then neither re-merges server logs nor uploads anything', async () => {
    mockRpc.mockResolvedValue({ data: 'deleted', error: null });
    const { run, release } = await arrangeRunMidPull();

    const deletion = deleteAccountAndData(true);
    await flush();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(useBackupStore.getState().enabled).toBe(false);

    release();
    await expect(deletion).resolves.toBe('deleted');
    await run;
    await flush();

    expect(useLogStore.getState().logs).toEqual({});
    expect(useLogStore.getState().tombstones).toEqual({});
    expect(server.upserts()).toEqual([]);
    expect(useBackupStore.getState()).toMatchObject({ enabled: false, synced: {}, cursor: null });
  });

  it('when the server refuses, the run that was stopped can run again', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'down' } });
    const { run, release } = await arrangeRunMidPull();

    const deletion = deleteAccountAndData(true);
    release();
    await expect(deletion).rejects.toBeInstanceOf(AccountDeletionError);
    await run;

    expect(useBackupStore.getState()).toMatchObject({ enabled: true, status: 'idle' });
    expect(Object.keys(useLogStore.getState().logs)).toEqual(['2026-11-01']);
    await syncNow('manual');
    // The logged day and the deleted day (a tombstone) are both uploaded.
    expect(server.upserts().flat()).toHaveLength(2);
  });
});

describe('D-008: delete from this phone only', () => {
  const ALL_KEYS = ['femmie-logs', 'femmie-health', 'femmie-backup', 'femmie-encryption', 'femmie-mood'];

  it('after the server refused: wipes every store and key, signs out locally, never calls the server again', async () => {
    mockRpc.mockResolvedValue({ error: { message: 'network' } });
    await expect(deleteAccountAndData(true)).rejects.toBeInstanceOf(AccountDeletionError);
    expect(useBackupStore.getState().enabled).toBe(true);
    mockRpc.mockClear();

    await deleteFromPhoneOnly();

    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockCalls).toEqual(['cancelReminder', 'wipeLocal', 'signOut']);
    expect(useLogStore.getState().logs).toEqual({});
    expect(useLogStore.getState().tombstones).toEqual({});
    expect(useLogStore.getState().onboardingDone).toBe(false);
    expect(useHealthStore.getState().permissionStatus).toBe('not_determined');
    expect(useBackupStore.getState()).toMatchObject({ enabled: false, email: null, synced: {}, consent: null });
    for (const key of ALL_KEYS) expect(mockMem.has(key)).toBe(false);
  });

  it('a failing device step still runs the rest and reports it', async () => {
    (wipeLocal as jest.Mock).mockRejectedValueOnce(new Error('keychain'));

    const result = deleteFromPhoneOnly();

    await expect(result).rejects.toBeInstanceOf(LocalWipeError);
    await expect(result).rejects.toMatchObject({ result: 'local_only' });
    expect(mockCalls).toEqual(['cancelReminder', 'signOut']);
    expect(useLogStore.getState().logs).toEqual({});
  });

  it('a backup run in flight stops first and neither re-merges server logs nor uploads anything', async () => {
    const BK = new Uint8Array(32).fill(9);
    server.users.set('a@b.co', { id: 'u1', email: 'a@b.co', secret: 's' });
    server.session = { userId: 'u1', email: 'a@b.co' };
    server.tables.key_material.set('u1', {
      user_id: 'u1',
      wrapped_dek: 'x',
      salt: 'x',
      kdf_params: {},
      key_id: await keyId(BK),
    });
    await storeBackupKey(BK);
    const { id, payload } = await encryptRecord(BK, {
      date: '2026-10-01',
      savedAt: '2026-10-01T10:00:00.000Z',
      log: { date: '2026-10-01', cycleDay: 1, entries: [], savedAt: '2026-10-01T10:00:00.000Z' },
    });
    server.tables.logs.set(`u1|${id}`, { user_id: 'u1', id, payload, updated_at: '2026-11-01T00:00:00.000Z' });
    const hold = server.pauseNext('logs', 'select');
    const run = syncNow('manual');
    await hold.reached;
    server.ops.length = 0;

    const wipe = deleteFromPhoneOnly();
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(useBackupStore.getState().enabled).toBe(false);
    expect(useLogStore.getState().logs).not.toEqual({});

    hold.release();
    await wipe;
    await run;

    expect(useLogStore.getState().logs).toEqual({});
    expect(server.upserts()).toEqual([]);
    expect(server.tables.logs.size).toBe(1); // the encrypted backup stays on the server
  });
});

describe('plaintext export leftovers', () => {
  const addCache = (...names: string[]) => {
    for (const n of names) mockCache.push(new File(n));
  };

  it('delete everything removes leftover export files and nothing else in the cache', async () => {
    addCache('femmie-export-2026-12-01.json', 'femmie-export-2026-12-01.csv', 'other.txt');
    mockRpc.mockResolvedValue({ error: null });

    await deleteAccountAndData(true);

    expect(mockCache.map((f) => f.name)).toEqual(['other.txt']);
  });

  it('the phone-only wipe removes them too', async () => {
    addCache('femmie-export-2026-12-01.json');
    await deleteFromPhoneOnly();
    expect(mockCache).toEqual([]);
  });

  it('the wipe removes the expo-print cache directory (plaintext PDFs)', async () => {
    mockPrintDir = true;
    await deleteFromPhoneOnly();
    expect(mockPrintDir).toBe(false);
  });

  it('a cleanup failure does not stop the other steps; the wipe reports LocalWipeError', async () => {
    addCache('femmie-export-2026-12-01.json');
    mockDeleteFails = true;
    mockRpc.mockResolvedValue({ error: null });

    await expect(deleteAccountAndData(true)).rejects.toBeInstanceOf(LocalWipeError);

    expect(mockCalls).toEqual(expect.arrayContaining(['cancelReminder', 'wipeLocal', 'signOut']));
    expect(useLogStore.getState().logs).toEqual({});
  });
});
