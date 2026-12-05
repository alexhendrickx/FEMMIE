import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lockOnFor } from '../lib/appLock';

/**
 * The app lock setting. Plain AsyncStorage on purpose (specs/app-lock.md):
 * it holds no health data, it must be readable before the encrypted stores hydrate,
 * and SecureStore would survive an iOS reinstall and leave a lock with no data behind it.
 * Per device: never backed up, synced or exported.
 */
interface AppLockState {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

export const APP_LOCK_KEY = 'femmie-app-lock';

/**
 * How the read of the persisted setting ended. Kept outside the persisted store so that
 * settling it never writes: a failed read must not replace the stored value with "off".
 */
interface AppLockRead {
  /** True once the read has ended, in success, failure or timeout. */
  hydrated: boolean;
  /** The setting could not be read, so the lock may have been on: the app locks. */
  readFailed: boolean;
}

export const useAppLockRead = create<AppLockRead>()(() => ({ hydrated: false, readFailed: false }));

export const useAppLockStore = create<AppLockState>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => {
        // The user's choice replaces a setting that could not be read.
        useAppLockRead.setState({ readFailed: false });
        set({ enabled });
      },
    }),
    {
      name: APP_LOCK_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled }),
      // Nothing stored keeps the default (off). A stored value of the wrong shape is unreadable.
      merge: (persisted, current) => {
        if (persisted === undefined || persisted === null) return current;
        const enabled = (persisted as { enabled?: unknown }).enabled;
        if (typeof enabled !== 'boolean') throw new Error('Unreadable app lock setting');
        return { ...current, enabled };
      },
      onRehydrateStorage: () => (_state, error) => {
        useAppLockRead.setState({ hydrated: true, readFailed: error !== undefined });
      },
    },
  ),
);

/** Storage did not answer in time: stop waiting and treat the setting as unreadable. */
export function settleAppLockReadTimeout(): void {
  if (!useAppLockRead.getState().hydrated) {
    useAppLockRead.setState({ hydrated: true, readFailed: true });
  }
}

/** Whether the lock applies right now: on, or unreadable and therefore assumed on. */
export function isLockOn(): boolean {
  return lockOnFor({
    enabled: useAppLockStore.getState().enabled,
    readFailed: useAppLockRead.getState().readFailed,
  });
}
