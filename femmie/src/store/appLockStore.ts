import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The app lock setting. Plain AsyncStorage on purpose (specs/app-lock.md):
 * it holds no health data, it must be readable before the encrypted stores hydrate,
 * and SecureStore would survive an iOS reinstall and leave a lock with no data behind it.
 * Per device: never backed up, synced or exported.
 */
interface AppLockState {
  enabled: boolean;
  /** True once the persisted value has been read (success or failure). */
  hydrated: boolean;
  setEnabled: (enabled: boolean) => void;
}

export const APP_LOCK_KEY = 'femmie-app-lock';

export const useAppLockStore = create<AppLockState>()(
  persist(
    (set) => ({
      enabled: false,
      hydrated: false,
      setEnabled: (enabled) => set({ enabled }),
    }),
    {
      name: APP_LOCK_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled }),
      onRehydrateStorage: () => () => {
        useAppLockStore.setState({ hydrated: true });
      },
    },
  ),
);
