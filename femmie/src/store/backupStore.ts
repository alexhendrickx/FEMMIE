import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { encryptedStorage } from '../services/secureStorage';
import type { BackupStatus, PendingRewrap } from '../types/backup';

export const BACKUP_STORE_VERSION = 1;

interface PersistedBackupState {
  /** Backup is on for this phone: BK is in the Keychain and the sync runs. */
  enabled: boolean;
  /** Kept after sign-out to prefill sign-in and to tell "signed out" from "never on". */
  email: string | null;
  /** False from setup until the user confirms she saved the recovery code. */
  recoveryConfirmed: boolean;
  /** Set when backup becomes enabled; cleared after the first full pull (seed rule). */
  restorePending: boolean;
  lastBackupAt: string | null;
  /** Largest `updated_at` of a completed pull. Null forces a full pull. */
  cursor: string | null;
  /** date -> the `savedAt` the server last confirmed. */
  synced: Record<string, string>;
  /** A password change whose re-wrap write is still owed; the next sync retries it. */
  pendingRewrap: PendingRewrap | null;
  /** One-time notice shown after the backup was deleted from another device. */
  notice: 'deletedElsewhere' | null;
}

interface RuntimeBackupState {
  status: BackupStatus;
  progress: { done: number; total: number } | null;
  /** Rows of the last pull that could not be read and were skipped. */
  unreadable: number;
}

interface BackupState extends PersistedBackupState, RuntimeBackupState {
  patch: (partial: Partial<PersistedBackupState & RuntimeBackupState>) => void;
  reset: () => void;
}

const INITIAL_PERSISTED: PersistedBackupState = {
  enabled: false,
  email: null,
  recoveryConfirmed: false,
  restorePending: false,
  lastBackupAt: null,
  cursor: null,
  synced: {},
  pendingRewrap: null,
  notice: null,
};

const INITIAL_RUNTIME: RuntimeBackupState = { status: 'idle', progress: null, unreadable: 0 };

/** Fills defaults for a missing or older blob. */
export function migrateBackupState(persisted: unknown): PersistedBackupState {
  return { ...INITIAL_PERSISTED, ...((persisted ?? {}) as Partial<PersistedBackupState>) };
}

/**
 * Backup bookkeeping. Persisted through `encryptedStorage` because it holds the email
 * address and (as `synced` keys) the dates of logged days.
 */
export const useBackupStore = create<BackupState>()(
  persist(
    (set) => ({
      ...INITIAL_PERSISTED,
      ...INITIAL_RUNTIME,
      patch: (partial) => set(partial),
      reset: () => set({ ...INITIAL_PERSISTED, ...INITIAL_RUNTIME }),
    }),
    {
      name: 'femmie-backup',
      storage: createJSONStorage(() => encryptedStorage),
      version: BACKUP_STORE_VERSION,
      partialize: (s): PersistedBackupState => ({
        enabled: s.enabled,
        email: s.email,
        recoveryConfirmed: s.recoveryConfirmed,
        restorePending: s.restorePending,
        lastBackupAt: s.lastBackupAt,
        cursor: s.cursor,
        synced: s.synced,
        pendingRewrap: s.pendingRewrap,
        notice: s.notice,
      }),
      migrate: (persisted) => migrateBackupState(persisted) as BackupState,
    },
  ),
);
