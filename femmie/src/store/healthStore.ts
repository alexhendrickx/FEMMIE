import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { encryptedStorage } from '../services/secureStorage';
import type { PermissionStatus, SyncEvent } from '../types/health';
import { HEALTH_DATA_TYPES } from '../health/dataTypes';

const MAX_AUDIT_EVENTS = 30;

function makeEventId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

interface HealthState {
  permissionStatus: PermissionStatus;
  /** Which data type IDs have their sync paused by the user */
  pausedIds: Set<string>;
  /** Last successful sync timestamp per data type ID */
  lastSyncAt: Record<string, string>;
  /** Rolling audit log — last 30 events */
  auditLog: SyncEvent[];

  setPermissionStatus: (status: PermissionStatus) => void;
  togglePaused: (dataTypeId: string) => void;
  isPaused: (dataTypeId: string) => boolean;
  recordSyncEvent: (event: Omit<SyncEvent, 'id'>) => void;
  clearAuditLog: () => void;
}

/** The persisted shape: `pausedIds` is stored as an array and rebuilt into a Set on merge. */
type PersistedHealth = Partial<Omit<HealthState, 'pausedIds'>> & { pausedIds?: string[] };

export const useHealthStore = create<HealthState>()(
  persist(
    (set, get) => ({
      permissionStatus: 'not_determined',
      // Zustand persist serialises Set as an array — we restore below
      pausedIds: new Set<string>(),
      lastSyncAt: {},
      auditLog: [],

      setPermissionStatus(status) {
        set({ permissionStatus: status });
      },

      togglePaused(dataTypeId) {
        set((state) => {
          const next = new Set(state.pausedIds);
          if (next.has(dataTypeId)) {
            next.delete(dataTypeId);
          } else {
            next.add(dataTypeId);
          }
          return { pausedIds: next };
        });
      },

      isPaused(dataTypeId) {
        return get().pausedIds.has(dataTypeId);
      },

      recordSyncEvent(event) {
        const full: SyncEvent = { ...event, id: makeEventId() };
        set((state) => {
          const lastSyncAt = { ...state.lastSyncAt };
          if (event.status === 'success') {
            lastSyncAt[event.dataTypeId] = event.timestamp;
          }
          const auditLog = [full, ...state.auditLog].slice(0, MAX_AUDIT_EVENTS);
          return { lastSyncAt, auditLog };
        });
      },

      clearAuditLog() {
        set({ auditLog: [] });
      },
    }),
    {
      name: 'femmie-health',
      // Which health types sync, and when, is health data: encrypt it at rest.
      // A plaintext blob from an older build still hydrates and is re-written encrypted.
      storage: createJSONStorage(() => encryptedStorage),
      // v1 = encrypted. Bumping the version makes zustand re-write storage right after
      // hydrating an old v0 blob, so the plaintext copy doesn't linger.
      version: 1,
      migrate: (persisted) => persisted as HealthState,
      // Set is not JSON-serialisable; convert to/from array
      partialize: (state) => ({
        ...state,
        pausedIds: Array.from(state.pausedIds),
      }),
      merge: (persisted: unknown, current) => ({
        ...current,
        ...(persisted as PersistedHealth | undefined),
        pausedIds: new Set<string>((persisted as PersistedHealth | undefined)?.pausedIds ?? []),
      }),
    },
  ),
);

/** All data type IDs that should be synced (not paused, permission granted) */
export function getActiveSyncIds(state: HealthState): string[] {
  if (state.permissionStatus !== 'granted') return [];
  return HEALTH_DATA_TYPES.filter((t) => !state.pausedIds.has(t.id)).map((t) => t.id);
}
