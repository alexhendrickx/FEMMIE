import * as status from '../backupStatus';
import {
  backupCardCopy,
  classifyBackupError,
  deriveCardState,
  formatLastBackup,
  type BackupCardState,
} from '../backupStatus';

describe('classifyBackupError', () => {
  it('maps a failed network request and an abort to offline', () => {
    expect(classifyBackupError(new TypeError('Network request failed'))).toBe('offline');
    expect(classifyBackupError({ name: 'AbortError', message: 'aborted' })).toBe('offline');
  });

  it('maps 5xx to unavailable', () => {
    for (const s of [500, 503, 540]) expect(classifyBackupError({ status: s })).toBe('unavailable');
  });

  it('maps 429, credentials and session errors', () => {
    expect(classifyBackupError({ status: 429 })).toBe('rateLimited');
    expect(classifyBackupError({ status: 400, code: 'invalid_credentials' })).toBe('wrongPassword');
    expect(classifyBackupError({ status: 401 })).toBe('needsSignIn');
    expect(classifyBackupError({ code: 'refresh_token_not_found' })).toBe('needsSignIn');
  });

  it('maps account errors', () => {
    expect(classifyBackupError({ status: 422, code: 'user_already_exists' })).toBe('emailTaken');
    expect(classifyBackupError({ code: 'email_not_confirmed' })).toBe('emailNotConfirmed');
  });

  it('gives unknown for anything else, such as a 400 from a check constraint', () => {
    expect(classifyBackupError({ status: 400, code: '23514', message: 'violates check' })).toBe('unknown');
    expect(classifyBackupError(null)).toBe('unknown');
    expect(classifyBackupError('x')).toBe('unknown');
  });
});

describe('formatLastBackup', () => {
  const now = new Date(2026, 10, 29, 12, 0);
  it('formats today, yesterday and older days in local time', () => {
    expect(formatLastBackup(new Date(2026, 10, 29, 21, 34).toISOString(), now)).toBe('today at 21:34');
    expect(formatLastBackup(new Date(2026, 10, 28, 21, 34).toISOString(), now)).toBe('yesterday at 21:34');
    expect(formatLastBackup(new Date(2026, 10, 26, 9, 5).toISOString(), now)).toBe('on 26 Nov');
    expect(formatLastBackup(null, now)).toBeNull();
    expect(formatLastBackup('garbage', now)).toBeNull();
  });
});

describe('backupCardCopy', () => {
  const at = new Date(2026, 10, 29, 9, 5).toISOString();
  const now = new Date(2026, 10, 29, 12, 0);
  const states: BackupCardState[] = [
    { kind: 'off' },
    { kind: 'signedOut', email: 'a@b.co' },
    { kind: 'noKey', email: 'a@b.co' },
    { kind: 'syncing', done: 1200, total: 3653 },
    { kind: 'upToDate', lastBackupAt: at },
    { kind: 'pending', pending: 3, lastBackupAt: at },
    { kind: 'offline' },
    { kind: 'unavailable', lastBackupAt: at },
    { kind: 'needsSignIn' },
    { kind: 'locked' },
  ];

  it('returns the S1 strings', () => {
    const titles = states.map((s) => backupCardCopy(s, now).title);
    expect(titles).toEqual([
      'Backup is off',
      'Signed out of backup',
      'Finish setting up backup',
      'Backing up…',
      'Backup is on',
      'Backup is on',
      'Waiting for a connection',
      'Backup is unavailable right now',
      'Sign in again to keep backing up',
      'Unlock your backup',
    ]);
    expect(backupCardCopy(states[3], now).body).toBe('1,200 of 3,653 days');
    expect(backupCardCopy(states[4], now).body).toBe('Last backed up today at 09:05.');
    expect(backupCardCopy(states[5], now).body).toBe(
      '3 days waiting to back up. Last backed up today at 09:05.',
    );
    expect(backupCardCopy({ kind: 'upToDate', lastBackupAt: null }, now).body).toBe('Not backed up yet.');
    expect(backupCardCopy(states[0], now).actions).toEqual(['Turn on backup', 'I already have a backup']);
  });

  it('says the logs are safe on this phone when offline or unavailable', () => {
    expect(backupCardCopy({ kind: 'offline' }, now).body).toContain('safe on this phone');
    expect(backupCardCopy(states[7], now).body).toContain('safe on this phone');
  });

  it('signed-out copy says the backup is still on the server and never claims phone-only', () => {
    const body = backupCardCopy(states[1], now).body;
    expect(body).toContain('still on our server');
    expect(body).not.toContain('only on this phone');
    expect(backupCardCopy(states[2], now).body.toLowerCase()).not.toContain('nothing is backed up');
  });
});

describe('deriveCardState', () => {
  const base = {
    enabled: true,
    email: 'a@b.co',
    hasSession: true,
    status: 'idle' as const,
    progress: null,
    lastBackupAt: null,
    pending: 0,
  };

  it('picks the card for each situation', () => {
    expect(deriveCardState({ ...base, enabled: false, email: null, hasSession: false }).kind).toBe('off');
    expect(deriveCardState({ ...base, enabled: false, hasSession: false }).kind).toBe('signedOut');
    expect(deriveCardState({ ...base, enabled: false }).kind).toBe('noKey');
    expect(deriveCardState({ ...base, status: 'syncing', progress: { done: 1, total: 2 } }).kind).toBe('syncing');
    expect(deriveCardState({ ...base, pending: 2 }).kind).toBe('pending');
    expect(deriveCardState(base).kind).toBe('upToDate');
    for (const kind of ['offline', 'unavailable', 'needsSignIn', 'locked'] as const) {
      expect(deriveCardState({ ...base, status: kind }).kind).toBe(kind);
    }
  });
});

/** Every string the module exports, however nested. */
function allStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(allStrings);
  return [];
}

describe('copy claims', () => {
  const text = allStrings(
    Object.entries(status)
      .filter(([, v]) => typeof v !== 'function')
      .map(([, v]) => v),
  )
    .join('\n')
    .toLowerCase();

  it.each([
    'coming soon',
    'transparency report',
    'secure enclave',
    'sqlite',
    'cloud backup',
    'we can reset',
    "can't reset your password",
    'by email',
    'reset',
    'everywhere, in one tap',
    'at any time',
    'never lose',
    "can't be lost",
    'always available',
  ])('never says "%s"', (claim) => {
    expect(text).not.toContain(claim);
  });

  it('carries the honest recovery lines', () => {
    expect(status.ENABLE_COPY.notice).toContain('unlocks the backup on a phone that is still signed in');
    expect(status.ENABLE_COPY.notice).toContain("can't be opened without your password");
    expect(status.ENABLE_COPY.notice).toContain("start a new backup from that phone's logs");
    // D-006: the code is optional and made from Settings, not on the next screen.
    expect(status.ENABLE_COPY.notice).toContain('create one in Settings');
    expect(status.ENABLE_COPY.notice).not.toContain('next screen');
    expect(status.RECOVERY_ENTRY_COPY.body).not.toContain('when you turned on backup');
    expect(status.RECOVERY_CODE_COPY.body).toContain('on a phone that is still signed in');
    expect(status.CANNOT_UNLOCK_COPY.body).toContain('your old password');
  });

  it('the legacy sign-in says it sends the password once (claims check #11)', () => {
    expect(status.SIGN_IN_COPY.legacyNote).toContain('sends your password to our server once');
  });
});

describe('D-005 / D-008 copy', () => {
  it('has no copy for email features that are not built', () => {
    expect(status.BACKUP_ROWS).not.toHaveProperty('changePassword');
    expect(status.SIGN_IN_COPY).not.toHaveProperty('forgot');
  });
  it('the unreachable-delete dialog offers a phone-only wipe and says the backup stays', () => {
    expect(status.BACKUP_DIALOGS.deletePhoneOnly).toBe('Delete from this phone only');
    expect(status.BACKUP_DIALOGS.deleteUnreachableBody).toContain('stays on our server');
  });
});
