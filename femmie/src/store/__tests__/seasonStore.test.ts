/**
 * The season store: a garbage value is dropped, the season is only ever written encrypted, and the
 * store always reports loaded. Mocks mirror src/store/__tests__/logStore.test.ts.
 */
const mockMem = new Map<string, string>();
const mockGetItem = jest.fn(async (k: string) => mockMem.get(k) ?? null);

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: (k: string) => mockGetItem(k),
    setItem: jest.fn(async (k: string, v: string) => void mockMem.set(k, v)),
    removeItem: jest.fn(async (k: string) => void mockMem.delete(k)),
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => {}),
  deleteItemAsync: jest.fn(async () => {}),
}));

import { SEASON_STORE_KEY, useSeasonStore } from '../seasonStore';

async function flushPersist(): Promise<void> {
  for (let i = 0; i < 20 && !mockMem.has(SEASON_STORE_KEY); i++) {
    await new Promise((r) => setTimeout(r, 0));
  }
}

beforeEach(() => {
  mockMem.clear();
  mockGetItem.mockClear();
  useSeasonStore.setState({ seen: null, hydrated: false });
});

it('a garbage stored value becomes seen: null', async () => {
  mockMem.set(SEASON_STORE_KEY, JSON.stringify({ state: { seen: 'monsoon' }, version: 0 }));
  await useSeasonStore.persist.rehydrate();
  expect(useSeasonStore.getState().seen).toBeNull();
  expect(useSeasonStore.getState().hydrated).toBe(true);
});

it('a valid stored value is kept', async () => {
  mockMem.set(SEASON_STORE_KEY, JSON.stringify({ state: { seen: 'autumn' }, version: 0 }));
  await useSeasonStore.persist.rehydrate();
  expect(useSeasonStore.getState().seen).toBe('autumn');
});

it('the season is written only as an encrypted envelope', async () => {
  useSeasonStore.getState().markSeen('winter');
  await flushPersist();
  const onDisk = mockMem.get(SEASON_STORE_KEY)!;
  expect(onDisk).toBeDefined();
  expect(onDisk).not.toContain('winter');
  expect(typeof JSON.parse(onDisk).ciphertext).toBe('string');
});

it('hydrated becomes true even when the read fails', async () => {
  mockGetItem.mockRejectedValueOnce(new Error('disk'));
  await useSeasonStore.persist.rehydrate();
  expect(useSeasonStore.getState().hydrated).toBe(true);
  expect(useSeasonStore.getState().seen).toBeNull();
});
