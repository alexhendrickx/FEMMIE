import {
  canSubmitEnable,
  canSubmitRecoveryCode,
  canSubmitSignIn,
  cantUnlockCopy,
  cardButtons,
  cardIcon,
  errorLine,
  formatRecoveryInput,
  restoredCopy,
  showLegacyLink,
  signInNotices,
  signInProgressLabel,
  stepAfterFlow,
  stepForAction,
  validateEnable,
} from '../backupFlow';
import { BACKUP_ERRORS, FINISH_SETUP_WRONG_PASSWORD, SIGN_IN_COPY, backupCardCopy, type BackupCardState } from '../backupStatus';

const ALL_STATES: BackupCardState[] = [
  { kind: 'off' },
  { kind: 'signedOut', email: 'a@b.co' },
  { kind: 'noKey', email: 'a@b.co' },
  { kind: 'syncing', done: 1, total: 2 },
  { kind: 'upToDate', lastBackupAt: null },
  { kind: 'pending', pending: 3, lastBackupAt: null },
  { kind: 'offline' },
  { kind: 'unavailable', lastBackupAt: null },
  { kind: 'needsSignIn' },
  { kind: 'locked' },
];

describe('cardButtons', () => {
  it.each(ALL_STATES.map((s) => [s.kind, s] as const))('has one button per label in %s', (_k, state) => {
    expect(cardButtons(state)).toHaveLength(backupCardCopy(state).actions.length);
  });

  it('puts the right action behind each repeated label', () => {
    const labels = (s: BackupCardState) => backupCardCopy(s).actions;
    expect(labels({ kind: 'off' })).toEqual(['Turn on backup', 'I already have a backup']);
    expect(cardButtons({ kind: 'off' }).map((b) => b.action)).toEqual(['turnOn', 'haveBackup']);
    expect(labels({ kind: 'signedOut', email: 'a@b.co' })).toEqual(['Sign in', 'Turn on backup']);
    expect(cardButtons({ kind: 'signedOut', email: 'a@b.co' }).map((b) => b.action)).toEqual(['signIn', 'turnOn']);
  });

  it('opens the matching step, and backs up in place for "Back up now"', () => {
    expect(stepForAction('turnOn')).toEqual({ kind: 'enable' });
    expect(stepForAction('haveBackup')).toEqual({ kind: 'signIn' });
    expect(stepForAction('signIn')).toEqual({ kind: 'signIn' });
    expect(stepForAction('finish')).toEqual({ kind: 'finish' });
    expect(stepForAction('enterCode')).toEqual({ kind: 'recoveryEntry' });
    expect(stepForAction('syncNow')).toBeNull();
    expect(cardButtons({ kind: 'upToDate', lastBackupAt: null })[0].action).toBe('syncNow');
  });

  it('shows a busy icon only while syncing and a check only when on', () => {
    expect(cardIcon({ kind: 'syncing', done: 0, total: 1 })).toBe('busy');
    expect(cardIcon({ kind: 'upToDate', lastBackupAt: null })).toBe('check');
    expect(cardIcon({ kind: 'off' })).toBe('off');
    expect(cardIcon({ kind: 'offline' })).toBeNull();
  });
});

describe('stepAfterFlow', () => {
  const idle = { status: 'idle', enabled: true } as const;

  it('shows a new recovery code first, even when the first sync did not finish', () => {
    expect(stepAfterFlow({ kind: 'ready', recoveryCode: 'AAAA' }, idle)).toEqual({ kind: 'recoveryCode', code: 'AAAA' });
    expect(stepAfterFlow({ kind: 'ready', recoveryCode: 'AAAA' }, { status: 'offline', enabled: true })).toEqual({
      kind: 'recoveryCode',
      code: 'AAAA',
    });
  });
  it('asks for the code when this phone cannot open the backup', () => {
    expect(stepAfterFlow({ kind: 'needsRecoveryCode' }, { status: 'idle', enabled: false })).toEqual({
      kind: 'recoveryEntry',
    });
  });
  it('otherwise reports the restored days, zero when unknown', () => {
    expect(stepAfterFlow({ kind: 'ready', restored: 980 }, idle)).toEqual({ kind: 'restored', days: 980 });
    expect(stepAfterFlow({ kind: 'ready' }, idle)).toEqual({ kind: 'restored', days: 0 });
  });
  it('leaves the flow instead of claiming "nothing to restore" after a sync that did not finish', () => {
    for (const status of ['offline', 'unavailable', 'needsSignIn', 'locked', 'syncing'] as const) {
      expect(stepAfterFlow({ kind: 'ready', restored: 0 }, { status, enabled: true })).toBeNull();
    }
  });
  it('leaves the flow when backup was turned off again', () => {
    expect(stepAfterFlow({ kind: 'ready', restored: 0 }, { status: 'idle', enabled: false })).toBeNull();
  });
});

describe('forms', () => {
  const ok = { email: 'sam@example.com', password: 'correcthorse', repeat: 'correcthorse' };

  it('validates in S2 order', () => {
    expect(validateEnable('enable', { ...ok, email: 'nope' })).toBe('invalidEmail');
    expect(validateEnable('enable', { ...ok, password: 'short', repeat: 'short' })).toBe('passwordTooShort');
    expect(validateEnable('enable', { ...ok, repeat: 'different1' })).toBe('passwordMismatch');
    expect(validateEnable('enable', ok)).toBeNull();
  });

  it('finish setup has no repeat field, so a typed password only needs the length', () => {
    expect(validateEnable('finish', { email: ok.email, password: ok.password, repeat: '' })).toBeNull();
    expect(validateEnable('finish', { email: ok.email, password: 'short', repeat: '' })).toBe('passwordTooShort');
  });

  it('enables the submit button only when every shown field is filled and nothing is running', () => {
    expect(canSubmitEnable('enable', ok, false)).toBe(true);
    expect(canSubmitEnable('enable', ok, true)).toBe(false);
    expect(canSubmitEnable('enable', { ...ok, repeat: '' }, false)).toBe(false);
    expect(canSubmitEnable('enable', { ...ok, email: ' ' }, false)).toBe(false);
    expect(canSubmitEnable('finish', { ...ok, repeat: '' }, false)).toBe(true);
    expect(canSubmitEnable('finish', { ...ok, password: '' }, false)).toBe(false);
  });

  it('enables sign-in the same way', () => {
    expect(canSubmitSignIn('a@b.co', 'x', false)).toBe(true);
    expect(canSubmitSignIn('', 'x', false)).toBe(false);
    expect(canSubmitSignIn('a@b.co', '', false)).toBe(false);
    expect(canSubmitSignIn('a@b.co', 'x', true)).toBe(false);
  });

  it('words a wrong password for finish setup, and shows S2 lines otherwise', () => {
    expect(errorLine('wrongPassword', 'finish')).toBe(FINISH_SETUP_WRONG_PASSWORD);
    expect(errorLine('wrongPassword', 'enable')).toBe(BACKUP_ERRORS.wrongPassword);
    expect(errorLine('wrongPassword')).toBe(BACKUP_ERRORS.wrongPassword);
    expect(errorLine('offline', 'finish')).toBe(BACKUP_ERRORS.offline);
    expect(errorLine('passwordTooShort')).toBe('Use at least 10 characters.');
  });
});

describe('S5', () => {
  it('offers the old way only after a refused password', () => {
    expect(showLegacyLink('wrongPassword')).toBe(true);
    for (const k of ['offline', 'unavailable', 'rateLimited', 'unknown'] as const) expect(showLegacyLink(k)).toBe(false);
    expect(showLegacyLink(null)).toBe(false);
  });

  it('tells a phone with logs that they are kept, and mentions the seed only when there is one', () => {
    expect(signInNotices(false, false)).toEqual([]);
    expect(signInNotices(true, false)).toEqual([SIGN_IN_COPY.keptLogs]);
    expect(signInNotices(true, true)).toEqual([SIGN_IN_COPY.keptLogs, SIGN_IN_COPY.keptSeed]);
  });

  it('says unlocking until days are counted, then restoring', () => {
    expect(signInProgressLabel(null)).toBe('Unlocking your backup…');
    expect(signInProgressLabel({ done: 0, total: 0 })).toBe('Unlocking your backup…');
    expect(signInProgressLabel({ done: 412, total: 980 })).toBe('Restoring 412 of 980 days…');
    expect(signInProgressLabel({ done: 1200, total: 3653 })).toBe('Restoring 1,200 of 3,653 days…');
  });

  it('words the result, with and without days', () => {
    expect(restoredCopy(980)).toEqual({ title: 'Your logs are back', body: '980 days restored to this phone.' });
    expect(restoredCopy(0)).toEqual({ title: 'Backup is on', body: 'There was nothing to restore yet.' });
  });
});

describe('recovery code input', () => {
  it('uppercases and adds a dash after every four characters', () => {
    expect(formatRecoveryInput('k7qm')).toBe('K7QM');
    expect(formatRecoveryInput('k7qm2')).toBe('K7QM-2');
    expect(formatRecoveryInput('k7qm2xtp9hvc4rwdb3nf8yjs')).toBe('K7QM-2XTP-9HVC-4RWD-B3NF-8YJS');
  });

  it('never ends in a dash, so deleting back over one does not get stuck', () => {
    expect(formatRecoveryInput('K7QM-')).toBe('K7QM');
    expect(formatRecoveryInput(formatRecoveryInput('K7QM-2').slice(0, -1))).toBe('K7QM');
  });

  it('drops spaces, dashes and symbols, and caps at 24 characters', () => {
    expect(formatRecoveryInput(' k7qm 2xtp-9h!vc ')).toBe('K7QM-2XTP-9HVC');
    expect(formatRecoveryInput('A'.repeat(40))).toBe('AAAA-AAAA-AAAA-AAAA-AAAA-AAAA');
    expect(formatRecoveryInput('')).toBe('');
  });

  it('unlocks only with all 24 characters and nothing running', () => {
    const full = formatRecoveryInput('K7QM2XTP9HVC4RWDB3NF8YJS');
    expect(canSubmitRecoveryCode(full, false)).toBe(true);
    expect(canSubmitRecoveryCode(full, true)).toBe(false);
    expect(canSubmitRecoveryCode('K7QM-2XTP', false)).toBe(false);
  });
});

describe('cantUnlockCopy', () => {
  it('offers to replace with the phone logs when there are some', () => {
    const c = cantUnlockCopy(34);
    expect(c.body).toBe('The 34 days on this phone are safe. You can start a new backup from them.');
    expect(c.button).toBe("Replace backup with this phone's logs");
  });
  it('offers to start over when there are none', () => {
    const c = cantUnlockCopy(0);
    expect(c.body).toBe('There are no logs on this phone. Starting over deletes the old backup.');
    expect(c.button).toBe('Delete old backup and start over');
  });
});
