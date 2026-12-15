import * as fs from 'fs';
import * as path from 'path';
import { concatBytes, fromBase64, toBase64, toBase64Url, utf8Decode, utf8Encode } from '../bytes';

const rnd = (n: number) => Uint8Array.from(Array.from({ length: n }, () => Math.floor(Math.random() * 256)));

describe('bytes vs Node Buffer', () => {
  it('toBase64 / fromBase64 / toBase64Url match Buffer for lengths 0..300', () => {
    for (let n = 0; n <= 300; n++) {
      for (let rep = 0; rep < 3; rep++) {
        const b = rnd(n);
        const std = Buffer.from(b).toString('base64');
        expect(toBase64(b)).toBe(std);
        expect(Array.from(fromBase64(std))).toEqual(Array.from(b));
        expect(toBase64Url(b)).toBe(std.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''));
        expect(Array.from(fromBase64(toBase64Url(b)))).toEqual(Array.from(b));
      }
    }
  });

  it('fromBase64 is as lenient as Buffer on odd input', () => {
    const cases = [
      '',
      '=',
      'AA',
      'AAA',
      'AAAA',
      'QQ==',
      'QQ',
      'Q',
      'QU JD',
      'QUJD\n',
      'QUJD=QUJD',
      '@@@@',
      '-_-_',
      '€QUJD',
      'QUJDRA',
    ];
    for (const c of cases) {
      expect(Array.from(fromBase64(c))).toEqual(Array.from(Buffer.from(c, 'base64')));
    }
  });

  it('fromBase64 returns a tight, fresh buffer', () => {
    const out = fromBase64('QUJDRA==');
    expect(out.byteOffset).toBe(0);
    expect(out.buffer.byteLength).toBe(out.length);
  });

  it('concatBytes joins in order', () => {
    expect(Array.from(concatBytes(Uint8Array.of(1), new Uint8Array(0), Uint8Array.of(2, 3)))).toEqual([1, 2, 3]);
    expect(concatBytes().length).toBe(0);
  });

  it('UTF-8 matches Buffer and round-trips non-ASCII', () => {
    const samples = ['', 'plain', 'é', 'ß', 'straße café', '😀', 'a😀b🩸é', '日本語', '\u0000\u007f\u0080߿ࠀ￿'];
    for (const s of samples) {
      expect(Array.from(utf8Encode(s))).toEqual(Array.from(Buffer.from(s, 'utf8')));
      expect(utf8Decode(utf8Encode(s))).toBe(s);
    }
  });

  it('UTF-8 handles malformed input like Buffer', () => {
    expect(utf8Decode(Uint8Array.of(0x61, 0xff, 0xc3, 0x28, 0xe2, 0x82, 0xf0, 0x9f, 0x98))).toBe(
      Buffer.from([0x61, 0xff, 0xc3, 0x28, 0xe2, 0x82, 0xf0, 0x9f, 0x98]).toString(),
    );
    for (let i = 0; i < 2000; i++) {
      const b = rnd(Math.floor(Math.random() * 12));
      expect(utf8Decode(b)).toBe(Buffer.from(b).toString());
    }
    expect(Array.from(utf8Encode('\ud800x'))).toEqual(Array.from(Buffer.from('\ud800x')));
  });
});

describe('Hermes safety guard', () => {
  it('no Buffer usage in src outside __tests__', () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
          if (e.name !== '__tests__') walk(p);
        } else if (/\.(ts|tsx|js|jsx)$/.test(e.name)) {
          fs.readFileSync(p, 'utf8')
            .split('\n')
            .forEach((line, i) => {
              if (/\bBuffer\./.test(line)) hits.push(`${p}:${i + 1}`);
            });
        }
      }
    };
    walk(path.resolve(__dirname, '../..'));
    expect(hits).toEqual([]);
  });
});
