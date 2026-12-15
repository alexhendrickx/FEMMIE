const mockFiles = new Map<string, string>();

jest.mock('expo-file-system', () => ({ File: class {} }));

const mockShare = jest.fn();
const mockAvailable = jest.fn();
jest.mock('expo-sharing', () => ({
  isAvailableAsync: (...a: unknown[]) => mockAvailable(...a),
  shareAsync: (...a: unknown[]) => mockShare(...a),
}));
jest.mock('../appLockAuth', () => ({
  withAuthSuspended: async (fn: () => Promise<unknown>) => fn(),
}));

import { AppState, Platform } from 'react-native';
import type { File } from 'expo-file-system';
import { ANDROID_SHARE_GRACE_MS, shareCacheFile } from '../shareCacheFile';

const URI = 'file:///cache/x.txt';
let writeFails = false;
const file = {
  uri: URI,
  get exists() {
    return mockFiles.has(URI);
  },
  create: () => void mockFiles.set(URI, ''),
  write: (b: string) => {
    mockFiles.set(URI, b);
    if (writeFails) throw new Error('disk full');
  },
  delete: () => void mockFiles.delete(URI),
} as unknown as File;
const OPTS = { mimeType: 'text/plain', dialogTitle: 'Share' };

const realOS = Platform.OS;
beforeEach(() => {
  mockFiles.clear();
  writeFails = false;
  mockShare.mockReset().mockResolvedValue(undefined);
  mockAvailable.mockReset().mockResolvedValue(true);
});
afterEach(() => Object.defineProperty(Platform, 'OS', { value: realOS }));

it('writes, shares with the options, then deletes', async () => {
  let seen: string | undefined;
  mockShare.mockImplementation(async (uri: string) => void (seen = mockFiles.get(uri)));
  await shareCacheFile(file, 'hello', OPTS);
  expect(seen).toBe('hello');
  expect(mockShare).toHaveBeenCalledWith(URI, OPTS);
  expect(mockFiles.size).toBe(0);
});

it('deletes the file when the write fails', async () => {
  writeFails = true;
  await expect(shareCacheFile(file, 'x', OPTS)).rejects.toThrow('disk full');
  expect(mockShare).not.toHaveBeenCalled();
  expect(mockFiles.size).toBe(0);
});

it('deletes the file when sharing is unavailable', async () => {
  mockAvailable.mockResolvedValue(false);
  await expect(shareCacheFile(file, 'x', OPTS)).rejects.toThrow('sharing unavailable');
  expect(mockShare).not.toHaveBeenCalled();
  expect(mockFiles.size).toBe(0);
});

it('deletes the file when the share sheet rejects', async () => {
  mockShare.mockRejectedValue(new Error('x'));
  await expect(shareCacheFile(file, 'x', OPTS)).rejects.toThrow('x');
  expect(mockFiles.size).toBe(0);
});

describe('Android', () => {
  let listener: ((s: string) => void) | undefined;
  const remove = jest.fn();
  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    jest.useFakeTimers();
    listener = undefined;
    remove.mockClear();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
      listener = fn;
      return { remove };
    }) as never);
  });
  afterEach(() => {
    jest.advanceTimersByTime(ANDROID_SHARE_GRACE_MS); // drain any delete a test left pending
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
  it('keeps the file right after a successful share (the receiving app may still be reading it)', async () => {
    await shareCacheFile(file, 'x', OPTS);
    expect(mockFiles.size).toBe(1);
  });
  it('deletes the file when she comes back to Femmie (D-051)', async () => {
    await shareCacheFile(file, 'x', OPTS);
    listener?.('background');
    expect(mockFiles.size).toBe(1);
    listener?.('active');
    expect(mockFiles.size).toBe(0);
    expect(remove).toHaveBeenCalledTimes(1);
  });
  it('deletes the file after the grace period while Femmie stays open', async () => {
    await shareCacheFile(file, 'x', OPTS);
    jest.advanceTimersByTime(ANDROID_SHARE_GRACE_MS - 1);
    expect(mockFiles.size).toBe(1);
    jest.advanceTimersByTime(1);
    expect(mockFiles.size).toBe(0);
    expect(remove).toHaveBeenCalledTimes(1);
    listener?.('active');
    expect(remove).toHaveBeenCalledTimes(1);
  });
  it('a second share of the same path cancels the first delete, so it cannot remove the new file', async () => {
    await shareCacheFile(file, 'first', OPTS);
    jest.advanceTimersByTime(ANDROID_SHARE_GRACE_MS - 10);
    await shareCacheFile(file, 'second', OPTS);
    expect(remove).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(20);
    expect(mockFiles.get(URI)).toBe('second');
    jest.advanceTimersByTime(ANDROID_SHARE_GRACE_MS);
    expect(mockFiles.size).toBe(0);
  });
  it('still deletes the file when the share fails', async () => {
    mockShare.mockRejectedValue(new Error('x'));
    await expect(shareCacheFile(file, 'x', OPTS)).rejects.toThrow();
    expect(mockFiles.size).toBe(0);
  });
});
