import * as fs from 'fs';
import { useAppLockStore, useAppLockRead, APP_LOCK_KEY } from '../appLockStore';
const mockMem = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k: string) => mockMem.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void mockMem.set(k, v)),
    removeItem: jest.fn(async (k: string) => void mockMem.delete(k)),
  },
}));


describe('appLockStore', () => {
  it('is off by default', () => expect(useAppLockStore.getState().enabled).toBe(false));

  it('persists only { enabled } in plain AsyncStorage, never health data', async () => {
    useAppLockStore.getState().setEnabled(true);
    await Promise.resolve();
    const stored = JSON.parse(mockMem.get(APP_LOCK_KEY)!);
    expect(Object.keys(stored.state)).toEqual(['enabled']);
    expect(stored.state.enabled).toBe(true);
  });

  it('marks itself hydrated after reading storage, and reads the stored value', async () => {
    mockMem.set(APP_LOCK_KEY, JSON.stringify({ state: { enabled: true }, version: 0 }));
    await useAppLockStore.persist.rehydrate();
    expect(useAppLockRead.getState().hydrated).toBe(true);
    expect(useAppLockStore.getState().enabled).toBe(true);
  });

  it('keeps the setting out of the backup and the encrypted log store', () => {
    const log = fs.readFileSync(require.resolve('../logStore'), 'utf8');
    expect(log).not.toMatch(/appLock/i);
  });
});
