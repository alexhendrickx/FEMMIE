/**
 * Fail-safe reading of the app lock setting: an unreadable setting locks (it might have been on),
 * a missing one proceeds, and the gate is never left waiting.
 */
const mockGetItem = jest.fn<Promise<string | null>, [string]>();
const mockSetItem = jest.fn(async () => {});

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: (k: string) => mockGetItem(k),
    setItem: () => mockSetItem(),
    removeItem: jest.fn(async () => {}),
  },
}));

type Mod = typeof import('../appLockStore');

/** A fresh store per case: the persisted value is read once, when the module loads. */
async function load(getItem: () => Promise<string | null>): Promise<Mod> {
  jest.resetModules();
  mockGetItem.mockReset().mockImplementation(getItem);
  mockSetItem.mockClear();
  const mod = jest.requireActual('../appLockStore') as Mod;
  await new Promise((r) => setImmediate(r));
  return mod;
}

const stored = (enabled: unknown) => JSON.stringify({ state: { enabled }, version: 0 });

describe('reading the app lock setting', () => {
  it('no stored setting: settled, lock off, the app proceeds', async () => {
    const m = await load(async () => null);
    expect(m.useAppLockRead.getState()).toEqual({ hydrated: true, readFailed: false });
    expect(m.isLockOn()).toBe(false);
  });

  it('stored on: settled and locked', async () => {
    const m = await load(async () => stored(true));
    expect(m.useAppLockRead.getState()).toEqual({ hydrated: true, readFailed: false });
    expect(m.isLockOn()).toBe(true);
  });

  it.each([
    ['a storage error', () => Promise.reject(new Error('disk'))],
    ['corrupt JSON', async () => '{not json'],
    ['a value of the wrong shape', async () => stored('yes')],
  ])('%s: settled and locked, never skipped', async (_name, getItem) => {
    const m = await load(getItem as () => Promise<string | null>);
    expect(m.useAppLockRead.getState()).toEqual({ hydrated: true, readFailed: true });
    expect(m.isLockOn()).toBe(true);
  });

  it('a failed read does not overwrite the stored value with "off"', async () => {
    await load(() => Promise.reject(new Error('disk')));
    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it('storage that never answers: the timeout settles the read as failed, so the gate locks', async () => {
    const m = await load(() => new Promise<string | null>(() => {}));
    expect(m.useAppLockRead.getState().hydrated).toBe(false);
    m.settleAppLockReadTimeout();
    expect(m.useAppLockRead.getState()).toEqual({ hydrated: true, readFailed: true });
    expect(m.isLockOn()).toBe(true);
  });

  it('the timeout does nothing once the read has settled', async () => {
    const m = await load(async () => null);
    m.settleAppLockReadTimeout();
    expect(m.isLockOn()).toBe(false);
  });

  it('a new choice by the user replaces an unreadable setting', async () => {
    const m = await load(() => Promise.reject(new Error('disk')));
    m.useAppLockStore.getState().setEnabled(false);
    expect(m.isLockOn()).toBe(false);
  });
});
