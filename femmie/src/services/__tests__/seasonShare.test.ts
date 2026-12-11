const mockFiles = new Map<string, Uint8Array>();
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
      mockFiles.set(this.uri, new Uint8Array(0));
    }
    write(bytes: Uint8Array) {
      mockOps.push('write');
      mockFiles.set(this.uri, bytes);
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
const mockAvailable = jest.fn();
jest.mock('expo-sharing', () => ({
  isAvailableAsync: (...a: unknown[]) => mockAvailable(...a),
  shareAsync: (...a: unknown[]) => mockShare(...a),
}));
jest.mock('../appLockAuth', () => ({
  authenticate: jest.fn(),
  withAuthSuspended: async (fn: () => Promise<unknown>) => fn(),
}));

import { Platform } from 'react-native';
import { toBase64 } from '../../lib/bytes';
import { deleteExportLeftovers } from '../exportCleanup';
import { captureSvgPng, shareRecapImage, shareSeasonImage } from '../seasonShare';

const hex = (h: string) => Uint8Array.from(h.match(/../g)!.map((b) => parseInt(b, 16)));
const ascii = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  new DataView(out.buffer).setUint32(0, data.length);
  out.set(ascii(type), 4);
  out.set(data, 8);
  return out;
}
function png(...chunks: Uint8Array[]): Uint8Array {
  const all = [hex('89504e470d0a1a0a'), ...chunks, chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of all) { out.set(c, at); at += c.length; }
  return out;
}
const CLEAN = png(chunk('IHDR', hex('00000438000007800806000000')), chunk('sRGB', hex('00')), chunk('IDAT', hex('00')));
const DATED = png(chunk('IHDR', hex('00000438000007800806000000')), chunk('tEXt', ascii('Creation Time\x002026-12-10')));

const realFetch = global.fetch;
const realXhr = global.XMLHttpRequest;
beforeEach(() => {
  mockFiles.clear();
  mockOps.length = 0;
  mockCacheList = [];
  mockShare.mockReset().mockResolvedValue(undefined);
  mockAvailable.mockReset().mockResolvedValue(true);
  // AC 6: the image is made and shared with no network request.
  global.fetch = jest.fn(() => { throw new Error('network'); }) as unknown as typeof fetch;
  global.XMLHttpRequest = jest.fn(() => { throw new Error('network'); }) as unknown as typeof XMLHttpRequest;
});
afterEach(() => {
  global.fetch = realFetch;
  global.XMLHttpRequest = realXhr;
});

it('writes the image under a fixed name, shares it as a PNG, then deletes it', async () => {
  let seen: Uint8Array | undefined;
  mockShare.mockImplementation(async (uri: string) => void (seen = mockFiles.get(uri)));
  await expect(shareSeasonImage(toBase64(CLEAN))).resolves.toBe('shared');
  expect(Array.from(seen!)).toEqual(Array.from(CLEAN));
  expect(mockShare).toHaveBeenCalledWith('file:///cache/femmie-season.png', expect.objectContaining({ mimeType: 'image/png' }));
  expect(mockFiles.size).toBe(0);
  expect(mockOps.at(-1)).toBe('delete:femmie-season.png');
});

it('refuses an image that carries a text chunk: nothing is written or shared', async () => {
  await expect(shareSeasonImage(toBase64(DATED))).rejects.toThrow('refused');
  expect(mockOps).toEqual([]);
  expect(mockShare).not.toHaveBeenCalled();
});

it('refuses an empty image', async () => {
  await expect(shareSeasonImage('')).rejects.toThrow('refused');
  expect(mockOps).toEqual([]);
});

it('removes a card left in the cache by a killed app, and nothing else', async () => {
  const { File } = require('expo-file-system');
  mockCacheList = [new File('femmie-season.png'), new File('other.png')];
  deleteExportLeftovers();
  expect(mockOps).toContain('delete:femmie-season.png');
  expect(mockOps).not.toContain('delete:other.png');
});

describe('the yearly recap image', () => {
  it('goes the same path under its own fixed name, then is deleted', async () => {
    await expect(shareRecapImage(toBase64(CLEAN))).resolves.toBe('shared');
    expect(mockShare).toHaveBeenCalledWith('file:///cache/femmie-recap.png', expect.objectContaining({ mimeType: 'image/png', dialogTitle: 'Share your year' }));
    expect(mockFiles.size).toBe(0);
    expect(mockOps.at(-1)).toBe('delete:femmie-recap.png');
  });
  it('is refused with a text chunk, nothing written, and never touches the network', async () => {
    await expect(shareRecapImage(toBase64(DATED))).rejects.toThrow('refused');
    expect(mockOps).toEqual([]);
    expect(mockShare).not.toHaveBeenCalled();
  });
  it('is removed from the cache by cleanup, a killed app included', () => {
    const { File } = require('expo-file-system');
    mockCacheList = [new File('femmie-recap.png'), new File('other.png')];
    deleteExportLeftovers();
    expect(mockOps).toContain('delete:femmie-recap.png');
    expect(mockOps).not.toContain('delete:other.png');
  });
});

describe('Android', () => {
  const realOS = Platform.OS;
  afterEach(() => Object.defineProperty(Platform, 'OS', { value: realOS }));
  it('keeps the file after sharing; the next cleanup removes it', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    await shareSeasonImage(toBase64(CLEAN));
    expect(mockFiles.size).toBe(1);
    const { File } = require('expo-file-system');
    mockCacheList = [new File('femmie-season.png')];
    deleteExportLeftovers();
    expect(mockFiles.size).toBe(0);
  });
});

describe('captureSvgPng', () => {
  afterEach(() => jest.useRealTimers());

  it('resolves with the base64 the source hands back', async () => {
    await expect(captureSvgPng({ toDataURL: (cb) => cb('abc') })).resolves.toBe('abc');
  });
  it('rejects a null source', async () => {
    await expect(captureSvgPng(null)).rejects.toThrow('card not ready');
  });
  it('rejects a hung source after 10 s', async () => {
    jest.useFakeTimers();
    const result = captureSvgPng({ toDataURL: () => {} });
    const assertion = expect(result).rejects.toThrow('card timed out');
    jest.advanceTimersByTime(9999);
    await Promise.resolve();
    jest.advanceTimersByTime(1);
    await assertion;
  });
  it('rejects a throwing source', async () => {
    const source = { toDataURL: () => { throw new Error('native'); } };
    await expect(captureSvgPng(source)).rejects.toThrow('native');
  });
});
