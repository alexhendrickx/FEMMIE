import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { encryptedStorage } from '../services/secureStorage';
import { SEASON_IDS, type SeasonId } from '../lib/season';

/**
 * The last season she saw on the card, so the Today row can show a dot when a new one starts.
 * A season is derived from her cycle, so it is encrypted at rest like the logs and wiped with them.
 * It is never synced, backed up, exported or logged.
 */
interface SeasonState {
  seen: SeasonId | null;
  /** False until the stored value is read, so the dot never flashes before it. */
  hydrated: boolean;
  markSeen: (season: SeasonId) => void;
  reset: () => void;
}

export const SEASON_STORE_KEY = 'femmie-season';

export const useSeasonStore = create<SeasonState>()(
  persist(
    (set) => ({
      seen: null,
      hydrated: false,
      markSeen: (season) => set({ seen: season }),
      reset: () => set({ seen: null }),
    }),
    {
      name: SEASON_STORE_KEY,
      storage: createJSONStorage(() => encryptedStorage),
      partialize: (s) => ({ seen: s.seen }),
      merge: (persisted, current) => {
        const seen = (persisted as { seen?: unknown } | undefined)?.seen;
        return { ...current, seen: SEASON_IDS.includes(seen as SeasonId) ? (seen as SeasonId) : null };
      },
      onRehydrateStorage: () => () => {
        useSeasonStore.setState({ hydrated: true });
      },
    },
  ),
);
