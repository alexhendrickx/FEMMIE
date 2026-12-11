/**
 * Reads the chunk list of a PNG and says what personal metadata it carries. Used by the season card's
 * byte test (specs/season-card.md, Privacy): the shared image may hold no text chunk and no EXIF date,
 * GPS, make, model or software tag. iOS writes a small `eXIf` chunk of its own (orientation, pixel
 * size, dpi), which is allowed. Pure: bytes in, findings out.
 */

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Text chunks hold free text; `tIME` holds a date. None may appear. */
const FORBIDDEN_CHUNKS = ['tEXt', 'iTXt', 'zTXt', 'tIME'];

/** TIFF tags that name a date, a place, a device, a person or software. */
const FORBIDDEN_TAGS: Record<number, string> = {
  0x010f: 'make',
  0x0110: 'model',
  0x0131: 'software',
  0x0132: 'date and time',
  0x013b: 'artist',
  0x8298: 'copyright',
  0x8825: 'GPS',
  0x9003: 'date taken',
  0x9004: 'date digitized',
  0x9010: 'time offset',
  0x9011: 'time offset',
  0x9012: 'time offset',
  0x9286: 'user comment',
  0xa430: 'owner',
  0xa431: 'serial number',
  0xa432: 'lens info',
  0xa433: 'lens make',
  0xa434: 'lens model',
  0xa435: 'lens serial number',
};
const EXIF_IFD_POINTER = 0x8769;
const MAX_IFDS = 8;

export interface PngChunk {
  type: string;
  data: Uint8Array;
}

/** @throws when the bytes are not a well-formed PNG chunk list. */
export function pngChunks(bytes: Uint8Array): PngChunk[] {
  if (bytes.length < 8 || SIGNATURE.some((b, i) => bytes[i] !== b)) throw new Error('not a PNG');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: PngChunk[] = [];
  let at = 8;
  while (at < bytes.length) {
    if (at + 12 > bytes.length) throw new Error('truncated PNG chunk');
    const length = view.getUint32(at);
    const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
    if (at + 12 + length > bytes.length) throw new Error('truncated PNG chunk');
    chunks.push({ type, data: bytes.subarray(at + 8, at + 8 + length) });
    at += 12 + length;
    if (type === 'IEND') break;
  }
  return chunks;
}

/** Tag numbers found in an `eXIf` chunk (TIFF header, IFD0 and the Exif sub-IFD). */
export function exifTags(data: Uint8Array): number[] {
  if (data.length < 8) throw new Error('truncated EXIF');
  const little = data[0] === 0x49 && data[1] === 0x49;
  if (!little && !(data[0] === 0x4d && data[1] === 0x4d)) throw new Error('bad EXIF byte order');
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const u16 = (o: number) => view.getUint16(o, little);
  const u32 = (o: number) => view.getUint32(o, little);

  const tags: number[] = [];
  const queue = [u32(4)];
  const seen = new Set<number>();
  while (queue.length > 0 && seen.size < MAX_IFDS) {
    const at = queue.shift() as number;
    if (seen.has(at)) continue;
    seen.add(at);
    if (at + 2 > data.length) throw new Error('EXIF IFD out of range');
    const count = u16(at);
    if (at + 2 + count * 12 > data.length) throw new Error('EXIF IFD out of range');
    for (let i = 0; i < count; i++) {
      const entry = at + 2 + i * 12;
      const tag = u16(entry);
      tags.push(tag);
      if (tag === EXIF_IFD_POINTER) queue.push(u32(entry + 8));
    }
  }
  return tags;
}

/** What is wrong with this PNG for sharing. An empty list means it carries nothing personal. */
export function pngMetadataFindings(bytes: Uint8Array): string[] {
  const findings: string[] = [];
  for (const chunk of pngChunks(bytes)) {
    if (FORBIDDEN_CHUNKS.includes(chunk.type)) findings.push(`${chunk.type} chunk`);
    if (chunk.type === 'eXIf') {
      for (const tag of exifTags(chunk.data)) {
        const what = FORBIDDEN_TAGS[tag];
        if (what) findings.push(`EXIF ${what} (0x${tag.toString(16).padStart(4, '0')})`);
      }
    }
  }
  return findings;
}
