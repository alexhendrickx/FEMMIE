import { encryptionPillLabel, privacyCopyText, privacyState, wipeSheetBody, type PrivacyState } from '../privacyCopy';
import * as privacyModule from '../privacyCopy';
import { ENABLE_COPY, SIGN_IN_COPY } from '../backupStatus';

const STATES: PrivacyState[] = ['none', 'on', 'paused'];

describe('privacyCopy', () => {
  it('the backup key row treats the recovery code as optional (D-006, claims check #18)', () => {
    for (const s of STATES) {
      const t = privacyCopyText(s);
      expect(t).not.toContain('locked with your password and with your recovery code');
      if (t.includes('Backup key')) expect(t).toContain('recovery code if you create one');
    }
  });

  it('on and paused never say nothing is uploaded or that data is only on this phone', () => {
    for (const s of ['on', 'paused'] as const) {
      const t = privacyCopyText(s);
      expect(t).not.toContain('Nothing is uploaded');
      expect(t).not.toContain('only on this phone');
    }
  });

  it('none and paused never claim backup is on or stored on the server', () => {
    for (const s of ['none', 'paused'] as const) {
      const t = privacyCopyText(s);
      expect(t).not.toContain('Backup: on');
      expect(t).not.toContain('is stored on our server');
    }
    expect(privacyCopyText('on')).toContain('Backup: on');
  });

  it('every state carries the loss warning, the shared-login caveat and one honest "nothing on our servers"', () => {
    for (const s of STATES) {
      const t = privacyCopyText(s);
      expect(t).toContain('nobody can recover your backup');
      expect(t).toContain('unless another of our apps uses the same sign-in');
      const hits = t.split('nothing on our servers').length - 1;
      expect(hits).toBe(1);
      expect(t).toContain('never turned on backup, there is nothing on our servers');
    }
  });

  it('has no forbidden claims', () => {
    for (const s of STATES) {
      const t = privacyCopyText(s).toLowerCase();
      for (const claim of [
        'coming soon',
        'transparency report',
        'secure enclave',
        'sqlite',
        'cloud backup',
        'at any time',
        'never lose',
        "can't be lost",
        'always available',
        'by email',
        'reset',
      ]) {
        expect(t).not.toContain(claim);
      }
    }
    expect(Object.keys(privacyModule)).toContain('privacyCopy');
  });

  it('derives the state from backup facts', () => {
    expect(privacyState({ enabled: true, hasSession: true, email: 'a@b.co' })).toBe('on');
    expect(privacyState({ enabled: false, hasSession: false, email: 'a@b.co' })).toBe('paused');
    expect(privacyState({ enabled: false, hasSession: true, email: null })).toBe('paused');
    expect(privacyState({ enabled: false, hasSession: false, email: null })).toBe('none');
  });

  it('labels the encryption pill from real readiness', () => {
    expect(encryptionPillLabel(true)).toBe('Encryption active');
    expect(encryptionPillLabel(false)).toBe('Encryption key not loaded');
  });
});

describe('wipeSheetBody', () => {
  it('returns one string per state and the signed-in one makes no promise about the account', () => {
    const signedIn = wipeSheetBody({ signedIn: true, backupKnown: true });
    const none = wipeSheetBody({ signedIn: false, backupKnown: false });
    const out = wipeSheetBody({ signedIn: false, backupKnown: true });
    expect(new Set([signedIn, none, out]).size).toBe(3);
    expect(signedIn).toContain('deletes your backup from our server');
    expect(signedIn.toLowerCase()).not.toContain('account');
    expect(out).toContain('sign in first');
  });
});

describe('privacy claims stay consistent with the legacy sign-in (claims check rows 4 and 12)', () => {
  it('never claims the server never sees the password while the legacy note says it is sent', () => {
    expect(SIGN_IN_COPY.legacyNote).toContain('sends your password to our server');
    for (const s of STATES) {
      const t = privacyCopyText(s);
      expect(t).not.toMatch(/never your password/i);
      if (s !== 'none') expect(t).toContain(SIGN_IN_COPY.legacyLink);
    }
  });

  it('the backup password helper never claims the password stays on the phone, and names the legacy link', () => {
    expect(ENABLE_COPY.passwordHelper).not.toMatch(/never leaves/i);
    expect(ENABLE_COPY.passwordHelper).toContain(SIGN_IN_COPY.legacyLink);
  });

  it('names both key stores, not only the iOS Keychain', () => {
    for (const s of STATES) {
      const t = privacyCopyText(s);
      expect(t).not.toContain('iOS Keychain');
      expect(t).toContain('Keystore on Android');
    }
  });
});
