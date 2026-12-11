import { create } from 'zustand';

/**
 * The selected tab (0 Today, 1 Calendar, 2 You), kept in memory only. With app lock on, the lock
 * gate unmounts the shell on every shield (app switcher, Control Centre), and a `useState` inside
 * it would send the user back to Today. Never persisted: it holds no health data and a cold start
 * opens on Today.
 */
interface TabState {
  index: number;
  setIndex: (index: number) => void;
  reset: () => void;
}

export const useTabStore = create<TabState>((set) => ({
  index: 0,
  setIndex: (index) => set({ index }),
  reset: () => set({ index: 0 }),
}));
