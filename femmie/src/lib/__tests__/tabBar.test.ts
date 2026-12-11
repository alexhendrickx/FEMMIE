import { TAB_BAR_FALLBACK, TAB_BAR_GAP, tabBarClearance } from '../tabBar';

describe('tabBarClearance', () => {
  it('falls back before the bar is measured (the library reports 0 first)', () => {
    expect(tabBarClearance(undefined)).toBe(TAB_BAR_FALLBACK);
    expect(tabBarClearance(0)).toBe(TAB_BAR_FALLBACK);
  });

  it('falls back on a measurement that cannot be a bar height', () => {
    expect(tabBarClearance(-4)).toBe(TAB_BAR_FALLBACK);
    expect(tabBarClearance(Number.NaN)).toBe(TAB_BAR_FALLBACK);
    expect(tabBarClearance(Infinity)).toBe(TAB_BAR_FALLBACK);
  });

  it('is the measured height plus the gap, rounded up to a whole point', () => {
    expect(tabBarClearance(83)).toBe(83 + TAB_BAR_GAP);
    expect(tabBarClearance(49.5)).toBe(50 + TAB_BAR_GAP);
  });
});
