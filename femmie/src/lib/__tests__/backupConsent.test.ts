import {
  BACKUP_POLICY_VERSION,
  PRIVACY_POLICY_URL,
  canSubmitWithConsent,
  createBackupConsent,
  parseBackupConsent,
  showConsentHint,
} from '../backupConsent';

describe('createBackupConsent', () => {
  it('records the moment as ISO 8601 and the current policy version, nothing else', () => {
    const consent = createBackupConsent(new Date('2026-11-29T10:15:30.000Z'));
    expect(consent).toEqual({ givenAt: '2026-11-29T10:15:30.000Z', policyVersion: BACKUP_POLICY_VERSION });
  });

  it('defaults to now', () => {
    const before = Date.now();
    const given = Date.parse(createBackupConsent().givenAt);
    expect(given).toBeGreaterThanOrEqual(before);
    expect(given).toBeLessThanOrEqual(Date.now());
  });
});

describe('parseBackupConsent', () => {
  it('round-trips a created record', () => {
    const consent = createBackupConsent();
    expect(parseBackupConsent(JSON.parse(JSON.stringify(consent)))).toEqual(consent);
  });

  it('drops extra fields', () => {
    const consent = createBackupConsent();
    expect(parseBackupConsent({ ...consent, email: 'a@b.co' })).toEqual(consent);
  });

  it.each([
    undefined,
    null,
    'yes',
    42,
    {},
    { givenAt: 'not a date', policyVersion: '2026-11-29' },
    { givenAt: '2026-11-29T10:15:30.000Z' },
    { givenAt: '2026-11-29T10:15:30.000Z', policyVersion: '' },
    { givenAt: 1234, policyVersion: '2026-11-29' },
  ])('treats %p as no consent', (value) => {
    expect(parseBackupConsent(value)).toBeNull();
  });
});

describe('canSubmitWithConsent', () => {
  it('needs both a ready form and the switch on', () => {
    expect(canSubmitWithConsent(true, true)).toBe(true);
    expect(canSubmitWithConsent(true, false)).toBe(false);
    expect(canSubmitWithConsent(false, true)).toBe(false);
    expect(canSubmitWithConsent(false, false)).toBe(false);
  });
});

it('shows the hint only while the switch is off', () => {
  expect(showConsentHint(false)).toBe(true);
  expect(showConsentHint(true)).toBe(false);
});

it('points at the https privacy policy', () => {
  expect(PRIVACY_POLICY_URL).toBe('https://femmie-officina.vercel.app/privacy');
});
