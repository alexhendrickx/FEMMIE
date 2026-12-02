import { isEmailShape, normalizeEmail, validateBackupCredentials } from '../backupInput';

const ok = { email: 'a@b.co', password: 'longenough1', repeat: 'longenough1' };

describe('validateBackupCredentials', () => {
  it('accepts valid input', () => {
    expect(validateBackupCredentials(ok)).toBeNull();
  });

  it('reports the first problem in the order of the form', () => {
    expect(validateBackupCredentials({ ...ok, email: 'nope' })).toBe('invalidEmail');
    expect(validateBackupCredentials({ ...ok, password: 'short', repeat: 'short' })).toBe('passwordTooShort');
    expect(validateBackupCredentials({ ...ok, repeat: 'different11' })).toBe('passwordMismatch');
    expect(
      validateBackupCredentials({
        email: 'Long.Enough@x.io',
        password: 'long.enough@x.io',
        repeat: 'long.enough@x.io',
      }),
    ).toBe('passwordIsEmail');
  });

  it('normalizes the email the KDF salt depends on', () => {
    expect(normalizeEmail(' Test@Example.com ')).toBe('test@example.com');
  });
});

describe('isEmailShape', () => {
  it('reads the email the way sign-in will send it', () => {
    expect(isEmailShape('  Sam@Example.COM ')).toBe(true);
    for (const bad of ['', 'sam', 'sam@', 'sam@example', 'a b@c.co']) expect(isEmailShape(bad)).toBe(false);
  });
});
