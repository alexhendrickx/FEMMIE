import { RECOVERY_CODE_BYTES, decodeRecoveryCode, encodeRecoveryCode } from '../recoveryCode';

const BYTES = Uint8Array.from({ length: RECOVERY_CODE_BYTES }, (_, i) => i);
const CODE = '000G-40R4-0M30-E209-185G-R38E';

describe('recovery code codec', () => {
  it('encodes bytes 00..0e to the pinned code', () => {
    expect(encodeRecoveryCode(BYTES)).toBe(CODE);
  });

  it('round-trips, in lower case, without dashes and with O, I, L typed for 0, 1, 1', () => {
    expect(Array.from(decodeRecoveryCode(CODE)!)).toEqual(Array.from(BYTES));
    expect(Array.from(decodeRecoveryCode(CODE.toLowerCase())!)).toEqual(Array.from(BYTES));
    expect(Array.from(decodeRecoveryCode(CODE.replace(/-/g, ' '))!)).toEqual(Array.from(BYTES));
    expect(Array.from(decodeRecoveryCode('OOOG-4OR4-OM3O-E2O9-I85G-R38E')!)).toEqual(Array.from(BYTES));
    expect(Array.from(decodeRecoveryCode('000G-40R4-0M30-E209-L85G-R38E')!)).toEqual(Array.from(BYTES));
  });

  it('returns null for a 23-character input and for characters outside the alphabet', () => {
    expect(decodeRecoveryCode('000G-40R4-0M30-E209-185G-R38')).toBeNull();
    expect(decodeRecoveryCode('000G-40R4-0M30-E209-185G-R38U')).toBeNull();
    expect(decodeRecoveryCode('')).toBeNull();
  });

  it('rejects the wrong byte count', () => {
    expect(() => encodeRecoveryCode(new Uint8Array(14))).toThrow();
  });
});
