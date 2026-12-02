/**
 * Recovery code codec: 15 random bytes (120 bits) as 24 Crockford base32
 * characters in six dash-separated groups. Pure, no random source: the caller
 * supplies the bytes.
 */
export const RECOVERY_CODE_BYTES = 15;

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_CHARS = 24;
const GROUP = 4;

export function encodeRecoveryCode(bytes: Uint8Array): string {
  if (bytes.length !== RECOVERY_CODE_BYTES) {
    throw new Error(`Recovery code needs ${RECOVERY_CODE_BYTES} bytes`);
  }
  let bits = 0;
  let acc = 0;
  let out = '';
  for (const byte of bytes) {
    acc = (acc << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(acc >> (bits - 5)) & 31];
      bits -= 5;
    }
    acc &= (1 << bits) - 1;
  }
  const groups: string[] = [];
  for (let i = 0; i < out.length; i += GROUP) groups.push(out.slice(i, i + GROUP));
  return groups.join('-');
}

/**
 * Reads what a person types: case, spaces and dashes are ignored, and O reads as 0,
 * I and L as 1. Returns null unless the result is exactly 24 valid characters.
 */
export function decodeRecoveryCode(input: string): Uint8Array | null {
  const cleaned = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (cleaned.length !== CODE_CHARS) return null;

  const bytes = new Uint8Array(RECOVERY_CODE_BYTES);
  let bits = 0;
  let acc = 0;
  let index = 0;
  for (const ch of cleaned) {
    const value = ALPHABET.indexOf(ch);
    if (value < 0) return null;
    acc = (acc << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bytes[index++] = (acc >> (bits - 8)) & 255;
      bits -= 8;
    }
    acc &= (1 << bits) - 1;
  }
  return bytes;
}
