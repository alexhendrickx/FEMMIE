import type { DailyLog } from './logging';

/** One day as it travels inside the ciphertext. `log: null` is a tombstone. */
export interface BackupRecord {
  /** YYYY-MM-DD */
  date: string;
  /** ISO time set by the phone at save (or delete) time. Decides conflicts. */
  savedAt: string;
  log: DailyLog | null;
}

/** What `key_material` holds for the account. All of it is ciphertext or public. */
export interface BackupKeyMaterial {
  /** base64(nonce || secretbox(BK, KEK)) */
  wrappedDek: string;
  /** base64(nonce || secretbox(BK, recoveryKey)) */
  recoveryWrappedDek: string;
  /** base64url(BLAKE2b-16 keyed with BK): names a BK without revealing it */
  keyId: string;
}

/**
 * A password change whose key_material write may not have landed. Holds only the
 * finished wrap (BK under the new KEK), never the password or the KEK, so a later sync
 * can write it without asking again.
 */
export interface PendingRewrap {
  /** `keyId` of the BK that was wrapped; the write is skipped for any other BK. */
  keyId: string;
  wrappedDek: string;
  salt: string;
  kdfParams: Record<string, string | number>;
}

export type BackupStatus =
  | 'idle'
  | 'syncing'
  | 'offline'
  | 'unavailable'
  | 'needsSignIn'
  | 'locked';

export type BackupErrorKind =
  | 'offline'
  | 'unavailable'
  | 'rateLimited'
  | 'wrongPassword'
  | 'emailTaken'
  | 'emailNotConfirmed'
  | 'badCode'
  | 'needsSignIn'
  | 'unknown';

export type BackupFlowResult =
  | { kind: 'ready'; restored?: number }
  /** `hasRecoveryCode` false: no code was ever made, so only S8 can help. */
  | { kind: 'needsRecoveryCode'; hasRecoveryCode: boolean };
