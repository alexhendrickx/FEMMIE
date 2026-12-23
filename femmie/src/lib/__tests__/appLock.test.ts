import {
  LOCK_TIMEOUT_MS,
  UNLOCKED_STATE,
  lockAvailability,
  lockCopy,
  lockMethod,
  lockOnFor,
  mayChangeLock,
  unlockAction,
  reduceLock,
  shouldLockOnResume,
  NO_SECRET_HINT,
  type LockEvent,
  type LockState,
} from '../appLock';

const T0 = 1_000_000;

describe('shouldLockOnResume', () => {
  const base = { enabled: true, backgroundedAt: T0, timeoutMs: LOCK_TIMEOUT_MS };
  it('uses a fixed 60 second timeout', () => expect(LOCK_TIMEOUT_MS).toBe(60_000));
  it('does not lock after 59 s', () => expect(shouldLockOnResume({ ...base, now: T0 + 59_000 })).toBe(false));
  it('locks at exactly 60 s', () => expect(shouldLockOnResume({ ...base, now: T0 + 60_000 })).toBe(true));
  it('locks after more than 60 s', () => expect(shouldLockOnResume({ ...base, now: T0 + 600_000 })).toBe(true));
  it('never locks when the lock is off', () =>
    expect(shouldLockOnResume({ ...base, enabled: false, now: T0 + 600_000 })).toBe(false));
  it('locks when the clock moved back', () => expect(shouldLockOnResume({ ...base, now: T0 - 1 })).toBe(true));
  it('locks when backgroundedAt is unknown', () =>
    expect(shouldLockOnResume({ ...base, backgroundedAt: null, now: T0 })).toBe(true));
  it('defaults to the 60 s timeout', () =>
    expect(shouldLockOnResume({ enabled: true, backgroundedAt: T0, now: T0 + 60_000 })).toBe(true));
});

describe('lockAvailability', () => {
  it('is ok with a passcode or biometrics enrolled', () => {
    expect(lockAvailability({ hasHardware: true, enrolledLevel: 1 })).toBe('ok');
    expect(lockAvailability({ hasHardware: true, enrolledLevel: 3 })).toBe('ok');
  });
  it('is no-secret when nothing is enrolled', () =>
    expect(lockAvailability({ hasHardware: true, enrolledLevel: 0 })).toBe('no-secret'));
  it('is no-hardware without sensors and nothing enrolled', () =>
    expect(lockAvailability({ hasHardware: false, enrolledLevel: 0 })).toBe('no-hardware'));
});

describe('reduceLock', () => {
  const run = (events: LockEvent[], from: LockState = UNLOCKED_STATE) => events.reduce(reduceLock, from);
  const app = (
    next: 'active' | 'inactive' | 'background',
    now: number,
    enabled = true,
    authBusy = false,
  ): LockEvent => ({
    type: 'appState',
    next,
    now,
    enabled,
    authBusy,
  });

  it('cold start with the lock on is locked, with it off is not', () => {
    expect(run([{ type: 'coldStart', enabled: true }]).locked).toBe(true);
    expect(run([{ type: 'coldStart', enabled: false }]).locked).toBe(false);
  });

  it('background 59 s then active: not locked', () => {
    const s = run([app('background', T0), app('active', T0 + 59_000)]);
    expect(s).toEqual(UNLOCKED_STATE);
  });

  it('background 60 s then active: locked', () => {
    expect(run([app('background', T0), app('active', T0 + 60_000)]).locked).toBe(true);
  });

  it('inactive alone never locks and never starts the timer', () => {
    const s = run([app('inactive', T0), app('active', T0 + 3_600_000)]);
    expect(s.locked).toBe(false);
    expect(run([app('inactive', T0)]).backgroundedAt).toBeNull();
  });

  it('inactive then background keeps the time of the background event', () => {
    const s = run([app('inactive', T0), app('background', T0 + 5_000), app('active', T0 + 65_000)]);
    expect(s.locked).toBe(true);
  });

  it('a clock moved back locks', () => {
    expect(run([app('background', T0), app('active', T0 - 5_000)]).locked).toBe(true);
  });

  it('shields on inactive and background when the lock is on, not when it is off', () => {
    expect(run([app('inactive', T0)]).shielded).toBe(true);
    expect(run([app('background', T0)]).shielded).toBe(true);
    expect(run([app('inactive', T0, false)]).shielded).toBe(false);
    expect(run([app('background', T0, false)]).shielded).toBe(false);
  });

  it('removes the shield on active', () => {
    expect(run([app('inactive', T0), app('active', T0 + 1)]).shielded).toBe(false);
  });

  it('does not shield for an OS prompt of our own, but a real background still does', () => {
    expect(run([app('inactive', T0, true, true)]).shielded).toBe(false);
    expect(run([app('background', T0, true, true)]).shielded).toBe(true);
  });

  it('is idempotent: a repeated background does not extend the timer', () => {
    const s = run([app('background', T0), app('background', T0 + 50_000), app('active', T0 + 60_000)]);
    expect(s.locked).toBe(true);
  });

  it('stays locked on active until unlocked', () => {
    const locked = run([{ type: 'coldStart', enabled: true }, app('inactive', T0), app('active', T0 + 1)]);
    expect(locked.locked).toBe(true);
    expect(reduceLock(locked, { type: 'unlocked' })).toEqual(UNLOCKED_STATE);
  });

  it('disabled clears the lock', () => {
    const locked = run([{ type: 'coldStart', enabled: true }]);
    expect(reduceLock(locked, { type: 'disabled' })).toEqual(UNLOCKED_STATE);
  });

  it('does not lock on active when the lock is off, whatever the time away', () => {
    expect(run([app('background', T0, false), app('active', T0 + 999_999, false)]).locked).toBe(false);
  });
});

describe('lockMethod and lockCopy', () => {
  it('names Face ID, Touch ID, Face unlock and Fingerprint by device', () => {
    expect(lockMethod({ platform: 'ios', supportedTypes: [2], enrolledLevel: 3 })).toBe('Face ID');
    expect(lockMethod({ platform: 'ios', supportedTypes: [1], enrolledLevel: 3 })).toBe('Touch ID');
    expect(lockMethod({ platform: 'android', supportedTypes: [2], enrolledLevel: 3 })).toBe('Face unlock');
    expect(lockMethod({ platform: 'android', supportedTypes: [1], enrolledLevel: 2 })).toBe('Fingerprint');
  });
  it('says the passcode when no biometrics are enrolled', () => {
    expect(lockMethod({ platform: 'ios', supportedTypes: [2], enrolledLevel: 1 })).toBe('your device passcode');
    expect(lockMethod({ platform: 'ios', supportedTypes: [], enrolledLevel: 3 })).toBe('your device passcode');
  });
  it('builds the hint and button per method', () => {
    expect(lockCopy('Face ID')).toEqual({
      hint: 'Ask for Face ID when you open Femmie',
      buttonLabel: 'Unlock with Face ID',
    });
    expect(lockCopy('your device passcode').hint).toBe('Ask for your device passcode when you open Femmie');
  });
  it('shows the passcode hint when the lock is not available', () => {
    expect(lockCopy('Face ID', 'no-secret').hint).toBe(NO_SECRET_HINT);
    expect(lockCopy('Face ID', 'no-hardware').hint).toBe(NO_SECRET_HINT);
  });
});

describe('lockOnFor', () => {
  it('follows the setting when it was read', () => {
    expect(lockOnFor({ enabled: true, readFailed: false })).toBe(true);
    expect(lockOnFor({ enabled: false, readFailed: false })).toBe(false);
  });
  it('an unreadable setting counts as on', () => {
    expect(lockOnFor({ enabled: false, readFailed: true })).toBe(true);
  });
});

describe('unlockAction', () => {
  it('maps each prompt outcome', () => {
    expect(unlockAction('success', null)).toBe('unlock');
    expect(unlockAction('cancelled', null)).toBe('none');
    expect(unlockAction('error', 0)).toBe('error');
  });
  it('unavailable turns the lock off only when nothing is enrolled', () => {
    expect(unlockAction('unavailable', 0)).toBe('disable');
  });
  it('unavailable with a passcode, or an unreadable level, stays locked with a retry', () => {
    expect(unlockAction('unavailable', 1)).toBe('error');
    expect(unlockAction('unavailable', 2)).toBe('error');
    expect(unlockAction('unavailable', null)).toBe('error');
  });
});

describe('mayChangeLock', () => {
  it('turning the lock off needs a successful prompt', () => {
    expect(mayChangeLock({ value: false, outcome: 'success', enrolledLevel: 2 })).toBe(true);
    expect(mayChangeLock({ value: false, outcome: 'cancelled', enrolledLevel: 2 })).toBe(false);
    expect(mayChangeLock({ value: false, outcome: 'error', enrolledLevel: 2 })).toBe(false);
    expect(mayChangeLock({ value: false, outcome: 'unavailable', enrolledLevel: 1 })).toBe(false);
    expect(mayChangeLock({ value: false, outcome: 'unavailable', enrolledLevel: null })).toBe(false);
  });
  it('turning it off is allowed when the OS confirms nothing is enrolled', () => {
    expect(mayChangeLock({ value: false, outcome: 'unavailable', enrolledLevel: 0 })).toBe(true);
  });
  it('turning it on always needs a successful prompt', () => {
    expect(mayChangeLock({ value: true, outcome: 'success', enrolledLevel: 1 })).toBe(true);
    expect(mayChangeLock({ value: true, outcome: 'unavailable', enrolledLevel: 0 })).toBe(false);
    expect(mayChangeLock({ value: true, outcome: 'cancelled', enrolledLevel: 1 })).toBe(false);
  });
});
