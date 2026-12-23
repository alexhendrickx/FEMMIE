import * as fs from 'fs';
import * as path from 'path';
import { Platform } from 'react-native';
import { exportData } from '../dataExport';
import { deleteExportLeftovers } from '../exportCleanup';
import { useLogStore } from '../../store/logStore';
import { useAppLockStore } from '../../store/appLockStore';
import { File } from 'expo-file-system';
const mockFiles = new Map<string, string>();
const mockOps: string[] = [];
let mockCacheList: unknown[] = [];

jest.mock('expo-file-system', () => {
  class File {
    name: string;
    uri: string;
    constructor(dir: { uri: string } | string, name?: string) {
      this.name = name ?? String(dir).split('/').pop()!;
      this.uri = `file:///cache/${this.name}`;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    create() {
      mockOps.push('create');
      mockFiles.set(this.uri, '');
    }
    write(text: string) {
      mockOps.push('write');
      mockFiles.set(this.uri, text);
    }
    delete() {
      mockOps.push(`delete:${this.name}`);
      mockFiles.delete(this.uri);
    }
  }
  class Directory {
    exists = false;
    delete() {}
  }
  return { File, Directory, Paths: { cache: { uri: 'file:///cache/', list: () => mockCacheList } } };
});

const mockShare = jest.fn();
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: (...a: unknown[]) => mockShare(...a),
}));

const mockAuth = jest.fn();
jest.mock('../appLockAuth', () => ({
  authenticate: (...a: unknown[]) => mockAuth(...a),
  withAuthSuspended: async (fn: () => Promise<unknown>) => fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => {}),
    removeItem: jest.fn(async () => {}),
  },
}));
jest.mock('../secureStorage', () => ({
  encryptedStorage: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
  encryptedWritesSettled: async () => {},
}));

beforeEach(() => {
  mockFiles.clear();
  mockOps.length = 0;
  mockCacheList = [];
  mockShare.mockReset().mockResolvedValue(undefined);
  mockAuth.mockReset();
  useAppLockStore.setState({ enabled: false });
  useLogStore.setState({
    logs: {
      '2026-12-01': { date: '2026-12-01', cycleDay: 1, entries: [{ categoryId: 'cramps', value: 3 }], savedAt: 'x' },
    },
    tombstones: { '2026-11-01': 'y' },
    cycleLengthPref: 29,
  });
});

it('writes the file, shares it, then deletes it', async () => {
  let seen = '';
  mockShare.mockImplementation(async (uri: string) => void (seen = mockFiles.get(uri) ?? ''));
  await expect(exportData('json')).resolves.toBe('shared');
  expect(JSON.parse(seen).settings.cycleLengthPref).toBe(29);
  expect(seen).not.toContain('2026-11-01'); // tombstone
  expect(mockShare).toHaveBeenCalledWith(
    expect.stringMatching(/femmie-export-\d{4}-\d{2}-\d{2}\.json$/),
    expect.anything(),
  );
  expect(mockFiles.size).toBe(0);
  expect(mockOps.at(-1)).toMatch(/^delete:/);
});

it('keeps the shield suspended around the whole write-and-share', async () => {
  const spy = jest
    .spyOn(jest.requireMock<typeof import('../appLockAuth')>('../appLockAuth'), 'withAuthSuspended')
    .mockImplementation(async (fn: unknown) => {
      mockOps.push('suspend');
      return (fn as () => Promise<unknown>)();
    });
  await exportData('json');
  expect(mockOps.indexOf('suspend')).toBeGreaterThanOrEqual(0);
  expect(mockOps.indexOf('suspend')).toBeLessThan(mockOps.indexOf('create'));
  spy.mockRestore();
});

it('deletes leftovers from a crashed export first', async () => {
  mockCacheList = [new File('femmie-export-2026-01-01.json'), new File('other.txt')];
  await exportData('json');
  expect(mockOps).toContain('delete:femmie-export-2026-01-01.json');
  expect(mockOps).not.toContain('delete:other.txt');
});

describe('with the app lock on', () => {
  beforeEach(() => useAppLockStore.setState({ enabled: true }));
  it('a cancelled prompt builds no file and opens no share sheet', async () => {
    mockAuth.mockResolvedValue('cancelled');
    await expect(exportData('json')).resolves.toBe('cancelled');
    expect(mockOps).toEqual([]);
    expect(mockShare).not.toHaveBeenCalled();
  });
  it('a successful prompt exports', async () => {
    mockAuth.mockResolvedValue('success');
    await expect(exportData('json')).resolves.toBe('shared');
    expect(mockShare).toHaveBeenCalled();
  });
});

it('does not ask for the prompt when the lock is off', async () => {
  await exportData('json');
  expect(mockAuth).not.toHaveBeenCalled();
});

it('makes no network call and does not log', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../dataExport.ts'), 'utf8');
  expect(src).not.toMatch(/fetch\(|supabase|XMLHttpRequest|console\./);
});

describe('Android share sheet', () => {
  const realOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: realOS });
  });

  it('keeps the file after sharing (the receiving app may still be reading it)', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    await exportData('json');
    expect(mockFiles.size).toBe(1);
  });

  it('the next cleanup removes it', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    await exportData('json');
    mockCacheList = [...mockFiles.keys()].map((uri) => new File(uri.split('/').pop() as string));
    deleteExportLeftovers();
    expect(mockFiles.size).toBe(0);
  });
});
