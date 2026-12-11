/**
 * Room a tab scene keeps at the bottom for the system tab bar. The native bar floats over the scene
 * and adds nothing to its safe area (react-native-bottom-tabs), so without padding the last rows
 * sit under it. Framework-free so it runs under the test runner.
 */

/** Used until the bar has been measured (the library reports 0 first), and if it never is. */
export const TAB_BAR_FALLBACK = 88;

/** Air between the last row and the bar. */
export const TAB_BAR_GAP = 5;

/**
 * `measured` is the height the library reports for the bar (`tabBar.frame.size.height` on iOS),
 * `undefined` or 0 when not measured yet. Measured on iOS 26: 83 on an iPhone 16 (49 bar plus the
 * 34 pt home-indicator inset, so the inset is already in it) and 88 with the gap, the old constant. Anything that is not a positive finite number falls
 * back, so a bad measurement never collapses the padding.
 */
export function tabBarClearance(measured: number | undefined): number {
  if (measured === undefined || !Number.isFinite(measured) || measured <= 0) return TAB_BAR_FALLBACK;
  return Math.ceil(measured) + TAB_BAR_GAP;
}
