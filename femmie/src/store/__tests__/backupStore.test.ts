/**
 * The backup store holds the email address and the dates of logged days, so it must
 * reach AsyncStorage encrypted. Mocks mirror healthStore.test.ts.
 */
import { ready } from 'libsodium-wrappers-sumo';
import { useBackupStore, migrateBackupState, recordBackupConsent } from '../backupStore';
import { encryptedWritesSettled } from '../../services/secureStorage';
const mockMem = new Map<string, string>();

// Real libsodium (WASM), so "encrypted" means encrypted and not the dev base64 fallback.
jest.mock('react-native-libsodium', () => jest.requireActual('libsodium-wrappers-sumo'));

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

beforeAll(async () => {
  await ready;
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

it('keeps the consent record local and encrypted, and reset clears it', async () => {
  const consent = { givenAt: '2026-11-29T10:15:00.000Z', policyVersion: '2026-11-29' };
  useBackupStore.getState().patch({ consent });
  await encryptedWritesSettled();
  expect(mockMem.get('femmie-backup')).not.toContain('2026-11-29');
  expect(useBackupStore.persist.getOptions().partialize!(useBackupStore.getState())).toMatchObject({ consent });
  useBackupStore.getState().reset();
  expect(useBackupStore.getState().consent).toBeNull();
});

it('migrates a blob without consent, or with a malformed one, to null', () => {
  expect(migrateBackupState({ enabled: true })).toMatchObject({ consent: null });
  expect(migrateBackupState({ consent: { givenAt: 'nope', policyVersion: 'x' } })).toMatchObject({ consent: null });
  const consent = { givenAt: '2026-11-29T10:15:00.000Z', policyVersion: '2026-11-29' };
  expect(migrateBackupState({ consent })).toMatchObject({ consent });
});

it('fills defaults for a missing blob and keeps what was stored', () => {
  expect(migrateBackupState(undefined)).toMatchObject({ enabled: false, email: null, synced: {}, cursor: null });
  expect(migrateBackupState({ enabled: true, email: 'a@b.co' })).toMatchObject({
    enabled: true,
    email: 'a@b.co',
    synced: {},
  });
});

it('reset returns to the factory state', () => {
  useBackupStore.getState().patch({ enabled: true, email: 'a@b.co', status: 'offline' });
  useBackupStore.getState().reset();
  expect(useBackupStore.getState()).toMatchObject({ enabled: false, email: null, status: 'idle' });
});

describe('recordBackupConsent', () => {
  const earlier = { givenAt: '2026-01-01T00:00:00.000Z', policyVersion: '2025-01-01' };

  it('writes a record with the current policy version', () => {
    recordBackupConsent();
    expect(useBackupStore.getState().consent).toMatchObject({ policyVersion: '2026-11-29' });
  });

  it('undo after a failure with backup off restores the earlier record', () => {
    useBackupStore.getState().patch({ consent: earlier });
    const undo = recordBackupConsent();
    undo();
    expect(useBackupStore.getState().consent).toEqual(earlier);
  });

  it('undo with no earlier record leaves none', () => {
    recordBackupConsent()();
    expect(useBackupStore.getState().consent).toBeNull();
  });

  it('a failure after backup went on keeps the new record', () => {
    const undo = recordBackupConsent();
    useBackupStore.getState().patch({ enabled: true });
    undo();
    expect(useBackupStore.getState().consent).not.toBeNull();
  });
});
