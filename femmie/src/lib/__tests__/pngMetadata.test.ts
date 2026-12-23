import { exifTags, pngChunks, pngMetadataFindings } from '../pngMetadata';

const hex = (h: string) => Uint8Array.from(h.match(/../g)!.map((b) => parseInt(b, 16)));
const ascii = (s: string) => Uint8Array.from([...s].map((c) => c.charCodeAt(0)));

/** The eXIf chunk iOS wrote into a rendered season card (measured in the spike, spec Privacy). */
const IOS_EXIF = hex(
  '4d4d002a000000080005011200030000000100010000011a0005000000010000004a011b0005000000010000005201280003000000010002000087690004000000010000005a00000000000000d800000001000000d8000000010003a00100030000000100010000a00200040000000100000438a0030004000000010000078000000000',
);

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  new DataView(out.buffer).setUint32(0, data.length);
  out.set(ascii(type), 4);
  out.set(data, 8); // The CRC stays zero: the parser does not check it.
  return out;
}
function png(...chunks: Uint8Array[]): Uint8Array {
  const sig = hex('89504e470d0a1a0a');
  const all = [sig, ...chunks, chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of all) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
/** A big-endian EXIF block with one IFD0 holding the given tags (value field zero). */
function exifWith(...tags: number[]): Uint8Array {
  const out = new Uint8Array(8 + 2 + tags.length * 12 + 4);
  const v = new DataView(out.buffer);
  out.set(ascii('MM'), 0);
  v.setUint16(2, 42);
  v.setUint32(4, 8);
  v.setUint16(8, tags.length);
  tags.forEach((t, i) => {
    v.setUint16(10 + i * 12, t);
    v.setUint16(12 + i * 12, 3);
    v.setUint32(14 + i * 12, 1);
  });
  return out;
}
const IHDR = chunk('IHDR', hex('00000438000007800806000000'));

describe('pngMetadataFindings: the real iOS output', () => {
  it('lists the chunks of a PNG in order', () => {
    expect(
      pngChunks(png(IHDR, chunk('sRGB', hex('00')), chunk('eXIf', IOS_EXIF), chunk('IDAT', hex('00')))).map(
        (c) => c.type,
      ),
    ).toEqual(['IHDR', 'sRGB', 'eXIf', 'IDAT', 'IEND']);
  });
  it('reads the tags of the eXIf chunk iOS writes: orientation, size, dpi, colour space only', () => {
    expect(exifTags(IOS_EXIF).sort((a, b) => a - b)).toEqual([
      0x0112, 0x011a, 0x011b, 0x0128, 0x8769, 0xa001, 0xa002, 0xa003,
    ]);
  });
  it('accepts a card with that eXIf chunk', () => {
    expect(
      pngMetadataFindings(
        png(
          IHDR,
          chunk('sRGB', hex('00')),
          chunk('eXIf', IOS_EXIF),
          chunk('pHYs', hex('000021380000213801')),
          chunk('IDAT', hex('00')),
        ),
      ),
    ).toEqual([]);
  });
});

describe('pngMetadataFindings: it would catch', () => {
  it.each(['tEXt', 'iTXt', 'zTXt', 'tIME'])('a %s chunk', (type) => {
    expect(pngMetadataFindings(png(IHDR, chunk(type, ascii('Creation Time\0 2026-12-10'))))).toEqual([`${type} chunk`]);
  });
  it.each([
    [0x0132, 'date and time'],
    [0x9003, 'date taken'],
    [0x010f, 'make'],
    [0x0110, 'model'],
    [0x0131, 'software'],
    [0x8825, 'GPS'],
  ])('EXIF tag 0x%s (%s)', (tag, what) => {
    const findings = pngMetadataFindings(png(IHDR, chunk('eXIf', exifWith(0x0112, tag))));
    expect(findings).toHaveLength(1);
    expect(findings[0]).toContain(what);
  });
  it('a date tag hidden in the Exif sub-IFD', () => {
    // IFD0 holds only the pointer (0x8769) to a second IFD at offset 26, which holds DateTimeOriginal.
    const out = new Uint8Array(8 + 2 + 12 + 4 + 2 + 12 + 4);
    const v = new DataView(out.buffer);
    out.set(ascii('MM'), 0);
    v.setUint16(2, 42);
    v.setUint32(4, 8);
    v.setUint16(8, 1);
    v.setUint16(10, 0x8769);
    v.setUint16(12, 4);
    v.setUint32(14, 1);
    v.setUint32(18, 26);
    v.setUint16(26, 1);
    v.setUint16(28, 0x9003);
    expect(pngMetadataFindings(png(IHDR, chunk('eXIf', out)))[0]).toContain('date taken');
  });
});

describe('pngMetadataFindings: bad input', () => {
  it('throws on something that is not a PNG', () => {
    expect(() => pngMetadataFindings(ascii('hello world, this is text'))).toThrow('not a PNG');
  });
  it('throws on a truncated chunk', () => {
    const whole = png(IHDR);
    expect(() => pngChunks(whole.subarray(0, whole.length - 5))).toThrow('truncated');
  });
});
