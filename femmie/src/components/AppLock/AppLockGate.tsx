import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { colors } from '../../theme/colors';
import { LOCK_COPY, LOCK_READ_TIMEOUT_MS, reduceLock, unlockAction, type LockState } from '../../lib/appLock';
import {
  isLockOn,
  settleAppLockReadTimeout,
  useAppLockRead,
  useAppLockStore,
} from '../../store/appLockStore';
import { authenticate, getEnrolledLevel, getLockInfo, isAuthBusy } from '../../services/appLockAuth';
import { LockScreen } from './LockScreen';

/**
 * Gates the app behind the OS prompt when the lock is on. While locked or shielded the main tree
 * is unmounted, not covered: open sheets are native Modals that sit above any overlay view.
 */
export function AppLockGate({ children }: { children: React.ReactNode }) {
  const hydrated = useAppLockRead((s) => s.hydrated);
  const [lock, setLock] = useState<LockState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buttonLabel, setButtonLabel] = useState('Unlock');
  const lockedRef = useRef(false);
  const unlocking = useRef(false);

  const dispatch = useCallback((event: Parameters<typeof reduceLock>[1]) => {
    setLock((prev) => {
      const next = reduceLock(
        prev ?? { locked: false, shielded: false, backgroundedAt: null },
        event,
      );
      lockedRef.current = next.locked;
      return next;
    });
  }, []);

  // Cold start: decided as soon as the setting is read, before any screen renders.
  // A read that fails or never answers locks; the blank view below is never permanent.
  useEffect(() => {
    if (hydrated) {
      dispatch({ type: 'coldStart', enabled: isLockOn() });
      return;
    }
    const timer = setTimeout(settleAppLockReadTimeout, LOCK_READ_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [hydrated, dispatch]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active' && next !== 'inactive' && next !== 'background') return;
      dispatch({
        type: 'appState',
        next,
        now: Date.now(),
        enabled: isLockOn(),
        authBusy: isAuthBusy(),
      });
    });
    return () => sub.remove();
  }, [dispatch]);

  const unlock = useCallback(async () => {
    if (unlocking.current) return;
    unlocking.current = true;
    setError(null);
    try {
      const outcome = await authenticate(LOCK_COPY.prompt);
      // Only `unavailable` needs the OS security level to tell "no passcode left" from a glitch.
      const level = outcome === 'unavailable' ? await getEnrolledLevel() : null;
      // The result of a prompt that finished after the lock went away is ignored.
      if (!lockedRef.current) return;
      const action = unlockAction(outcome, level);
      if (action === 'unlock') dispatch({ type: 'unlocked' });
      else if (action === 'disable') {
        // No passcode left: the lock cannot protect anything, and the user must not be stranded.
        useAppLockStore.getState().setEnabled(false);
        dispatch({ type: 'disabled' });
      } else if (action === 'error') setError(LOCK_COPY.error);
    } finally {
      unlocking.current = false;
    }
  }, [dispatch]);

  const locked = lock?.locked ?? false;
  useEffect(() => {
    if (!locked) return;
    let alive = true;
    void getLockInfo().then((info) => alive && setButtonLabel(info.copy.buttonLabel));
    void unlock();
    return () => {
      alive = false;
    };
  }, [locked, unlock]);

  if (!hydrated || lock === null) return <View style={styles.blank} />;
  if (lock.locked) return <LockScreen onUnlock={() => void unlock()} buttonLabel={buttonLabel} error={error} />;
  if (lock.shielded) return <LockScreen />;
  return <>{children}</>;
}

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.background },
});
