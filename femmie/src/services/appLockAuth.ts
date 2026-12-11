import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  LOCK_COPY,
  lockAvailability,
  lockCopy,
  lockMethod,
  type LockAvailability,
  type LockCopy,
} from '../lib/appLock';

/**
 * The only file that talks to the OS biometric prompt. The result is used once and never stored.
 * Device passcode fallback stays on: after failed Face ID the OS offers the passcode itself.
 */
export type AuthOutcome = 'success' | 'cancelled' | 'unavailable' | 'error';

const CANCEL_ERRORS = new Set(['user_cancel', 'system_cancel', 'app_cancel']);
const UNAVAILABLE_ERRORS = new Set(['not_enrolled', 'passcode_not_set', 'not_available']);

let busy = 0;
const listeners = new Set<() => void>();

/** True while a prompt of ours is up. iOS reports `inactive` for it; the shield must ignore that. */
export function isAuthBusy(): boolean {
  return busy > 0;
}

export function onAuthBusyChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Runs `fn` with the shield suspended (our own OS prompt or share sheet is up). */
export async function withAuthSuspended<T>(fn: () => Promise<T>): Promise<T> {
  busy += 1;
  try {
    return await fn();
  } finally {
    busy -= 1;
    listeners.forEach((l) => l());
  }
}

export async function authenticate(promptMessage: string = LOCK_COPY.prompt): Promise<AuthOutcome> {
  try {
    const result = await withAuthSuspended(() =>
      LocalAuthentication.authenticateAsync({ promptMessage, disableDeviceFallback: false }),
    );
    if (result.success) return 'success';
    if (CANCEL_ERRORS.has(result.error)) return 'cancelled';
    if (UNAVAILABLE_ERRORS.has(result.error)) return 'unavailable';
    return 'error';
  } catch {
    return 'error';
  }
}

/** The OS security level (0 = no passcode and no biometrics), or null when it cannot be read. */
export async function getEnrolledLevel(): Promise<number | null> {
  try {
    return await LocalAuthentication.getEnrolledLevelAsync();
  } catch {
    return null;
  }
}

export interface LockInfo {
  availability: LockAvailability;
  copy: LockCopy;
}

export async function getLockInfo(): Promise<LockInfo> {
  try {
    const [hasHardware, enrolledLevel, supportedTypes] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.getEnrolledLevelAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const availability = lockAvailability({ hasHardware, enrolledLevel });
    const method = lockMethod({
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      supportedTypes,
      enrolledLevel,
    });
    return { availability, copy: lockCopy(method, availability) };
  } catch {
    return { availability: 'no-secret', copy: lockCopy('your device passcode', 'no-secret') };
  }
}
