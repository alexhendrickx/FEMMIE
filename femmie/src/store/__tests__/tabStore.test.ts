import { useTabStore } from '../tabStore';

describe('tabStore', () => {
  beforeEach(() => useTabStore.getState().reset());

  it('starts on Today', () => {
    expect(useTabStore.getState().index).toBe(0);
  });

  it('keeps the selected tab outside any component, so a shell remount finds it', () => {
    useTabStore.getState().setIndex(2);
    expect(useTabStore.getState().index).toBe(2);
  });

  it('reset returns to Today', () => {
    useTabStore.getState().setIndex(1);
    useTabStore.getState().reset();
    expect(useTabStore.getState().index).toBe(0);
  });

  it('is not persisted', () => {
    expect((useTabStore as unknown as { persist?: unknown }).persist).toBeUndefined();
  });
});
