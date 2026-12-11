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

import { Platform } from 'react-native';
import type { File } from 'expo-file-system';
import { shareCacheFile } from '../shareCacheFile';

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
  beforeEach(() => Object.defineProperty(Platform, 'OS', { value: 'android' }));
  it('keeps the file after a successful share', async () => {
    await shareCacheFile(file, 'x', OPTS);
    expect(mockFiles.size).toBe(1);
  });
  it('still deletes the file when the share fails', async () => {
    mockShare.mockRejectedValue(new Error('x'));
    await expect(shareCacheFile(file, 'x', OPTS)).rejects.toThrow();
    expect(mockFiles.size).toBe(0);
  });
});
