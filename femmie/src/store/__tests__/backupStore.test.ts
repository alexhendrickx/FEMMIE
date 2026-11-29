/**
 * The backup store holds the email address and the dates of logged days, so it must
 * reach AsyncStorage encrypted. Mocks mirror healthStore.test.ts.
 */
const mockMem = new Map<string, string>();

// Real libsodium (WASM), so "encrypted" means encrypted and not the dev base64 fallback.
jest.mock('react-native-libsodium', () => require('libsodium-wrappers-sumo'));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockMem.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void mockMem.set(k, v)),
    removeItem: jest.fn(async (k: string) => void mockMem.delete(k)),
  },
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

import sodium from 'libsodium-wrappers-sumo';
import { useBackupStore, migrateBackupState } from '../backupStore';
import { encryptedWritesSettled } from '../../services/secureStorage';

beforeAll(async () => {
  await sodium.ready;
});

beforeEach(() => {
  mockMem.clear();
  useBackupStore.getState().reset();
});

it('writes an encrypted envelope with no readable email or date', async () => {
  useBackupStore.getState().patch({
    enabled: true,
    email: 'someone@example.com',
    synced: { '2026-11-03': '2026-11-03T10:00:00.000Z' },
  });
  await encryptedWritesSettled();

  const onDisk = mockMem.get('femmie-backup')!;
  expect(onDisk).toBeDefined();
  expect(onDisk).not.toContain('someone@example.com');
  expect(onDisk).not.toContain('2026-11-03');
  const envelope = JSON.parse(onDisk);
  expect(typeof envelope.ciphertext).toBe('string');
  expect(typeof envelope.nonce).toBe('string');
  expect(envelope.nonce).not.toBe('PLAINTEXT_FALLBACK');
  expect(Buffer.from(envelope.ciphertext, 'base64').toString('latin1')).not.toContain('someone@example.com');
});

it('never persists the runtime status, progress or unreadable count', async () => {
  useBackupStore.getState().patch({ status: 'offline', progress: { done: 1, total: 2 }, unreadable: 3 });
  await encryptedWritesSettled();
  const partial = useBackupStore.persist.getOptions().partialize!(useBackupStore.getState());
  expect(partial).not.toHaveProperty('status');
  expect(partial).not.toHaveProperty('progress');
  expect(partial).not.toHaveProperty('unreadable');
});

it('persists a queued re-wrap, so a restart still owes the write', () => {
  const pendingRewrap = { keyId: 'k', wrappedDek: 'w', salt: 's', kdfParams: { v: 2 } };
  useBackupStore.getState().patch({ pendingRewrap });
  const partial = useBackupStore.persist.getOptions().partialize!(useBackupStore.getState());
  expect(partial).toMatchObject({ pendingRewrap });
  expect(migrateBackupState({ enabled: true })).toMatchObject({ pendingRewrap: null });
});

it('fills defaults for a missing blob and keeps what was stored', () => {
  expect(migrateBackupState(undefined)).toMatchObject({ enabled: false, email: null, synced: {}, cursor: null });
  expect(migrateBackupState({ enabled: true, email: 'a@b.co' })).toMatchObject({ enabled: true, email: 'a@b.co', synced: {} });
});

it('reset returns to the factory state', () => {
  useBackupStore.getState().patch({ enabled: true, email: 'a@b.co', status: 'offline' });
  useBackupStore.getState().reset();
  expect(useBackupStore.getState()).toMatchObject({ enabled: false, email: null, status: 'idle' });
});
