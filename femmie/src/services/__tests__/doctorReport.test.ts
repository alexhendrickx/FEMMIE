import * as fs from 'fs';
import * as path from 'path';
import { Platform } from 'react-native';
import { createDoctorReport } from '../doctorReport';
import { deleteExportLeftovers } from '../exportCleanup';
import { useLogStore } from '../../store/logStore';
import { useAppLockStore } from '../../store/appLockStore';
import { toBase64 } from '../../lib/bytes';
import { File } from 'expo-file-system';
const mockFiles = new Map<string, string>();
const mockOps: string[] = [];
let mockCacheList: unknown[] = [];
let mockPrintDirExists = false;

jest.mock('expo-file-system', () => {
  class File {
    name: string;
    uri: string;
    constructor(dir: { uri: string } | string, name?: string) {
      this.name = name ?? String(dir).split('/').pop()!;
      this.uri = typeof dir === 'string' && dir.startsWith('file://') ? dir : `file:///cache/${this.name}`;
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
    get exists() {
      return mockPrintDirExists;
    }
    delete() {
      mockOps.push('deleteDir:Print');
      mockPrintDirExists = false;
    }
  }
  return { File, Directory, Paths: { cache: { uri: 'file:///cache/', list: () => mockCacheList } } };
});

const mockPrint = jest.fn();
jest.mock('expo-print', () => ({ printToFileAsync: (...a: unknown[]) => mockPrint(...a) }));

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

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
const PRINTED_URI = 'file:///cache/Print/abc.pdf';

beforeEach(() => {
  mockFiles.clear();
  mockOps.length = 0;
  mockCacheList = [];
  mockPrintDirExists = false;
  mockShare.mockReset().mockResolvedValue(undefined);
  mockAuth.mockReset();
  mockPrint.mockReset().mockImplementation(async () => {
    mockOps.push('print');
    mockFiles.set(PRINTED_URI, 'pdf');
    return { uri: PRINTED_URI, base64: toBase64(PDF), numberOfPages: 1 };
  });
  useAppLockStore.setState({ enabled: false });
  useLogStore.setState({
    logs: {
      '2026-12-01': {
        date: '2026-12-01',
        cycleDay: 1,
        entries: [{ categoryId: 'menstrual_flow', value: 'light' }],
        savedAt: 'x',
      },
    },
    tombstones: { '2026-11-01': 'y' },
    cycleLengthPref: 29,
  });
});

it('prints A4 from HTML, writes the named PDF to the cache, shares it, then deletes it and the print file', async () => {
  let seen: unknown;
  mockShare.mockImplementation(async (uri: string) => void (seen = mockFiles.get(uri)));
  await expect(createDoctorReport('6m')).resolves.toBe('shared');
  expect(mockPrint).toHaveBeenCalledWith(
    expect.objectContaining({ width: 595, height: 842, base64: true, html: expect.stringContaining('Cycle report') }),
  );
  expect(Array.from(seen as Uint8Array)).toEqual(Array.from(PDF));
  expect(mockShare).toHaveBeenCalledWith(
    expect.stringMatching(/^file:\/\/\/cache\/femmie-report-\d{4}-\d{2}-\d{2}\.pdf$/),
    expect.objectContaining({ mimeType: 'application/pdf' }),
  );
  expect(mockFiles.size).toBe(0);
});

it('deletes the plaintext print file before the share sheet opens', async () => {
  let printFileThere: boolean | undefined;
  mockShare.mockImplementation(async () => void (printFileThere = mockFiles.has(PRINTED_URI)));
  await createDoctorReport('6m');
  expect(printFileThere).toBe(false);
  expect(mockOps.indexOf('delete:abc.pdf')).toBeLessThan(mockOps.indexOf('write'));
});

it('throws, shares nothing and leaves no print file when print returns no data', async () => {
  mockPrint.mockImplementation(async () => {
    mockFiles.set(PRINTED_URI, 'pdf');
    return { uri: PRINTED_URI, numberOfPages: 1 };
  });
  await expect(createDoctorReport('6m')).rejects.toThrow('print returned no data');
  expect(mockShare).not.toHaveBeenCalled();
  expect(mockFiles.size).toBe(0);
});

it('runs print and share inside one suspended-auth window', async () => {
  const spy = jest
    .spyOn(jest.requireMock<typeof import('../appLockAuth')>('../appLockAuth'), 'withAuthSuspended')
    .mockImplementation(async (fn: unknown) => {
      mockOps.push('suspend');
      return (fn as () => Promise<unknown>)();
    });
  await createDoctorReport('6m');
  expect(mockOps.indexOf('suspend')).toBeGreaterThanOrEqual(0);
  expect(mockOps.indexOf('suspend')).toBeLessThan(mockOps.indexOf('print'));
  spy.mockRestore();
});

it('cleanup removes the cache Print directory', () => {
  mockPrintDirExists = true;
  deleteExportLeftovers();
  expect(mockOps).toContain('deleteDir:Print');
  expect(mockPrintDirExists).toBe(false);
});

it('prints the report of the store, without tombstones', async () => {
  await createDoctorReport('6m');
  const { html } = mockPrint.mock.calls[0][0] as { html: string };
  expect(html).toContain('Period start');
  expect(html).not.toContain('2026-11-01');
});

it('deletes leftovers from a crashed report first, and nothing else', async () => {
  mockCacheList = [
    new File('femmie-report-2026-01-01.pdf'),
    new File('femmie-export-2026-01-01.json'),
    new File('other.txt'),
  ];
  await createDoctorReport('6m');
  expect(mockOps.indexOf('delete:femmie-report-2026-01-01.pdf')).toBeGreaterThanOrEqual(0);
  expect(mockOps).toContain('delete:femmie-export-2026-01-01.json');
  expect(mockOps).not.toContain('delete:other.txt');
  // The cleanup runs before anything is printed.
  expect(mockOps.indexOf('delete:femmie-report-2026-01-01.pdf')).toBeLessThan(mockOps.indexOf('print'));
});

it('cleans up the print file and the report when sharing fails, and throws', async () => {
  mockShare.mockRejectedValue(new Error('x'));
  await expect(createDoctorReport('6m')).rejects.toThrow();
  expect(mockFiles.size).toBe(0);
});

it('throws, and shares nothing, when printing fails', async () => {
  mockPrint.mockRejectedValue(new Error('no space'));
  await expect(createDoctorReport('6m')).rejects.toThrow();
  expect(mockShare).not.toHaveBeenCalled();
  expect(mockFiles.size).toBe(0);
});

describe('with the app lock on', () => {
  beforeEach(() => useAppLockStore.setState({ enabled: true }));
  it('a cancelled prompt prints nothing and opens no share sheet', async () => {
    mockAuth.mockResolvedValue('cancelled');
    await expect(createDoctorReport('6m')).resolves.toBe('cancelled');
    expect(mockPrint).not.toHaveBeenCalled();
    expect(mockShare).not.toHaveBeenCalled();
    expect(mockOps).toEqual([]);
  });
  it('a successful prompt creates the report', async () => {
    mockAuth.mockResolvedValue('success');
    await expect(createDoctorReport('6m')).resolves.toBe('shared');
    expect(mockShare).toHaveBeenCalled();
  });
});

it('does not ask for the prompt when the lock is off', async () => {
  await createDoctorReport('6m');
  expect(mockAuth).not.toHaveBeenCalled();
});

it('makes no network call, imports no Supabase and does not log', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../doctorReport.ts'), 'utf8');
  expect(src).not.toMatch(/fetch\(|supabase|XMLHttpRequest|console\.|analytics/i);
});

describe('Android share sheet', () => {
  const realOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: realOS });
  });

  it('keeps the report after sharing (the receiving app may still be reading it), but not the print file', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    await createDoctorReport('6m');
    expect([...mockFiles.keys()]).toEqual([expect.stringMatching(/femmie-report-/)]);
  });

  it('the next cleanup removes it', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    await createDoctorReport('6m');
    mockCacheList = [...mockFiles.keys()].map((uri) => new File(uri.split('/').pop() as string));
    deleteExportLeftovers();
    expect(mockFiles.size).toBe(0);
  });
});
