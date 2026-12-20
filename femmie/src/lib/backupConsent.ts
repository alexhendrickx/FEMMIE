/**
 * Explicit consent (GDPR art. 9) for backing up cycle logs. The record stays on this
 * phone, in the encrypted backup store: it is never sent to the server. Pure: no
 * react-native, expo or network imports.
 */

/** Date of the privacy policy text the user agreed to. Bump it when that text changes. */
export const BACKUP_POLICY_VERSION = '2026-11-29';

export const PRIVACY_POLICY_URL = 'https://femmie-officina.vercel.app/privacy';

export interface BackupConsent {
  /** When the user switched consent on and submitted, as an ISO 8601 string. */
  givenAt: string;
  policyVersion: string;
}

export function createBackupConsent(now: Date = new Date()): BackupConsent {
  return { givenAt: now.toISOString(), policyVersion: BACKUP_POLICY_VERSION };
}

/** Reads a persisted value back: anything that is not a well-formed record is null. */
export function parseBackupConsent(value: unknown): BackupConsent | null {
  if (typeof value !== 'object' || value === null) return null;
  const { givenAt, policyVersion } = value as Record<string, unknown>;
  if (typeof givenAt !== 'string' || Number.isNaN(Date.parse(givenAt))) return null;
  if (typeof policyVersion !== 'string' || policyVersion.length === 0) return null;
  return { givenAt, policyVersion };
}

/** The submit button needs the form to be ready and the consent switch to be on. */
export function canSubmitWithConsent(formReady: boolean, consentOn: boolean): boolean {
  return formReady && consentOn;
}

/** Whether the "switch on to continue" hint shows: only while the switch is off. */
export function showConsentHint(consentOn: boolean): boolean {
  return !consentOn;
}
