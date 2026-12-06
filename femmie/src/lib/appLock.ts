/**
 * App lock rules (specs/app-lock.md). Pure: no react-native or expo imports, so the timing
 * and state logic is unit tested. The lock is a screen gate; it does not touch encryption.
 */

/** Away from the app this long (or longer) and it locks. Fixed, no setting (D-016). */
export const LOCK_TIMEOUT_MS = 60_000;

/** The gate waits this long for the stored setting, then stops waiting and locks. */
export const LOCK_READ_TIMEOUT_MS = 3_000;

/**
 * Does the lock apply? A setting that could not be read counts as on: skipping a lock that
 * was on is worse than one extra prompt. No stored setting is a normal "off", not a failure.
 */
export function lockOnFor(input: { enabled: boolean; readFailed: boolean }): boolean {
  return input.enabled || input.readFailed;
}

export type AppStateName = 'active' | 'inactive' | 'background';

/** Mirrors `SecurityLevel` of expo-local-authentication: 0 none, 1 secret, 2+ biometric. */
export type EnrolledLevel = number;

/**
 * Should the app lock now that it is back in the foreground?
 * Unknown `backgroundedAt` locks; a clock moved back (now < backgroundedAt) locks.
 */
export function shouldLockOnResume(input: {
  enabled: boolean;
  backgroundedAt: number | null;
  now: number;
  timeoutMs?: number;
}): boolean {
  const { enabled, backgroundedAt, now, timeoutMs = LOCK_TIMEOUT_MS } = input;
  if (!enabled) return false;
  if (backgroundedAt === null) return true;
  if (now < backgroundedAt) return true;
  return now - backgroundedAt >= timeoutMs;
}

export type LockAvailability = 'ok' | 'no-hardware' | 'no-secret';

/** Can this device lock at all? `no-secret`: nothing enrolled, not even a passcode. */
export function lockAvailability(input: {
  hasHardware: boolean;
  enrolledLevel: EnrolledLevel;
}): LockAvailability {
  if (input.enrolledLevel === 0) return input.hasHardware ? 'no-secret' : 'no-hardware';
  return 'ok';
}

export interface LockState {
  /** The lock screen is showing: the app tree must not be mounted. */
  locked: boolean;
  /** The neutral shield covers the app (inactive or background with the lock on). */
  shielded: boolean;
  /** When `background` was first seen; null when the app has not been in the background. */
  backgroundedAt: number | null;
}

export type LockEvent =
  | { type: 'coldStart'; enabled: boolean }
  /** `authBusy`: an OS prompt we opened is up; its `inactive` must not shield the app. */
  | { type: 'appState'; next: AppStateName; now: number; enabled: boolean; authBusy?: boolean }
  | { type: 'unlocked' }
  | { type: 'disabled' };

export const UNLOCKED_STATE: LockState = { locked: false, shielded: false, backgroundedAt: null };

/** Pure and idempotent: a repeated event leaves the state as it is. "Unlocked" is never persisted. */
export function reduceLock(state: LockState, event: LockEvent): LockState {
  switch (event.type) {
    case 'coldStart':
      return { locked: event.enabled, shielded: false, backgroundedAt: null };
    case 'unlocked':
    case 'disabled':
      return UNLOCKED_STATE;
    case 'appState': {
      const { next, now, enabled, authBusy } = event;
      if (next === 'background') {
        return {
          ...state,
          shielded: enabled,
          // Only `background` starts the timer; the first one wins so repeats do not extend it.
          backgroundedAt: state.backgroundedAt ?? now,
        };
      }
      if (next === 'inactive') {
        return { ...state, shielded: enabled && !authBusy };
      }
      // active
      const locked =
        state.locked ||
        (state.backgroundedAt !== null &&
          shouldLockOnResume({ enabled, backgroundedAt: state.backgroundedAt, now }));
      return { locked, shielded: false, backgroundedAt: null };
    }
  }
}

export type LockMethod = 'Face ID' | 'Touch ID' | 'Face unlock' | 'Fingerprint' | 'your device passcode';

/** expo-local-authentication `AuthenticationType` values. */
const FINGERPRINT = 1;
const FACIAL_RECOGNITION = 2;

/** The word that matches the device: what the user will actually be asked for. */
export function lockMethod(input: {
  platform: 'ios' | 'android';
  supportedTypes: readonly number[];
  enrolledLevel: EnrolledLevel;
}): LockMethod {
  const { platform, supportedTypes, enrolledLevel } = input;
  // Level 1 is a passcode only: the biometrics hardware may exist but nothing is enrolled.
  if (enrolledLevel < 2) return 'your device passcode';
  if (supportedTypes.includes(FACIAL_RECOGNITION)) return platform === 'ios' ? 'Face ID' : 'Face unlock';
  if (supportedTypes.includes(FINGERPRINT)) return platform === 'ios' ? 'Touch ID' : 'Fingerprint';
  return 'your device passcode';
}

export const NO_SECRET_HINT = "Set a passcode in your phone's settings to use app lock.";

export interface LockCopy {
  hint: string;
  buttonLabel: string;
}

export function lockCopy(method: LockMethod, availability: LockAvailability = 'ok'): LockCopy {
  if (availability !== 'ok') return { hint: NO_SECRET_HINT, buttonLabel: 'Unlock' };
  return {
    hint: `Ask for ${method} when you open Femmie`,
    buttonLabel: `Unlock with ${method}`,
  };
}

export const LOCK_COPY = {
  title: 'Femmie is locked',
  prompt: 'Unlock Femmie',
  error: "Couldn't unlock. Try again.",
} as const;

/** Mirrors `AuthOutcome` of services/appLockAuth.ts (kept here so the rules stay framework-free). */
export type AuthResult = 'success' | 'cancelled' | 'unavailable' | 'error';

/** What the lock screen does with a prompt result. */
export type UnlockAction = 'unlock' | 'disable' | 'error' | 'none';

/**
 * `unavailable` also covers Android's `not_available` (missing activity, hardware error), which
 * says nothing about the passcode. The lock only switches itself off when the OS confirms that
 * no passcode and no biometrics exist (`enrolledLevel === 0`); anything else stays locked with
 * a retry. An unknown level (the read failed) counts as "not confirmed".
 */
export function unlockAction(outcome: AuthResult, enrolledLevel: EnrolledLevel | null): UnlockAction {
  switch (outcome) {
    case 'success':
      return 'unlock';
    case 'cancelled':
      return 'none';
    case 'error':
      return 'error';
    case 'unavailable':
      return enrolledLevel === 0 ? 'disable' : 'error';
  }
}

/**
 * May the lock setting change to `value`? Both directions need a successful prompt, so a thief
 * holding the unlocked phone cannot switch it off. The one exception: turning it off when the
 * OS confirms nothing is enrolled, because then there is nothing left to ask for.
 */
export function mayChangeLock(input: {
  value: boolean;
  outcome: AuthResult;
  enrolledLevel: EnrolledLevel | null;
}): boolean {
  const { value, outcome, enrolledLevel } = input;
  if (outcome === 'success') return true;
  return !value && outcome === 'unavailable' && enrolledLevel === 0;
}
