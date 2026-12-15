/**
 * Sync behaviour against an in-memory Supabase (src/testing/fakeBackend.ts) with real
 * libsodium (WASM). Phones are simulated by swapping the Keychain, the stores and the
 * session; the server is shared.
 */
import { AppState } from 'react-native';
import { ready } from 'libsodium-wrappers-sumo';
import { server } from '../../testing/fakeBackend';
import { startAutoBackup, syncNow, whenSyncIdle } from '../backupSync';
import {
  decryptRow,
  dropBackupKeyFromMemory,
  encryptRecord,
  forgetBackupKey,
  keyId,
  loadBackupKey,
  rowId,
  storeBackupKey,
} from '../backupCrypto';
import { useBackupStore } from '../../store/backupStore';
import { useLogStore } from '../../store/logStore';
import type { DailyLog } from '../../types/logging';
import type { BackupRecord } from '../../types/backup';
const mockAsync = new Map<string, string>([['femmie-installed', '1']]);
const mockKeychainRef = { current: new Map<string, string>() };
const mockSodiumRef = { available: true };

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getAllKeys: jest.fn(async () => [...mockAsync.keys()]),
    getItem: jest.fn(async (k: string) => mockAsync.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void mockAsync.set(k, v)),
    removeItem: jest.fn(async (k: string) => void mockAsync.delete(k)),
  },
}));
jest.mock('../secureStorage', () => ({
  encryptedStorage: {
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  },
  encryptedWritesSettled: async () => {},
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async (k: string) => mockKeychainRef.current.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKeychainRef.current.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKeychainRef.current.delete(k)),
}));
jest.mock('../supabase', () => ({ supabase: jest.requireActual('../../testing/fakeBackend').fakeSupabase }));
jest.mock('react-native-libsodium', () => {
  const sumo = jest.requireActual('libsodium-wrappers-sumo');
  return new Proxy({}, { get: (_t, prop) => (mockSodiumRef.available && prop !== 'default' ? sumo[prop] : undefined) });
});

const BK = new Uint8Array(32).fill(7);
const USER = { id: 'u1', email: 'a@b.co', secret: 's' };

const iso = (hour: number, day = 1) => new Date(Date.UTC(2026, 10, day, hour)).toISOString();
const dayN = (n: number) => new Date(Date.UTC(2015, 0, 1 + n)).toISOString().slice(0, 10);

const logOf = (date: string, savedAt: string, extra: Partial<DailyLog> = {}): DailyLog => ({
  date,
  cycleDay: 3,
  entries: [{ categoryId: 'menstrual_flow', value: 'heavy' }],
  savedAt,
  ...extra,
});

function putLogs(...logs: DailyLog[]): void {
  useLogStore.setState((s) => ({
    logs: { ...s.logs, ...Object.fromEntries(logs.map((l) => [l.date, l])) },
  }));
}

async function serverRow(record: BackupRecord, bk = BK) {
  const { id, payload } = await encryptRecord(bk, record);
  return { user_id: USER.id, id, payload, updated_at: iso(0) };
}

async function seedServer(records: BackupRecord[]): Promise<void> {
  for (const r of records) {
    const row = await serverRow(r);
    server.tables.logs.set(`${row.user_id}|${row.id}`, row);
  }
}

const day = (date: string, savedAt: string): BackupRecord => ({
  date,
  savedAt,
  log: logOf(date, savedAt),
});

async function enablePhone(options: { restorePending?: boolean } = {}): Promise<void> {
  server.users.set(USER.email, USER);
  server.session = { userId: USER.id, email: USER.email };
  server.tables.key_material.set(USER.id, {
    user_id: USER.id,
    wrapped_dek: 'x',
    salt: 'x',
    kdf_params: {},
    key_id: await keyId(BK),
  });
  await storeBackupKey(BK);
  useBackupStore.getState().patch({
    enabled: true,
    email: USER.email,
    restorePending: options.restorePending ?? false,
  });
}

interface Phone {
  keychain: Map<string, string>;
  logs: Pick<ReturnType<typeof useLogStore.getState>, 'logs' | 'tombstones'>;
  backup: Partial<ReturnType<typeof useBackupStore.getState>>;
}

const blankPhone = (): Phone => ({ keychain: new Map(), logs: { logs: {}, tombstones: {} }, backup: {} });

function save(): Phone {
  const { logs, tombstones } = useLogStore.getState();
  const { patch: _p, reset: _r, ...backup } = useBackupStore.getState();
  return { keychain: mockKeychainRef.current, logs: { logs, tombstones }, backup };
}

function switchTo(phone: Phone): void {
  mockKeychainRef.current = phone.keychain;
  dropBackupKeyFromMemory();
  useLogStore.setState({ logs: phone.logs.logs, tombstones: phone.logs.tombstones });
  useBackupStore.getState().reset();
  useBackupStore.getState().patch(phone.backup);
}

beforeAll(async () => {
  await ready;
});

beforeEach(() => {
  server.reset();
  mockSodiumRef.available = true;
  mockKeychainRef.current = new Map();
  dropBackupKeyFromMemory();
  useLogStore.getState().clearAll();
  useBackupStore.getState().reset();
});

const logsNow = () => useLogStore.getState().logs;
const backupNow = () => useBackupStore.getState();

describe('what is sent', () => {
  it('uploads only { user_id, id, payload } and nothing readable', async () => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));

    await syncNow('manual');

    const rows = server.upserts().flat();
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(['id', 'payload', 'user_id']);
    const wire = JSON.stringify(server.ops);
    for (const secret of ['2026-11-03', 'categoryId', 'menstrual_flow', 'heavy', 'savedAt', 'cycleDay']) {
      expect(wire).not.toContain(secret);
    }
    expect(rows[0].id).toBe(await rowId(BK, '2026-11-03'));
  });

  it('with BK missing, makes no call on the Supabase mock', async () => {
    await enablePhone();
    mockKeychainRef.current.clear();
    dropBackupKeyFromMemory();
    putLogs(logOf('2026-11-03', iso(10, 3)));
    server.ops.length = 0;
    server.authCalls.length = 0;

    await syncNow('manual');

    expect(server.ops).toEqual([]);
    expect(server.authCalls).toEqual([]);
    expect(backupNow().status).toBe('locked');
  });

  it('with libsodium missing, makes no call on the Supabase mock', async () => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));
    server.ops.length = 0;
    server.authCalls.length = 0;
    mockSodiumRef.available = false;

    await syncNow('manual');

    expect(server.ops).toEqual([]);
    expect(server.authCalls).toEqual([]);
  });

  it('does nothing when backup is off', async () => {
    putLogs(logOf('2026-11-03', iso(10, 3)));
    await syncNow('manual');
    expect(server.ops).toEqual([]);
  });
});

describe('runs', () => {
  it('two concurrent syncNow calls produce one pull, and a pull always comes before a push', async () => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));

    await Promise.all([syncNow('manual'), syncNow('foreground')]);

    const logOps = server.ops.filter((o) => o.table === 'logs').map((o) => o.op);
    expect(logOps.filter((o) => o === 'select')).toHaveLength(1);
    expect(logOps).toEqual(['select', 'upsert']);
  });

  it('an unchanged pull does not touch the log store, and a finished run records the time', async () => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));
    await syncNow('manual');
    const before = useLogStore.getState().logs;

    await syncNow('manual');

    expect(useLogStore.getState().logs).toBe(before);
    expect(backupNow().lastBackupAt).not.toBeNull();
    expect(backupNow().status).toBe('idle');
  });

  it('Object.values(logs) never contains a tombstone', async () => {
    await enablePhone();
    await seedServer([{ date: '2026-11-02', savedAt: iso(12, 2), log: null }, day('2026-11-03', iso(10, 3))]);

    await syncNow('manual');

    expect(Object.keys(useLogStore.getState().tombstones)).toEqual(['2026-11-02']);
    expect(Object.values(logsNow()).map((l) => l.date)).toEqual(['2026-11-03']);
  });
});

describe('offline, outage and expired session', () => {
  it.each([
    ['offline', 'network' as const, 'offline'],
    ['unavailable', { status: 503 }, 'unavailable'],
  ])('%s: sets the status, changes nothing local, and recovers on the next run', async (_n, failure, status) => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));
    backupNow().patch({ lastBackupAt: iso(1) });
    const logsBefore = logsNow();
    server.failNext('logs', 'select', failure);

    await syncNow('manual');

    expect(backupNow().status).toBe(status);
    expect(backupNow().lastBackupAt).toBe(iso(1));
    expect(backupNow().synced).toEqual({});
    expect(logsNow()).toBe(logsBefore);

    await syncNow('manual');
    expect(backupNow().status).toBe('idle');
    expect(backupNow().synced['2026-11-03']).toBe(iso(10, 3));
  });

  it('a rejected write shows as unavailable and loses nothing local', async () => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));
    server.failNext('logs', 'upsert', { status: 400, code: '23514' });

    await syncNow('manual');

    expect(backupNow().status).toBe('unavailable');
    expect(logsNow()['2026-11-03']).toBeDefined();
  });

  it('an empty key_material read after the session vanished is not "deleted elsewhere"', async () => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));
    let first = true;
    server.onOp = (table) => {
      if (table === 'key_material' && first) {
        first = false;
        server.tables.key_material.clear();
        server.session = null;
      }
    };

    await syncNow('manual');

    expect(backupNow().enabled).toBe(true);
    expect(backupNow().status).toBe('needsSignIn');
    expect(await loadBackupKey()).not.toBeNull();
  });

  it('no session: needs sign-in, BK and logs stay, no table is touched', async () => {
    await enablePhone();
    server.session = null;
    putLogs(logOf('2026-11-03', iso(10, 3)));

    await syncNow('manual');

    expect(backupNow().status).toBe('needsSignIn');
    expect(server.ops).toEqual([]);
    expect(await loadBackupKey()).not.toBeNull();
  });

  it('key_material gone with a valid session: backup turns off, logs stay, the notice is set', async () => {
    await enablePhone();
    putLogs(logOf('2026-11-03', iso(10, 3)));
    server.tables.key_material.clear();
    useBackupStore.getState().patch({ consent: { givenAt: iso(10, 1), policyVersion: '2026-11-29' } });

    await syncNow('manual');

    expect(backupNow().enabled).toBe(false);
    expect(backupNow().notice).toBe('deletedElsewhere');
    expect(backupNow().consent).toBeNull();
    expect(logsNow()['2026-11-03']).toBeDefined();
    expect(await loadBackupKey()).toBeNull();
    expect(server.upserts()).toEqual([]);
  });
});

describe('uploads in chunks', () => {
  it('a failure on chunk 2 of 3 keeps only chunk 1 as synced; the next run uploads the rest', async () => {
    await enablePhone();
    const logs = Array.from({ length: 250 }, (_, i) =>
      logOf(dayN(i), new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString()),
    );
    putLogs(...logs);
    const before = logsNow();
    server.failNext('logs', 'upsert', { status: 503 }, { skip: 1 });

    await syncNow('manual');

    expect(Object.keys(backupNow().synced)).toHaveLength(100);
    expect(backupNow().status).toBe('unavailable');
    expect(logsNow()).toBe(before);
    // Newest first: the first chunk holds the 100 newest days.
    expect(backupNow().synced[dayN(249)]).toBeDefined();
    expect(backupNow().synced[dayN(0)]).toBeUndefined();

    server.ops.length = 0;
    await syncNow('manual');

    expect(server.upserts().map((r) => r.length)).toEqual([100, 50]);
    expect(Object.keys(backupNow().synced)).toHaveLength(250);
    expect(backupNow().lastBackupAt).not.toBeNull();
  });
});

describe('turning backup off during a run', () => {
  it('turning backup off between chunks stops the upload: no further upsert', async () => {
    await enablePhone();
    putLogs(
      ...Array.from({ length: 250 }, (_, i) => logOf(dayN(i), new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString())),
    );
    server.onOp = (table, op) => {
      if (table === 'logs' && op === 'upsert') {
        server.onOp = null;
        backupNow().patch({ enabled: false });
        void forgetBackupKey();
      }
    };

    await syncNow('manual');

    expect(server.upserts()).toHaveLength(1);
    expect(Object.keys(backupNow().synced)).toHaveLength(100);
    expect(backupNow().enabled).toBe(false);
  });

  it('forgetting the stored key mid-run, with backup still on: every chunk still decrypts under BK', async () => {
    await enablePhone();
    putLogs(
      ...Array.from({ length: 250 }, (_, i) => logOf(dayN(i), new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString())),
    );
    server.onOp = (table, op) => {
      if (table === 'logs' && op === 'upsert') {
        server.onOp = null;
        void forgetBackupKey();
      }
    };

    await syncNow('manual');

    expect(server.upserts().map((r) => r.length)).toEqual([100, 100, 50]);
    for (const row of server.logRows()) {
      expect(await decryptRow(BK, { id: String(row.id), payload: String(row.payload) })).not.toBeNull();
    }
    expect(await loadBackupKey()).toBeNull();
  });

  it('a loaded key is a copy: zeroing the stored one leaves it intact', async () => {
    await enablePhone();
    const held = (await loadBackupKey())!;
    await forgetBackupKey();
    expect(Array.from(held).every((b) => b === 7)).toBe(true);
  });

  it('whenSyncIdle resolves only after a run that backup was switched off under has stopped', async () => {
    await enablePhone();
    await seedServer([day('2026-11-01', iso(10, 1))]);
    const hold = server.pauseNext('logs', 'select');
    const run = syncNow('manual');
    await hold.reached;

    backupNow().patch({ enabled: false });
    let idle = false;
    const waiting = whenSyncIdle().then(() => (idle = true));
    await Promise.resolve();
    expect(idle).toBe(false);

    hold.release();
    await waiting;
    await run;
    expect(idle).toBe(true);
    expect(logsNow()['2026-11-01']).toBeUndefined();
    expect(server.upserts()).toEqual([]);
  });
});

describe('a different key on the server (the backup was replaced elsewhere)', () => {
  it('forgets BK, locks, and neither pulls nor pushes', async () => {
    await enablePhone();
    server.tables.key_material.get(USER.id)!.key_id = await keyId(new Uint8Array(32).fill(9));
    putLogs(logOf('2026-11-03', iso(10, 3)));
    server.ops.length = 0;

    await syncNow('manual');

    expect(backupNow().status).toBe('locked');
    expect(await loadBackupKey()).toBeNull();
    expect(server.ops.map((o) => `${o.table}:${o.op}`)).toEqual(['key_material:select']);
    expect(server.upserts()).toEqual([]);
  });

  it('a row with no key_id cannot be matched either: fail closed', async () => {
    await enablePhone();
    delete server.tables.key_material.get(USER.id)!.key_id;
    putLogs(logOf('2026-11-03', iso(10, 3)));

    await syncNow('manual');

    expect(backupNow().status).toBe('locked');
    expect(server.upserts()).toEqual([]);
  });
});

describe('a queued password re-wrap', () => {
  const wrap = async (id: string) => ({
    keyId: id,
    wrappedDek: 'new-wrap',
    salt: 'new-salt',
    kdfParams: { v: 2 },
  });

  it('is written once the key matches, then cleared; the logs sync as usual', async () => {
    await enablePhone();
    backupNow().patch({ pendingRewrap: await wrap(await keyId(BK)) });
    putLogs(logOf('2026-11-03', iso(10, 3)));

    await syncNow('manual');

    expect(server.tables.key_material.get(USER.id)).toMatchObject({ wrapped_dek: 'new-wrap', salt: 'new-salt' });
    expect(backupNow().pendingRewrap).toBeNull();
    expect(server.upserts()).toHaveLength(1);
  });

  it('is dropped, not written, when it was made for another BK', async () => {
    await enablePhone();
    backupNow().patch({ pendingRewrap: await wrap('someone-else') });

    await syncNow('manual');

    expect(server.tables.key_material.get(USER.id)).toMatchObject({ wrapped_dek: 'x' });
    expect(backupNow().pendingRewrap).toBeNull();
  });

  it('stays queued when the write is rejected, and the logs still sync', async () => {
    await enablePhone();
    backupNow().patch({ pendingRewrap: await wrap(await keyId(BK)) });
    putLogs(logOf('2026-11-03', iso(10, 3)));
    server.failNext('key_material', 'update', { status: 503 });

    await syncNow('manual');

    expect(backupNow().pendingRewrap).not.toBeNull();
    expect(server.upserts()).toHaveLength(1);
  });
});

describe('automatic backup (startAutoBackup)', () => {
  let stop: () => void = () => {};
  let onAppState: (state: string) => void = () => {};
  const removeListener = jest.fn();
  const keyReads = () => server.ops.filter((o) => o.table === 'key_material' && o.op === 'select').length;

  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate'] });
    removeListener.mockClear();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onAppState = handler as (state: string) => void;
      return { remove: removeListener };
    });
    await enablePhone();
    stop = startAutoBackup();
    await whenSyncIdle(); // the run it starts as soon as the store is hydrated
    server.ops.length = 0;
  });

  afterEach(() => {
    stop();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('an edit syncs once, 3 seconds after the last change', async () => {
    putLogs(logOf('2026-11-03', iso(10, 3)));
    await jest.advanceTimersByTimeAsync(1000);
    putLogs(logOf('2026-11-04', iso(10, 4)));
    await jest.advanceTimersByTimeAsync(2999);
    expect(server.ops).toEqual([]);

    await jest.advanceTimersByTimeAsync(1);
    await whenSyncIdle();

    expect(keyReads()).toBe(1);
    expect(server.upserts().flat()).toHaveLength(2);
  });

  it('what a pull merges into the log store does not start another sync', async () => {
    await seedServer([day('2026-11-01', iso(10, 1))]);

    await syncNow('manual');
    await jest.advanceTimersByTimeAsync(10000);
    await whenSyncIdle();

    expect(logsNow()['2026-11-01']).toBeDefined();
    expect(keyReads()).toBe(1);
    expect(server.upserts()).toEqual([]);
  });

  it('the app coming to the foreground syncs once; going to the background does not', async () => {
    onAppState('background');
    await whenSyncIdle();
    expect(server.ops).toEqual([]);

    onAppState('active');
    await whenSyncIdle();

    expect(keyReads()).toBe(1);
  });

  it('stopping removes the app-state listener and cancels a waiting edit', async () => {
    putLogs(logOf('2026-11-03', iso(10, 3)));
    stop();

    await jest.advanceTimersByTimeAsync(10000);
    putLogs(logOf('2026-11-04', iso(10, 4)));
    await jest.advanceTimersByTimeAsync(10000);

    expect(removeListener).toHaveBeenCalledTimes(1);
    expect(server.ops).toEqual([]);
  });

  it('stopping before the store has hydrated cancels the wait for it', async () => {
    stop();
    const unsubscribe = jest.fn();
    jest.spyOn(useBackupStore.persist, 'hasHydrated').mockReturnValue(false);
    jest.spyOn(useBackupStore.persist, 'onFinishHydration').mockReturnValue(unsubscribe);

    startAutoBackup()();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('does nothing while backup is off', async () => {
    backupNow().patch({ enabled: false });
    putLogs(logOf('2026-11-03', iso(10, 3)));
    await jest.advanceTimersByTimeAsync(10000);
    onAppState('active');
    await whenSyncIdle();
    expect(server.ops).toEqual([]);
  });
});

describe('large histories', () => {
  it('4,000 days through a 1,000-row cap: nothing is cut short, selects stay at 500, upserts at 100', async () => {
    await enablePhone();
    putLogs(...Array.from({ length: 4000 }, (_, i) => logOf(dayN(i), iso(10, 1))));
    await syncNow('manual');
    expect(server.logRows()).toHaveLength(4000);
    expect(Math.max(...server.upserts().map((r) => r.length))).toBe(100);

    const phoneA = save();
    switchTo(blankPhone());
    await enablePhone({ restorePending: true });
    server.ops.length = 0;
    const summary = await syncNow('signIn');

    expect(summary.pulledDays).toBe(4000);
    expect(Object.keys(logsNow())).toHaveLength(4000);
    const selects = server.ops.filter((o) => o.table === 'logs' && o.op === 'select');
    expect(Math.max(...selects.map((o) => o.limit ?? 1000))).toBeLessThanOrEqual(500);
    expect(phoneA.logs.logs).not.toBe(logsNow());
  }, 60000);

  it('a restore interrupted after page 1 ends in the same state as an uninterrupted one', async () => {
    const records = Array.from({ length: 1200 }, (_, i) => day(dayN(i), iso(10, 1)));
    await seedServer(records);
    await enablePhone({ restorePending: true });
    server.failNext('logs', 'select', { status: 503 }, { skip: 1 });

    await syncNow('signIn');
    expect(backupNow().status).toBe('unavailable');
    expect(Object.keys(logsNow()).length).toBe(500);
    expect(backupNow().cursor).toBeNull();

    await syncNow('signIn');
    const interrupted = logsNow();

    switchTo(blankPhone());
    await enablePhone({ restorePending: true });
    await syncNow('signIn');

    expect(Object.keys(interrupted)).toHaveLength(1200);
    expect(logsNow()).toEqual(interrupted);
  }, 60000);
});

describe('unreadable rows', () => {
  it('skips a flipped byte, invalid JSON and a payload copied from another day; the rest merge', async () => {
    const records = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'].map((d) =>
      day(d, iso(10, 1)),
    );
    await seedServer(records);

    const rows = [...server.tables.logs.entries()];
    const idOf = async (date: string) => rowId(BK, date);
    const flipKey = `${USER.id}|${await idOf('2026-11-01')}`;
    const flipRow = server.tables.logs.get(flipKey)!;
    const p = JSON.parse(String(flipRow.payload));
    const bytes = Buffer.from(p.ciphertext, 'base64');
    bytes[3] ^= 1;
    flipRow.payload = JSON.stringify({ ...p, ciphertext: bytes.toString('base64') });

    server.tables.logs.get(`${USER.id}|${await idOf('2026-11-02')}`)!.payload = '{not json';

    const donor = server.tables.logs.get(`${USER.id}|${await idOf('2026-11-03')}`)!;
    server.tables.logs.get(`${USER.id}|${await idOf('2026-11-04')}`)!.payload = String(donor.payload);
    expect(rows.length).toBe(5);

    await enablePhone({ restorePending: true });
    await syncNow('signIn');

    expect(backupNow().unreadable).toBe(3);
    expect(Object.keys(logsNow()).sort()).toEqual(['2026-11-03', '2026-11-05']);
  });
});

describe('two phones', () => {
  /** Phone A is enabled in the current Keychain; phone B starts with a copy of BK. */
  async function twoPhones(): Promise<Record<'A' | 'B', Phone>> {
    await enablePhone();
    const A = save();
    const B: Phone = {
      keychain: new Map(A.keychain),
      logs: { logs: {}, tombstones: {} },
      backup: { enabled: true, email: USER.email },
    };
    return { A, B };
  }

  async function syncPhone(states: Record<string, Phone>, name: 'A' | 'B'): Promise<void> {
    switchTo(states[name]);
    await syncNow('manual');
    states[name] = save();
  }

  it.each(['AB', 'BA'] as const)('the 11:00 version wins on both phones and on the server (%s)', async (order) => {
    const states = await twoPhones();
    switchTo(states.A);
    putLogs(logOf('2026-11-03', iso(10, 3), { cycleDay: 1 }));
    states.A = save();
    switchTo(states.B);
    putLogs(logOf('2026-11-03', iso(11, 3), { cycleDay: 2 }));
    states.B = save();

    for (let round = 0; round < 2; round++) {
      for (const name of order.split('') as ('A' | 'B')[]) await syncPhone(states, name);
    }

    expect(states.A.logs.logs['2026-11-03'].savedAt).toBe(iso(11, 3));
    expect(states.A.logs.logs['2026-11-03'].cycleDay).toBe(2);
    expect(states.B.logs.logs['2026-11-03'].savedAt).toBe(iso(11, 3));
    expect(server.logRows()).toHaveLength(1);
    const row = server.logRows()[0];
    const record = await decryptRow(BK, { id: String(row.id), payload: String(row.payload) });
    expect(record?.savedAt).toBe(iso(11, 3));
  });

  it('a tombstone at 12:00 removes the 11:00 log on the other phone; a 13:00 log survives it', async () => {
    const states = await twoPhones();
    switchTo(states.A);
    putLogs(logOf('2026-11-03', iso(11, 3)));
    states.A = save();
    await syncPhone(states, 'A');
    await syncPhone(states, 'B');
    expect(states.B.logs.logs['2026-11-03']).toBeDefined();

    // B deletes the day at 12:00.
    switchTo(states.B);
    useLogStore.setState({ logs: {}, tombstones: { '2026-11-03': iso(12, 3) } });
    states.B = save();
    await syncPhone(states, 'B');
    await syncPhone(states, 'A');
    expect(states.A.logs.logs['2026-11-03']).toBeUndefined();
    expect(states.A.logs.tombstones['2026-11-03']).toBe(iso(12, 3));

    // A logs the day again at 13:00 (saveLog clears the tombstone).
    switchTo(states.A);
    useLogStore.setState({ logs: { '2026-11-03': logOf('2026-11-03', iso(13, 3)) }, tombstones: {} });
    states.A = save();
    await syncPhone(states, 'A');
    await syncPhone(states, 'B');

    expect(states.B.logs.logs['2026-11-03'].savedAt).toBe(iso(13, 3));
    expect(states.B.logs.tombstones).toEqual({});
  });
});

describe('the onboarding seed', () => {
  const seed = (date: string) => logOf(date, iso(20, 20), { seeded: true });

  it('a seeded log for a day the server also has is replaced by the server record', async () => {
    await seedServer([day('2026-10-01', iso(10, 1))]);
    putLogs(seed('2026-10-01'));
    await enablePhone({ restorePending: true });

    await syncNow('signIn');

    expect(logsNow()['2026-10-01'].savedAt).toBe(iso(10, 1));
    expect(logsNow()['2026-10-01'].seeded).toBeUndefined();
  });

  it('is removed, with no tombstone, when the backup holds a log on or after it', async () => {
    await seedServer([day('2026-11-03', iso(10, 3))]);
    putLogs(seed('2026-10-20'));
    await enablePhone({ restorePending: true });

    await syncNow('signIn');

    expect(logsNow()['2026-10-20']).toBeUndefined();
    expect(useLogStore.getState().tombstones).toEqual({});
    expect(backupNow().restorePending).toBe(false);
    expect(server.logRows().length).toBe(1);
  });

  it('is kept and pushed when every backup log is older, or the backup is empty', async () => {
    await seedServer([day('2026-09-01', iso(10, 1))]);
    putLogs(seed('2026-10-20'));
    await enablePhone({ restorePending: true });
    await syncNow('signIn');
    expect(logsNow()['2026-10-20']).toBeDefined();
    expect(server.logRows()).toHaveLength(2);

    server.reset();
    switchTo(blankPhone());
    putLogs(seed('2026-10-20'));
    await enablePhone({ restorePending: true });
    await syncNow('signIn');
    expect(logsNow()['2026-10-20']).toBeDefined();
    expect(server.logRows()).toHaveLength(1);
  });

  it('runs once per sign-in: a later pull that returns logs removes nothing', async () => {
    await enablePhone({ restorePending: true });
    await syncNow('signIn');
    expect(backupNow().restorePending).toBe(false);

    putLogs(seed('2026-10-20'));
    await seedServer([day('2026-11-03', iso(10, 3))]);
    backupNow().patch({ cursor: null });
    await syncNow('manual');

    expect(logsNow()['2026-10-20']).toBeDefined();
  });

  it('a pull interrupted before its last page leaves restorePending true and removes nothing', async () => {
    await seedServer(Array.from({ length: 700 }, (_, i) => day(dayN(i + 4000), iso(10, 1))));
    putLogs(seed('2026-10-20'));
    await enablePhone({ restorePending: true });
    server.failNext('logs', 'select', { status: 503 }, { skip: 1 });

    await syncNow('signIn');

    expect(backupNow().restorePending).toBe(true);
    expect(logsNow()['2026-10-20']).toBeDefined();
  }, 30000);

  it('150 local days, seed oldest, new account: chunk 1 lands, the run fails, the seed survives', async () => {
    putLogs(seed('2025-06-01'), ...Array.from({ length: 149 }, (_, i) => logOf(dayN(i + 3000), iso(10, 1))));
    await enablePhone({ restorePending: true });
    server.failNext('logs', 'upsert', { status: 503 }, { skip: 1 });

    await syncNow('setup');
    await syncNow('manual');
    await syncNow('manual');

    expect(logsNow()['2025-06-01']?.seeded).toBe(true);
    const ids = new Set(server.logRows().map((r) => r.id));
    expect(ids.has(await rowId(BK, '2025-06-01'))).toBe(true);
    expect(server.logRows()).toHaveLength(150);
  });
});

describe('local and server histories merge (E15)', () => {
  it('uploads days only on the phone and brings back days only on the server', async () => {
    await seedServer([day('2026-11-01', iso(10, 1))]);
    putLogs(logOf('2026-11-02', iso(10, 2)));
    await enablePhone({ restorePending: true });

    await syncNow('signIn');

    expect(Object.keys(logsNow()).sort()).toEqual(['2026-11-01', '2026-11-02']);
    expect(server.logRows()).toHaveLength(2);
  });
});
