/** Input rules for the "Turn on backup" form (S2). Pure. */
export const MIN_PASSWORD_LENGTH = 10;

export type BackupInputError =
  | 'invalidEmail'
  | 'passwordTooShort'
  | 'passwordMismatch'
  | 'passwordIsEmail';

/** The form the email is derived from: the KDF salt depends on it, so it must be stable. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmailShape(email: string): boolean {
  return EMAIL_SHAPE.test(normalizeEmail(email));
}

/** Returns the first problem in S2's order, or null when the input is fine. */
export function validateBackupCredentials(input: {
  email: string;
  password: string;
  repeat: string;
}): BackupInputError | null {
  const email = normalizeEmail(input.email);
  if (!isEmailShape(email)) return 'invalidEmail';
  if (input.password.length < MIN_PASSWORD_LENGTH) return 'passwordTooShort';
  if (input.password !== input.repeat) return 'passwordMismatch';
  if (normalizeEmail(input.password) === email) return 'passwordIsEmail';
  return null;
}
