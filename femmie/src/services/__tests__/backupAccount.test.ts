/**
 * Account flows against an in-memory Supabase (src/testing/fakeBackend.ts) with real
 * libsodium (WASM, Argon2id) and the real encrypted storage. Phones are simulated by
 * swapping the Keychain and the stores; the server is shared.
 */
const mockAsync = new Map<string, string>();
const mockKeychainRef = { current: new Map<string, string>() };

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getAllKeys: jest.fn(async () => [...mockAsync.keys()]),
    getItem: jest.fn(async (k: string) => mockAsync.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void mockAsync.set(k, v)),
    removeItem: jest.fn(async (k: string) => void mockAsync.delete(k)),
  },
}));
jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'x',
  getItemAsync: jest.fn(async (k: string) => mockKeychainRef.current.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockKeychainRef.current.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockKeychainRef.current.delete(k)),
}));
jest.mock('../supabase', () => ({ supabase: require('../../testing/fakeBackend').fakeSupabase }));
jest.mock('react-native-libsodium', () => require('libsodium-wrappers-sumo'));

import fs from 'fs';
import path from 'path';
import sodium from 'libsodium-wrappers-sumo';
import { fakeSupabase, server } from '../../testing/fakeBackend';
import {
  BackupError,
  changePassword,
  confirmRecoveryCode,
  createRecoveryCode,
  enableBackup,
  finishSetup,
  legacySignIn,
  replaceBackup,
  signInToBackup,
  signOutOfBackup,
  startBackupWatch,
  unlockWithRecoveryCode,
} from '../backupAccount';
import { syncNow } from '../backupSync';
import {
  decryptRow,
  deriveCredentials,
  dropBackupKeyFromMemory,
  keyId,
  loadBackupKey,
  recoveryKeyFromCode,
  unwrapKey,
} from '../backupCrypto';
import { initLocalDEK, wipeLocal } from '../encryption';
import { encryptedStorage, encryptedWritesSettled } from '../secureStorage';
import { useBackupStore } from '../../store/backupStore';
import { useLogStore } from '../../store/logStore';
import type { BackupFlowResult } from '../../types/backup';

jest.setTimeout(60000);

const EMAIL = 'Alice@Example.com';
const NORMAL = 'alice@example.com';
const PASSWORD = 'correct horse battery';
const BK_ITEM = 'femmie_backup_key_v1';

interface Phone {
  keychain: Map<string, string>;
  logs: ReturnType<typeof useLogStore.getState>['logs'];
  backup: Partial<ReturnType<typeof useBackupStore.getState>>;
}

function save(): Phone {
  const { patch: _p, reset: _r, ...backup } = useBackupStore.getState();
  return { keychain: mockKeychainRef.current, logs: useLogStore.getState().logs, backup };
}

function newPhone(): void {
  mockKeychainRef.current = new Map();
  dropBackupKeyFromMemory();
  useLogStore.getState().clearAll();
  useBackupStore.getState().reset();
}

function switchTo(phone: Phone): void {
  mockKeychainRef.current = phone.keychain;
  dropBackupKeyFromMemory();
  useLogStore.setState({ logs: phone.logs, tombstones: {} });
  useBackupStore.getState().reset();
  useBackupStore.getState().patch(phone.backup);
}

function putLog(date: string, savedAt: string, extra: object = {}): void {
  useLogStore.setState((s) => ({
    logs: {
      ...s.logs,
      [date]: { date, cycleDay: 2, entries: [{ categoryId: 'menstrual_flow', value: 'heavy' }], savedAt, ...extra },
    },
  }));
}

const keyRows = () => [...server.tables.key_material.values()];
const bkHex = async () => Buffer.from((await loadBackupKey())!).toString('hex');
const ready = (r: BackupFlowResult) => {
  if (r.kind !== 'ready') throw new Error('expected ready');
  return r;
};

beforeAll(async () => {
  await sodium.ready;
});

beforeEach(() => {
  server.reset();
  mockAsync.clear();
  mockAsync.set('femmie-installed', '1');
  newPhone();
});

describe('turn on', () => {
  it('D-006: creates the account and key material and stores BK, without a recovery code', async () => {
    const result = ready(await enableBackup({ email: ` ${EMAIL} `, password: PASSWORD }));

    expect(result).not.toHaveProperty('recoveryCode');
    expect(keyRows()).toHaveLength(1);
    const row = keyRows()[0];
    expect(row.salt).toBeTruthy();
    expect(row.kdf_params).toMatchObject({ v: 2, opslimit: 3, memlimit: 67108864 });
    expect(row.recovery_wrapped_dek ?? null).toBeNull();
    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(true);
    const backup = useBackupStore.getState();
    expect(backup).toMatchObject({ enabled: true, email: NORMAL, recoveryConfirmed: false });
  });

  it('D-006: a code created from Settings after setup is wrapped and, once saved, confirmed', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const code = await createRecoveryCode();

    expect(code).toMatch(/^([0-9A-Z]{4}-){5}[0-9A-Z]{4}$/);
    expect(keyRows()[0].recovery_wrapped_dek).toBeTruthy();
    expect(useBackupStore.getState().recoveryConfirmed).toBe(false);
    confirmRecoveryCode();
    expect(useBackupStore.getState().recoveryConfirmed).toBe(true);
  });

  it('sends the derived login secret, never the typed password, in any auth call', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const creds = await deriveCredentials(EMAIL, PASSWORD);

    const wire = JSON.stringify(server.authCalls);
    expect(wire).not.toContain(PASSWORD);
    expect(wire).toContain(creds.loginSecret);
    expect(server.users.get(NORMAL)?.secret).toBe(creds.loginSecret);
  });

  it('E6: sign-up works, the key insert fails: running it again ends with one key row', async () => {
    server.failNext('key_material', 'insert', { status: 500 });

    await expect(enableBackup({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({ kind: 'unavailable' });
    expect(keyRows()).toHaveLength(0);
    expect(server.users.has(NORMAL)).toBe(true);
    expect(useBackupStore.getState().enabled).toBe(false);

    ready(await enableBackup({ email: EMAIL, password: PASSWORD }));
    expect(keyRows()).toHaveLength(1);
    expect(useBackupStore.getState().recoveryConfirmed).toBe(false);
  });

  it('a kill between the key insert and activate: running it again adopts the row, still without a code', async () => {
    server.onOp = (table, op) => {
      if (table === 'key_material' && op === 'insert') {
        server.onOp = null;
        throw new TypeError('Network request failed'); // the row landed, the app never saw the answer
      }
    };
    await expect(enableBackup({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({ kind: 'offline' });
    expect(keyRows()).toHaveLength(1);
    expect(useBackupStore.getState().enabled).toBe(false);

    ready(await enableBackup({ email: EMAIL, password: PASSWORD }));
    expect(keyRows()).toHaveLength(1);
    expect(useBackupStore.getState()).toMatchObject({ enabled: true, recoveryConfirmed: false });
  });

  it('a failed key insert leaves the backup store untouched', async () => {
    useBackupStore.getState().patch({ email: 'other@example.com', recoveryConfirmed: true });
    server.failNext('key_material', 'insert', { status: 500 });

    await expect(enableBackup({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({ kind: 'unavailable' });

    expect(useBackupStore.getState()).toMatchObject({ enabled: false, email: 'other@example.com', recoveryConfirmed: true });
  });

  it('E18: an email with a backup signs in with the right password and restores; another password is emailTaken', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    putLog('2026-11-03', '2026-11-03T10:00:00.000Z');
    await syncNow('manual');
    const bkA = await bkHex();

    newPhone();
    const again = ready(await enableBackup({ email: EMAIL, password: PASSWORD }));
    expect(again.restored).toBe(1);
    expect(await bkHex()).toBe(bkA);
    expect(useLogStore.getState().logs['2026-11-03']).toBeDefined();

    newPhone();
    await expect(enableBackup({ email: EMAIL, password: 'a different password' })).rejects.toMatchObject({
      kind: 'emailTaken',
    });
    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(false);
    expect(useBackupStore.getState().enabled).toBe(false);
  });

  it('E18: a project that requires confirmation (no session) yields emailNotConfirmed', async () => {
    jest.spyOn(fakeSupabase.auth, 'signUp').mockResolvedValueOnce({ data: { session: null }, error: null } as never);
    await expect(enableBackup({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({
      kind: 'emailNotConfirmed',
    });
    expect(useBackupStore.getState().enabled).toBe(false);
  });

  it('an offline phone changes nothing', async () => {
    server.failNext('key_material', 'select', 'network');
    await expect(enableBackup({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({ kind: 'offline' });
    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(false);
    expect(useBackupStore.getState().enabled).toBe(false);
  });
});

describe('sign in on another phone', () => {
  it('yields the same BK bytes and restores the other phone\'s logs', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    putLog('2026-11-03', '2026-11-03T10:00:00.000Z');
    await syncNow('manual');
    const phoneA = save();
    const bkA = await bkHex();

    newPhone();
    const result = ready(await signInToBackup({ email: EMAIL, password: PASSWORD }));

    expect(await bkHex()).toBe(bkA);
    expect(result.restored).toBe(1);
    expect(useLogStore.getState().logs['2026-11-03']).toMatchObject({ cycleDay: 2 });
    // The other phone never made a recovery code (D-006), so Settings keeps nudging.
    expect(useBackupStore.getState().recoveryConfirmed).toBe(false);
    expect(phoneA.keychain).not.toBe(mockKeychainRef.current);
  });

  it('E3: a wrong password throws wrongPassword, stores no Keychain item and keeps backup off', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    newPhone();

    await expect(signInToBackup({ email: EMAIL, password: 'not the password' })).rejects.toMatchObject({
      kind: 'wrongPassword',
    });

    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(false);
    expect(useBackupStore.getState().enabled).toBe(false);
    expect(JSON.stringify(server.authCalls)).not.toContain('not the password');
  });

  it('E15: keeps the device key byte-identical, uploads local-only days and keeps femmie-logs readable', async () => {
    await wipeLocal(); // drop the key an earlier test left in memory
    await initLocalDEK();
    const dek = mockKeychainRef.current.get('femmie_dek_v1');
    expect(dek).toBeDefined();
    putLog('2026-11-04', '2026-11-04T10:00:00.000Z');
    await encryptedWritesSettled();

    ready(await enableBackup({ email: EMAIL, password: PASSWORD }));
    await encryptedWritesSettled();

    expect(mockKeychainRef.current.get('femmie_dek_v1')).toBe(dek);
    expect(server.logRows()).toHaveLength(1);
    await useLogStore.persist.rehydrate();
    expect(useLogStore.getState().logs['2026-11-04']).toBeDefined();
    const onDisk = JSON.parse(mockAsync.get('femmie-logs')!);
    expect(typeof onDisk.ciphertext).toBe('string');
  });

  it('E6: a password changed before the re-wrap re-wraps from a matching Keychain BK, else asks for the code', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const phoneA = save();
    // The account password moved to a new secret, but key_material still holds the old wrap.
    const next = await deriveCredentials(EMAIL, 'a brand new password');
    server.users.get(NORMAL)!.secret = next.loginSecret;

    const rewrapped = await signInToBackup({ email: EMAIL, password: 'a brand new password' });
    expect(rewrapped.kind).toBe('ready');
    const row = keyRows()[0];
    expect(await unwrapKey(String(row.wrapped_dek), next.kek)).not.toBeNull();

    // A phone without BK cannot do that.
    server.users.get(NORMAL)!.secret = (await deriveCredentials(EMAIL, 'yet another password')).loginSecret;
    newPhone();
    const result = await signInToBackup({ email: EMAIL, password: 'yet another password' });
    // No code was ever created (D-006), so S7 could never succeed.
    expect(result).toEqual({ kind: 'needsRecoveryCode', hasRecoveryCode: false });
    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(false);
    expect(useBackupStore.getState().enabled).toBe(false);
    expect(phoneA.keychain.has(BK_ITEM)).toBe(true);
  });

  it('D-006: signing in reports whether the backup has a recovery code', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    newPhone();
    ready(await signInToBackup({ email: EMAIL, password: PASSWORD }));
    expect(useBackupStore.getState().recoveryConfirmed).toBe(false);

    await createRecoveryCode();
    confirmRecoveryCode();
    newPhone();
    ready(await signInToBackup({ email: EMAIL, password: PASSWORD }));
    // Made and saved on the other phone.
    expect(useBackupStore.getState().recoveryConfirmed).toBe(true);

    server.users.get(NORMAL)!.secret = (await deriveCredentials(EMAIL, 'yet another password')).loginSecret;
    newPhone();
    const result = await signInToBackup({ email: EMAIL, password: 'yet another password' });
    expect(result).toEqual({ kind: 'needsRecoveryCode', hasRecoveryCode: true });
  });
});

describe('old-scheme accounts (E12)', () => {
  const RAW = 'my old raw password';

  it('the derived sign-in never sends the raw password, even when it fails', async () => {
    server.users.set(NORMAL, { id: 'old-1', email: NORMAL, secret: RAW });

    await expect(signInToBackup({ email: EMAIL, password: RAW })).rejects.toMatchObject({ kind: 'wrongPassword' });

    expect(JSON.stringify(server.authCalls)).not.toContain(RAW);
  });

  it('legacySignIn signs in once with the raw password, then sets the derived secret, then creates key material', async () => {
    server.users.set(NORMAL, { id: 'old-1', email: NORMAL, secret: RAW });

    const result = ready(await legacySignIn({ email: EMAIL, password: RAW }));

    const calls = server.authCalls.filter((c) => c.fn !== 'getSession' && c.fn !== 'signOut');
    expect(calls.map((c) => c.fn)).toEqual(['signInWithPassword', 'updateUser']);
    expect(JSON.stringify(calls[0].args)).toContain(RAW);
    expect(JSON.stringify(calls[1].args)).not.toContain(RAW);
    expect(server.users.get(NORMAL)!.secret).not.toBe(RAW);
    expect(keyRows()).toHaveLength(1);
    expect(result.kind).toBe('ready');
  });

  it('finishSetup on a session without a key row calls updateUser and never signInWithPassword', async () => {
    server.users.set(NORMAL, { id: 'old-1', email: NORMAL, secret: RAW });
    server.session = { userId: 'old-1', email: NORMAL };

    const result = ready(await finishSetup({ email: EMAIL, password: 'a chosen new password' }));

    const fns = server.authCalls.map((c) => c.fn);
    expect(fns).toContain('updateUser');
    expect(fns).not.toContain('signInWithPassword');
    expect(JSON.stringify(server.authCalls)).not.toContain('a chosen new password');
    expect(keyRows()).toHaveLength(1);
    expect(result.kind).toBe('ready');
  });

  it('finishSetup with a key row that does not unwrap throws wrongPassword', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    newPhone();
    server.session = { userId: server.users.get(NORMAL)!.id, email: NORMAL };

    await expect(finishSetup({ email: EMAIL, password: 'the wrong one here' })).rejects.toMatchObject({
      kind: 'wrongPassword',
    });
    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(false);
  });

  it('no function other than legacySignIn is called with the raw password', () => {
    const src = fs.readFileSync(path.join(__dirname, '../backupAccount.ts'), 'utf8');
    const callers = src.match(/signIn\(email, input\.password\)/g) ?? [];
    expect(callers).toHaveLength(1);
    expect(src.indexOf('signIn(email, input.password)')).toBeGreaterThan(src.indexOf('export function legacySignIn'));
  });
});

describe('recovery code', () => {
  it('createRecoveryCode returns a new code; the old one stops unwrapping; confirmation resets', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const first = await createRecoveryCode();
    confirmRecoveryCode();
    const oldKey = (await recoveryKeyFromCode(first))!;
    expect(await unwrapKey(String(keyRows()[0].recovery_wrapped_dek), oldKey)).not.toBeNull();

    const second = await createRecoveryCode();

    expect(second).not.toBe(first);
    expect(await unwrapKey(String(keyRows()[0].recovery_wrapped_dek), oldKey)).toBeNull();
    const newKey = (await recoveryKeyFromCode(second))!;
    expect(await unwrapKey(String(keyRows()[0].recovery_wrapped_dek), newKey)).not.toBeNull();
    expect(useBackupStore.getState().recoveryConfirmed).toBe(false);
  });

  it('signed in without BK: the right code restores BK and sets a new password; a wrong code changes nothing', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const code = await createRecoveryCode();
    const bkA = await bkHex();
    newPhone();
    server.session = { userId: server.users.get(NORMAL)!.id, email: NORMAL };
    const rowBefore = JSON.stringify(keyRows()[0]);
    const secretBefore = server.users.get(NORMAL)!.secret;

    await expect(
      unlockWithRecoveryCode('AAAA-AAAA-AAAA-AAAA-AAAA-AAAA', { email: EMAIL, newPassword: 'a new password 1' }),
    ).rejects.toMatchObject({ kind: 'badCode' });
    expect(JSON.stringify(keyRows()[0])).toBe(rowBefore);
    expect(server.users.get(NORMAL)!.secret).toBe(secretBefore);
    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(false);

    ready(await unlockWithRecoveryCode(code.toLowerCase(), { email: EMAIL, newPassword: 'a new password 1' }));
    expect(await bkHex()).toBe(bkA);
    expect(useBackupStore.getState()).toMatchObject({ enabled: true, recoveryConfirmed: true, pendingRewrap: null });

    // The new password now signs in on a fresh phone.
    newPhone();
    ready(await signInToBackup({ email: EMAIL, password: 'a new password 1' }));
    expect(await bkHex()).toBe(bkA);
  });

  it('without a session the code is not enough (key_material is behind RLS)', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const code = await createRecoveryCode();
    newPhone();
    server.session = null;
    await expect(unlockWithRecoveryCode(code)).rejects.toMatchObject({ kind: 'needsSignIn' });
  });
});

describe('change password and replace backup', () => {
  it('changePassword needs the current password and re-wraps BK under the new one', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const bkA = await bkHex();

    await expect(
      changePassword({ email: EMAIL, currentPassword: 'wrong wrong wrong', newPassword: 'the next password' }),
    ).rejects.toMatchObject({ kind: 'wrongPassword' });

    await changePassword({ email: EMAIL, currentPassword: PASSWORD, newPassword: 'the next password' });
    newPhone();
    ready(await signInToBackup({ email: EMAIL, password: 'the next password' }));
    expect(await bkHex()).toBe(bkA);
    expect(JSON.stringify(server.authCalls)).not.toContain('the next password');
  });

  it('a re-wrap that fails after the password changed is retried, from the stored wrap, by the next sync', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const bkA = await bkHex();
    server.failNext('key_material', 'update', { status: 503 });

    await expect(
      changePassword({ email: EMAIL, currentPassword: PASSWORD, newPassword: 'the next password' }),
    ).rejects.toMatchObject({ kind: 'unavailable' });

    const next = await deriveCredentials(EMAIL, 'the next password');
    expect(server.users.get(NORMAL)!.secret).toBe(next.loginSecret);
    expect(await unwrapKey(String(keyRows()[0].wrapped_dek), next.kek)).toBeNull();
    const pending = useBackupStore.getState().pendingRewrap;
    expect(pending).not.toBeNull();
    expect(JSON.stringify(pending)).not.toContain('the next password');

    await syncNow('manual');

    expect(useBackupStore.getState().pendingRewrap).toBeNull();
    expect(await unwrapKey(String(keyRows()[0].wrapped_dek), next.kek)).not.toBeNull();
    newPhone();
    ready(await signInToBackup({ email: EMAIL, password: 'the next password' }));
    expect(await bkHex()).toBe(bkA);
  });

  it('a password change the server refused leaves nothing queued', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    jest.spyOn(fakeSupabase.auth, 'updateUser').mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', message: 'Password too weak', status: 422, code: 'weak_password' },
    } as never);

    await expect(
      changePassword({ email: EMAIL, currentPassword: PASSWORD, newPassword: 'the next password' }),
    ).rejects.toBeInstanceOf(BackupError);

    expect(useBackupStore.getState().pendingRewrap).toBeNull();
  });

  it('replaceBackup while a run holds the old BK: the run stops, and the new BK and rows are the only ones left', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    putLog('2026-11-03', '2026-11-03T10:00:00.000Z');
    const oldBk = await bkHex();
    const hold = server.pauseNext('logs', 'select');
    const run = syncNow('manual');
    await hold.reached;

    const replacing = replaceBackup({ email: EMAIL, password: 'replacement password' });
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(server.ops.map((o) => `${o.table}:${o.op}`)).not.toContain('logs:delete');
    hold.release();
    ready(await replacing);
    await run;

    const bk = (await loadBackupKey())!;
    expect(await bkHex()).not.toBe(oldBk);
    expect(useBackupStore.getState().enabled).toBe(true);
    expect(keyRows()[0].key_id).toBe(await keyId(bk));
    expect(server.logRows()).toHaveLength(1);
    for (const row of server.logRows()) {
      expect(await decryptRow(bk, { id: String(row.id), payload: String(row.payload) })).not.toBeNull();
    }
  });

  it('replaceBackup that fails before it changes anything leaves backup on', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    server.failNext('logs', 'delete', { status: 503 });

    await expect(replaceBackup({ email: EMAIL, password: 'replacement password' })).rejects.toMatchObject({
      kind: 'unavailable',
    });

    expect(useBackupStore.getState()).toMatchObject({ enabled: true, status: 'idle' });
  });

  it('replaceBackup deletes the logs rows before it writes new key material, and the next sync uploads every day', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    putLog('2026-11-03', '2026-11-03T10:00:00.000Z');
    putLog('2026-11-04', '2026-11-04T10:00:00.000Z');
    await syncNow('manual');
    expect(server.logRows()).toHaveLength(2);
    const oldBk = await bkHex();
    server.ops.length = 0;

    const result = ready(await replaceBackup({ email: EMAIL, password: 'replacement password' }));

    const order = server.ops.map((o) => `${o.table}:${o.op}`);
    expect(order.indexOf('logs:delete')).toBeGreaterThanOrEqual(0);
    expect(order.indexOf('logs:delete')).toBeLessThan(order.indexOf('key_material:insert'));
    expect(result.kind).toBe('ready');
    expect(keyRows()[0].recovery_wrapped_dek ?? null).toBeNull();
    expect(await bkHex()).not.toBe(oldBk);
    expect(server.logRows()).toHaveLength(2);
  });
});

describe('sign out and session loss', () => {
  it('signOutOfBackup removes BK, clears sync state, keeps email and logs, returns the pending count', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    putLog('2026-11-03', '2026-11-03T10:00:00.000Z');

    const pending = await signOutOfBackup();

    expect(pending).toBe(1);
    expect(mockKeychainRef.current.has(BK_ITEM)).toBe(false);
    expect(useBackupStore.getState()).toMatchObject({ enabled: false, email: NORMAL, cursor: null, synced: {} });
    expect(useLogStore.getState().logs['2026-11-03']).toBeDefined();
    expect(server.session).toBeNull();
  });

  it('a SIGNED_OUT the user did not start sets needsSignIn, keeps BK and keeps the logs', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    putLog('2026-11-03', '2026-11-03T10:00:00.000Z');
    const stop = startBackupWatch();

    server.session = null;
    server.emit('SIGNED_OUT');

    expect(useBackupStore.getState().status).toBe('needsSignIn');
    expect(await loadBackupKey()).not.toBeNull();
    expect(useLogStore.getState().logs['2026-11-03']).toBeDefined();
    stop();
  });

  it('a SIGNED_OUT the user started does not flag needsSignIn', async () => {
    await enableBackup({ email: EMAIL, password: PASSWORD });
    const stop = startBackupWatch();
    await signOutOfBackup();
    expect(useBackupStore.getState().status).toBe('idle');
    stop();
  });
});

describe('errors', () => {
  it('BackupError carries the classified kind', () => {
    expect(new BackupError('offline').kind).toBe('offline');
  });
});
